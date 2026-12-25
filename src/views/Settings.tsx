import type { User as FirebaseUser } from 'firebase/auth'
import { motion } from 'framer-motion'
import {
  CalendarDays,
  Check,
  Clock,
  HeartHandshake,
  KeyRound,
  LoaderCircle,
  LogOut,
  Monitor,
  Moon,
  Palette,
  Save,
  Sun,
  UserRound,
  type LucideIcon,
} from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import GlassCard from '../components/GlassCard'
import { COMMON_TIMEZONES, DEFAULT_TIMEZONE, ZODIAC_SIGNS } from '../constants'
import { changeUserPassword, signOutUser, updateCouple, updateUserProfile } from '../firebase'
import { useToast } from '../hooks/useToast'
import type { ThemeController } from '../hooks/useTheme'
import type { Couple, ThemeMode, UserProfile } from '../types'
import { isValidDateKey, toDateKey } from '../utils/date'

interface SettingsProps {
  user: FirebaseUser
  profile: UserProfile | null
  couple: Couple
  theme: ThemeController
}

const THEME_OPTIONS: Array<{ id: ThemeMode; label: string; icon: LucideIcon }> = [
  { id: 'light', label: 'Light', icon: Sun },
  { id: 'dark', label: 'Dark', icon: Moon },
  { id: 'auto', label: 'Auto', icon: Monitor },
]

/** Settings: profile name, relationship details, theme, and sign out. */
export default function Settings({ user, profile, couple, theme }: SettingsProps) {
  const toast = useToast()
  const todayKey = toDateKey()

  /* ------------------------------- Profile ------------------------------- */
  const [name, setName] = useState(profile?.name ?? '')
  const [timezone, setTimezone] = useState(profile?.timezone ?? DEFAULT_TIMEZONE)
  const [savingName, setSavingName] = useState(false)

  useEffect(() => {
    if (profile?.name) setName(profile.name)
    if (profile?.timezone) setTimezone(profile.timezone)
  }, [profile?.name, profile?.timezone])

  const trimmedName = name.trim()
  const nameDirty =
    (trimmedName.length > 0 && trimmedName !== (profile?.name ?? '')) ||
    timezone !== (profile?.timezone ?? DEFAULT_TIMEZONE)

  const handleSaveName = async (event: FormEvent) => {
    event.preventDefault()
    if (!trimmedName) {
      toast.show('Your name can’t be empty.', 'info')
      return
    }
    if (!nameDirty || savingName) return
    setSavingName(true)
    try {
      await updateUserProfile(user.uid, { name: trimmedName, timezone })
      toast.show('Profile updated', 'success')
    } catch {
      toast.show('Couldn’t update your profile. Check your connection and try again.', 'error')
    } finally {
      setSavingName(false)
    }
  }

  /* ------------------------------- Couple -------------------------------- */
  const [peterName, setPeterName] = useState(couple.peterName)
  const [graceName, setGraceName] = useState(couple.graceName)
  const [startDate, setStartDate] = useState(couple.startDate)
  const [peterZodiac, setPeterZodiac] = useState(couple.peterZodiac ?? '')
  const [graceZodiac, setGraceZodiac] = useState(couple.graceZodiac ?? '')
  const [savingCouple, setSavingCouple] = useState(false)

  useEffect(() => {
    setPeterName(couple.peterName)
    setGraceName(couple.graceName)
    setStartDate(couple.startDate)
    setPeterZodiac(couple.peterZodiac ?? '')
    setGraceZodiac(couple.graceZodiac ?? '')
  }, [
    couple.peterName,
    couple.graceName,
    couple.startDate,
    couple.peterZodiac,
    couple.graceZodiac,
  ])

  const coupleDirty =
    peterName.trim() !== couple.peterName ||
    graceName.trim() !== couple.graceName ||
    startDate !== couple.startDate ||
    (peterZodiac || null) !== couple.peterZodiac ||
    (graceZodiac || null) !== couple.graceZodiac

  const handleSaveCouple = async (event: FormEvent) => {
    event.preventDefault()
    if (savingCouple) return
    const cleanPeter = peterName.trim()
    const cleanGrace = graceName.trim()
    if (!cleanPeter || !cleanGrace) {
      toast.show('Both names are needed for your story.', 'info')
      return
    }
    if (!isValidDateKey(startDate)) {
      toast.show('Pick the day your story began.', 'info')
      return
    }
    if (startDate > todayKey) {
      toast.show('Your start date can’t be in the future.', 'info')
      return
    }
    if (!coupleDirty) return
    setSavingCouple(true)
    try {
      await updateCouple({
        peterName: cleanPeter.slice(0, 40),
        graceName: cleanGrace.slice(0, 40),
        startDate,
        peterZodiac: peterZodiac || null,
        graceZodiac: graceZodiac || null,
      })
      toast.show('Your details are saved', 'success')
    } catch {
      toast.show('Couldn’t save your details. Check your connection and try again.', 'error')
    } finally {
      setSavingCouple(false)
    }
  }

  /* --------------------------- Password change --------------------------- */
  const hasPasswordProvider = user.providerData.some((p) => p.providerId === 'password')
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [savingPassword, setSavingPassword] = useState(false)

  const handleChangePassword = async (event: FormEvent) => {
    event.preventDefault()
    if (savingPassword) return
    if (!currentPassword || !newPassword) {
      toast.show('Enter your current and new password.', 'info')
      return
    }
    if (newPassword.length < 6) {
      toast.show('Use at least 6 characters for your new password.', 'info')
      return
    }
    if (newPassword !== confirmPassword) {
      toast.show('New passwords don’t match.', 'info')
      return
    }
    setSavingPassword(true)
    try {
      await changeUserPassword(currentPassword, newPassword)
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
      toast.show('Password updated', 'success')
    } catch (caught) {
      const code = (caught as { code?: string })?.code ?? ''
      if (code === 'auth/wrong-password' || code === 'auth/invalid-credential') {
        toast.show('Your current password didn’t match.', 'error')
      } else if (code === 'auth/weak-password') {
        toast.show('Choose a stronger password (at least 6 characters).', 'error')
      } else if (code === 'auth/requires-recent-login') {
        toast.show('Please sign out and sign back in before changing your password.', 'error')
      } else {
        toast.show('Couldn’t update your password right now.', 'error')
      }
    } finally {
      setSavingPassword(false)
    }
  }

  /* ------------------------------- Sign out ------------------------------ */
  const [signingOut, setSigningOut] = useState(false)

  const handleSignOut = async () => {
    if (signingOut) return
    if (!window.confirm('Sign out of Love Notes on this device?')) return
    setSigningOut(true)
    try {
      await signOutUser()
    } catch {
      toast.show('Couldn’t sign out just now. Try again.', 'error')
      setSigningOut(false)
    }
  }

  return (
    <div>
      <motion.header
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
        className="mb-5 px-1"
      >
        <p className="eyebrow">Settings</p>
        <h2 className="mt-1 font-display text-2xl font-extrabold text-ink sm:text-3xl">
          Make it feel like yours
        </h2>
        <p className="mt-1 max-w-md text-sm text-ink-soft">
          Names, your anniversary, and how Love Notes looks on this device.
        </p>
      </motion.header>

      <div className="space-y-5">
        {/* ------------------------------ Profile ------------------------------ */}
        <GlassCard delay={0.04}>
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-matcha-soft text-moss">
              <UserRound size={19} />
            </div>
            <div>
              <h3 className="font-display text-lg font-bold text-ink">Your profile</h3>
              <p className="text-xs text-ink-soft">The name your partner sees next to your notes.</p>
            </div>
          </div>

          <form onSubmit={handleSaveName} className="mt-4">
            <label className="mb-3 block">
              <span className="mb-1.5 block text-xs font-semibold text-ink-soft">Display name</span>
              <input
                type="text"
                value={name}
                onChange={(event) => setName(event.target.value)}
                maxLength={40}
                placeholder="Your name"
                autoComplete="name"
                className="field"
              />
            </label>

            <label className="mb-3 block">
              <span className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-ink-soft">
                <Clock size={13} className="text-lavender" />
                Local timezone (for live clock)
              </span>
              <select
                value={timezone}
                onChange={(event) => setTimezone(event.target.value)}
                className="field"
              >
                {COMMON_TIMEZONES.map((tz) => (
                  <option key={tz.id} value={tz.id}>
                    {tz.label}
                  </option>
                ))}
              </select>
            </label>

            <div className="mb-4 flex items-center justify-between gap-3 rounded-2xl border border-line bg-surface-2 px-3.5 py-2.5">
              <span className="min-w-0">
                <span className="block text-[11px] font-semibold uppercase tracking-wider text-ink-faint">
                  Signed in as
                </span>
                <span className="block truncate text-sm font-medium text-ink">
                  {profile?.email || user.email || '—'}
                </span>
              </span>
              <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-matcha/40 bg-matcha-soft px-2.5 py-1 text-[11px] font-bold text-moss">
                <Check size={11} strokeWidth={3} />
                You
              </span>
            </div>

            <motion.button
              type="submit"
              whileTap={{ scale: 0.96 }}
              disabled={!nameDirty || savingName}
              className="btn-primary w-full py-3 text-[13px]"
            >
              {savingName ? (
                <LoaderCircle size={15} className="animate-spin" />
              ) : (
                <Save size={15} />
              )}
              {nameDirty ? 'Save profile' : 'Profile saved'}
            </motion.button>
          </form>
        </GlassCard>

        {/* ------------------------------ Couple ------------------------------- */}
        <GlassCard delay={0.09}>
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-blush-soft text-rose">
              <HeartHandshake size={19} />
            </div>
            <div>
              <h3 className="font-display text-lg font-bold text-ink">Your story</h3>
              <p className="text-xs text-ink-soft">
                Shared between both of you — the day you began and your signs.
              </p>
            </div>
          </div>

          <form onSubmit={handleSaveCouple} className="mt-4 space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold text-ink-soft">His name</span>
                <input
                  type="text"
                  value={peterName}
                  onChange={(event) => setPeterName(event.target.value)}
                  maxLength={40}
                  placeholder="Peter"
                  className="field"
                />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold text-ink-soft">Her name</span>
                <input
                  type="text"
                  value={graceName}
                  onChange={(event) => setGraceName(event.target.value)}
                  maxLength={40}
                  placeholder="Grace"
                  className="field"
                />
              </label>
            </div>

            <label className="block">
              <span className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-ink-soft">
                <CalendarDays size={13} />
                Together since
              </span>
              <input
                type="date"
                value={startDate}
                max={todayKey}
                onChange={(event) => setStartDate(event.target.value)}
                className="field"
              />
              <span className="mt-1.5 block text-[11px] leading-relaxed text-ink-faint">
                This day counts as Day 1. Changing it updates your days-together counter and
                milestones.
              </span>
            </label>

            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold text-ink-soft">
                  {peterName.trim() || 'His'} zodiac
                </span>
                <select
                  value={peterZodiac}
                  onChange={(event) => setPeterZodiac(event.target.value)}
                  className="field"
                >
                  <option value="">Not set</option>
                  {ZODIAC_SIGNS.map((sign) => (
                    <option key={sign.id} value={sign.id}>
                      {sign.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold text-ink-soft">
                  {graceName.trim() || 'Her'} zodiac
                </span>
                <select
                  value={graceZodiac}
                  onChange={(event) => setGraceZodiac(event.target.value)}
                  className="field"
                >
                  <option value="">Not set</option>
                  {ZODIAC_SIGNS.map((sign) => (
                    <option key={sign.id} value={sign.id}>
                      {sign.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <motion.button
              type="submit"
              whileTap={{ scale: 0.96 }}
              disabled={!coupleDirty || savingCouple}
              className="btn-primary w-full py-3 text-[13px]"
            >
              {savingCouple ? (
                <LoaderCircle size={15} className="animate-spin" />
              ) : (
                <Save size={15} />
              )}
              {coupleDirty ? 'Save our details' : 'All saved'}
            </motion.button>
          </form>
        </GlassCard>

        {/* ------------------------------- Theme ------------------------------- */}
        <GlassCard delay={0.14}>
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-matcha-soft text-moss">
              <Palette size={19} />
            </div>
            <div>
              <h3 className="font-display text-lg font-bold text-ink">Appearance</h3>
              <p className="text-xs text-ink-soft">
                Calm matcha &amp; blush, in the light you like best.
              </p>
            </div>
          </div>

          <div
            className="mt-4 grid grid-cols-3 gap-1.5 rounded-2xl border border-line bg-surface-2 p-1.5"
            role="group"
            aria-label="Theme"
          >
            {THEME_OPTIONS.map((option) => {
              const active = theme.mode === option.id
              const Icon = option.icon
              return (
                <motion.button
                  key={option.id}
                  type="button"
                  whileTap={{ scale: 0.95 }}
                  aria-pressed={active}
                  onClick={() => theme.setMode(option.id)}
                  className={`relative flex flex-col items-center gap-1.5 rounded-xl px-2 py-3 font-display text-xs font-bold transition-colors duration-300 ${
                    active ? 'text-btn-ink' : 'text-ink-soft hover:text-ink'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="theme-pill"
                      className="absolute inset-0 rounded-xl bg-btn"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    />
                  )}
                  <span className="relative z-10 flex flex-col items-center gap-1.5">
                    <Icon size={18} strokeWidth={active ? 2.5 : 2.1} />
                    {option.label}
                  </span>
                </motion.button>
              )
            })}
          </div>

          <p className="mt-3 text-center text-[11px] font-medium text-ink-faint">
            {theme.mode === 'auto'
              ? `Following your device — currently ${theme.resolved}.`
              : `Always ${theme.mode}, on every visit to this device.`}
          </p>
        </GlassCard>

        {/* -------------------------- Password change -------------------------- */}
        {hasPasswordProvider && (
          <GlassCard delay={0.17}>
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-lavender-soft text-lavender">
                <KeyRound size={19} />
              </div>
              <div>
                <h3 className="font-display text-lg font-bold text-ink">Password</h3>
                <p className="text-xs text-ink-soft">Update your email sign-in password.</p>
              </div>
            </div>

            <form onSubmit={handleChangePassword} className="mt-4 space-y-3">
              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold text-ink-soft">
                  Current password
                </span>
                <input
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  autoComplete="current-password"
                  placeholder="••••••••"
                  className="field"
                />
              </label>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="block">
                  <span className="mb-1.5 block text-xs font-semibold text-ink-soft">
                    New password
                  </span>
                  <input
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    autoComplete="new-password"
                    placeholder="At least 6 chars"
                    className="field"
                  />
                </label>
                <label className="block">
                  <span className="mb-1.5 block text-xs font-semibold text-ink-soft">
                    Confirm new
                  </span>
                  <input
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    autoComplete="new-password"
                    placeholder="Repeat password"
                    className="field"
                  />
                </label>
              </div>
              <motion.button
                type="submit"
                whileTap={{ scale: 0.96 }}
                disabled={savingPassword || !currentPassword || !newPassword}
                className="btn-primary w-full py-3 text-[13px]"
              >
                {savingPassword ? (
                  <LoaderCircle size={15} className="animate-spin" />
                ) : (
                  <KeyRound size={15} />
                )}
                {savingPassword ? 'Updating…' : 'Update password'}
              </motion.button>
            </form>
          </GlassCard>
        )}

        {/* ------------------------------ Account ------------------------------ */}
        <GlassCard delay={0.19}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-base font-bold text-ink">Sign out</h3>
              <p className="mt-0.5 text-xs text-ink-soft">
                Your notes and journal stay safe in your shared space.
              </p>
            </div>
            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              onClick={handleSignOut}
              disabled={signingOut}
              className="btn-ghost px-4 py-2.5 text-[13px] text-rose hover:border-rose/40"
            >
              {signingOut ? (
                <LoaderCircle size={15} className="animate-spin" />
              ) : (
                <LogOut size={15} />
              )}
              Sign out
            </motion.button>
          </div>
        </GlassCard>

        <p className="pb-2 text-center text-[11px] font-medium text-ink-faint">
          Love Notes · made for Peter &amp; Grace
        </p>
      </div>
    </div>
  )
}
