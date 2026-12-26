import type { User as FirebaseUser } from 'firebase/auth'
import { AnimatePresence, motion } from 'framer-motion'
import { AlertCircle, Heart, LoaderCircle, RotateCcw } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import AmbientBg from './components/AmbientBg'
import BottomNav from './components/BottomNav'
import BrandLogo from './components/BrandLogo'
import { FestivalOverlay } from './components/FestivalOverlay'
import ToastProvider from './components/Toast'
import {
  ensureCoupleMembership,
  ensureUserProfile,
  subscribeAuth,
  subscribeCouple,
  subscribePartnerProfile,
  subscribeProfile,
} from './firebase'
import { useFont, type FontController } from './hooks/useFont'
import { useTheme, type ThemeController } from './hooks/useTheme'
import type { Couple, UserProfile, ViewKey } from './types'
import { detectFestival, type FestivalId } from './utils/festivals'
import { initialsOf } from './utils/text'
import Coach from './views/Coach'
import Home from './views/Home'
import Journal from './views/Journal'
import Login from './views/Login'
import LoveCorner from './views/LoveCorner'
import Settings from './views/Settings'

const VIEW_KEYS: ViewKey[] = ['home', 'journal', 'love', 'coach', 'settings']

function readViewFromHash(): ViewKey {
  if (typeof window === 'undefined') return 'home'
  const hash = window.location.hash.replace(/^#\/?/, '').toLowerCase()
  return (VIEW_KEYS as string[]).includes(hash) ? (hash as ViewKey) : 'home'
}

function resolvePartnerName(
  couple: Couple,
  myName: string,
  partnerProfile: UserProfile | null,
): string {
  if (partnerProfile?.name) return partnerProfile.name
  const mine = myName.trim().toLowerCase()
  const peter = couple.peterName.trim()
  const grace = couple.graceName.trim()
  if (peter.toLowerCase() === grace.toLowerCase()) return peter
  if (mine === peter.toLowerCase() || mine.startsWith(peter.toLowerCase())) return grace
  if (mine === grace.toLowerCase() || mine.startsWith(grace.toLowerCase())) return peter
  return grace
}

function Splash({ label }: { label: string }) {
  return (
    <div className="relative z-10 flex min-h-svh flex-col items-center justify-center gap-4 px-6 text-center">
      <motion.div
        animate={{ y: [0, -7, 0], scale: [1, 1.03, 1] }}
        transition={{ duration: 3.4, repeat: Infinity, ease: 'easeInOut' }}
      >
        <BrandLogo className="h-24 w-24 shadow-card" />
      </motion.div>
      <div>
        <p className="eyebrow mb-1">Peter &amp; Grace</p>
        <p className="font-display text-2xl font-extrabold tracking-tight text-ink">Love Notes</p>
      </div>
      <p className="flex items-center gap-2 text-xs font-medium text-ink-soft">
        <LoaderCircle size={14} className="animate-spin" />
        {label}
      </p>
    </div>
  )
}

function SyncError({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="relative z-10 flex min-h-svh items-center justify-center px-4 py-10">
      <motion.div
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ type: 'spring', stiffness: 220, damping: 24 }}
        className="glass-strong w-full max-w-sm rounded-[32px] p-6 text-center"
      >
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-blush-soft text-rose">
          <AlertCircle size={22} />
        </div>
        <h2 className="mt-4 font-display text-xl font-extrabold text-ink">
          We couldn’t reach your shared space
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-ink-soft">
          Check your connection, and make sure your Firestore rules allow both of you to read{' '}
          <code className="font-semibold text-ink">couple/main</code>.
        </p>
        <motion.button
          type="button"
          whileTap={{ scale: 0.96 }}
          onClick={onRetry}
          className="btn-primary mt-5 w-full py-3 text-sm"
        >
          <RotateCcw size={15} />
          Try again
        </motion.button>
      </motion.div>
    </div>
  )
}

interface ShellProps {
  user: FirebaseUser
  theme: ThemeController
  font: FontController
}

function Shell({ user, theme, font }: ShellProps) {
  const uid = user.uid

  const [view, setView] = useState<ViewKey>(readViewFromHash)
  const [previewFestival, setPreviewFestival] = useState<FestivalId | null>(null)
  const activeFestival = useMemo(
    () => detectFestival(new Date(), previewFestival),
    [previewFestival],
  )
  const [profile, setProfile] = useState<UserProfile | null>(null)
  const [partnerProfile, setPartnerProfile] = useState<UserProfile | null>(null)
  const [couple, setCouple] = useState<Couple | null>(null)
  const [coupleError, setCoupleError] = useState(false)
  const [syncError, setSyncError] = useState(false)
  const [syncToken, setSyncToken] = useState(0)

  /* ------------------------- Hash <-> view navigation ------------------------ */
  useEffect(() => {
    const onHashChange = () => setView(readViewFromHash())
    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [])

  const changeView = useCallback((next: ViewKey) => {
    setView(next)
    const target = `${window.location.pathname}${window.location.search}#${next}`
    if (`${window.location.pathname}${window.location.search}${window.location.hash}` !== target) {
      window.history.replaceState(null, '', target)
    }
  }, [])

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [view])

  /* ----------------------- Ensure profile + membership ---------------------- */
  useEffect(() => {
    let cancelled = false
    setSyncError(false)

    ;(async () => {
      try {
        await ensureUserProfile(user)
      } catch {
        // The profile subscription below still delivers the doc if it already exists.
      }
      try {
        await ensureCoupleMembership(uid)
        if (!cancelled) setSyncError(false)
      } catch {
        if (!cancelled) setSyncError(true)
      }
    })()

    return () => {
      cancelled = true
    }
  }, [user, uid, syncToken])

  /* ------------------------------- Subscriptions ---------------------------- */
  useEffect(() => {
    setProfile(null)
    setCouple(null)
    setPartnerProfile(null)
    setCoupleError(false)

    const unsubProfile = subscribeProfile(uid, setProfile, () => undefined)
    const unsubCouple = subscribeCouple(
      (next) => {
        setCouple(next)
        setCoupleError(false)
      },
      () => setCoupleError(true),
    )

    return () => {
      unsubProfile()
      unsubCouple()
    }
  }, [uid, syncToken])

  const partnerUid = useMemo(() => {
    if (!couple) return null
    return couple.members.find((memberId) => memberId !== uid) ?? null
  }, [couple, uid])

  useEffect(() => {
    if (!partnerUid) {
      setPartnerProfile(null)
      return
    }
    return subscribePartnerProfile(partnerUid, setPartnerProfile, () => undefined)
  }, [partnerUid])

  /* --------------------------------- Actions -------------------------------- */
  const handleRetry = useCallback(() => {
    setCoupleError(false)
    setSyncError(false)
    setSyncToken((token) => token + 1)
  }, [])

  /* --------------------------------- Render --------------------------------- */
  if (!couple) {
    if (coupleError || syncError) return <SyncError onRetry={handleRetry} />
    return <Splash label="Opening your shared space…" />
  }

  const myName = profile?.name ?? user.displayName ?? user.email?.split('@')[0] ?? 'Lovebird'
  const partnerName = resolvePartnerName(couple, myName, partnerProfile)
  const myAvatar = profile?.avatar ?? profile?.photoURL ?? null
  const partnerAvatar = partnerProfile?.avatar ?? partnerProfile?.photoURL ?? null

  return (
    <>
      <FestivalOverlay festival={activeFestival} />
      <header className="relative z-10 mx-auto flex w-full max-w-[520px] min-w-0 items-center justify-between gap-3 overflow-x-hidden px-4 pb-1 pt-[max(14px,env(safe-area-inset-top))] sm:px-6 sm:pt-6">
        <div className="flex min-w-0 items-center gap-3">
          <BrandLogo className="h-11 w-11 rounded-2xl" />
          <div className="min-w-0">
            <p className="eyebrow truncate">
              {couple.peterName} &amp; {couple.graceName}
            </p>
            <h1 className="truncate font-display text-lg font-extrabold leading-tight tracking-tight text-ink">
              Love Notes
            </h1>
          </div>
        </div>
        <span className="glass-soft inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold text-ink-soft">
          {(myAvatar || partnerAvatar) ? (
            <span className="flex -space-x-1.5">
              {[
                { name: myName, src: myAvatar },
                { name: partnerName, src: partnerAvatar },
              ].map((p, idx) => (
                <span
                  key={idx}
                  className="flex h-5 w-5 items-center justify-center overflow-hidden rounded-full border border-[var(--bg)] bg-surface-3"
                >
                  {p.src ? (
                    <img
                      src={p.src}
                      alt={p.name}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <span className="text-[8px] font-bold text-moss">{initialsOf(p.name)}</span>
                  )}
                </span>
              ))}
            </span>
          ) : (
            <Heart size={12} className="text-rose" fill="currentColor" />
          )}
          <span className="max-w-[7rem] truncate">{partnerName}</span>
        </span>
      </header>

      <AnimatePresence mode="wait" initial={false}>
        <motion.main
          key={view}
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10, transition: { duration: 0.16, ease: 'easeIn' } }}
          transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
          className="app-scroll-shell relative z-10 mx-auto w-full max-w-[520px] min-w-0 overflow-x-hidden px-4 sm:px-6 sm:pt-6"
        >
          {view === 'home' && (
            <Home
              user={user}
              profile={profile}
              partnerProfile={partnerProfile}
              couple={couple}
              festival={activeFestival}
            />
          )}
          {view === 'journal' && (
            <Journal
              user={user}
              profileName={myName}
              partnerId={partnerUid}
              partnerName={partnerName}
            />
          )}
          {view === 'love' && (
            <LoveCorner
              userId={uid}
              userName={myName}
              partnerId={partnerUid}
              partnerName={partnerName}
            />
          )}
          {view === 'coach' && (
            <Coach
              userId={uid}
              userName={myName}
              partnerName={partnerName}
              myAvatar={myAvatar}
              partnerAvatar={partnerAvatar}
            />
          )}
          {view === 'settings' && (
            <Settings
              user={user}
              profile={profile}
              couple={couple}
              theme={theme}
              font={font}
              previewFestival={previewFestival}
              onPreviewFestivalChange={setPreviewFestival}
            />
          )}
        </motion.main>
      </AnimatePresence>

      <BottomNav current={view} onChange={changeView} />
    </>
  )
}

function AppInner({ theme, font }: { theme: ThemeController; font: FontController }) {
  const [user, setUser] = useState<FirebaseUser | null>(null)
  const [authReady, setAuthReady] = useState(false)

  useEffect(() => {
    return subscribeAuth((nextUser) => {
      setUser(nextUser)
      setAuthReady(true)
    })
  }, [])

  if (!authReady) return <Splash label="Waking up your love notes…" />
  if (!user) return <Login />
  return <Shell user={user} theme={theme} font={font} />
}

/** Love Notes — a calm shared space for Peter & Grace. */
export default function App() {
  const theme = useTheme()
  const font = useFont()

  return (
    <ToastProvider>
      <div className="relative isolate min-h-dvh">
        <AmbientBg />
        <AppInner theme={theme} font={font} />
      </div>
    </ToastProvider>
  )
}
