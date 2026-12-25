import { motion, useAnimationControls } from 'framer-motion'
import { Heart, Lock } from 'lucide-react'
import { useEffect, useRef } from 'react'

interface EnvelopeProps {
  open: boolean
  locked: boolean
  onClick: () => void
  /** Increment this number to replay the playful locked-envelope shake. */
  shakeSignal?: number
  ariaLabel: string
  title?: string
  snippet?: string
}

/**
 * CSS/Framer envelope with a rotating flap, a rising letter and a wax seal.
 * Locked letters stay blank and can be rattled for a playful shake.
 */
export default function Envelope({
  open,
  locked,
  onClick,
  shakeSignal = 0,
  ariaLabel,
  title = 'A letter for you',
  snippet = '',
}: EnvelopeProps) {
  const controls = useAnimationControls()
  const lastShake = useRef(shakeSignal)

  useEffect(() => {
    if (shakeSignal === lastShake.current) return
    lastShake.current = shakeSignal
    void controls.start({
      x: [0, -9, 9, -7, 7, -4, 4, 0],
      rotate: [0, -1.6, 1.6, -1.2, 1.2, -0.6, 0.6, 0],
      transition: { duration: 0.55, ease: 'easeInOut' },
    })
  }, [shakeSignal, controls])

  return (
    <motion.button
      type="button"
      onClick={onClick}
      aria-label={ariaLabel}
      whileTap={{ scale: 0.97 }}
      className="group relative mx-auto block w-full max-w-[320px] cursor-pointer select-none"
    >
      <motion.div animate={controls} aria-hidden="true" className="relative mx-auto h-[200px] w-full">
        {/* Soft shadow beneath the envelope */}
        <div className="absolute inset-x-8 bottom-1 h-6 rounded-full bg-blush/35 blur-2xl" />

        {/* Letter that rises out of the envelope when opened */}
        {!locked && (
          <motion.div
            className="absolute inset-x-4 top-[62px] h-[150px] origin-bottom rounded-2xl border border-line bg-paper px-9 pt-3 text-center shadow-soft"
            initial={false}
            animate={open ? { y: -44, scale: 1, opacity: 1 } : { y: 0, scale: 0.96, opacity: 1 }}
            transition={{ type: 'spring', stiffness: 210, damping: 22, delay: open ? 0.1 : 0 }}
            style={{ zIndex: open ? 25 : 8 }}
          >
            <div className="mx-auto flex h-6 w-6 items-center justify-center rounded-full bg-blush-soft text-rose">
              <Heart size={12} fill="currentColor" />
            </div>
            <p className="mt-1.5 truncate font-display text-sm font-bold text-ink">{title}</p>
            <p className="mx-auto mt-1 line-clamp-2 max-w-[190px] text-[11px] leading-snug text-ink-soft">
              {snippet}
            </p>
          </motion.div>
        )}

        {/* Front pocket with a V-shaped opening */}
        <div
          className="absolute inset-x-0 bottom-0 z-20 h-[144px]"
          style={{
            clipPath: 'polygon(0 0, 50% 50%, 100% 0, 100% 100%, 0 100%)',
            borderRadius: '0 0 24px 24px',
            background: 'linear-gradient(155deg, var(--env-c) 0%, var(--env-b) 100%)',
            boxShadow: '0 22px 34px -22px rgba(70, 35, 45, 0.55)',
          }}
        >
          <div
            className="absolute inset-0"
            style={{ clipPath: 'polygon(0 0, 0 100%, 50% 50%)', background: 'rgba(0,0,0,0.055)' }}
          />
          <div
            className="absolute inset-0"
            style={{ clipPath: 'polygon(100% 0, 100% 100%, 50% 50%)', background: 'rgba(255,255,255,0.08)' }}
          />
          <svg viewBox="0 0 320 144" preserveAspectRatio="none" className="absolute inset-0 h-full w-full">
            <path
              d="M0 0 L160 72 L320 0"
              fill="none"
              stroke="var(--env-line)"
              strokeWidth="1.4"
              vectorEffect="non-scaling-stroke"
            />
            <path
              d="M0 144 L160 72 L320 144"
              fill="none"
              stroke="var(--env-line)"
              strokeWidth="1.4"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
        </div>

        {/* Flap — flips up and back when the envelope opens */}
        <motion.div
          className="absolute inset-x-0 top-0 h-[84px] origin-top"
          initial={false}
          animate={open ? { rotateX: 180, scaleY: 0.62, y: -2 } : { rotateX: 0, scaleY: 1, y: 0 }}
          transition={{ type: 'spring', stiffness: 170, damping: 19, mass: 0.9 }}
          style={{
            clipPath: 'polygon(0 0, 100% 0, 50% 100%)',
            borderRadius: '24px 24px 8px 8px',
            background: 'linear-gradient(180deg, var(--env-a) 0%, var(--env-b) 100%)',
            transformPerspective: 900,
            zIndex: open ? 5 : 30,
            filter: 'drop-shadow(0 6px 8px rgba(70, 35, 45, 0.16))',
          }}
        />

        {/* Wax seal */}
        <motion.div
          className="absolute left-1/2 top-[106px] z-40 flex h-10 w-10 -translate-x-1/2 items-center justify-center rounded-full border shadow-soft"
          initial={false}
          animate={open ? { opacity: 0, scale: 0.5, y: -8 } : { opacity: 1, scale: 1, y: 0 }}
          transition={{ type: 'spring', stiffness: 320, damping: 22 }}
          style={{ background: 'var(--env-seal)', borderColor: 'var(--env-line)', color: 'var(--rose)' }}
        >
          {locked ? <Lock size={15} strokeWidth={2.4} /> : <Heart size={15} fill="currentColor" strokeWidth={1.5} />}
        </motion.div>
      </motion.div>
    </motion.button>
  )
}
