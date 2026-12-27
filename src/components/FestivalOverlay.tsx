import { AnimatePresence, motion } from 'framer-motion'
import { Flame, Flower2, Heart, Snowflake, Sparkles, X } from 'lucide-react'
import { useMemo } from 'react'
import type { FestivalId, FestivalInfo } from '../utils/festivals'

interface ParticleSpec {
  id: number
  leftPct: number
  delay: number
  duration: number
  size: number
  drift: number
}

function buildParticles(count: number): ParticleSpec[] {
  return Array.from({ length: count }, (_, i) => ({
    id: i,
    leftPct: ((i * 37 + 11) % 94) + 3,
    delay: (i % 6) * 0.9,
    duration: 7.5 + (i % 5) * 1.4,
    size: 9 + (i % 4) * 2,
    drift: (i % 2 === 0 ? 1 : -1) * (14 + (i % 3) * 8),
  }))
}

/** Subtle, non-distracting ambient festival particles. */
export function FestivalOverlay({ festival }: { festival: FestivalInfo | null }) {
  const particles = useMemo(() => buildParticles(10), [])
  if (!festival) return null

  const isRising = festival.id === 'valentine' || festival.id === 'thadingyut'

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden opacity-45"
    >
      {particles.map((p) => (
        <motion.div
          key={`${festival.id}-${p.id}`}
          initial={{
            opacity: 0,
            x: 0,
            y: isRising ? '105vh' : '-8vh',
            rotate: 0,
          }}
          animate={{
            opacity: [0, 0.5, 0.5, 0],
            x: [0, p.drift, -p.drift * 0.5, p.drift * 0.4],
            y: isRising ? '-10vh' : '106vh',
            rotate: festival.id === 'thingyan' || festival.id === 'christmas' ? 180 : 0,
          }}
          transition={{
            duration: p.duration,
            delay: p.delay,
            repeat: Infinity,
            ease: 'linear',
          }}
          style={{ left: `${p.leftPct}%` }}
          className="absolute"
        >
          {festival.id === 'christmas' && (
            <Snowflake size={p.size} className="text-sky-400/70 dark:text-sky-200/60" />
          )}
          {festival.id === 'newyear' && (
            <Sparkles size={p.size} className="text-amber/80" />
          )}
          {festival.id === 'valentine' && (
            <Heart size={p.size} fill="currentColor" className="text-blush/70" />
          )}
          {festival.id === 'thingyan' && (
            <Flower2 size={p.size} className="text-amber/85" />
          )}
          {festival.id === 'thadingyut' && (
            <div className="flex flex-col items-center">
              <Flame size={p.size} className="text-amber drop-shadow-[0_0_8px_rgba(227,168,73,0.8)]" />
            </div>
          )}
        </motion.div>
      ))}
    </div>
  )
}

function FestivalIcon({ id }: { id: FestivalId }) {
  switch (id) {
    case 'christmas':
      return <Snowflake size={15} className="text-sky-500" />
    case 'newyear':
      return <Sparkles size={15} className="text-amber" />
    case 'valentine':
      return <Heart size={15} className="text-rose" fill="currentColor" />
    case 'thingyan':
      return <Flower2 size={15} className="text-amber" />
    case 'thadingyut':
      return <Flame size={15} className="text-amber" />
  }
}

export function FestivalBanner({
  festival,
  onDismiss,
}: {
  festival: FestivalInfo | null
  onDismiss: () => void
}) {
  return (
    <AnimatePresence>
      {festival && (
        <motion.div
          initial={{ opacity: 0, y: -10, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -8, scale: 0.98 }}
          className="glass-strong flex items-center justify-between gap-3 rounded-2xl px-4 py-3"
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-amber-soft">
              <FestivalIcon id={festival.id} />
            </div>
            <div className="min-w-0">
              <p className="truncate font-display text-xs font-extrabold text-ink">
                {festival.title}
              </p>
              <p className="truncate text-[11px] text-ink-soft">{festival.subtitle}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Dismiss festival banner"
            className="icon-btn h-7 w-7 shrink-0"
          >
            <X size={14} />
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
