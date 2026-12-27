import type { User as FirebaseUser } from 'firebase/auth'
import { motion } from 'framer-motion'
import {
  Cake,
  CalendarDays,
  Camera,
  Check,
  Clock,
  Copy,
  HeartHandshake,
  KeyRound,
  LoaderCircle,
  LogOut,
  Monitor,
  Moon,
  Palette,
  Plane,
  Save,
  Smartphone,
  Sparkles,
  Sun,
  Trash2,
  Type,
  UserRound,
  type LucideIcon,
} from 'lucide-react'
import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import GlassCard from '../components/GlassCard'
import { COMMON_TIMEZONES, DEFAULT_TIMEZONE, ZODIAC_SIGNS } from '../constants'
import { changeUserPassword, signOutUser, updateCouple, updateUserProfile } from '../firebase'
import type { FontController } from '../hooks/useFont'
import { useToast } from '../hooks/useToast'
import type { ThemeController } from '../hooks/useTheme'
import type { Couple, FontStyle, ThemeMode, UserProfile } from '../types'
import { isValidDateKey, toDateKey } from '../utils/date'
import { FESTIVALS, type FestivalId } from '../utils/festivals'
import { fileToSquareAvatarDataUrl } from '../utils/image'
import { copyToClipboard, initialsOf } from '../utils/text'

interface SettingsProps {
  user: FirebaseUser
  profile: UserProfile | null
  couple: Couple
  theme: ThemeController
  font: FontController
  previewFestival: FestivalId | null
  onPreviewFestivalChange: (id: FestivalId | null) => void
}

const FONT_OPTIONS: Array<{
  id: FontStyle
  label: string
  sample: string
  displayFont: string
  bodyFont: string
}> = [
  {
    id: 'modern',
    label: 'Modern',
    sample: 'Plus Jakarta + DM Sans',
    displayFont: '"Plus Jakarta Sans", sans-serif',
    bodyFont: '"DM Sans", sans-serif',
  },
  {
    id: 'rounded',
    label: 'Rounded',
    sample: 'Fredoka + Nunito',
    displayFont: '"Fredoka", sans-serif',
    bodyFont: '"Nunito", sans-serif',
  },
  {
    id: 'editorial',
    label: 'Editorial',
    sample: 'Playfair + DM Sans',
    displayFont: '"Playfair Display", serif',
    bodyFont: '"DM Sans", sans-serif',
  },
  {
    id: 'minimal',
    label: 'Minimal',
    sample: 'Inter Clean',
    displayFont: '"Inter", sans-serif',
    bodyFont: '"Inter", sans-serif',
  },
]

const THEME_OPTIONS: Array<{ id: ThemeMode; label: string; icon: LucideIcon }> = [
  { id: 'light', label: 'Light', icon: Sun },
  { id: 'dark', label: 'Dark', icon: Moon },
  { id: 'auto', label: 'Auto', icon: Monitor },
]

/** Settings: profile, birthday, timezone, couple details, next visit, theme, fonts, festival preview, widgets. */
export default function Settings({
  user,
  profile,
  couple,
  theme,
  font,
  previewFestival,
  onPreviewFestivalChange,
}: SettingsProps) {
  const toast = useToast()
  const todayKey = toDateKey()

  /* ------------------------------- Profile ------------------------------- */
  const [name, setName] = useState(profile?.name ?? '')
  const [timezone, setTimezone] = useState(profile?.timezone ?? DEFAULT_TIMEZONE)
  const [birthday, setBirthday] = useState(profile?.birthday ?? '')
  const [savingName, setSavingName] = useState(false)
  const [savingAvatar, setSavingAvatar] = useState(false)
  const avatarInputRef = useRef<HTMLInputElement>(null)

  const currentAvatar = profile?.avatar ?? profile?.photoURL ?? null

  const handleAvatarChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file || savingAvatar) return
    setSavingAvatar(true)
    try {
      const dataUrl = await fileToSquareAvatarDataUrl(file)
      await updateUserProfile(user.uid, { avatar: dataUrl })
      toast.show('Profile photo updated', 'success')
    } catch (caught) {
      toast.show(
        caught instanceof Error ? caught.message : 'Couldn’t update profile photo.',
        'error',
      )
    } finally {
      setSavingAvatar(false)
    }
  }

  const handleRemoveAvatar = async () => {
    if (savingAvatar) return
    setSavingAvatar(true)
    try {
      await updateUserProfile(user.uid, { avatar: null })
      toast.show('Custom photo removed', 'info')
    } catch {
      toast.show('Couldn’t remove photo right now.', 'error')
    } finally {
      setSavingAvatar(false)
    }
  }

  useEffect(() => {
    if (profile?.name) setName(profile.name)
    if (profile?.timezone) setTimezone(profile.timezone)
    setBirthday(profile?.birthday ?? '')
  }, [profile?.name, profile?.timezone, profile?.birthday])

  const trimmedName = name.trim()
  const nameDirty =
    (trimmedName.length > 0 && trimmedName !== (profile?.name ?? '')) ||
    timezone !== (profile?.timezone ?? DEFAULT_TIMEZONE) ||
    (birthday || null) !== (profile?.birthday ?? null)

  const handleSaveName = async (event: FormEvent) => {
    event.preventDefault()
    if (!trimmedName) {
      toast.show('Your name can’t be empty.', 'info')
      return
    }
    if (!nameDirty || savingName) return
    setSavingName(true)
    try {
      await updateUserProfile(user.uid, {
        name: trimmedName,
        timezone,
        birthday: isValidDateKey(birthday) ? birthday : null,
      })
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
  const [nextVisit, setNextVisit] = useState(couple.nextVisit ?? '')
  const [peterZodiac, setPeterZodiac] = useState(couple.peterZodiac ?? '')
  const [graceZodiac, setGraceZodiac] = useState(couple.graceZodiac ?? '')
  const [savingCouple, setSavingCouple] = useState(false)

  useEffect(() => {
    setPeterName(couple.peterName)
    setGraceName(couple.graceName)
    setStartDate(couple.startDate)
    setNextVisit(couple.nextVisit ?? '')
    setPeterZodiac(couple.peterZodiac ?? '')
    setGraceZodiac(couple.graceZodiac ?? '')
  }, [
    couple.peterName,
    couple.graceName,
    couple.startDate,
    couple.nextVisit,
    couple.peterZodiac,
    couple.graceZodiac,
  ])

  const coupleDirty =
    peterName.trim() !== couple.peterName ||
    graceName.trim() !== couple.graceName ||
    startDate !== couple.startDate ||
    (nextVisit || null) !== (couple.nextVisit ?? null) ||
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
        nextVisit: isValidDateKey(nextVisit) ? nextVisit : null,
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
    <div className="pb-28">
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
            {/* Avatar uploader */}
            <input
              ref={avatarInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleAvatarChange}
            />
            <div className="mb-4 flex items-center gap-3.5 rounded-2xl border border-line bg-surface-2 p-3">
              <motion.button
                type="button"
                whileTap={{ scale: 0.94 }}
                disabled={savingAvatar}
                onClick={() => avatarInputRef.current?.click()}
                aria-label="Upload profile photo"
                className="relative flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-matcha/50 bg-surface-3 shadow-soft"
              >
                {currentAvatar ? (
                  <img
                    src={currentAvatar}
                    alt={name || 'Profile'}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <span className="font-display text-lg font-extrabold text-moss">
                    {initialsOf(name || profile?.name || 'Lovebird')}
                  </span>
                )}
                <span className="absolute inset-x-0 bottom-0 flex h-5 items-center justify-center bg-black/45 text-white">
                  {savingAvatar ? (
                    <LoaderCircle size={11} className="animate-spin" />
                  ) : (
                    <Camera size={11} />
                  )}
                </span>
              </motion.button>

              <div className="min-w-0 flex-1">
                <p className="font-display text-xs font-bold text-ink">Profile photo</p>
                <p className="text-[11px] text-ink-soft">
                  Tap the circle to upload a square avatar.
                </p>
                {profile?.avatar && (
                  <button
                    type="button"
                    disabled={savingAvatar}
                    onClick={handleRemoveAvatar}
                    className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-rose hover:underline"
                  >
                    <Trash2 size={11} />
                    Remove photo
                  </button>
                )}
              </div>
            </div>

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

            <label className="mb-3 block min-w-0">
              <span className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-ink-soft">
                <Cake size={13} className="text-rose" />
                Your birthday (optional)
              </span>
              <div className="w-full min-w-0 overflow-hidden">
                <input
                  type="date"
                  max={todayKey}
                  value={birthday}
                  onChange={(event) => setBirthday(event.target.value)}
                  className="field"
                />
              </div>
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

            <label className="block min-w-0">
              <span className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-ink-soft">
                <CalendarDays size={13} />
                Together since
              </span>
              <div className="w-full min-w-0 overflow-hidden">
                <input
                  type="date"
                  value={startDate}
                  max={todayKey}
                  onChange={(event) => setStartDate(event.target.value)}
                  className="field"
                />
              </div>
              <span className="mt-1.5 block text-[11px] leading-relaxed text-ink-faint">
                This day counts as Day 1. Changing it updates your days-together counter and
                milestones.
              </span>
            </label>

            <label className="block min-w-0">
              <span className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-ink-soft">
                <Plane size={13} className="text-matcha" />
                Next visit date (optional countdown)
              </span>
              <div className="w-full min-w-0 overflow-hidden">
                <input
                  type="date"
                  min={todayKey}
                  value={nextVisit}
                  onChange={(event) => setNextVisit(event.target.value)}
                  className="field"
                />
              </div>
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

          {/* -------------------------- Font Style --------------------------- */}
          <div className="mt-5 border-t border-line pt-4">
            <div className="mb-2.5 flex items-center gap-2">
              <Type size={14} className="text-lavender" />
              <span className="text-xs font-bold text-ink">Font style</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {FONT_OPTIONS.map((opt) => {
                const active = font.font === opt.id
                return (
                  <motion.button
                    key={opt.id}
                    type="button"
                    whileTap={{ scale: 0.96 }}
                    onClick={() => font.setFont(opt.id)}
                    className={`rounded-2xl border px-3 py-2.5 text-left transition-colors ${
                      active
                        ? 'border-matcha bg-matcha-soft text-moss'
                        : 'border-line bg-surface-2 text-ink-soft hover:text-ink'
                    }`}
                  >
                    <span
                      className="block text-sm font-bold leading-tight text-ink"
                      style={{ fontFamily: opt.displayFont }}
                    >
                      {opt.label}
                    </span>
                    <span
                      className="mt-0.5 block text-[10px] opacity-80"
                      style={{ fontFamily: opt.bodyFont }}
                    >
                      {opt.sample}
                    </span>
                  </motion.button>
                )
              })}
            </div>
          </div>

          {/* ----------------------- Festival Preview ------------------------ */}
          <div className="mt-5 border-t border-line pt-4">
            <div className="mb-2.5 flex items-center justify-between gap-2">
              <span className="flex items-center gap-2 text-xs font-bold text-ink">
                <Sparkles size={14} className="text-amber" />
                Preview festival
              </span>
              {previewFestival && (
                <button
                  type="button"
                  onClick={() => onPreviewFestivalChange(null)}
                  className="text-[11px] font-bold text-rose"
                >
                  Reset to auto
                </button>
              )}
            </div>
            <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-1">
              {(Object.keys(FESTIVALS) as FestivalId[]).map((fid) => {
                const active = previewFestival === fid
                return (
                  <button
                    key={fid}
                    type="button"
                    onClick={() => onPreviewFestivalChange(active ? null : fid)}
                    className={`shrink-0 rounded-full border px-3 py-1 text-[11px] font-semibold transition-colors ${
                      active
                        ? 'border-amber bg-amber-soft text-ink'
                        : 'border-line bg-surface-2 text-ink-soft hover:text-ink'
                    }`}
                  >
                    {FESTIVALS[fid].title.replace('Happy ', '').replace('Merry ', '')}
                  </button>
                )
              })}
            </div>
          </div>
        </GlassCard>

        {/* -------------------- Add to Home Screen & Widgets ------------------- */}
        <GlassCard delay={0.16}>
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-amber-soft text-amber">
              <Smartphone size={19} />
            </div>
            <div>
              <h3 className="font-display text-lg font-bold text-ink">
                Home Screen &amp; Widgets
              </h3>
              <p className="text-xs text-ink-soft">Install Love Notes as an app on your phone.</p>
            </div>
          </div>

          <div className="mt-3.5 space-y-2.5 text-xs leading-relaxed text-ink-soft">
            <div className="rounded-2xl border border-line bg-surface-2 p-3">
              <p className="font-display font-bold text-ink">iPhone (Safari) &amp; Android (Chrome)</p>
              <p className="mt-1">
                On iPhone, tap <strong>Share → Add to Home Screen</strong>. On Android, tap{' '}
                <strong>Menu → Install App</strong> for full-screen mode &amp; app shortcuts.
              </p>
            </div>
            <div className="rounded-2xl border border-line bg-surface-2 p-3">
              <p className="font-display font-bold text-ink">About iOS / Android Lock-Screen Widgets</p>
              <p className="mt-1">
                Web PWAs can’t natively ship OS-level lock-screen widgets without a native wrapper
                (like Capacitor or iOS <strong>Scriptable</strong>). If you ever want a Scriptable
                widget on iPhone, you can point it to your Firestore REST endpoint:
              </p>
              <button
                type="button"
                onClick={async () => {
                  const url =
                    'https://firestore.googleapis.com/v1/projects/peterandgrace/databases/(default)/documents/couple/main'
                  const ok = await copyToClipboard(url)
                  toast.show(ok ? 'Firestore REST URL copied!' : 'Could not copy URL.', 'info')
                }}
                className="btn-ghost mt-2 w-full justify-between px-3 py-2 text-[11px]"
              >
                <span className="truncate font-mono">
                  .../projects/peterandgrace/.../couple/main
                </span>
                <Copy size={13} className="shrink-0" />
              </button>
            </div>
          </div>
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
