import { AnimatePresence, motion } from 'framer-motion'
import { Heart } from 'lucide-react'
import { useEffect, useRef, useState, type CSSProperties } from 'react'

type FaceKind = 'low' | 'calm' | 'smile' | 'happy' | 'love'

interface Stage {
  min: number
  label: string
  caption: string
  face: FaceKind
  bg: string
  ring: string
  ink: string
  blush: string
  accent: string
}

const STAGES: Stage[] = [
  {
    min: 0,
    label: 'A little distant',
    caption: 'A tiny nudge brings it back.',
    face: 'low',
    bg: '#e7ede6',
    ring: '#cfdacf',
    ink: '#6b7d70',
    blush: '#f0b6c1',
    accent: '#8fa593',
  },
  {
    min: 20,
    label: 'Warming up',
    caption: 'Soft, steady, and sweet.',
    face: 'calm',
    bg: '#e3eedb',
    ring: '#c5d9bb',
    ink: '#4d6b50',
    blush: '#f2b3c0',
    accent: '#8fb683',
  },
  {
    min: 40,
    label: 'Cozy & content',
    caption: 'Right where love feels easy.',
    face: 'smile',
    bg: '#dcebd3',
    ring: '#b8d2ab',
    ink: '#3f6348',
    blush: '#f2a9b8',
    accent: '#7ba06d',
  },
  {
    min: 60,
    label: 'Head over heels',
    caption: 'Butterflies, every single day.',
    face: 'happy',
    bg: '#fbe3e8',
    ring: '#f2c1cc',
    ink: '#9d4c62',
    blush: '#f08ea3',
    accent: '#eda3b3',
  },
  {
    min: 80,
    label: 'Forever & always',
    caption: 'Home is wherever you are.',
    face: 'love',
    bg: '#fad6e0',
    ring: '#f0adbe',
    ink: '#9f3d5a',
    blush: '#ec7f98',
    accent: '#e8627f',
  },
]

function StageFace({ stage }: { stage: Stage }) {
  const { face, bg, ring, ink, blush, accent } = stage
  const cheekOpacity = face === 'smile' ? 0.4 : 0.72

  return (
    <svg viewBox="0 0 88 88" className="h-full w-full" aria-hidden="true">
      <circle cx="44" cy="44" r="38" fill={bg} />
      <circle cx="44" cy="44" r="38" fill="none" stroke={ring} strokeWidth="2.5" />

      {(face === 'smile' || face === 'happy' || face === 'love') && (
        <>
          <ellipse cx="22.5" cy="53" rx="6.5" ry="3.8" fill={blush} opacity={cheekOpacity} />
          <ellipse cx="65.5" cy="53" rx="6.5" ry="3.8" fill={blush} opacity={cheekOpacity} />
        </>
      )}

      {face === 'low' && (
        <>
          <circle cx="32" cy="41.5" r="3.2" fill={ink} />
          <circle cx="56" cy="41.5" r="3.2" fill={ink} />
          <path d="M25 32 L36.5 35.8" stroke={ink} strokeWidth="3" strokeLinecap="round" fill="none" />
          <path d="M63 32 L51.5 35.8" stroke={ink} strokeWidth="3" strokeLinecap="round" fill="none" />
          <path d="M35 58.5 Q44 52.5 53 58.5" stroke={ink} strokeWidth="3.4" strokeLinecap="round" fill="none" />
        </>
      )}

      {face === 'calm' && (
        <>
          <circle cx="32" cy="40" r="3.4" fill={ink} />
          <circle cx="56" cy="40" r="3.4" fill={ink} />
          <circle cx="33.1" cy="38.8" r="1.1" fill="#ffffff" opacity="0.85" />
          <circle cx="57.1" cy="38.8" r="1.1" fill="#ffffff" opacity="0.85" />
          <path d="M35 55 Q44 61 53 55" stroke={ink} strokeWidth="3.4" strokeLinecap="round" fill="none" />
        </>
      )}

      {(face === 'smile' || face === 'happy') && (
        <>
          <path d="M26.5 41 Q32 35 37.5 41" stroke={ink} strokeWidth="3.4" strokeLinecap="round" fill="none" />
          <path d="M50.5 41 Q56 35 61.5 41" stroke={ink} strokeWidth="3.4" strokeLinecap="round" fill="none" />
        </>
      )}

      {face === 'smile' && (
        <path d="M33 53.5 Q44 64.5 55 53.5" stroke={ink} strokeWidth="3.6" strokeLinecap="round" fill="none" />
      )}

      {face === 'happy' && (
        <path d="M32 52.5 Q44 67 56 52.5 Z" fill={ink} strokeLinejoin="round" />
      )}

      {face === 'love' && (
        <>
          <g transform="translate(32 39)">
            <path d="M0 6.2 C-10.2 -3 -7.2 -12.2 0 -5.6 C7.2 -12.2 10.2 -3 0 6.2 Z" fill={accent} />
          </g>
          <g transform="translate(56 39)">
            <path d="M0 6.2 C-10.2 -3 -7.2 -12.2 0 -5.6 C7.2 -12.2 10.2 -3 0 6.2 Z" fill={accent} />
          </g>
          <path d="M31 52 Q44 68 57 52 Z" fill={ink} strokeLinejoin="round" />
          <path
            d="M44 16.5 L45.6 21 50.1 22.6 45.6 24.2 44 28.7 42.4 24.2 37.9 22.6 42.4 21 Z"
            fill={accent}
          />
        </>
      )}
    </svg>
  )
}

interface LoveMeterProps {
  value: number
  /** Called once when the slider is released / committed. */
  onCommit: (value: number) => void
}

/**
 * Expressive love meter: faces pop when crossing stages, the glow warms from
 * matcha toward blush, and the thumb is a little heart.
 */
export default function LoveMeter({ value, onCommit }: LoveMeterProps) {
  const [local, setLocal] = useState(value)
  const [dragging, setDragging] = useState(false)
  const lastKnown = useRef(value)

  useEffect(() => {
    if (value !== lastKnown.current) {
      lastKnown.current = value
      if (!dragging) setLocal(value)
    }
  }, [value, dragging])

  const stage = [...STAGES].reverse().find((item) => local >= item.min) ?? STAGES[0]
  const warmth = Math.min(1, Math.max(0, local / 100))

  const commit = () => {
    setDragging(false)
    if (local !== lastKnown.current) {
      lastKnown.current = local
      onCommit(local)
    }
  }

  return (
    <div className="glass relative overflow-hidden rounded-[28px] p-5 sm:p-6">
      {/* Background glow that warms toward blush pink near 100% */}
      <motion.div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background: 'radial-gradient(110% 95% at 50% 0%, rgba(123, 160, 109, 0.55) 0%, transparent 70%)',
        }}
        animate={{ opacity: 1 - warmth * 0.72 }}
        transition={{ duration: 0.35 }}
      />
      <motion.div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background: 'radial-gradient(110% 95% at 50% 0%, rgba(240, 140, 160, 0.7) 0%, transparent 72%)',
        }}
        animate={{ opacity: warmth }}
        transition={{ duration: 0.35 }}
      />

      <div className="relative">
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-1.5">
              <Heart size={14} className="text-rose" fill="currentColor" />
              <span className="eyebrow">Love meter</span>
            </div>
            <p className="mt-1 text-xs text-ink-soft">How full is your heart right now?</p>
          </div>
          <div className="flex items-baseline gap-0.5 font-display font-extrabold text-ink">
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.span
                key={stage.label}
                initial={{ scale: 1.18, y: -4, opacity: 0.6 }}
                animate={{ scale: 1, y: 0, opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ type: 'spring', stiffness: 480, damping: 20 }}
                className="text-3xl tabular-nums"
              >
                {local}
              </motion.span>
            </AnimatePresence>
            <span className="text-base font-bold text-ink-faint">%</span>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <div className="relative h-20 w-20 shrink-0 sm:h-24 sm:w-24">
            <AnimatePresence initial={false}>
              <motion.div
                key={stage.label}
                className="absolute inset-0"
                initial={{ scale: 0.5, rotate: -14, opacity: 0 }}
                animate={{ scale: 1, rotate: 0, opacity: 1 }}
                exit={{ scale: 0.5, rotate: 12, opacity: 0 }}
                transition={{ type: 'spring', stiffness: 520, damping: 15, mass: 0.7 }}
              >
                <StageFace stage={stage} />
              </motion.div>
            </AnimatePresence>
          </div>

          <div className="min-w-0 flex-1 overflow-hidden">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={stage.label}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.18, ease: 'easeOut' }}
              >
                <p className="font-display text-xl font-bold leading-tight text-ink sm:text-2xl">
                  {stage.label}
                </p>
                <p className="mt-1 text-sm leading-snug text-ink-soft">{stage.caption}</p>
              </motion.div>
            </AnimatePresence>
          </div>
        </div>

        <div className="mt-4">
          <input
            type="range"
            min={0}
            max={100}
            step={1}
            value={local}
            aria-label="Love meter"
            aria-valuetext={`${local}% — ${stage.label}`}
            className="love-range block w-full"
            style={{ '--love-pct': `${local}%` } as CSSProperties}
            onChange={(event) => setLocal(Number(event.target.value))}
            onPointerDown={() => setDragging(true)}
            onPointerUp={commit}
            onPointerCancel={commit}
            onKeyUp={commit}
            onBlur={commit}
          />
          <div className="mt-1 flex items-center justify-between text-[11px] font-medium text-ink-faint">
            <span>0</span>
            <span>50</span>
            <span>100</span>
          </div>
        </div>
      </div>
    </div>
  )
}
