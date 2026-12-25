import { diffInDays, isValidDateKey } from './date'

export type FestivalId = 'christmas' | 'newyear' | 'valentine' | 'thingyan' | 'thadingyut'

export interface FestivalInfo {
  id: FestivalId
  title: string
  subtitle: string
  badge: string
}

export const FESTIVALS: Record<FestivalId, FestivalInfo> = {
  christmas: {
    id: 'christmas',
    title: 'Merry Christmas',
    subtitle: 'Cozy lights, warm cocoa, and thinking of you.',
    badge: 'Dec 24–26',
  },
  newyear: {
    id: 'newyear',
    title: 'Happy New Year',
    subtitle: 'Another chapter together, near or far.',
    badge: 'Dec 31–Jan 2',
  },
  valentine: {
    id: 'valentine',
    title: 'Happy Valentine’s Day',
    subtitle: 'Every little note is a love letter today.',
    badge: 'Feb 14',
  },
  thingyan: {
    id: 'thingyan',
    title: 'Happy Thingyan',
    subtitle: 'Padauk blossoms & cool water wishes for us.',
    badge: 'Apr 13–17',
  },
  thadingyut: {
    id: 'thadingyut',
    title: 'Happy Thadingyut',
    subtitle: 'Warm candlelight & lanterns glowing across the miles.',
    badge: 'Oct Full Moon',
  },
}

export function detectFestival(
  now: Date = new Date(),
  preview?: FestivalId | null,
): FestivalInfo | null {
  if (preview && FESTIVALS[preview]) return FESTIVALS[preview]
  const m = now.getMonth()
  const d = now.getDate()

  if (m === 11 && d >= 24 && d <= 26) return FESTIVALS.christmas
  if ((m === 11 && d === 31) || (m === 0 && d <= 2)) return FESTIVALS.newyear
  if (m === 1 && d === 14) return FESTIVALS.valentine
  if (m === 3 && d >= 13 && d <= 17) return FESTIVALS.thingyan
  if (m === 9 && d >= 14 && d <= 28) return FESTIVALS.thadingyut
  return null
}

export interface CelebrationInfo {
  kind: 'anniversary' | 'birthday'
  title: string
  subtitle: string
}

export function detectCelebrations(input: {
  todayKey: string
  startDate: string
  myBirthday?: string | null
  partnerBirthday?: string | null
  myName?: string
  partnerName?: string
}): CelebrationInfo[] {
  const results: CelebrationInfo[] = []
  const [, tm, td] = input.todayKey.split('-').map(Number)

  if (isValidDateKey(input.startDate)) {
    const [, sm, sd] = input.startDate.split('-').map(Number)
    const days = diffInDays(input.startDate, input.todayKey)
    if (days > 0 && td === sd) {
      const [ty] = input.todayKey.split('-').map(Number)
      const [sy] = input.startDate.split('-').map(Number)
      const years = ty - sy
      if (tm === sm && years > 0) {
        results.push({
          kind: 'anniversary',
          title: `Happy ${years}-Year Anniversary!`,
          subtitle: `Celebrating ${years} ${years === 1 ? 'year' : 'years'} of us today.`,
        })
      } else {
        const months = (ty - sy) * 12 + (tm - sm)
        if (months > 0) {
          results.push({
            kind: 'anniversary',
            title: `Happy ${months}-Month Anniversary!`,
            subtitle: 'Another month closer, together at heart.',
          })
        }
      }
    }
  }

  const todayMd = input.todayKey.slice(5)
  if (isValidDateKey(input.myBirthday) && input.myBirthday.slice(5) === todayMd) {
    results.push({
      kind: 'birthday',
      title: `Happy Birthday, ${input.myName || 'Love'}!`,
      subtitle: 'Wishing you the brightest, sweetest day.',
    })
  }
  if (isValidDateKey(input.partnerBirthday) && input.partnerBirthday.slice(5) === todayMd) {
    results.push({
      kind: 'birthday',
      title: `It’s ${input.partnerName || 'your partner'}’s Birthday!`,
      subtitle: 'Send extra love, a voice memo, or a surprise dare.',
    })
  }

  return results
}
