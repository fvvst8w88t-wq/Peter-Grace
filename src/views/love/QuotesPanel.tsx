import { AnimatePresence, motion } from 'framer-motion'
import { Check, Copy, Quote, Shuffle, Sparkles } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import GlassCard from '../../components/GlassCard'
import { QUOTES } from '../../constants'
import { useToast } from '../../hooks/useToast'
import { copyToClipboard } from '../../utils/text'

function randomIndex(excluding: number): number {
  if (QUOTES.length <= 1) return 0
  let next = Math.floor(Math.random() * QUOTES.length)
  if (next === excluding) next = (next + 1 + Math.floor(Math.random() * (QUOTES.length - 1))) % QUOTES.length
  return next
}

/** A little jar of love quotes: shuffle with a soft flip, copy with a check-mark confirmation. */
export default function QuotesPanel() {
  const toast = useToast()
  const [index, setIndex] = useState(() => Math.floor(Math.random() * QUOTES.length))
  const [direction, setDirection] = useState(1)
  const [copied, setCopied] = useState(false)
  const copyTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const quote = QUOTES[index] ?? QUOTES[0]

  useEffect(() => {
    return () => {
      if (copyTimer.current) clearTimeout(copyTimer.current)
    }
  }, [])

  const shuffle = useCallback(() => {
    setDirection((current) => -current)
    setIndex((current) => randomIndex(current))
    setCopied(false)
  }, [])

  const handleCopy = async () => {
    const ok = await copyToClipboard(`“${quote.text}” — ${quote.author}`)
    if (!ok) {
      toast.show('Couldn’t copy that quote — try selecting it instead.', 'error')
      return
    }
    setCopied(true)
    if (copyTimer.current) clearTimeout(copyTimer.current)
    copyTimer.current = setTimeout(() => setCopied(false), 1800)
  }

  return (
    <div>
      <GlassCard delay={0} padded={false} className="relative overflow-hidden p-5 sm:p-7">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-linear-to-br from-blush-soft via-transparent to-matcha-soft opacity-80"
        />
        <motion.div
          aria-hidden="true"
          className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-blush/35 blur-3xl"
          animate={{ scale: [1, 1.15, 1], opacity: [0.6, 0.9, 0.6] }}
          transition={{ duration: 9, repeat: Infinity, ease: 'easeInOut' }}
        />

        <div className="relative">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-1.5">
              <Sparkles size={14} className="text-gold" />
              <span className="eyebrow">A little reminder</span>
            </div>
            <span className="font-display text-[11px] font-bold tabular-nums text-ink-faint">
              {index + 1} / {QUOTES.length}
            </span>
          </div>

          <div
            className="relative mt-5 min-h-[13.5rem] sm:min-h-[12rem]"
            style={{ perspective: 1200 }}
          >
            <AnimatePresence mode="wait" initial={false} custom={direction}>
              <motion.figure
                key={index}
                custom={direction}
                initial={{ opacity: 0, rotateY: direction * 55, y: 10 }}
                animate={{ opacity: 1, rotateY: 0, y: 0 }}
                exit={{ opacity: 0, rotateY: direction * -55, y: -8 }}
                transition={{ duration: 0.34, ease: [0.22, 1, 0.36, 1] }}
                style={{ transformStyle: 'preserve-3d', backfaceVisibility: 'hidden' }}
                className="flex h-full flex-col items-center justify-center px-1 text-center"
              >
                <Quote
                  size={30}
                  className="mb-3 text-blush"
                  fill="currentColor"
                  strokeWidth={1}
                  aria-hidden="true"
                />
                <blockquote className="font-display text-xl font-bold leading-snug tracking-tight text-ink sm:text-2xl">
                  “{quote.text}”
                </blockquote>
                <figcaption className="mt-4 text-xs font-semibold uppercase tracking-[0.14em] text-ink-soft">
                  — {quote.author}
                </figcaption>
              </motion.figure>
            </AnimatePresence>
          </div>

          <div className="mt-5 flex gap-2">
            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              onClick={shuffle}
              className="btn-primary flex-1 py-3 text-[13px]"
            >
              <Shuffle size={15} />
              Another one
            </motion.button>
            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              onClick={handleCopy}
              aria-label={copied ? 'Quote copied' : 'Copy quote'}
              className={`btn-ghost min-w-[6.5rem] py-3 text-[13px] ${
                copied ? 'border-matcha/50 text-moss' : ''
              }`}
            >
              <AnimatePresence mode="wait" initial={false}>
                {copied ? (
                  <motion.span
                    key="copied"
                    initial={{ scale: 0.5, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    exit={{ scale: 0.6, opacity: 0 }}
                    transition={{ type: 'spring', stiffness: 480, damping: 20 }}
                    className="inline-flex items-center gap-1.5"
                  >
                    <Check size={15} strokeWidth={2.8} />
                    Copied
                  </motion.span>
                ) : (
                  <motion.span
                    key="copy"
                    initial={{ scale: 0.7, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    exit={{ scale: 0.7, opacity: 0 }}
                    transition={{ duration: 0.14 }}
                    className="inline-flex items-center gap-1.5"
                  >
                    <Copy size={14} />
                    Copy
                  </motion.span>
                )}
              </AnimatePresence>
            </motion.button>
          </div>
        </div>
      </GlassCard>

      <p className="mt-4 px-2 text-center text-xs leading-relaxed text-ink-faint">
        Tap “Another one” whenever you need a small reminder of how loved you are.
      </p>
    </div>
  )
}
