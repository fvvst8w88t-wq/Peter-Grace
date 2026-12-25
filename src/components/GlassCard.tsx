import { motion, type HTMLMotionProps } from 'framer-motion'

interface GlassCardProps extends HTMLMotionProps<'div'> {
  /** Stagger delay for entrance animations (seconds). */
  delay?: number
  /** Set false when the card manages its own padding. */
  padded?: boolean
}

/** Frosted glass card with a soft staggered spring entrance. */
export default function GlassCard({
  delay = 0,
  padded = true,
  className = '',
  children,
  ...rest
}: GlassCardProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: 'spring', stiffness: 230, damping: 26, delay }}
      className={`glass rounded-[28px] ${padded ? 'p-5 sm:p-6' : ''} ${className}`}
      {...rest}
    >
      {children}
    </motion.div>
  )
}
