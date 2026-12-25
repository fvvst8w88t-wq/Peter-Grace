import { AnimatePresence, motion } from 'framer-motion'
import { X } from 'lucide-react'
import { useEffect } from 'react'

interface PhotoModalProps {
  /** Photo data URL to show; AnimatePresence handles enter/exit when this toggles. */
  src: string | null
  alt: string
  caption?: string
  onClose: () => void
}

/** Full-screen photo lightbox with a blurred backdrop, Esc / click-outside to close. */
export default function PhotoModal({ src, alt, caption, onClose }: PhotoModalProps) {
  useEffect(() => {
    if (!src) return
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', handleKey)
    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', handleKey)
    }
  }, [src, onClose])

  return (
    <AnimatePresence>
      {src && (
        <motion.div
          key="photo-modal"
          role="dialog"
          aria-modal="true"
          aria-label={alt}
          className="fixed inset-0 z-[70] flex items-center justify-center p-4 sm:p-8"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
        >
          <motion.button
            type="button"
            aria-label="Close photo"
            onClick={onClose}
            className="absolute inset-0 h-full w-full cursor-zoom-out bg-[#0a110d]/80 backdrop-blur-xl"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          />

          <button
            type="button"
            onClick={onClose}
            aria-label="Close photo"
            className="icon-btn glass-strong absolute right-4 top-[max(1rem,env(safe-area-inset-top))] z-20 text-ink sm:right-6 sm:top-6"
          >
            <X size={20} strokeWidth={2.2} />
          </button>

          <motion.figure
            initial={{ opacity: 0, scale: 0.9, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.92, y: 14 }}
            transition={{ type: 'spring', stiffness: 300, damping: 28 }}
            className="relative z-10 flex max-h-full max-w-4xl flex-col items-center gap-3"
          >
            <img
              src={src}
              alt={alt}
              draggable={false}
              className="max-h-[76svh] w-auto max-w-full rounded-3xl object-contain shadow-2xl ring-1 ring-white/20"
            />
            {caption && (
              <figcaption className="rounded-full bg-black/35 px-4 py-1.5 text-center text-xs font-medium text-white/90 backdrop-blur-md">
                {caption}
              </figcaption>
            )}
          </motion.figure>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
