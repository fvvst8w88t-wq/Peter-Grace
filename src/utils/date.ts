/** Local-time date helpers. All date keys are YYYY-MM-DD in the user's timezone. */

export function toDateKey(date: Date = new Date()): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function fromDateKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, (m || 1) - 1, d || 1)
}

export function addDays(key: string, amount: number): string {
  const date = fromDateKey(key)
  date.setDate(date.getDate() + amount)
  return toDateKey(date)
}

/** Whole calendar days between two date keys (b - a). DST-safe via UTC. */
export function diffInDays(a: string, b: string): number {
  const [ay, am, ad] = a.split('-').map(Number)
  const [by, bm, bd] = b.split('-').map(Number)
  const utcA = Date.UTC(ay, (am || 1) - 1, ad || 1)
  const utcB = Date.UTC(by, (bm || 1) - 1, bd || 1)
  return Math.round((utcB - utcA) / 86_400_000)
}

export function isValidDateKey(value: string | null | undefined): value is string {
  return Boolean(value && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(fromDateKey(value).getTime()))
}

/** Inclusive "days together": the start day counts as Day 1. */
export function daysTogether(startDate: string, todayKey: string = toDateKey()): number {
  if (!isValidDateKey(startDate)) return 1
  return Math.max(0, diffInDays(startDate, todayKey)) + 1
}

export interface MilestoneInfo {
  days: number
  next: number
  previous: number
  remaining: number
  progress: number
}

export function nextMilestone(days: number, milestones: number[]): MilestoneInfo {
  let next = milestones.find((m) => m > days) ?? 0
  if (!next) {
    const step = 1000
    next = Math.ceil((days + 1) / step) * step
  }
  const previous = [...milestones].reverse().find((m) => m <= days) ?? 0
  const span = Math.max(1, next - previous)
  const progress = Math.min(1, Math.max(0, (days - previous) / span))
  return { days, next, previous, remaining: Math.max(next - days, 0), progress }
}

export function formatLongDate(key: string): string {
  try {
    return fromDateKey(key).toLocaleDateString(undefined, {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
    })
  } catch {
    return key
  }
}

export function formatMediumDate(key: string): string {
  try {
    return fromDateKey(key).toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    })
  } catch {
    return key
  }
}

export function formatShortDay(key: string): { weekday: string; day: string; month: string } {
  const date = fromDateKey(key)
  return {
    weekday: date.toLocaleDateString(undefined, { weekday: 'short' }),
    day: date.toLocaleDateString(undefined, { day: 'numeric' }),
    month: date.toLocaleDateString(undefined, { month: 'short' }),
  }
}

export function formatClock(timestamp: number): string {
  return new Date(timestamp).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })
}

export function greetingForNow(now: Date = new Date()): string {
  const h = now.getHours()
  if (h < 5) return 'Still up'
  if (h < 12) return 'Good morning'
  if (h < 17) return 'Good afternoon'
  if (h < 21) return 'Good evening'
  return 'Cozy night'
}
