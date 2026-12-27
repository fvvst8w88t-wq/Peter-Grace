import { motion } from 'framer-motion'
import { Battery, BatteryCharging, BatteryLow, Clock, Moon, Smartphone, Sun, Zap } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { DEFAULT_TIMEZONE } from '../constants'
import { updateUserProfile } from '../firebase'
import { useToast } from '../hooks/useToast'
import type { DeviceStatus } from '../types'
import BottomSheet from './BottomSheet'
import GlassCard from './GlassCard'

interface BatteryManagerLike extends EventTarget {
  level: number
  charging: boolean
}

type NavigatorWithBattery = Navigator & {
  getBattery?: () => Promise<BatteryManagerLike>
}

function getClockInfo(nowMs: number, timeZone: string): { time: string; isDay: boolean; zoneLabel: string } {
  const tz = timeZone || DEFAULT_TIMEZONE
  try {
    const date = new Date(nowMs)
    const time = new Intl.DateTimeFormat(undefined, {
      timeZone: tz,
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(date)

    const hourStr = new Intl.DateTimeFormat('en-US', {
      timeZone: tz,
      hour: 'numeric',
      hour12: false,
    }).format(date)
    const hour = Number.parseInt(hourStr, 10)
    const isDay = hour >= 6 && hour < 18

    const parts = tz.split('/')
    const zoneLabel = (parts[parts.length - 1] ?? tz).replace(/_/g, ' ')
    return { time, isDay, zoneLabel }
  } catch {
    return getClockInfo(nowMs, DEFAULT_TIMEZONE)
  }
}

function BatteryIcon({ level, charging }: { level: number; charging: boolean }) {
  if (charging) return <BatteryCharging size={16} className="text-amber" />
  if (level <= 20) return <BatteryLow size={16} className="text-rose" />
  return <Battery size={16} className="text-matcha" />
}

interface LdrWidgetsProps {
  uid: string
  myName: string
  partnerName: string
  myTimezone?: string
  partnerTimezone?: string
  myDevice?: DeviceStatus | null
  partnerDevice?: DeviceStatus | null
  nowMs: number
}

/** Side-by-side Live Dual Clocks & Battery/Charging status widgets for LDR partners. */
export default function LdrWidgets({
  uid,
  myName,
  partnerName,
  myTimezone,
  partnerTimezone,
  myDevice,
  partnerDevice,
  nowMs,
}: LdrWidgetsProps) {
  const toast = useToast()
  const [batterySupported, setBatterySupported] = useState<boolean | null>(null)
  const [sheetOpen, setSheetOpen] = useState(false)
  const [manualLevel, setManualLevel] = useState(myDevice?.level ?? 80)
  const [manualCharging, setManualCharging] = useState(myDevice?.charging ?? false)
  const [savingDevice, setSavingDevice] = useState(false)

  // Auto-sync battery via Battery Status API when supported (Chromium/Android)
  useEffect(() => {
    const nav = navigator as NavigatorWithBattery
    if (typeof nav.getBattery !== 'function') {
      setBatterySupported(false)
      return
    }

    let cancelled = false
    let manager: BatteryManagerLike | null = null
    let lastSyncedLevel = -1
    let lastSyncedCharging: boolean | null = null

    const sync = (bat: BatteryManagerLike) => {
      if (cancelled) return
      const level = Math.min(100, Math.max(0, Math.round(bat.level * 100)))
      const charging = Boolean(bat.charging)
      if (level === lastSyncedLevel && charging === lastSyncedCharging) return
      lastSyncedLevel = level
      lastSyncedCharging = charging
      updateUserProfile(uid, {
        device: { level, charging, updatedAt: Date.now(), manual: false },
      }).catch(() => undefined)
    }

    const onChange = () => {
      if (manager) sync(manager)
    }

    nav
      .getBattery()
      .then((bat) => {
        if (cancelled) return
        setBatterySupported(true)
        manager = bat
        sync(bat)
        bat.addEventListener('levelchange', onChange)
        bat.addEventListener('chargingchange', onChange)
      })
      .catch(() => {
        if (!cancelled) setBatterySupported(false)
      })

    return () => {
      cancelled = true
      if (manager) {
        manager.removeEventListener('levelchange', onChange)
        manager.removeEventListener('chargingchange', onChange)
      }
    }
  }, [uid])

  const myClock = useMemo(
    () => getClockInfo(nowMs, myTimezone || DEFAULT_TIMEZONE),
    [nowMs, myTimezone],
  )
  const partnerClock = useMemo(
    () => getClockInfo(nowMs, partnerTimezone || DEFAULT_TIMEZONE),
    [nowMs, partnerTimezone],
  )

  const openManualPicker = () => {
    setManualLevel(myDevice?.level ?? 80)
    setManualCharging(myDevice?.charging ?? false)
    setSheetOpen(true)
  }

  const handleBatteryUpdate = async () => {
    const hasBatteryApi =
      typeof navigator !== 'undefined' &&
      'getBattery' in navigator &&
      typeof (navigator as NavigatorWithBattery).getBattery === 'function'

    if (!hasBatteryApi) {
      setBatterySupported(false)
      openManualPicker()
      return
    }

    try {
      const bat = await (navigator as NavigatorWithBattery).getBattery!()
      const level = Math.min(100, Math.max(0, Math.round(bat.level * 100)))
      const charging = Boolean(bat.charging)
      setManualLevel(level)
      setManualCharging(charging)
      await updateUserProfile(uid, {
        device: { level, charging, updatedAt: Date.now(), manual: false },
      })
      setBatterySupported(true)
      toast.show('Battery status updated', 'success')
    } catch {
      setBatterySupported(false)
      openManualPicker()
    }
  }

  const handleSaveManualBattery = async () => {
    if (savingDevice) return
    setSavingDevice(true)
    try {
      await updateUserProfile(uid, {
        device: {
          level: manualLevel,
          charging: manualCharging,
          updatedAt: Date.now(),
          manual: true,
        },
      })
      setSheetOpen(false)
      toast.show('Battery status updated', 'success')
    } catch {
      toast.show('Couldn’t update battery status right now.', 'error')
    } finally {
      setSavingDevice(false)
    }
  }

  const myFirst = myName.split(/\s+/)[0]
  const partnerFirst = partnerName.split(/\s+/)[0]

  return (
    <>
      <div className="grid grid-cols-2 gap-3">
        {/* ----------------------- Live Dual Clocks ----------------------- */}
        <GlassCard padded={false} delay={0.08} className="p-3.5 sm:p-4">
          <div className="flex items-center justify-between gap-1.5">
            <span className="eyebrow flex items-center gap-1">
              <Clock size={11} className="text-lavender" />
              Local time
            </span>
          </div>

          <div className="mt-2.5 space-y-2">
            {[
              { label: myFirst, clock: myClock },
              { label: partnerFirst, clock: partnerClock },
            ].map((item, idx) => (
              <div
                key={idx}
                className="flex items-center justify-between gap-2 rounded-2xl border border-line bg-surface-2 px-2.5 py-2"
              >
                <div className="min-w-0">
                  <p className="truncate text-[11px] font-semibold text-ink-soft">{item.label}</p>
                  <p className="truncate text-[10px] text-ink-faint">{item.clock.zoneLabel}</p>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  {item.clock.isDay ? (
                    <Sun size={14} className="text-amber" />
                  ) : (
                    <Moon size={14} className="text-lavender" />
                  )}
                  <span className="font-display text-sm font-extrabold tabular-nums text-ink">
                    {item.clock.time}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </GlassCard>

        {/* ------------------- Battery & Charging Status ------------------ */}
        <GlassCard padded={false} delay={0.1} className="p-3.5 sm:p-4">
          <div className="flex items-center justify-between gap-1.5">
            <span className="eyebrow flex items-center gap-1">
              <Smartphone size={11} className="text-matcha" />
              Battery
            </span>
            <button
              type="button"
              onClick={handleBatteryUpdate}
              title={batterySupported === false ? 'Safari requires manual update' : undefined}
              className="rounded-full bg-lavender-soft px-2 py-0.5 text-[10px] font-bold text-lavender"
            >
              Update
            </button>
          </div>

          <div className="mt-2.5 space-y-2">
            <motion.button
              type="button"
              whileTap={{ scale: 0.97 }}
              onClick={openManualPicker}
              className="flex w-full items-center justify-between gap-2 rounded-2xl border border-line bg-surface-2 px-2.5 py-2 text-left transition-colors hover:border-line-strong"
            >
              <div className="min-w-0">
                <p className="truncate text-[11px] font-semibold text-ink-soft">{myFirst}</p>
                <p className="truncate text-[10px] text-ink-faint">
                  {myDevice
                    ? myDevice.charging
                      ? 'Charging'
                      : myDevice.manual
                        ? 'Tap to edit'
                        : 'Live'
                    : 'Tap to set'}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                {myDevice ? (
                  <>
                    <BatteryIcon level={myDevice.level} charging={myDevice.charging} />
                    <span className="font-display text-sm font-extrabold tabular-nums text-ink">
                      {myDevice.level}%
                    </span>
                  </>
                ) : (
                  <span className="font-display text-xs font-bold text-ink-faint">--%</span>
                )}
              </div>
            </motion.button>

            <div className="flex items-center justify-between gap-2 rounded-2xl border border-line bg-surface-2 px-2.5 py-2">
              <div className="min-w-0">
                <p className="truncate text-[11px] font-semibold text-ink-soft">{partnerFirst}</p>
                <p className="truncate text-[10px] text-ink-faint">
                  {partnerDevice
                    ? partnerDevice.charging
                      ? 'Charging'
                      : 'On battery'
                    : 'Not shared'}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                {partnerDevice ? (
                  <>
                    <BatteryIcon level={partnerDevice.level} charging={partnerDevice.charging} />
                    <span className="font-display text-sm font-extrabold tabular-nums text-ink">
                      {partnerDevice.level}%
                    </span>
                  </>
                ) : (
                  <span className="font-display text-xs font-bold text-ink-faint">--%</span>
                )}
              </div>
            </div>
          </div>
        </GlassCard>
      </div>

      {/* Swipe-up sheet for iOS / manual battery status */}
      <BottomSheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        title="Your battery status"
        subtitle={
          batterySupported === false
            ? 'Safari requires manual update'
            : 'Synced automatically on this browser, or set manually.'
        }
      >
        <div className="space-y-4">
          <div className="rounded-2xl border border-line bg-surface-2 p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-ink-soft">Battery level</span>
              <span className="font-display text-xl font-extrabold tabular-nums text-ink">
                {manualLevel}%
              </span>
            </div>
            <input
              type="range"
              min={1}
              max={100}
              value={manualLevel}
              onChange={(e) => setManualLevel(Number(e.target.value))}
              aria-label="Battery percentage"
              className="mt-3 w-full accent-[var(--matcha)]"
            />
            <div className="mt-2 flex justify-between gap-2">
              {[15, 50, 80, 100].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setManualLevel(preset)}
                  className={`flex-1 rounded-xl border py-1.5 font-display text-xs font-bold transition-colors ${
                    manualLevel === preset
                      ? 'border-matcha bg-matcha-soft text-moss'
                      : 'border-line bg-surface-3 text-ink-soft'
                  }`}
                >
                  {preset}%
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={() => setManualCharging((c) => !c)}
            className={`flex w-full items-center justify-between rounded-2xl border px-4 py-3 text-sm font-semibold transition-colors ${
              manualCharging
                ? 'border-amber/50 bg-amber-soft text-ink'
                : 'border-line bg-surface-2 text-ink-soft'
            }`}
          >
            <span className="flex items-center gap-2">
              <Zap size={16} className={manualCharging ? 'text-amber' : 'text-ink-faint'} />
              Plugged in / Charging
            </span>
            <span className="font-display text-xs font-bold">
              {manualCharging ? 'On' : 'Off'}
            </span>
          </button>

          <motion.button
            type="button"
            whileTap={{ scale: 0.96 }}
            disabled={savingDevice}
            onClick={handleSaveManualBattery}
            className="btn-primary w-full py-3.5 text-sm"
          >
            {savingDevice ? 'Saving…' : 'Share battery status'}
          </motion.button>
        </div>
      </BottomSheet>
    </>
  )
}
