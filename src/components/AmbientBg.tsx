import { motion } from 'framer-motion'

const ORBS = [
  {
    className: 'left-[-18vmax] top-[-22vmax] h-[58vmax] w-[58vmax]',
    color: 'var(--orb-a)',
    x: [0, 70, -30, 0],
    y: [0, 50, 90, 0],
    scale: [1, 1.08, 0.96, 1],
    duration: 34,
  },
  {
    className: 'right-[-22vmax] top-[8vh] h-[54vmax] w-[54vmax]',
    color: 'var(--orb-b)',
    x: [0, -80, 30, 0],
    y: [0, 70, -30, 0],
    scale: [1, 0.94, 1.1, 1],
    duration: 40,
  },
  {
    className: 'bottom-[-24vmax] left-[10vw] h-[50vmax] w-[50vmax]',
    color: 'var(--orb-c)',
    x: [0, 60, -50, 0],
    y: [0, -60, -20, 0],
    scale: [1, 1.06, 0.95, 1],
    duration: 46,
  },
] as const

function pseudoRandom(seed: number, salt: number): number {
  const value = Math.sin(seed * 12.9898 + salt * 78.233) * 43758.5453
  return value - Math.floor(value)
}

/** Deterministic so particles never jump between renders. */
const PARTICLES = Array.from({ length: 16 }, (_, index) => ({
  left: 4 + pseudoRandom(index + 1, 1) * 92,
  top: 8 + pseudoRandom(index + 1, 2) * 84,
  size: 3 + pseudoRandom(index + 1, 3) * 5,
  duration: 11 + pseudoRandom(index + 1, 4) * 11,
  delay: -pseudoRandom(index + 1, 5) * 20,
  drift: (pseudoRandom(index + 1, 6) - 0.5) * 44,
  rise: 22 + pseudoRandom(index + 1, 7) * 48,
  alt: pseudoRandom(index + 1, 8) > 0.5,
}))

/** Soft drifting gradient orbs and quiet floating particles, always behind the content. */
export default function AmbientBg() {
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(120% 90% at 12% 0%, var(--bg-soft) 0%, transparent 55%), radial-gradient(100% 80% at 100% 100%, var(--bg-soft) 0%, transparent 52%)',
        }}
      />

      {ORBS.map((orb, index) => (
        <motion.div
          key={index}
          className={`absolute rounded-full blur-[70px] ${orb.className}`}
          style={{ background: `radial-gradient(circle, ${orb.color} 0%, transparent 68%)` }}
          animate={{ x: [...orb.x], y: [...orb.y], scale: [...orb.scale] }}
          transition={{ duration: orb.duration, repeat: Infinity, ease: 'easeInOut' }}
        />
      ))}

      {PARTICLES.map((particle, index) => (
        <motion.span
          key={index}
          className="absolute rounded-full"
          style={{
            left: `${particle.left}%`,
            top: `${particle.top}%`,
            width: particle.size,
            height: particle.size,
            background: particle.alt ? 'var(--particle-alt)' : 'var(--particle)',
            boxShadow: `0 0 ${particle.size * 3}px ${particle.alt ? 'var(--particle-alt)' : 'var(--particle)'}`,
          }}
          animate={{
            y: [0, -particle.rise, 0],
            x: [0, particle.drift, 0],
            opacity: [0.12, 0.5, 0.12],
          }}
          transition={{
            duration: particle.duration,
            delay: particle.delay,
            repeat: Infinity,
            ease: 'easeInOut',
          }}
        />
      ))}
    </div>
  )
}
