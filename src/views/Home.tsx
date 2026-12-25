import type { User as FirebaseUser } from 'firebase/auth'
import { AnimatePresence, motion, useScroll, useTransform } from 'framer-motion'
import {
  CalendarDays,
  Heart,
  LoaderCircle,
  MessageCircleHeart,
  Send,
  Sparkles,
  Trash2,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type FormEvent, type PointerEvent as ReactPointerEvent } from 'react'
import GlassCard from '../components/GlassCard'
import { HeartBurstOverlay, useHeartBurst } from '../components/HeartBurst'
import LdrWidgets from '../components/LdrWidgets'
import LoveMeter from '../components/LoveMeter'
import PullToRefresh from '../components/PullToRefresh'
import { MILESTONES, MOODS } from '../constants'
import { addNote, deleteNote } from '../firebase'
import { useCountUp } from '../hooks/useCountUp'
import { useToast } from '../hooks/useToast'
import type { Couple, Note, UserProfile } from '../types'
import { formatMediumDate, greetingForNow, nextMilestone, daysTogether } from '../utils/date'
import { hoursLeft, initialsOf, isNoteActive } from '../utils/text'

interface HomeProps {
  user: FirebaseUser
  profile: UserProfile | null
  partnerProfile: UserProfile | null
  couple: Couple
  onLoveMeterCommit: (value: number) => void
}

function useNow(intervalMs = 60_000): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), intervalMs)
    const onVisible = () => {
      if (document.visibilityState === 'visible') setNow(Date.now())
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      window.clearInterval(id)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [intervalMs])
  return now
}

function PersonAvatar({
  name,
  photoURL,
  delay,
}: {
  name: string
  photoURL: string | null
  delay: number
}) {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.82, y: 8 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      transition={{ type: 'spring', stiffness: 300, damping: 20, delay }}
      className="flex w-20 flex-col items-center gap-2 sm:w-24"
    >
      <div className="rounded-full bg-linear-to-br from-matcha via-blush to-gold p-[2.5px] shadow-soft">
        <div className="flex h-16 w-16 items-center justify-center overflow-hidden rounded-full border-2 border-[var(--bg)] bg-surface-3 sm:h-[4.5rem] sm:w-[4.5rem]">
          {photoURL ? (
            <img
              src={photoURL}
              alt={name}
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
            />
          ) : (
            <span className="font-display text-xl font-bold text-moss">{initialsOf(name)}</span>
          )}
        </div>
      </div>
      <span className="max-w-full truncate text-xs font-semibold text-ink-soft">{name}</span>
    </motion.div>
  )
}

/** Home: days together hero, 24-hour notes with moods, and the shared love meter. */
export default function Home({ user, profile, partnerProfile, couple, onLoveMeterCommit }: HomeProps) {
  const toast = useToast()
  const [refreshOffset, setRefreshOffset] = useState(0)
  const baseNow = useNow()
  const now = baseNow + refreshOffset

  const heroRef = useRef<HTMLDivElement | null>(null)
  const { scrollYProgress } = useScroll({
    target: heroRef,
    offset: ['start start', 'end start'],
  })
  const heroScale = useTransform(scrollYProgress, [0, 1], [1, 0.965])
  const heroY = useTransform(scrollYProgress, [0, 1], [0, 10])

  const { particles, handleDoubleTapCheck } = useHeartBurst()

  const handleHeroPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement
    if (target.closest('button, a, input')) return
    handleDoubleTapCheck(event.clientX, event.clientY, heroRef.current)
  }

  const handleRefresh = async () => {
    setRefreshOffset((prev) => (prev === 0 ? 1 : 0))
    await new Promise((resolve) => window.setTimeout(resolve, 260))
  }

  const myName = profile?.name ?? user.displayName ?? 'You'
  const partnerFallback =
    couple.peterName.toLowerCase() !== couple.graceName.toLowerCase() &&
    myName.toLowerCase().startsWith(couple.peterName.toLowerCase())
      ? couple.graceName
      : couple.peterName
  const partnerName = partnerProfile?.name ?? partnerFallback
  const firstName = myName.split(/\s+/)[0]

  const days = daysTogether(couple.startDate)
  const animatedDays = useCountUp(days, 1300)
  const milestone = useMemo(() => nextMilestone(days, MILESTONES), [days])
  const progressPercent = Math.round(milestone.progress * 100)

  /* ----------------------------- 24h notes ----------------------------- */

  const [text, setText] = useState('')
  const [mood, setMood] = useState<string | null>(null)
  const [sending, setSending] = useState(false)

  const activeNotes = useMemo(
    () =>
      couple.notes
        .filter((note) => isNoteActive(note.createdAt, now))
        .sort((a, b) => b.createdAt - a.createdAt),
    [couple.notes, now],
  )

  const handleSend = async (event: FormEvent) => {
    event.preventDefault()
    const value = text.trim()
    if (!value || sending) return
    setSending(true)
    try {
      await addNote({
        authorId: user.uid,
        authorName: myName,
        text: value.slice(0, 280),
        mood,
      })
      setText('')
      setMood(null)
    } catch {
      toast.show('Couldn’t send that note. Check your connection and try again.', 'error')
    } finally {
      setSending(false)
    }
  }

  const handleDeleteNote = async (noteId: string) => {
    try {
      await deleteNote(noteId)
    } catch {
      toast.show('Couldn’t remove that note just now.', 'error')
    }
  }

  const todayLabel = useMemo(
    () =>
      new Date(now).toLocaleDateString(undefined, {
        weekday: 'long',
        month: 'long',
        day: 'numeric',
      }),
    [now],
  )

  return (
    <PullToRefresh onRefresh={handleRefresh}>
      <div className="space-y-5">
        <motion.header
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
          className="px-1"
        >
          <p className="eyebrow">{todayLabel}</p>
          <h2 className="mt-1 font-display text-2xl font-extrabold text-ink sm:text-3xl">
            {greetingForNow()}, {firstName}
          </h2>
        </motion.header>

        {/* ------------------------- Days together hero ------------------------- */}
        <motion.div
          ref={heroRef}
          style={{ scale: heroScale, y: heroY }}
          onPointerDown={handleHeroPointerDown}
          className="relative select-none"
        >
          <GlassCard padded={false} delay={0.05} className="relative overflow-hidden p-5 sm:p-7">
            <HeartBurstOverlay particles={particles} />
        <div aria-hidden="true" className="pointer-events-none absolute inset-0">
          <div className="absolute inset-0 bg-linear-to-br from-matcha-soft via-transparent to-blush-soft opacity-80" />
          <div className="absolute -right-20 -top-24 h-72 w-72 rounded-full bg-blush/45 blur-3xl" />
          <div className="absolute -left-24 top-16 h-64 w-64 rounded-full bg-matcha/40 blur-3xl" />
          <motion.div
            className="absolute -bottom-24 right-10 h-48 w-48 rounded-full bg-gold/25 blur-3xl"
            animate={{ x: [0, -18, 0], y: [0, -12, 0], scale: [1, 1.1, 1] }}
            transition={{ duration: 12, repeat: Infinity, ease: 'easeInOut' }}
          />
        </div>

        <div className="relative">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <Heart size={13} className="text-rose" fill="currentColor" />
              <span className="eyebrow">Days together</span>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface-2 px-3 py-1 text-[11px] font-semibold text-ink-soft backdrop-blur-md">
              <CalendarDays size={12} />
              Since {formatMediumDate(couple.startDate)}
            </span>
          </div>

          <h3 className="mt-3 text-center font-display text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
            {couple.peterName}
            <span className="mx-1.5 font-display text-rose">&amp;</span>
            {couple.graceName}
          </h3>

          <div className="mt-1 flex items-end justify-center gap-2.5">
            <span className="font-display text-[4.25rem] font-extrabold leading-none tracking-tight text-ink tabular-nums sm:text-8xl">
              {animatedDays}
            </span>
            <div className="pb-2 text-left sm:pb-3">
              <div className="font-display text-base font-bold text-ink sm:text-lg">
                {days === 1 ? 'day' : 'days'}
              </div>
              <div className="text-xs font-medium text-ink-soft">together</div>
            </div>
          </div>

          <div className="mt-5 flex items-end justify-center gap-3 sm:gap-5">
            <PersonAvatar name={myName} photoURL={profile?.photoURL ?? null} delay={0.2} />
            <motion.div
              className="glass-strong mb-7 flex h-10 w-10 items-center justify-center rounded-full text-rose"
              animate={{ scale: [1, 1.14, 1] }}
              transition={{ duration: 2.6, repeat: Infinity, ease: 'easeInOut' }}
            >
              <Heart size={16} fill="currentColor" />
            </motion.div>
            <PersonAvatar name={partnerName} photoURL={partnerProfile?.photoURL ?? null} delay={0.28} />
          </div>

          <div className="mt-6 rounded-2xl border border-line bg-surface-2 p-4 backdrop-blur-md">
            <div className="mb-2.5 flex items-center justify-between gap-2">
              <p className="flex items-center gap-1.5 text-xs font-medium text-ink-soft">
                <Sparkles size={13} className="text-gold" />
                <span>
                  <strong className="font-display font-bold text-ink">
                    {milestone.remaining} {milestone.remaining === 1 ? 'day' : 'days'}
                  </strong>{' '}
                  until Day {milestone.next}
                </span>
              </p>
              <span className="font-display text-[11px] font-bold text-ink-faint">
                {progressPercent}%
              </span>
            </div>
            <div className="relative h-2.5 overflow-hidden rounded-full bg-track">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${Math.max(milestone.progress * 100, 2)}%` }}
                transition={{ type: 'spring', stiffness: 110, damping: 20, delay: 0.25 }}
                className="relative h-full overflow-hidden rounded-full bg-linear-to-r from-matcha via-[#e6b3a8] to-blush"
              >
                <span className="shimmer absolute inset-0 opacity-70" />
              </motion.div>
            </div>
            <div className="mt-2 flex items-center justify-between text-[11px] font-medium text-ink-faint">
              <span>{milestone.previous > 0 ? `Day ${milestone.previous}` : 'The beginning'}</span>
              <span>Day {milestone.next}</span>
            </div>
          </div>
        </div>
          </GlassCard>
        </motion.div>

        {/* --------------------------- LDR Widgets ----------------------------- */}
        <LdrWidgets
          uid={user.uid}
          myName={myName}
          partnerName={partnerName}
          myTimezone={profile?.timezone}
          partnerTimezone={partnerProfile?.timezone}
          myDevice={profile?.device}
          partnerDevice={partnerProfile?.device}
          nowMs={now}
        />

      {/* ----------------------------- 24h notes ----------------------------- */}
      <GlassCard delay={0.12}>
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-blush-soft text-rose">
              <MessageCircleHeart size={19} />
            </div>
            <div>
              <h3 className="font-display text-lg font-bold text-ink">24-hour notes</h3>
              <p className="text-xs text-ink-soft">Little whispers that fade after a day.</p>
            </div>
          </div>
          {activeNotes.length > 0 && (
            <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-line bg-surface-2 px-2.5 py-1 text-[11px] font-semibold text-ink-soft">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-rose opacity-70" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-rose" />
              </span>
              Live
            </span>
          )}
        </div>

        <form onSubmit={handleSend} className="mt-4">
          <div className="rounded-2xl border border-line bg-surface-2 p-2 transition-colors focus-within:border-matcha">
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={text}
                onChange={(event) => setText(event.target.value)}
                maxLength={280}
                placeholder={`Leave a note for ${partnerName}…`}
                aria-label="Write a 24-hour note"
                className="min-w-0 flex-1 bg-transparent px-2.5 py-2 text-[15px] text-ink outline-none placeholder:text-ink-faint"
              />
              <motion.button
                type="submit"
                disabled={!text.trim() || sending}
                whileTap={{ scale: 0.9 }}
                aria-label="Send note"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-btn text-btn-ink shadow-soft disabled:opacity-45"
              >
                {sending ? (
                  <LoaderCircle size={17} className="animate-spin" />
                ) : (
                  <Send size={16} strokeWidth={2.3} />
                )}
              </motion.button>
            </div>

            <div
              className="no-scrollbar mt-1 flex gap-2 overflow-x-auto px-1 pb-1 pt-1.5"
              role="group"
              aria-label="Add a mood"
            >
              {MOODS.map((item) => {
                const Icon = item.icon
                const selected = mood === item.id
                return (
                  <motion.button
                    key={item.id}
                    type="button"
                    whileTap={{ scale: 0.94 }}
                    aria-pressed={selected}
                    onClick={() => setMood(selected ? null : item.id)}
                    className={`flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors duration-200 ${
                      selected
                        ? 'border-blush bg-blush-soft text-rose'
                        : 'border-line bg-surface-2 text-ink-soft hover:text-ink'
                    }`}
                  >
                    <Icon size={13} strokeWidth={2.2} />
                    {item.label}
                  </motion.button>
                )
              })}
            </div>
          </div>
        </form>

        <div className="mt-4">
          {activeNotes.length === 0 ? (
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-line-strong px-4 py-7 text-center"
            >
              <div className="flex h-11 w-11 items-center justify-center rounded-full bg-blush-soft text-rose">
                <MessageCircleHeart size={20} />
              </div>
              <p className="font-display text-sm font-bold text-ink">No notes floating around yet</p>
              <p className="max-w-xs text-xs leading-relaxed text-ink-soft">
                Leave a little something — it stays for 24 hours, then melts away.
              </p>
            </motion.div>
          ) : (
            <div className="space-y-2.5">
              <AnimatePresence initial={false}>
                {activeNotes.map((note: Note) => {
                  const mine = note.authorId === user.uid
                  const moodMeta = MOODS.find((item) => item.id === note.mood)
                  const MoodIcon = moodMeta?.icon
                  return (
                    <motion.div
                      key={note.id}
                      layout
                      initial={{ opacity: 0, y: -10, scale: 0.97 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.94, transition: { duration: 0.18 } }}
                      transition={{ type: 'spring', stiffness: 380, damping: 28 }}
                      className={`flex ${mine ? 'justify-end' : 'justify-start'}`}
                    >
                      <div
                        className={`relative max-w-[90%] rounded-2xl px-3.5 py-2.5 text-sm shadow-soft sm:max-w-[80%] ${
                          mine
                            ? 'rounded-br-md bg-btn text-btn-ink'
                            : 'rounded-bl-md border border-line bg-surface-3 text-ink'
                        }`}
                      >
                        {moodMeta && MoodIcon && (
                          <span
                            className="mb-1.5 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold"
                            style={{
                              backgroundColor: 'color-mix(in srgb, currentColor 14%, transparent)',
                            }}
                          >
                            <MoodIcon size={12} strokeWidth={2.3} />
                            {moodMeta.label}
                          </span>
                        )}
                        <p className="whitespace-pre-wrap break-words leading-relaxed">{note.text}</p>
                        <div
                          className={`mt-1.5 flex items-center gap-1.5 text-[11px] ${
                            mine ? 'opacity-80' : 'text-ink-faint'
                          }`}
                        >
                          <span className="inline-flex items-center gap-1.5">
                            <span className="relative flex h-1.5 w-1.5">
                              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-blush opacity-80" />
                              <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-blush" />
                            </span>
                            Live · {hoursLeft(note.createdAt, now)}h left
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-medium">{mine ? 'You' : note.authorName}</span>
                          {mine && (
                            <button
                              type="button"
                              onClick={() => handleDeleteNote(note.id)}
                              aria-label="Delete note"
                              className="-mr-1 ml-1 rounded-full p-1 transition-opacity hover:opacity-70"
                            >
                              <Trash2 size={12} />
                            </button>
                          )}
                        </div>
                      </div>
                    </motion.div>
                  )
                })}
              </AnimatePresence>
            </div>
          )}
        </div>
      </GlassCard>

      {/* ----------------------------- Love meter ----------------------------- */}
      <motion.div
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ type: 'spring', stiffness: 230, damping: 26, delay: 0.2 }}
      >
        <LoveMeter value={couple.loveMeter} onCommit={onLoveMeterCommit} />
      </motion.div>
      </div>
    </PullToRefresh>
  )
}
