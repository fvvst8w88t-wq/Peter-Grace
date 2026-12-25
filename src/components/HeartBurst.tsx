import { AnimatePresence, motion } from 'framer-motion'
import { Heart } from 'lucide-react'
import { useCallback, useRef, useState } from 'react'

interface BurstParticle {
  id: number
  x: number
  y: number
  dx: number
  dy: number
  scale: number
  rotate: number
}

/**
 * Manages double-tap blush-pink heart bursts positioned relative to a container.
 */
export function useHeartBurst() {
  const [particles, setParticles] = useState<BurstParticle[]>([])
  const lastTapRef = useRef<number>(0)
  const idRef = useRef<number>(0)

  const spawnBurst = useCallback((clientX: number, clientY: number, rect: DOMRect) => {
    const x = clientX - rect.left
    const y = clientY - rect.top
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(25)
    }

    const batch: BurstParticle[] = Array.from({ length: 6 }, (_, index) => {
      idRef.current += 1
      return {
        id: idRef.current,
        x,
        y,
        dx: (index - 2.5) * 16 + (Math.random() * 14 - 7),
        dy: 96 + Math.random() * 24,
        scale: 0.75 + Math.random() * 0.55,
        rotate: Math.random() * 36 - 18,
      }
    })

    setParticles((prev) => [...prev, ...batch])
    const ids = new Set(batch.map((item) => item.id))
    window.setTimeout(() => {
      setParticles((prev) => prev.filter((item) => !ids.has(item.id)))
    }, 950)
  }, [])

  /** Call from pointer/click handler; returns true if a double-tap was detected. */
  const handleDoubleTapCheck = useCallback(
    (clientX: number, clientY: number, element: HTMLElement | null): boolean => {
      const now = Date.now()
      if (now - lastTapRef.current < 300) {
        lastTapRef.current = 0
        if (element) {
          spawnBurst(clientX, clientY, element.getBoundingClientRect())
        }
        return true
      }
      lastTapRef.current = now
      return false
    },
    [spawnBurst],
  )

  return { particles, spawnBurst, handleDoubleTapCheck }
}

export function HeartBurstOverlay({ particles }: { particles: BurstParticle[] }) {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-30 overflow-hidden">
      <AnimatePresence>
        {particles.map((p) => (
          <motion.div
            key={p.id}
            initial={{ opacity: 0.95, scale: 0.3, x: p.x - 14, y: p.y - 14, rotate: 0 }}
            animate={{
              opacity: [0.95, 1, 0],
              scale: [0.4, p.scale * 1.25, p.scale * 0.9],
              x: p.x - 14 + p.dx,
              y: p.y - p.dy,
              rotate: p.rotate,
            }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.85, ease: [0.22, 1, 0.36, 1] }}
            className="absolute text-blush drop-shadow-sm"
          >
            <Heart size={26} fill="currentColor" />
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  )
}
