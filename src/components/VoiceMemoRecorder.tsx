import { AnimatePresence, motion } from 'framer-motion'
import { ChevronLeft, Mic, Pause, Play, Trash2 } from 'lucide-react'
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'

export interface VoiceMemoData {
  voiceMemo: string
  authorName: string
  durationSec?: number
}

const MAX_SECONDS = 30
const CANCEL_DRAG_PX = 72

function formatDuration(sec: number): string {
  const s = Math.max(0, Math.round(sec))
  const m = Math.floor(s / 60)
  const rem = s % 60
  return `${m}:${rem < 10 ? '0' : ''}${rem}`
}

function pickAudioMimeType(): string | undefined {
  if (typeof MediaRecorder === 'undefined') return undefined
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
    'audio/ogg;codecs=opus',
  ]
  return candidates.find((type) => MediaRecorder.isTypeSupported(type))
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onloadend = () => {
      if (typeof reader.result === 'string') resolve(reader.result)
      else reject(new Error('Could not encode audio.'))
    }
    reader.onerror = () => reject(new Error('Could not read recorded audio.'))
    reader.readAsDataURL(blob)
  })
}

interface VoiceMemoRecorderProps {
  disabled?: boolean
  saving?: boolean
  onSave: (dataUrl: string, durationSec: number) => Promise<void>
  onError: (message: string) => void
}

/** Press-and-hold voice memo recorder (max 30s) with pulsing ring, waveform, and slide-to-cancel. */
export function VoiceMemoRecorder({ disabled, saving, onSave, onError }: VoiceMemoRecorderProps) {
  const [recording, setRecording] = useState(false)
  const [elapsed, setElapsed] = useState(0)
  const [willCancel, setWillCancel] = useState(false)

  const recorderRef = useRef<MediaRecorder | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const chunksRef = useRef<BlobPart[]>([])
  const timerRef = useRef<number | null>(null)
  const startXRef = useRef<number>(0)
  const startTimeRef = useRef<number>(0)
  const cancelledRef = useRef<boolean>(false)
  const activePointerRef = useRef<number | null>(null)

  const cleanupMedia = () => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current)
      timerRef.current = null
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop())
      streamRef.current = null
    }
    recorderRef.current = null
    activePointerRef.current = null
    setRecording(false)
    setWillCancel(false)
    setElapsed(0)
  }

  useEffect(() => {
    return () => {
      cancelledRef.current = true
      if (recorderRef.current && recorderRef.current.state !== 'inactive') {
        recorderRef.current.stop()
      }
      cleanupMedia()
    }
  }, [])

  const stopRecording = (cancel: boolean) => {
    cancelledRef.current = cancel
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop()
    } else {
      cleanupMedia()
    }
  }

  const handlePointerDown = async (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (disabled || saving || recording) return
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      onError('Voice recording is not supported on this browser.')
      return
    }
    if (typeof MediaRecorder === 'undefined') {
      onError('Voice recording is not supported on this device.')
      return
    }

    event.currentTarget.setPointerCapture(event.pointerId)
    activePointerRef.current = event.pointerId
    startXRef.current = event.clientX
    cancelledRef.current = false
    setWillCancel(false)

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      // User may have released before permission resolved
      if (activePointerRef.current === null) {
        stream.getTracks().forEach((t) => t.stop())
        return
      }
      streamRef.current = stream
      chunksRef.current = []

      const mimeType = pickAudioMimeType()
      const recorder = new MediaRecorder(stream, {
        ...(mimeType ? { mimeType } : {}),
        audioBitsPerSecond: 24000,
      })
      recorderRef.current = recorder
      startTimeRef.current = Date.now()
      setRecording(true)
      setElapsed(0)

      if (typeof navigator.vibrate === 'function') navigator.vibrate(18)

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunksRef.current.push(e.data)
      }

      recorder.onstop = async () => {
        const wasCancelled = cancelledRef.current
        const durationSec = Math.max(1, Math.round((Date.now() - startTimeRef.current) / 1000))
        const finalMime = recorder.mimeType || mimeType || 'audio/webm'
        const blob = new Blob(chunksRef.current, { type: finalMime })
        cleanupMedia()

        if (wasCancelled) return
        if (durationSec < 1 || blob.size < 400) {
          onError('Hold a little longer to record a voice memo.')
          return
        }
        try {
          const dataUrl = await blobToDataUrl(blob)
          if (dataUrl.length > 750_000) {
            onError('Voice memo was too large. Try a shorter clip.')
            return
          }
          await onSave(dataUrl, Math.min(MAX_SECONDS, durationSec))
        } catch {
          onError('Couldn’t save your voice memo. Try again.')
        }
      }

      recorder.start(250)
      timerRef.current = window.setInterval(() => {
        const sec = Math.floor((Date.now() - startTimeRef.current) / 1000)
        setElapsed(sec)
        if (sec >= MAX_SECONDS) {
          stopRecording(false)
        }
      }, 200)
    } catch {
      cleanupMedia()
      onError('Microphone permission is needed to record a voice memo.')
    }
  }

  const handlePointerMove = (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (!recording || activePointerRef.current !== event.pointerId) return
    const dx = event.clientX - startXRef.current
    setWillCancel(dx < -CANCEL_DRAG_PX)
  }

  const handlePointerUp = (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (activePointerRef.current !== event.pointerId) return
    const dx = event.clientX - startXRef.current
    activePointerRef.current = null
    if (recording) {
      stopRecording(dx < -CANCEL_DRAG_PX)
    }
  }

  return (
    <div className="mt-3 rounded-2xl border border-line bg-surface-2 p-3">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0 flex-1">
          <AnimatePresence mode="wait">
            {recording ? (
              <motion.div
                key="recording-state"
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                className="flex items-center gap-3"
              >
                <span className="font-display text-xs font-bold tabular-nums text-rose">
                  {formatDuration(elapsed)} / 0:30
                </span>
                {/* Animated waveform bars */}
                <div className="flex h-4 items-center gap-0.5" aria-hidden="true">
                  {[0.5, 0.9, 0.65, 1, 0.75, 0.55, 0.85].map((height, idx) => (
                    <motion.span
                      key={idx}
                      className={`w-1 rounded-full ${willCancel ? 'bg-rose' : 'bg-matcha'}`}
                      animate={{ height: ['25%', `${height * 100}%`, '30%'] }}
                      transition={{
                        duration: 0.55,
                        repeat: Infinity,
                        delay: idx * 0.08,
                        ease: 'easeInOut',
                      }}
                    />
                  ))}
                </div>
                <span
                  className={`ml-auto flex items-center gap-1 text-[11px] font-semibold ${
                    willCancel ? 'text-rose' : 'text-ink-faint'
                  }`}
                >
                  <ChevronLeft size={12} />
                  {willCancel ? 'Release to cancel' : 'Slide left to cancel'}
                </span>
              </motion.div>
            ) : (
              <motion.div
                key="idle-state"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
              >
                <p className="font-display text-xs font-bold text-ink">Voice memo of the day</p>
                <p className="text-[11px] text-ink-soft">
                  {saving ? 'Saving your voice memo…' : 'Press & hold the mic to record (up to 30s)'}
                </p>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <div className="relative shrink-0">
          {recording && (
            <motion.span
              aria-hidden="true"
              className={`absolute -inset-1.5 rounded-full ${
                willCancel ? 'bg-rose/30' : 'bg-blush/35'
              }`}
              animate={{ scale: [1, 1.28, 1], opacity: [0.8, 0.2, 0.8] }}
              transition={{ duration: 1.1, repeat: Infinity, ease: 'easeInOut' }}
            />
          )}
          <button
            type="button"
            disabled={disabled || saving}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={() => stopRecording(true)}
            aria-label="Hold to record voice memo"
            style={{ touchAction: 'none' }}
            className={`relative flex h-11 w-11 select-none items-center justify-center rounded-full shadow-soft transition-colors ${
              recording
                ? willCancel
                  ? 'bg-rose text-white'
                  : 'bg-blush text-white'
                : 'bg-btn text-btn-ink hover:opacity-95'
            } disabled:opacity-45`}
          >
            <Mic size={18} />
          </button>
        </div>
      </div>
    </div>
  )
}

interface VoiceMemoPlayerProps {
  memo: VoiceMemoData
  isMine: boolean
  onDelete?: () => void
}

/** Clean mini audio player for a saved voice memo. */
export function VoiceMemoPlayer({ memo, isMine, onDelete }: VoiceMemoPlayerProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const [playing, setPlaying] = useState(false)
  const [progress, setProgress] = useState(0)
  const [duration, setDuration] = useState(memo.durationSec ?? 0)

  useEffect(() => {
    setPlaying(false)
    setProgress(0)
    setDuration(memo.durationSec ?? 0)
  }, [memo.voiceMemo, memo.durationSec])

  const togglePlay = async () => {
    const audio = audioRef.current
    if (!audio) return
    if (playing) {
      audio.pause()
      setPlaying(false)
    } else {
      try {
        await audio.play()
        setPlaying(true)
      } catch {
        setPlaying(false)
      }
    }
  }

  return (
    <div className="flex items-center gap-3 rounded-2xl border border-line bg-surface-2 px-3 py-2.5">
      <audio
        ref={audioRef}
        src={memo.voiceMemo ?? undefined}
        preload="metadata"
        onLoadedMetadata={(e) => {
          const d = e.currentTarget.duration
          if (Number.isFinite(d) && d > 0) setDuration(d)
        }}
        onTimeUpdate={(e) => {
          const el = e.currentTarget
          if (el.duration && Number.isFinite(el.duration)) {
            setProgress(el.currentTime / el.duration)
          }
        }}
        onEnded={() => {
          setPlaying(false)
          setProgress(0)
        }}
      />

      <motion.button
        type="button"
        whileTap={{ scale: 0.92 }}
        onClick={togglePlay}
        aria-label={playing ? 'Pause voice memo' : 'Play voice memo'}
        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full shadow-soft ${
          isMine ? 'bg-btn text-btn-ink' : 'bg-blush-soft text-rose'
        }`}
      >
        {playing ? <Pause size={15} /> : <Play size={15} className="ml-0.5" />}
      </motion.button>

      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2 text-[11px] font-semibold">
          <span className="truncate text-ink">{isMine ? 'Your voice memo' : `${memo.authorName}’s voice memo`}</span>
          <span className="tabular-nums text-ink-faint">{formatDuration(duration)}</span>
        </div>
        <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-track">
          <div
            className={`h-full rounded-full transition-[width] duration-150 ${
              isMine ? 'bg-matcha' : 'bg-blush'
            }`}
            style={{ width: `${Math.max(4, progress * 100)}%` }}
          />
        </div>
      </div>

      {isMine && onDelete && (
        <motion.button
          type="button"
          whileTap={{ scale: 0.9 }}
          onClick={onDelete}
          aria-label="Delete voice memo"
          className="icon-btn h-8 w-8 text-ink-faint hover:text-rose"
        >
          <Trash2 size={14} />
        </motion.button>
      )}
    </div>
  )
}
