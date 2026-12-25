interface Particle {
  x: number
  y: number
  vx: number
  vy: number
  size: number
  color: string
  rotation: number
  spin: number
  shape: 'rect' | 'circle' | 'heart'
  age: number
  ttl: number
}

const COLORS = ['#7ea172', '#f1a7b5', '#e2b86b', '#f6c6cf', '#a8c99a', '#fff7f2']

let canvas: HTMLCanvasElement | null = null
let ctx: CanvasRenderingContext2D | null = null
let particles: Particle[] = []
let rafId = 0
let lastTime = 0

function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

function sizeCanvas(): void {
  if (!canvas) return
  const dpr = Math.min(window.devicePixelRatio || 1, 2)
  canvas.width = Math.floor(window.innerWidth * dpr)
  canvas.height = Math.floor(window.innerHeight * dpr)
  canvas.style.width = `${window.innerWidth}px`
  canvas.style.height = `${window.innerHeight}px`
  ctx = canvas.getContext('2d')
  ctx?.setTransform(dpr, 0, 0, dpr, 0, 0)
}

function ensureCanvas(): CanvasRenderingContext2D | null {
  if (typeof document === 'undefined') return null
  if (!canvas) {
    canvas = document.createElement('canvas')
    canvas.className = 'confetti-canvas'
    canvas.setAttribute('aria-hidden', 'true')
    document.body.appendChild(canvas)
    window.addEventListener('resize', sizeCanvas)
  }
  if (!ctx) sizeCanvas()
  return ctx
}

function teardownIfIdle(): void {
  if (particles.length > 0 || !canvas) return
  window.removeEventListener('resize', sizeCanvas)
  canvas.remove()
  canvas = null
  ctx = null
}

function drawHeart(context: CanvasRenderingContext2D, size: number): void {
  const s = size / 14
  context.beginPath()
  context.moveTo(0, 4 * s)
  context.bezierCurveTo(-8 * s, -3 * s, -4 * s, -9 * s, 0, -4 * s)
  context.bezierCurveTo(4 * s, -9 * s, 8 * s, -3 * s, 0, 4 * s)
  context.closePath()
  context.fill()
}

function drawParticle(context: CanvasRenderingContext2D, p: Particle): void {
  const fade = Math.min(1, (p.ttl - p.age) / 450)
  context.save()
  context.globalAlpha = Math.max(0, fade) * 0.92
  context.translate(p.x, p.y)
  context.rotate(p.rotation)
  context.fillStyle = p.color
  if (p.shape === 'circle') {
    context.beginPath()
    context.arc(0, 0, p.size / 2, 0, Math.PI * 2)
    context.fill()
  } else if (p.shape === 'heart') {
    drawHeart(context, p.size * 1.5)
  } else {
    const w = p.size
    const h = p.size * 0.55
    context.beginPath()
    context.roundRect(-w / 2, -h / 2, w, h, h * 0.35)
    context.fill()
  }
  context.restore()
}

function frame(now: number): void {
  if (!ctx || !canvas) return
  const dt = Math.min(2.5, Math.max(0.2, (now - lastTime) / 16.6667))
  lastTime = now
  ctx.clearRect(0, 0, window.innerWidth, window.innerHeight)

  for (const p of particles) {
    p.age += dt * 16.6667
    p.vy += 0.17 * dt
    p.vx *= Math.pow(0.992, dt)
    p.vy *= Math.pow(0.996, dt)
    p.x += p.vx * dt
    p.y += p.vy * dt
    p.rotation += p.spin * dt
    drawParticle(ctx, p)
  }
  particles = particles.filter((p) => p.age < p.ttl && p.y < window.innerHeight + 40)

  if (particles.length > 0) {
    rafId = requestAnimationFrame(frame)
  } else {
    rafId = 0
    ctx.clearRect(0, 0, window.innerWidth, window.innerHeight)
    teardownIfIdle()
  }
}

export interface ConfettiOptions {
  /** Horizontal origin in px. Defaults to screen center. */
  x?: number
  /** Vertical origin in px. Defaults to ~30% of viewport height. */
  y?: number
  count?: number
  /** Horizontal burst strength. */
  spread?: number
  /** Upward kick strength. */
  lift?: number
}

/** A gentle, lightweight confetti burst drawn on a temporary full-screen canvas. */
export function burstConfetti(options: ConfettiOptions = {}): void {
  if (typeof window === 'undefined' || prefersReducedMotion()) return
  const context = ensureCanvas()
  if (!context) return

  const reducedCount = window.innerWidth < 480 ? 0.7 : 1
  const count = Math.round((options.count ?? 64) * reducedCount)
  const originX = options.x ?? window.innerWidth / 2
  const originY = options.y ?? window.innerHeight * 0.3
  const spread = options.spread ?? 10
  const lift = options.lift ?? 9

  for (let i = 0; i < count; i += 1) {
    const angle = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.25
    const speed = (0.35 + Math.random() * 0.9) * spread
    const shapeRoll = Math.random()
    particles.push({
      x: originX + (Math.random() - 0.5) * 36,
      y: originY + (Math.random() - 0.5) * 14,
      vx: Math.cos(angle) * speed + (Math.random() - 0.5) * 2.4,
      vy: Math.sin(angle) * speed * (lift / 10) - Math.random() * 3.2,
      size: 5 + Math.random() * 6,
      color: COLORS[Math.floor(Math.random() * COLORS.length)],
      rotation: Math.random() * Math.PI * 2,
      spin: (Math.random() - 0.5) * 0.24,
      shape: shapeRoll < 0.18 ? 'heart' : shapeRoll < 0.45 ? 'circle' : 'rect',
      age: 0,
      ttl: 1700 + Math.random() * 900,
    })
  }

  if (!rafId) {
    lastTime = performance.now()
    rafId = requestAnimationFrame(frame)
  }
}
