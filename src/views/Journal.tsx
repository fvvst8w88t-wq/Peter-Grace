import type { User as FirebaseUser } from 'firebase/auth'
import { AnimatePresence, motion } from 'framer-motion'
import {
  AlertCircle,
  ArrowLeftRight,
  Check,
  ChevronLeft,
  ChevronRight,
  CloudCheck,
  CloudOff,
  ImagePlus,
  LoaderCircle,
  Maximize2,
  RotateCcw,
  Save,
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
import { STORAGE_KEYS } from '../constants'
import {
  getJournal,
  saveJournal,
  saveJournalVoiceMemo,
  subscribeJournalVoiceMemo,
  type JournalInput,
} from '../firebase'
import { useToast } from '../hooks/useToast'
import type { JournalEntry, JournalVoiceMemo } from '../types'
import { burstConfetti } from '../utils/confetti'
import { addDays, formatLongDate, formatMediumDate, formatShortDay, toDateKey } from '../utils/date'
import { fileToCompressedDataUrl } from '../utils/image'

interface JournalProps {
  user: FirebaseUser
  profileName: string
  partnerId: string | null
}

interface JournalDraft {
  content: string
  photo: string | null
  savedAt: number
}

function readDraft(uid: string, date: string): JournalDraft | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.draft(uid, date))
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<JournalDraft>
    if (typeof parsed.content !== 'string') return null
    return {
      content: parsed.content,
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
  enter: (direction: number) => ({ opacity: 0, x: direction * 42 }),
  center: { opacity: 1, x: 0 },
  exit: (direction: number) => ({ opacity: 0, x: direction * -42 }),
}

/** Daily journal: 14-day strip, swipe between dates, local drafts, compressed photos, voice memos. */
export default function Journal({ user, profileName, partnerId }: JournalProps) {
  const toast = useToast()
  const todayKey = toDateKey()

  const [selectedDate, setSelectedDate] = useState(todayKey)
  const [direction, setDirection] = useState(1)
  const [entry, setEntry] = useState<JournalEntry | null>(null)
  const [content, setContent] = useState('')
  const [photo, setPhoto] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)
  const [reloadToken, setReloadToken] = useState(0)
  const [hydratedFor, setHydratedFor] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [processingPhoto, setProcessingPhoto] = useState(false)
  const [storageError, setStorageError] = useState(false)
  const [photoView, setPhotoView] = useState<{ src: string; caption: string } | null>(null)
  const [myVoiceMemo, setMyVoiceMemo] = useState<JournalVoiceMemo | null>(null)
  const [partnerVoiceMemo, setPartnerVoiceMemo] = useState<JournalVoiceMemo | null>(null)
  const [savingVoice, setSavingVoice] = useState(false)

  const fileInputRef = useRef<HTMLInputElement>(null)
  const chipRefs = useRef<Record<string, HTMLButtonElement | null>>({})
  const firstStripScroll = useRef(true)
  const touchStart = useRef<{ x: number; y: number; ignore: boolean } | null>(null)
  const photoWrapRef = useRef<HTMLDivElement | null>(null)
  const { particles: photoHearts, handleDoubleTapCheck } = useHeartBurst()

  /* --------------------------- Load the chosen day --------------------------- */
  useEffect(() => {
    let cancelled = false
    setHydratedFor(null)
    setLoading(true)
    setLoadError(false)

    const localDraft = readDraft(user.uid, selectedDate)
    if (localDraft) {
      setContent(localDraft.content)
      setPhoto(localDraft.photo)
    } else {
      setContent('')
      setPhoto(null)
    }
    setEntry(null)

    ;(async () => {
      try {
        const serverEntry = await getJournal(selectedDate)
        if (cancelled) return
        setEntry(serverEntry)
        if (!localDraft) {
          setContent(serverEntry?.content ?? '')
          setPhoto(serverEntry?.photo ?? null)
        }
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

  /* ----------------------- Subscribe to voice memos ------------------------- */
  useEffect(() => {
    const unsubMine = subscribeJournalVoiceMemo(selectedDate, user.uid, setMyVoiceMemo)
    const unsubPartner = subscribeJournalVoiceMemo(selectedDate, partnerId, setPartnerVoiceMemo)
    return () => {
      unsubMine()
      unsubPartner()
    }
  }, [selectedDate, user.uid, partnerId])

  /* --------------------- Keep an on-device draft up to date --------------------- */
  const hydrated = hydratedFor === selectedDate
  const isDirty =
    hydrated && (entry ? entry.content !== content || entry.photo !== photo : content.length > 0 || photo !== null)

  useEffect(() => {
    if (!hydrated) return
    if (isDirty) {
      const ok = writeDraft(user.uid, selectedDate, { content, photo, savedAt: Date.now() })
      setStorageError(!ok)
    } else {
      removeDraft(user.uid, selectedDate)
      setStorageError(false)
    }
  }, [hydrated, isDirty, content, photo, selectedDate, user.uid])

  /* ------------------------------ Date navigation ------------------------------ */
  function navigate(delta: number) {
    const next = addDays(selectedDate, delta)
    if (next > todayKey) return
    setDirection(delta)
    setSelectedDate(next)
  }

  const stripDays = useMemo(() => {
    let start = addDays(todayKey, -13)
    let end = todayKey
    if (selectedDate < start) {
      start = addDays(selectedDate, -6)
      end = addDays(start, 13)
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
  }, [selectedDate, photoView])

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
    if (entry) {
      setContent(entry.content)
      setPhoto(entry.photo)
    } else {
      setContent('')
      setPhoto(null)
    }
  }

  const handleSave = async () => {
    const clean = content.trim()
    if (!clean && !photo) {
      toast.show('Write something or add a photo first.', 'info')
      return
    }
    if (saving) return
    setSaving(true)
    try {
      const isNew = !entry
      const payload: JournalInput = {
        content: clean,
        photo,
        authorId: user.uid,
        authorName: profileName,
      }
      const saved = await saveJournal(selectedDate, payload, isNew)
      setContent(clean)
      setEntry((previous) => ({
        ...saved,
        createdAt: previous?.createdAt ?? saved.createdAt,
      }))
      removeDraft(user.uid, selectedDate)
      setStorageError(false)
      toast.show(isNew ? 'Journal entry saved' : 'Journal entry updated', 'success')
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
      toast.show('Voice memo removed', 'info')
    } catch {
      toast.show('Couldn’t remove voice memo right now.', 'error')
    }
  }

  const handleRefresh = async () => {
    setReloadToken((token) => token + 1)
    await new Promise((resolve) => window.setTimeout(resolve, 260))
  }

  const openPhoto = useCallback(
    (src: string, caption: string) => {
      setPhotoView({ src, caption })
    },
    [],
  )
  const closePhoto = useCallback(() => setPhotoView(null), [])

  const nothingToSave = content.trim().length === 0 && !photo
  const upToDate = Boolean(entry) && !isDirty
  const saveDisabled = saving || loading || loadError || nothingToSave || upToDate
  const editorAuthor = entry
    ? entry.authorId === user.uid || entry.authorName === profileName
      ? 'you'
      : entry.authorName
    : null

  return (
    <PullToRefresh onRefresh={handleRefresh}>
      <div>
      <motion.header
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
        className="mb-5 px-1"
      >
        <p className="eyebrow">Daily journal</p>
        <h2 className="mt-1 font-display text-2xl font-extrabold text-ink sm:text-3xl">
          Our little story
        </h2>
        <p className="mt-1 max-w-md text-sm text-ink-soft">
          One page a day, written side by side. Drafts are kept safe on this device.
        </p>
      </motion.header>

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
            transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="glass rounded-[28px] p-4 sm:p-6">
              {/* Date header */}
              <div className="flex items-center justify-between gap-2">
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.92 }}
                  onClick={() => navigate(-1)}
                  aria-label="Previous day"
                  className="icon-btn glass-soft h-10 w-10 border border-line"
                >
                  <ChevronLeft size={19} />
                </motion.button>
                <div className="min-w-0 text-center">
                  <p className="truncate font-display text-lg font-bold text-ink sm:text-xl">
                    {formatLongDate(selectedDate)}
                  </p>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-faint">
                    {selectedDate === todayKey ? 'Today' : formatMediumDate(selectedDate)}
                  </p>
                </div>
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.92 }}
                  onClick={() => navigate(1)}
                  disabled={selectedDate >= todayKey}
                  aria-label="Next day"
                  className="icon-btn glass-soft h-10 w-10 border border-line disabled:opacity-35"
                >
                  <ChevronRight size={19} />
                </motion.button>
              </div>

              {/* 14-day strip */}
              <div className="no-scrollbar -mx-1 mt-4 flex gap-2 overflow-x-auto px-1 pb-1">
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
                      whileTap={{ scale: 0.93 }}
                      onClick={() => {
                        if (day === selectedDate) return
                        setDirection(day > selectedDate ? 1 : -1)
                        setSelectedDate(day)
                      }}
                      aria-label={formatLongDate(day)}
                      aria-pressed={selected}
                      className={`relative flex h-[4.5rem] w-[3.4rem] shrink-0 flex-col items-center justify-center gap-0.5 rounded-2xl border transition-colors duration-300 ${
                        selected
                          ? 'border-transparent bg-btn text-btn-ink shadow-soft'
                          : 'border-line bg-surface-2 text-ink-soft hover:text-ink'
                      }`}
                    >
                      <span className="text-[10px] font-semibold uppercase tracking-wider opacity-75">
                        {parts.weekday}
                      </span>
                      <span className="font-display text-lg font-bold leading-none">{parts.day}</span>
                      <span className="text-[10px] font-medium opacity-70">{parts.month}</span>
                      {isToday && (
                        <span
                          className={`absolute bottom-1.5 h-1 w-1 rounded-full ${
                            selected ? 'bg-btn-ink' : 'bg-rose'
                          }`}
                        />
                      )}
                    </motion.button>
                  )
                })}
              </div>

              <p className="mt-1.5 flex items-center justify-end gap-1.5 text-[11px] font-medium text-ink-faint sm:hidden">
                <ArrowLeftRight size={12} />
                Swipe the card to travel between days
              </p>

              {/* Load error */}
              {loadError ? (
                <div className="mt-4 flex flex-col items-center gap-3 rounded-2xl border border-rose/30 bg-blush-soft px-4 py-8 text-center">
                  <AlertCircle size={22} className="text-rose" />
                  <p className="font-display text-sm font-bold text-ink">We couldn’t open this page</p>
                  <p className="-mt-1 text-xs text-ink-soft">
                    Your draft is still safe on this device. Check your connection and try again.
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
                <>
                  {/* Entry status */}
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 px-0.5 text-[11px] font-medium">
                    <span className="text-ink-faint">
                      {editorAuthor ? `Last edited by ${editorAuthor}` : 'A fresh page, just for today'}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1.5 ${
                        storageError || isDirty ? 'text-rose' : 'text-ink-faint'
                      }`}
                    >
                      {storageError ? (
                        <>
                          <CloudOff size={13} />
                          Draft couldn’t be saved on this device
                        </>
                      ) : isDirty ? (
                        <>
                          <Save size={12} />
                          Draft saved on this device
                        </>
                      ) : entry ? (
                        <>
                          <CloudCheck size={13} />
                          Saved to your journal
                        </>
                      ) : (
                        <>
                          <CloudCheck size={13} />
                          Nothing written yet
                        </>
                      )}
                    </span>
                  </div>

                  {/* Writing area */}
                  <textarea
                    value={content}
                    onChange={(event) => setContent(event.target.value)}
                    disabled={loading}
                    rows={7}
                    maxLength={8000}
                    placeholder="How was today? Write down the little things — a call, a laugh, a quiet moment…"
                    aria-label="Journal entry"
                    className="field mt-2.5 min-h-[190px] resize-y text-[15px] leading-relaxed disabled:opacity-60"
                  />

                  {/* Photo */}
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
                      className="relative mt-3 overflow-hidden rounded-2xl border border-line bg-surface-2"
                    >
                      <HeartBurstOverlay particles={photoHearts} />
                      <button
                        type="button"
                        onClick={() =>
                          openPhoto(
                            photo,
                            `${formatLongDate(selectedDate)} · ${entry?.authorName ?? profileName}`,
                          )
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
                      className="mt-3 flex w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-line-strong bg-surface-2 px-4 py-3.5 text-sm font-medium text-ink-soft transition-colors hover:border-matcha hover:text-ink disabled:opacity-50"
                    >
                      {processingPhoto ? (
                        <>
                          <LoaderCircle size={17} className="animate-spin" />
                          Tucking your photo in…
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

                  {(myVoiceMemo || partnerVoiceMemo) && (
                    <div className="mt-2.5 space-y-2">
                      {myVoiceMemo && (
                        <VoiceMemoPlayer
                          memo={myVoiceMemo}
                          isMine
                          onDelete={handleDeleteVoiceMemo}
                        />
                      )}
                      {partnerVoiceMemo && (
                        <VoiceMemoPlayer memo={partnerVoiceMemo} isMine={false} />
                      )}
                    </div>
                  )}

                  {/* Actions */}
                  <div className="mt-4 flex items-center gap-2">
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
                      ) : entry ? (
                        <>
                          <Save size={16} />
                          Save changes
                        </>
                      ) : (
                        <>
                          <Save size={16} />
                          Save entry
                        </>
                      )}
                    </motion.button>

                    <AnimatePresence initial={false}>
                      {isDirty && (
                        <motion.button
                          key="discard"
                          type="button"
                          initial={{ opacity: 0, width: 0, marginLeft: 0 }}
                          animate={{ opacity: 1, width: 'auto' }}
                          exit={{ opacity: 0, width: 0 }}
                          transition={{ duration: 0.2 }}
                          whileTap={{ scale: 0.96 }}
                          onClick={handleDiscard}
                          title={entry ? 'Discard changes' : 'Discard draft'}
                          className="btn-ghost h-[3.15rem] shrink-0 overflow-hidden px-3.5"
                        >
                          <RotateCcw size={15} />
                          <span className="hidden sm:inline">{entry ? 'Discard' : 'Clear'}</span>
                        </motion.button>
                      )}
                    </AnimatePresence>
                  </div>
                </>
              )}
            </div>
          </motion.div>
        </AnimatePresence>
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
