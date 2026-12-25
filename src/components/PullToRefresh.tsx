import { AnimatePresence, motion } from 'framer-motion'
import { ArrowDown, LoaderCircle, RefreshCw } from 'lucide-react'
import { useRef, useState, type ReactNode, type TouchEvent as ReactTouchEvent } from 'react'

interface PullToRefreshProps {
  onRefresh: () => Promise<void> | void
  children: ReactNode
}

const THRESHOLD = 68

/** Smooth pull-to-refresh wrapper for mobile touchscreens with gentle haptic pulse. */
export default function PullToRefresh({ onRefresh, children }: PullToRefreshProps) {
  const [pullY, setPullY] = useState(0)
  const [refreshing, setRefreshing] = useState(false)
  const startY = useRef<number | null>(null)
  const hapticFired = useRef(false)

  const handleTouchStart = (event: ReactTouchEvent<HTMLDivElement>) => {
    if (refreshing || window.scrollY > 4) {
      startY.current = null
      return
    }
    startY.current = event.touches[0].clientY
    hapticFired.current = false
  }

  const handleTouchMove = (event: ReactTouchEvent<HTMLDivElement>) => {
    if (startY.current === null || refreshing) return
    const dy = event.touches[0].clientY - startY.current
    if (dy <= 0) {
      setPullY(0)
      return
    }
    // Rubber-band resistance
    const damped = Math.min(96, dy * 0.45)
    setPullY(damped)

    if (damped >= THRESHOLD && !hapticFired.current) {
      hapticFired.current = true
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate(15)
      }
    }
  }

  const handleTouchEnd = async () => {
    if (startY.current === null) return
    startY.current = null
    if (pullY >= THRESHOLD && !refreshing) {
      setRefreshing(true)
      setPullY(46)
      try {
        await onRefresh()
      } finally {
        window.setTimeout(() => {
          setRefreshing(false)
          setPullY(0)
        }, 320)
      }
    } else {
      setPullY(0)
    }
  }

  const ready = pullY >= THRESHOLD

  return (
    <div
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      onTouchCancel={handleTouchEnd}
      className="relative w-full min-w-0 overflow-x-hidden"
    >
      <AnimatePresence>
        {(pullY > 10 || refreshing) && (
          <motion.div
            initial={{ opacity: 0, y: -16 }}
            animate={{ opacity: 1, y: Math.min(pullY * 0.35, 22) }}
            exit={{ opacity: 0, y: -16 }}
            transition={{ duration: 0.18 }}
            className="pointer-events-none flex justify-center pb-2"
          >
            <div className="glass-strong inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-semibold text-ink-soft shadow-soft">
              {refreshing ? (
                <>
                  <LoaderCircle size={13} className="animate-spin text-matcha" />
                  <span>Refreshing…</span>
                </>
              ) : ready ? (
                <>
                  <RefreshCw size={13} className="text-matcha" />
                  <span className="text-ink">Release to refresh</span>
                </>
              ) : (
                <>
                  <ArrowDown size={13} />
                  <span>Pull to refresh</span>
                </>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      {children}
    </div>
  )
}
