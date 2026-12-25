import { AnimatePresence, motion } from 'framer-motion'
import {
  AlertCircle,
  Eye,
  EyeOff,
  LoaderCircle,
  LockKeyhole,
  Mail,
  User as UserIcon,
} from 'lucide-react'
import { useState, type FormEvent } from 'react'
import BrandLogo from '../components/BrandLogo'
import { isFirebaseConfigured, signInWithEmail, signInWithGoogle, signUpWithEmail } from '../firebase'

type Mode = 'signin' | 'signup'
type Busy = 'email' | 'google' | null

function friendlyAuthError(error: unknown): string {
  const code = (error as { code?: string })?.code ?? ''
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'That email and password don’t match. Try again?'
    case 'auth/invalid-email':
      return 'That email address doesn’t look quite right.'
    case 'auth/email-already-in-use':
      return 'An account already exists for this email — try signing in instead.'
    case 'auth/weak-password':
      return 'Use at least 6 characters for your password.'
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return 'Google sign-in was closed before finishing.'
    case 'auth/operation-not-allowed':
      return 'That sign-in method isn’t enabled in your Firebase project yet.'
    case 'auth/network-request-failed':
      return 'Network hiccup — check your connection and try again.'
    case 'auth/too-many-requests':
      return 'Too many attempts. Take a breath and try again in a minute.'
    default:
      if (code.includes('api-key') || code.includes('invalid-api-key')) {
        return 'Firebase keys are missing or invalid. Add your web app keys to .env.local.'
      }
      return 'Something went wrong while signing in. Please try again.'
  }
}

/** Sign in / create account screen for the shared Peter & Grace space. */
export default function Login() {
  const [mode, setMode] = useState<Mode>('signin')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [busy, setBusy] = useState<Busy>(null)
  const [error, setError] = useState<string | null>(null)

  const switchMode = (next: Mode) => {
    if (next === mode || busy) return
    setMode(next)
    setError(null)
  }

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    if (busy) return
    setError(null)

    const trimmedEmail = email.trim()
    const trimmedName = name.trim()
    if (!trimmedEmail || !password) {
      setError('Please fill in your email and password.')
      return
    }
    if (mode === 'signup' && !trimmedName) {
      setError('What should your partner call you?')
      return
    }
    if (mode === 'signup' && password.length < 6) {
      setError('Use at least 6 characters for your password.')
      return
    }

    setBusy('email')
    try {
      if (mode === 'signin') {
        await signInWithEmail(trimmedEmail, password)
      } else {
        await signUpWithEmail(trimmedName, trimmedEmail, password)
      }
    } catch (caught) {
      setError(friendlyAuthError(caught))
    } finally {
      setBusy(null)
    }
  }

  const handleGoogle = async () => {
    if (busy) return
    setError(null)
    setBusy('google')
    try {
      await signInWithGoogle()
    } catch (caught) {
      setError(friendlyAuthError(caught))
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="relative z-10 flex min-h-svh items-center justify-center px-4 py-10 sm:px-6">
      <motion.div
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ type: 'spring', stiffness: 200, damping: 24 }}
        className="w-full max-w-[27rem]"
      >
        <div className="mb-6 text-center">
          <motion.div
            animate={{ y: [0, -6, 0] }}
            transition={{ duration: 5.5, repeat: Infinity, ease: 'easeInOut' }}
            className="mx-auto mb-4 w-fit"
          >
            <BrandLogo className="h-24 w-24 shadow-card" />
          </motion.div>
          <p className="eyebrow mb-2">Peter &amp; Grace</p>
          <h1 className="font-display text-4xl font-extrabold tracking-tight text-ink sm:text-[2.6rem]">
            Love Notes
          </h1>
          <p className="mx-auto mt-2 max-w-xs text-sm leading-relaxed text-ink-soft">
            A quiet little place for the two of you — far apart, never far.
          </p>
        </div>

        <div className="glass-strong rounded-[32px] p-5 sm:p-7">
          <div className="relative mb-5 grid grid-cols-2 rounded-2xl border border-line bg-surface-2 p-1">
            {(['signin', 'signup'] as const).map((item) => {
              const active = mode === item
              return (
                <button
                  key={item}
                  type="button"
                  onClick={() => switchMode(item)}
                  className={`relative rounded-xl px-3 py-2.5 font-display text-sm font-bold transition-colors duration-300 ${
                    active ? 'text-btn-ink' : 'text-ink-soft hover:text-ink'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="login-tab-pill"
                      className="absolute inset-0 rounded-xl bg-btn"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    />
                  )}
                  <span className="relative z-10">{item === 'signin' ? 'Sign in' : 'Create account'}</span>
                </button>
              )
            })}
          </div>

          {!isFirebaseConfigured && (
            <div className="mb-4 flex items-start gap-2.5 rounded-2xl border border-gold/40 bg-surface-2 p-3 text-xs leading-relaxed text-ink-soft">
              <AlertCircle size={16} className="mt-0.5 shrink-0 text-gold" />
              <span>
                Firebase keys aren’t set yet. Add your web app keys as{' '}
                <code className="font-semibold text-ink">VITE_FIREBASE_*</code> in{' '}
                <code className="font-semibold text-ink">.env.local</code> to connect to{' '}
                <strong className="font-semibold text-ink">peterandgrace</strong>.
              </span>
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate>
            <AnimatePresence initial={false}>
              {mode === 'signup' && (
                <motion.div
                  key="name-field"
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
                  className="overflow-hidden"
                >
                  <label className="mb-3 block">
                    <span className="mb-1.5 block text-xs font-semibold text-ink-soft">Your name</span>
                    <span className="relative block">
                      <UserIcon
                        size={17}
                        className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-faint"
                      />
                      <input
                        type="text"
                        value={name}
                        onChange={(event) => setName(event.target.value)}
                        placeholder="e.g. Peter"
                        autoComplete="name"
                        className="field pl-11"
                      />
                    </span>
                  </label>
                </motion.div>
              )}
            </AnimatePresence>

            <label className="mb-3 block">
              <span className="mb-1.5 block text-xs font-semibold text-ink-soft">Email</span>
              <span className="relative block">
                <Mail
                  size={17}
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-faint"
                />
                <input
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="you@example.com"
                  autoComplete="email"
                  inputMode="email"
                  className="field pl-11"
                />
              </span>
            </label>

            <label className="mb-3 block">
              <span className="mb-1.5 block text-xs font-semibold text-ink-soft">Password</span>
              <span className="relative block">
                <LockKeyhole
                  size={17}
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-faint"
                />
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder={mode === 'signup' ? 'At least 6 characters' : 'Your password'}
                  autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                  className="field px-11"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((visible) => !visible)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="icon-btn absolute right-1.5 top-1/2 -translate-y-1/2"
                >
                  {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </span>
            </label>

            <AnimatePresence initial={false}>
              {error && (
                <motion.div
                  key={error}
                  role="alert"
                  initial={{ opacity: 0, y: -6, height: 0 }}
                  animate={{ opacity: 1, y: 0, height: 'auto' }}
                  exit={{ opacity: 0, y: -6, height: 0 }}
                  className="overflow-hidden"
                >
                  <div className="mb-3 flex items-start gap-2 rounded-2xl border border-rose/30 bg-blush-soft px-3.5 py-2.5 text-sm leading-snug text-rose">
                    <AlertCircle size={16} className="mt-0.5 shrink-0" />
                    <span>{error}</span>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            <motion.button
              type="submit"
              disabled={busy !== null}
              whileTap={{ scale: 0.96 }}
              className="btn-primary w-full py-3.5 text-[15px]"
            >
              {busy === 'email' ? (
                <>
                  <LoaderCircle size={18} className="animate-spin" />
                  {mode === 'signin' ? 'Signing in…' : 'Creating your space…'}
                </>
              ) : mode === 'signin' ? (
                'Sign in'
              ) : (
                'Create our space'
              )}
            </motion.button>
          </form>

          <div className="my-5 flex items-center gap-3">
            <span className="h-px flex-1 bg-line" />
            <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-faint">or</span>
            <span className="h-px flex-1 bg-line" />
          </div>

          <motion.button
            type="button"
            onClick={handleGoogle}
            disabled={busy !== null}
            whileTap={{ scale: 0.96 }}
            className="btn-ghost w-full py-3.5"
          >
            {busy === 'google' ? (
              <LoaderCircle size={18} className="animate-spin" />
            ) : (
              <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M23.52 12.27c0-.85-.08-1.67-.22-2.45H12v4.64h6.46a5.52 5.52 0 0 1-2.4 3.62v3h3.88c2.27-2.09 3.58-5.17 3.58-8.81Z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.24 0 5.96-1.07 7.94-2.91l-3.88-3c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.71-4.95H1.28v3.1A12 12 0 0 0 12 24Z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.29 14.29a7.2 7.2 0 0 1 0-4.58v-3.1H1.28a12 12 0 0 0 0 10.78l4.01-3.1Z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.76c1.76 0 3.34.61 4.59 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.28 6.61l4.01 3.1C6.23 6.87 8.88 4.76 12 4.76Z"
                />
              </svg>
            )}
            Continue with Google
          </motion.button>

          <p className="mt-5 text-center text-xs leading-relaxed text-ink-faint">
            {mode === 'signin'
              ? 'Only the two of you can see what’s shared here.'
              : 'Create your account, then sign in on your partner’s device with theirs.'}
          </p>
        </div>

        <p className="mt-5 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[11px] font-medium text-ink-faint">
          <span>24-hour notes</span>
          <span aria-hidden="true">·</span>
          <span>Shared journal</span>
          <span aria-hidden="true">·</span>
          <span>Sealed letters</span>
        </p>
      </motion.div>
    </div>
  )
}
