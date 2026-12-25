import type { User as FirebaseUser } from 'firebase/auth'
import { AnimatePresence, motion } from 'framer-motion'
import {
  AlertCircle,
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  CloudCheck,
  CloudOff,
  EyeOff,
  Heart,
  ImagePlus,
  LoaderCircle,
  Lock,
  LockOpen,
  Maximize2,
  RotateCcw,
  Save,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react'
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type PointerEvent as ReactPointerEvent,
  type TouchEvent as ReactTouchEvent,
} from 'react'
import { HeartBurstOverlay, useHeartBurst } from '../components/HeartBurst'
import PhotoModal from '../components/PhotoModal'
import PullToRefresh from '../components/PullToRefresh'
import { VoiceMemoPlayer, VoiceMemoRecorder } from '../components/VoiceMemoRecorder'
import { JOURNAL_QUESTIONS, STORAGE_KEYS } from '../constants'
import {
  getPartnerJournal,
  getPrivateDailySecret,
  respondToJournalAppeal,
  saveJournalVoiceMemo,
  savePartnerJournal,
  savePrivateDailySecret,
  sendJournalAppeal,
  subscribePartnerJournal,
} from '../firebase'
import { useToast } from '../hooks/useToast'
import type { PartnerJournalEntry } from '../types'
import { burstConfetti } from '../utils/confetti'
import { addDays, formatLongDate, formatMediumDate, formatShortDay, toDateKey } from '../utils/date'
import { fileToCompressedDataUrl } from '../utils/image'

interface JournalProps {
  user: FirebaseUser
  profileName: string
  partnerId: string | null
  partnerName?: string
}

interface JournalDraft {
  q1: string
  q2: string
  shareYourDay: string
  rating: number
  photo: string | null
  savedAt: number
}

function readDraft(uid: string, date: string): JournalDraft | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.draft(uid, date))
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<JournalDraft>
    return {
      q1: typeof parsed.q1 === 'string' ? parsed.q1 : '',
      q2: typeof parsed.q2 === 'string' ? parsed.q2 : '',
      shareYourDay: typeof parsed.shareYourDay === 'string' ? parsed.shareYourDay : '',
      rating: typeof parsed.rating === 'number' ? parsed.rating : 80,
      photo: typeof parsed.photo === 'string' ? parsed.photo : null,
      savedAt: typeof parsed.savedAt === 'number' ? parsed.savedAt : Date.now(),
    }
  } catch {
    return null
  }
}

function writeDraft(uid: string, date: string, draft: JournalDraft): boolean {
  try {
    localStorage.setItem(STORAGE_KEYS.draft(uid, date), JSON.stringify(draft))
    return true
  } catch {
    return false
  }
}

function removeDraft(uid: string, date: string): void {
  try {
    localStorage.removeItem(STORAGE_KEYS.draft(uid, date))
  } catch {
    // ignore storage failures
  }
}

const CARD_VARIANTS = {
  enter: (direction: number) => ({ opacity: 0, x: direction * 36 }),
  center: { opacity: 1, x: 0 },
  exit: (direction: number) => ({ opacity: 0, x: direction * -36 }),
}

/** Daily journal: 2 questions, Share Your Day, photo, voice memo, mutual unlock, and private secret note. */
export default function Journal({
  user,
  profileName,
  partnerId,
  partnerName = 'Your partner',
}: JournalProps) {
  const toast = useToast()
  const todayKey = toDateKey()

  const [selectedDate, setSelectedDate] = useState(todayKey)
  const [direction, setDirection] = useState(1)

  // Saved server state (never overwrites active typing)
  const [myEntry, setMyEntry] = useState<PartnerJournalEntry | null>(null)
  const [partnerEntry, setPartnerEntry] = useState<PartnerJournalEntry | null>(null)

  // Decoupled local editor state
  const [q1, setQ1] = useState('')
  const [q2, setQ2] = useState('')
  const [shareYourDay, setShareYourDay] = useState('')
  const [rating, setRating] = useState(85)
  const [photo, setPhoto] = useState<string | null>(null)

  // Private secret note (secrets/{date}_{uid})
  const [secretText, setSecretText] = useState('')
  const [savedSecretText, setSavedSecretText] = useState('')
  const [savingSecret, setSavingSecret] = useState(false)

  // Appeal message input
  const [appealText, setAppealText] = useState('')
  const [sendingAppeal, setSendingAppeal] = useState(false)

  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)
  const [reloadToken, setReloadToken] = useState(0)
  const [hydratedFor, setHydratedFor] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [savingVoice, setSavingVoice] = useState(false)
  const [processingPhoto, setProcessingPhoto] = useState(false)
  const [storageError, setStorageError] = useState(false)
  const [photoView, setPhotoView] = useState<{ src: string; caption: string } | null>(null)

  const fileInputRef = useRef<HTMLInputElement>(null)
  const datePickerRef = useRef<HTMLInputElement>(null)
  const chipRefs = useRef<Record<string, HTMLButtonElement | null>>({})
  const firstStripScroll = useRef(true)
  const touchStart = useRef<{ x: number; y: number; ignore: boolean } | null>(null)
  const photoWrapRef = useRef<HTMLDivElement | null>(null)
  const { particles: photoHearts, handleDoubleTapCheck } = useHeartBurst()

  /* --------------- Load chosen day once (never overwrite typing) --------------- */
  useEffect(() => {
    let cancelled = false
    setHydratedFor(null)
    setLoading(true)
    setLoadError(false)

    const localDraft = readDraft(user.uid, selectedDate)
    if (localDraft) {
      setQ1(localDraft.q1)
      setQ2(localDraft.q2)
      setShareYourDay(localDraft.shareYourDay)
      setRating(localDraft.rating)
      setPhoto(localDraft.photo)
    } else {
      setQ1('')
      setQ2('')
      setShareYourDay('')
      setRating(85)
      setPhoto(null)
    }
    setMyEntry(null)
    setSecretText('')
    setSavedSecretText('')

    ;(async () => {
      try {
        const [serverEntry, serverSecret] = await Promise.all([
          getPartnerJournal(selectedDate, user.uid),
          getPrivateDailySecret(selectedDate, user.uid),
        ])
        if (cancelled) return
        setMyEntry(serverEntry)
        if (!localDraft && serverEntry) {
          setQ1(serverEntry.q1)
          setQ2(serverEntry.q2)
          setShareYourDay(serverEntry.shareYourDay)
          setRating(serverEntry.rating)
          setPhoto(serverEntry.photo)
        }
        const secretVal = serverSecret?.content ?? ''
        setSecretText(secretVal)
        setSavedSecretText(secretVal)
      } catch {
        if (cancelled) return
        setLoadError(true)
      } finally {
        if (!cancelled) {
          setLoading(false)
          setHydratedFor(selectedDate)
        }
      }
    })()

    return () => {
      cancelled = true
    }
  }, [selectedDate, user.uid, reloadToken])

  /* ---------------- Live partner entry (does not touch my editor) ---------------- */
  useEffect(() => {
    const unsubPartner = subscribePartnerJournal(selectedDate, partnerId, setPartnerEntry)
    return () => unsubPartner()
  }, [selectedDate, partnerId])

  /* ---------------------- Keep local draft up to date ---------------------- */
  const hydrated = hydratedFor === selectedDate
  const isDirty =
    hydrated &&
    (myEntry
      ? myEntry.q1 !== q1 ||
        myEntry.q2 !== q2 ||
        myEntry.shareYourDay !== shareYourDay ||
        myEntry.rating !== rating ||
        myEntry.photo !== photo
      : q1.length > 0 || q2.length > 0 || shareYourDay.length > 0 || photo !== null)

  useEffect(() => {
    if (!hydrated) return
    if (isDirty) {
      const ok = writeDraft(user.uid, selectedDate, {
        q1,
        q2,
        shareYourDay,
        rating,
        photo,
        savedAt: Date.now(),
      })
      setStorageError(!ok)
    } else {
      removeDraft(user.uid, selectedDate)
      setStorageError(false)
    }
  }, [hydrated, isDirty, q1, q2, shareYourDay, rating, photo, selectedDate, user.uid])

  /* ------------------------------ Date navigation ------------------------------ */
  const navigate = useCallback(
    (delta: number) => {
      const next = addDays(selectedDate, delta)
      if (next > todayKey) return
      setDirection(delta)
      setSelectedDate(next)
    },
    [selectedDate, todayKey],
  )

  const stripDays = useMemo(() => {
    let start = addDays(todayKey, -6)
    let end = todayKey
    if (selectedDate < start) {
      start = addDays(selectedDate, -3)
      end = addDays(start, 6)
      if (end > todayKey) end = todayKey
    }
    const days: string[] = []
    let cursor = start
    while (cursor <= end) {
      days.push(cursor)
      cursor = addDays(cursor, 1)
    }
    return days
  }, [selectedDate, todayKey])

  useEffect(() => {
    const chip = chipRefs.current[selectedDate]
    if (!chip) return
    chip.scrollIntoView({
      behavior: firstStripScroll.current ? 'auto' : 'smooth',
      inline: 'center',
      block: 'nearest',
    })
    firstStripScroll.current = false
  }, [selectedDate, stripDays])

  /* Keyboard arrows on desktop (ignored while typing) */
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (photoView) return
      const target = event.target as HTMLElement | null
      if (target?.closest('input, textarea, select, [contenteditable="true"]')) return
      if (event.key === 'ArrowRight') navigate(1)
      if (event.key === 'ArrowLeft') navigate(-1)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [navigate, photoView])

  /* Horizontal swipe on mobile — ignored on form controls and buttons */
  const handleTouchStart = (event: ReactTouchEvent<HTMLDivElement>) => {
    const touch = event.touches[0]
    const target = event.target as HTMLElement
    touchStart.current = {
      x: touch.clientX,
      y: touch.clientY,
      ignore: Boolean(target.closest('input, textarea, button, a, select, label')),
    }
  }

  const handleTouchEnd = (event: ReactTouchEvent<HTMLDivElement>) => {
    const start = touchStart.current
    touchStart.current = null
    if (!start || start.ignore) return
    const touch = event.changedTouches[0]
    const dx = touch.clientX - start.x
    const dy = touch.clientY - start.y
    if (Math.abs(dx) < 64 || Math.abs(dx) < Math.abs(dy) * 1.4) return
    if (dx < 0) navigate(1)
    else navigate(-1)
  }

  /* --------------------------------- Actions --------------------------------- */
  const handlePhotoChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setProcessingPhoto(true)
    try {
      const dataUrl = await fileToCompressedDataUrl(file)
      setPhoto(dataUrl)
    } catch (caught) {
      toast.show(caught instanceof Error ? caught.message : 'Couldn’t add that photo.', 'error')
    } finally {
      setProcessingPhoto(false)
    }
  }

  const handleDiscard = () => {
    if (myEntry) {
      setQ1(myEntry.q1)
      setQ2(myEntry.q2)
      setShareYourDay(myEntry.shareYourDay)
      setRating(myEntry.rating)
      setPhoto(myEntry.photo)
    } else {
      setQ1('')
      setQ2('')
      setShareYourDay('')
      setRating(85)
      setPhoto(null)
    }
  }

  const handleSave = async () => {
    const cleanQ1 = q1.trim()
    const cleanQ2 = q2.trim()
    const cleanShare = shareYourDay.trim()
    if (!cleanQ1 && !cleanQ2 && !cleanShare && !photo) {
      toast.show('Answer a question, share your day, or add a photo first.', 'info')
      return
    }
    if (saving) return
    setSaving(true)
    try {
      const isNew = !myEntry
      const saved = await savePartnerJournal({
        date: selectedDate,
        uid: user.uid,
        authorName: profileName,
        q1: cleanQ1,
        q2: cleanQ2,
        shareYourDay: cleanShare,
        rating,
        photo,
        isNew,
      })
      setQ1(cleanQ1)
      setQ2(cleanQ2)
      setShareYourDay(cleanShare)
      setMyEntry((previous) => ({
        ...saved,
        voiceMemo: previous?.voiceMemo ?? null,
        durationSec: previous?.durationSec,
        appeal: previous?.appeal ?? null,
        createdAt: previous?.createdAt ?? saved.createdAt,
      }))
      removeDraft(user.uid, selectedDate)
      setStorageError(false)
      toast.show(isNew ? 'Journal page saved!' : 'Journal page updated', 'success')
      burstConfetti({ y: window.innerHeight * 0.34, count: 54, spread: 9 })
    } catch (caught) {
      const tooLarge = caught instanceof Error && /too large|size|long/i.test(caught.message)
      toast.show(
        tooLarge
          ? 'That entry is too large for Firestore. Try a smaller photo.'
          : 'Couldn’t save your entry. Check your connection and try again.',
        'error',
      )
    } finally {
      setSaving(false)
    }
  }

  const handleSaveVoiceMemo = async (dataUrl: string, durationSec: number) => {
    setSavingVoice(true)
    try {
      await saveJournalVoiceMemo({
        date: selectedDate,
        uid: user.uid,
        authorName: profileName,
        voiceMemo: dataUrl,
        durationSec,
      })
      setMyEntry((prev) =>
        prev
          ? { ...prev, voiceMemo: dataUrl, durationSec }
          : {
              date: selectedDate,
              uid: user.uid,
              authorName: profileName,
              q1: '',
              q2: '',
              shareYourDay: '',
              rating,
              photo: null,
              voiceMemo: dataUrl,
              durationSec,
            },
      )
      toast.show('Voice memo saved', 'success')
    } catch {
      toast.show('Couldn’t save your voice memo. Try again.', 'error')
    } finally {
      setSavingVoice(false)
    }
  }

  const handleDeleteVoiceMemo = async () => {
    try {
      await saveJournalVoiceMemo({
        date: selectedDate,
        uid: user.uid,
        authorName: profileName,
        voiceMemo: null,
      })
      setMyEntry((prev) => (prev ? { ...prev, voiceMemo: null, durationSec: 0 } : null))
      toast.show('Voice memo removed', 'info')
    } catch {
      toast.show('Couldn’t remove voice memo right now.', 'error')
    }
  }

  const handleSaveSecret = async () => {
    if (savingSecret) return
    const clean = secretText.trim()
    setSavingSecret(true)
    try {
      await savePrivateDailySecret(selectedDate, user.uid, clean)
      setSecretText(clean)
      setSavedSecretText(clean)
      toast.show('Private note locked away', 'success')
    } catch {
      toast.show('Couldn’t save your private note right now.', 'error')
    } finally {
      setSavingSecret(false)
    }
  }

  const handleSendAppeal = async () => {
    if (!partnerId || !appealText.trim() || sendingAppeal) return
    setSendingAppeal(true)
    try {
      await sendJournalAppeal(
        selectedDate,
        partnerId,
        { uid: user.uid, name: profileName },
        appealText.trim().slice(0, 300),
      )
      setAppealText('')
      toast.show(`Appeal sent to ${partnerName}`, 'heart')
    } catch {
      toast.show('Couldn’t send appeal right now.', 'error')
    } finally {
      setSendingAppeal(false)
    }
  }

  const handleRespondAppeal = async (accept: boolean) => {
    try {
      await respondToJournalAppeal(selectedDate, user.uid, accept)
      setMyEntry((prev) =>
        prev?.appeal
          ? { ...prev, appeal: { ...prev.appeal, status: accept ? 'accepted' : 'declined' } }
          : prev,
      )
      toast.show(accept ? 'Unlocked for your partner ♥' : 'Appeal declined', 'info')
    } catch {
      toast.show('Couldn’t update appeal right now.', 'error')
    }
  }

  const handleRefresh = async () => {
    setReloadToken((token) => token + 1)
    await new Promise((resolve) => window.setTimeout(resolve, 260))
  }

  const openPhoto = useCallback((src: string, caption: string) => {
    setPhotoView({ src, caption })
  }, [])
  const closePhoto = useCallback(() => setPhotoView(null), [])

  const nothingToSave = !q1.trim() && !q2.trim() && !shareYourDay.trim() && !photo
  const upToDate = Boolean(myEntry) && !isDirty
  const saveDisabled = saving || loading || loadError || nothingToSave || upToDate

  // Strict Mutual Unlock Rule:
  // Partner's notes are visible ONLY if I have saved my own entry for this day,
  // AND (if partner's rating <= 50, their appeal is accepted).
  const iSavedToday = Boolean(myEntry)
  const partnerNeedsAppeal =
    Boolean(partnerEntry) &&
    (partnerEntry?.rating ?? 80) <= 50 &&
    partnerEntry?.appeal?.status !== 'accepted'
  const partnerUnlocked = iSavedToday && Boolean(partnerEntry) && !partnerNeedsAppeal

  return (
    <PullToRefresh onRefresh={handleRefresh}>
      <div className="space-y-5">
        <motion.header
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
          className="px-1"
        >
          <p className="eyebrow">Daily journal</p>
          <h2 className="mt-1 font-display text-2xl font-extrabold text-ink sm:text-3xl">
            Our little story
          </h2>
          <p className="mt-1 max-w-md text-sm text-ink-soft">
            Write your page to unlock {partnerName}’s notes for the day.
          </p>
        </motion.header>

        {/* ------------------- Minimalist Date Strip + Picker ------------------- */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => navigate(-1)}
            aria-label="Previous day"
            className="icon-btn glass-soft h-9 w-9 shrink-0 border border-line"
          >
            <ChevronLeft size={16} />
          </button>

          <div className="no-scrollbar flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto py-0.5">
            {stripDays.map((day) => {
              const selected = day === selectedDate
              const isToday = day === todayKey
              const parts = formatShortDay(day)
              return (
                <motion.button
                  key={day}
                  ref={(node) => {
                    chipRefs.current[day] = node
                  }}
                  type="button"
                  whileTap={{ scale: 0.94 }}
                  onClick={() => {
                    if (day === selectedDate) return
                    setDirection(day > selectedDate ? 1 : -1)
                    setSelectedDate(day)
                  }}
                  aria-label={formatLongDate(day)}
                  aria-pressed={selected}
                  className={`relative flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
                    selected
                      ? 'border-transparent bg-btn text-btn-ink shadow-soft'
                      : 'border-line bg-surface-2 text-ink-soft hover:text-ink'
                  }`}
                >
                  <span className="opacity-75">{parts.weekday}</span>
                  <span className="font-display font-bold">{parts.day}</span>
                  {isToday && (
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        selected ? 'bg-btn-ink' : 'bg-rose'
                      }`}
                    />
                  )}
                </motion.button>
              )
            })}
          </div>

          <button
            type="button"
            onClick={() => navigate(1)}
            disabled={selectedDate >= todayKey}
            aria-label="Next day"
            className="icon-btn glass-soft h-9 w-9 shrink-0 border border-line disabled:opacity-35"
          >
            <ChevronRight size={16} />
          </button>

          <div className="relative shrink-0">
            <button
              type="button"
              onClick={() => {
                const el = datePickerRef.current
                if (!el) return
                if ('showPicker' in el && typeof el.showPicker === 'function') {
                  el.showPicker()
                } else {
                  el.click()
                }
              }}
              aria-label="Pick a specific date"
              className="icon-btn glass-soft h-9 w-9 border border-line text-ink-soft hover:text-ink"
            >
              <Calendar size={16} />
            </button>
            <input
              ref={datePickerRef}
              type="date"
              max={todayKey}
              value={selectedDate}
              onChange={(e) => {
                const val = e.target.value
                if (!val || val > todayKey) return
                setDirection(val > selectedDate ? 1 : -1)
                setSelectedDate(val)
              }}
              aria-hidden="true"
              tabIndex={-1}
              className="pointer-events-none absolute inset-0 h-full w-full opacity-0"
            />
          </div>
        </div>

        {/* ------------------------- Main Journal Card ------------------------- */}
        <div
          className="touch-pan-y"
          style={{ touchAction: 'pan-y' }}
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
        >
          <AnimatePresence mode="wait" custom={direction} initial={false}>
            <motion.div
              key={selectedDate}
              custom={direction}
              variants={CARD_VARIANTS}
              initial="enter"
              animate="center"
              exit="exit"
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            >
              <div className="glass rounded-[28px] p-4 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate font-display text-lg font-extrabold text-ink">
                      {formatLongDate(selectedDate)}
                    </p>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-faint">
                      {selectedDate === todayKey ? 'Today’s page' : formatMediumDate(selectedDate)}
                    </p>
                  </div>

                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full border border-line bg-surface-2 px-2.5 py-1 text-[11px] font-medium ${
                      storageError || isDirty ? 'text-rose' : 'text-ink-faint'
                    }`}
                  >
                    {storageError ? (
                      <>
                        <CloudOff size={12} />
                        Draft error
                      </>
                    ) : isDirty ? (
                      <>
                        <Save size={11} />
                        Draft saved
                      </>
                    ) : myEntry ? (
                      <>
                        <CloudCheck size={12} className="text-matcha" />
                        Saved
                      </>
                    ) : (
                      <>
                        <Sparkles size={12} className="text-amber" />
                        Fresh page
                      </>
                    )}
                  </span>
                </div>

                {loadError ? (
                  <div className="mt-4 flex flex-col items-center gap-3 rounded-2xl border border-rose/30 bg-blush-soft px-4 py-8 text-center">
                    <AlertCircle size={22} className="text-rose" />
                    <p className="font-display text-sm font-bold text-ink">
                      We couldn’t open this page
                    </p>
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.96 }}
                      onClick={() => setReloadToken((token) => token + 1)}
                      className="btn-ghost px-4 py-2 text-xs"
                    >
                      <RotateCcw size={14} />
                      Try again
                    </motion.button>
                  </div>
                ) : (
                  <div className="mt-4 space-y-4">
                    {/* Question 1 */}
                    <label className="block">
                      <span className="mb-1.5 block font-display text-xs font-bold text-ink">
                        1. {JOURNAL_QUESTIONS.q1}
                      </span>
                      <textarea
                        value={q1}
                        onChange={(e) => setQ1(e.target.value)}
                        disabled={loading}
                        rows={3}
                        maxLength={2500}
                        placeholder="A small gesture, a kind word, a call…"
                        className="field min-h-[86px] resize-y leading-relaxed disabled:opacity-60"
                      />
                    </label>

                    {/* Question 2 */}
                    <label className="block">
                      <span className="mb-1.5 block font-display text-xs font-bold text-ink">
                        2. {JOURNAL_QUESTIONS.q2}
                      </span>
                      <textarea
                        value={q2}
                        onChange={(e) => setQ2(e.target.value)}
                        disabled={loading}
                        rows={3}
                        maxLength={2500}
                        placeholder="How you showed up with love today…"
                        className="field min-h-[86px] resize-y leading-relaxed disabled:opacity-60"
                      />
                    </label>

                    {/* Share Your Day */}
                    <label className="block">
                      <span className="mb-1.5 block font-display text-xs font-bold text-ink">
                        3. {JOURNAL_QUESTIONS.shareYourDay}
                      </span>
                      <textarea
                        value={shareYourDay}
                        onChange={(e) => setShareYourDay(e.target.value)}
                        disabled={loading}
                        rows={4}
                        maxLength={4000}
                        placeholder="How did your day go? Little wins, tired moments, anything on your mind…"
                        className="field min-h-[108px] resize-y leading-relaxed disabled:opacity-60"
                      />
                    </label>

                    {/* Love Rating for Today */}
                    <div className="rounded-2xl border border-line bg-surface-2 px-3.5 py-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="flex items-center gap-1.5 font-display text-xs font-bold text-ink">
                          <Heart size={13} className="text-rose" fill="currentColor" />
                          Today’s love rating
                        </span>
                        <span className="font-display text-sm font-extrabold tabular-nums text-rose">
                          {rating}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        value={rating}
                        onChange={(e) => setRating(Number(e.target.value))}
                        aria-label="Today's love rating"
                        className="mt-2 w-full accent-[var(--blush)]"
                      />
                      {rating <= 50 && (
                        <p className="mt-1 text-[11px] text-ink-faint">
                          Ratings at or below 50% stay sealed until your partner appeals.
                        </p>
                      )}
                    </div>

                    {/* Photo Upload */}
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={handlePhotoChange}
                    />

                    {photo ? (
                      <div
                        ref={photoWrapRef}
                        onPointerDown={(e: ReactPointerEvent<HTMLDivElement>) => {
                          const target = e.target as HTMLElement
                          if (target.closest('[data-photo-action]')) return
                          handleDoubleTapCheck(e.clientX, e.clientY, photoWrapRef.current)
                        }}
                        className="relative overflow-hidden rounded-2xl border border-line bg-surface-2 select-none"
                      >
                        <HeartBurstOverlay particles={photoHearts} />
                        <button
                          type="button"
                          onClick={() =>
                            openPhoto(photo, `${formatLongDate(selectedDate)} · ${profileName}`)
                          }
                          aria-label="View journal photo full screen"
                          className="group block w-full"
                        >
                          <img
                            src={photo}
                            alt={`Journal for ${formatLongDate(selectedDate)}`}
                            className="h-52 w-full object-cover transition-transform duration-500 group-hover:scale-[1.02] sm:h-64"
                          />
                          <span className="glass-strong pointer-events-none absolute bottom-2.5 left-2.5 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold text-ink">
                            <Maximize2 size={12} />
                            Tap to view · Double-tap ♥
                          </span>
                        </button>
                        <motion.button
                          type="button"
                          data-photo-action="true"
                          whileTap={{ scale: 0.88 }}
                          onClick={() => setPhoto(null)}
                          aria-label="Remove photo"
                          className="glass-strong absolute right-2.5 top-2.5 flex h-9 w-9 items-center justify-center rounded-full text-ink"
                        >
                          <Trash2 size={15} />
                        </motion.button>
                        <motion.button
                          type="button"
                          data-photo-action="true"
                          whileTap={{ scale: 0.94 }}
                          onClick={() => fileInputRef.current?.click()}
                          disabled={processingPhoto}
                          className="glass-strong absolute bottom-2.5 right-2.5 inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-semibold text-ink disabled:opacity-60"
                        >
                          {processingPhoto ? (
                            <LoaderCircle size={12} className="animate-spin" />
                          ) : (
                            <ImagePlus size={12} />
                          )}
                          Replace
                        </motion.button>
                      </div>
                    ) : (
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.97 }}
                        onClick={() => fileInputRef.current?.click()}
                        disabled={processingPhoto || loading}
                        className="flex w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-line-strong bg-surface-2 px-4 py-3.5 text-sm font-medium text-ink-soft transition-colors hover:border-matcha hover:text-ink disabled:opacity-50"
                      >
                        {processingPhoto ? (
                          <>
                            <LoaderCircle size={17} className="animate-spin" />
                            Compressing photo…
                          </>
                        ) : (
                          <>
                            <ImagePlus size={17} />
                            Add a photo to today
                          </>
                        )}
                      </motion.button>
                    )}

                    {/* Voice memo of the day */}
                    <VoiceMemoRecorder
                      disabled={loading || loadError}
                      saving={savingVoice}
                      onSave={handleSaveVoiceMemo}
                      onError={(msg) => toast.show(msg, 'error')}
                    />

                    {myEntry?.voiceMemo && (
                      <VoiceMemoPlayer
                        memo={{
                          voiceMemo: myEntry.voiceMemo,
                          authorName: profileName,
                          durationSec: myEntry.durationSec,
                        }}
                        isMine
                        onDelete={handleDeleteVoiceMemo}
                      />
                    )}

                    {/* Incoming appeal on my low-rated day */}
                    {myEntry?.appeal?.status === 'pending' && (
                      <div className="rounded-2xl border border-blush/40 bg-blush-soft p-3.5">
                        <p className="font-display text-xs font-bold text-ink">
                          {myEntry.appeal.fromName} sent an appeal to unlock today
                        </p>
                        <p className="mt-1 text-xs italic text-ink-soft">
                          “{myEntry.appeal.message}”
                        </p>
                        <div className="mt-2.5 flex gap-2">
                          <button
                            type="button"
                            onClick={() => handleRespondAppeal(true)}
                            className="btn-primary flex-1 py-2 text-xs"
                          >
                            <LockOpen size={13} />
                            Accept &amp; unlock
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRespondAppeal(false)}
                            className="btn-ghost px-3 py-2 text-xs"
                          >
                            Not yet
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Save / Discard */}
                    <div className="flex items-center gap-2 pt-1">
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.96 }}
                        onClick={handleSave}
                        disabled={saveDisabled}
                        className="btn-primary flex-1 py-3.5 text-[15px]"
                      >
                        {saving ? (
                          <>
                            <LoaderCircle size={17} className="animate-spin" />
                            Saving…
                          </>
                        ) : upToDate ? (
                          <>
                            <Check size={17} strokeWidth={2.6} />
                            Saved
                          </>
                        ) : myEntry ? (
                          <>
                            <Save size={16} />
                            Save changes
                          </>
                        ) : (
                          <>
                            <Save size={16} />
                            Save &amp; unlock partner
                          </>
                        )}
                      </motion.button>

                      <AnimatePresence initial={false}>
                        {isDirty && (
                          <motion.button
                            key="discard"
                            type="button"
                            initial={{ opacity: 0, width: 0 }}
                            animate={{ opacity: 1, width: 'auto' }}
                            exit={{ opacity: 0, width: 0 }}
                            transition={{ duration: 0.2 }}
                            whileTap={{ scale: 0.96 }}
                            onClick={handleDiscard}
                            className="btn-ghost h-[3.15rem] shrink-0 overflow-hidden px-3.5"
                          >
                            <RotateCcw size={15} />
                            <span className="hidden sm:inline">Discard</span>
                          </motion.button>
                        )}
                      </AnimatePresence>
                    </div>
                  </div>
                )}
              </div>
            </motion.div>
          </AnimatePresence>
        </div>

        {/* -------------------- Partner's Page (Mutual Unlock) -------------------- */}
        <div className="glass rounded-[28px] p-4 sm:p-6">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              {partnerUnlocked ? (
                <LockOpen size={16} className="text-matcha" />
              ) : (
                <Lock size={16} className="text-rose" />
              )}
              <h3 className="font-display text-base font-extrabold text-ink">
                {partnerName}’s page
              </h3>
            </div>
            {partnerEntry && (
              <span className="rounded-full border border-line bg-surface-2 px-2.5 py-0.5 font-display text-[11px] font-bold text-ink-soft">
                {partnerUnlocked ? `${partnerEntry.rating}% love` : 'Locked'}
              </span>
            )}
          </div>

          {!partnerEntry ? (
            <p className="mt-3 text-xs text-ink-soft">
              {partnerName} hasn’t written a page for {formatMediumDate(selectedDate)} yet.
            </p>
          ) : !iSavedToday ? (
            <div className="mt-3 flex flex-col items-center gap-2 rounded-2xl border border-dashed border-line-strong bg-surface-2 px-4 py-6 text-center">
              <Lock size={20} className="text-rose" />
              <p className="font-display text-sm font-bold text-ink">
                Mutual unlock rule
              </p>
              <p className="max-w-xs text-xs leading-relaxed text-ink-soft">
                Save your own journal entry for {formatMediumDate(selectedDate)} first to reveal{' '}
                {partnerName}’s answers, photo, and voice memo.
              </p>
            </div>
          ) : partnerNeedsAppeal ? (
            <div className="mt-3 rounded-2xl border border-rose/30 bg-blush-soft p-4">
              <p className="font-display text-sm font-bold text-ink">
                {partnerName}’s day felt a little heavy ({partnerEntry.rating}%)
              </p>
              {partnerEntry.appeal?.status === 'pending' ? (
                <p className="mt-1.5 text-xs text-ink-soft">
                  Appeal sent: “{partnerEntry.appeal.message}” — waiting for {partnerName} to
                  accept.
                </p>
              ) : (
                <>
                  <p className="mt-1 text-xs text-ink-soft">
                    Send a gentle appeal message to unlock and read their page.
                  </p>
                  <div className="mt-3 flex gap-2">
                    <input
                      type="text"
                      value={appealText}
                      onChange={(e) => setAppealText(e.target.value)}
                      maxLength={300}
                      placeholder="I’m here for you, can I read your day?"
                      className="field min-w-0 flex-1 py-2 text-sm"
                    />
                    <button
                      type="button"
                      disabled={!appealText.trim() || sendingAppeal}
                      onClick={handleSendAppeal}
                      className="btn-primary shrink-0 px-3.5 py-2 text-xs"
                    >
                      <Send size={13} />
                      Appeal
                    </button>
                  </div>
                </>
              )}
            </div>
          ) : (
            <div className="mt-4 space-y-3 text-sm">
              {partnerEntry.q1 && (
                <div className="rounded-2xl border border-line bg-surface-2 p-3.5">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-ink-faint">
                    {JOURNAL_QUESTIONS.q1}
                  </p>
                  <p className="mt-1 whitespace-pre-wrap break-words text-ink">{partnerEntry.q1}</p>
                </div>
              )}
              {partnerEntry.q2 && (
                <div className="rounded-2xl border border-line bg-surface-2 p-3.5">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-ink-faint">
                    {JOURNAL_QUESTIONS.q2}
                  </p>
                  <p className="mt-1 whitespace-pre-wrap break-words text-ink">{partnerEntry.q2}</p>
                </div>
              )}
              {partnerEntry.shareYourDay && (
                <div className="rounded-2xl border border-line bg-surface-2 p-3.5">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-ink-faint">
                    {JOURNAL_QUESTIONS.shareYourDay}
                  </p>
                  <p className="mt-1 whitespace-pre-wrap break-words text-ink">
                    {partnerEntry.shareYourDay}
                  </p>
                </div>
              )}
              {partnerEntry.photo && (
                <button
                  type="button"
                  onClick={() =>
                    openPhoto(
                      partnerEntry.photo!,
                      `${formatLongDate(selectedDate)} · ${partnerName}`,
                    )
                  }
                  className="block w-full overflow-hidden rounded-2xl border border-line"
                >
                  <img
                    src={partnerEntry.photo}
                    alt={`${partnerName}'s journal`}
                    className="h-52 w-full object-cover sm:h-64"
                  />
                </button>
              )}
              {partnerEntry.voiceMemo && (
                <VoiceMemoPlayer
                  memo={{
                    voiceMemo: partnerEntry.voiceMemo,
                    authorName: partnerName,
                    durationSec: partnerEntry.durationSec,
                  }}
                  isMine={false}
                />
              )}
            </div>
          )}
        </div>

        {/* -------------------- Private Secret Note (Author Only) -------------------- */}
        <div className="glass rounded-[28px] p-4 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-lavender-soft text-lavender">
                <EyeOff size={16} />
              </div>
              <div>
                <h3 className="font-display text-base font-extrabold text-ink">
                  Private secret note
                </h3>
              </div>
            </div>
            <span className="inline-flex items-center gap-1 rounded-full border border-lavender/30 bg-lavender-soft px-2.5 py-1 text-[10px] font-bold text-lavender">
              <ShieldCheck size={11} />
              Only you can see this. Your partner never can.
            </span>
          </div>

          <textarea
            value={secretText}
            onChange={(e) => setSecretText(e.target.value)}
            disabled={loading}
            rows={3}
            maxLength={4000}
            placeholder="A completely private thought for yourself…"
            className="field mt-3 min-h-[88px] resize-y leading-relaxed"
          />

          <div className="mt-2.5 flex justify-end">
            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              disabled={savingSecret || secretText.trim() === savedSecretText}
              onClick={handleSaveSecret}
              className="btn-ghost px-4 py-2 text-xs"
            >
              {savingSecret ? (
                <LoaderCircle size={13} className="animate-spin" />
              ) : (
                <Lock size={13} />
              )}
              {secretText.trim() === savedSecretText ? 'Locked & saved' : 'Save private note'}
            </motion.button>
          </div>
        </div>

        <PhotoModal
          src={photoView?.src ?? null}
          alt="Journal photo"
          caption={photoView?.caption}
          onClose={closePhoto}
        />
      </div>
    </PullToRefresh>
  )
}
