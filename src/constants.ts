import {
  BookOpen,
  GraduationCap,
  Heart,
  MoonStar,
  Phone,
  UtensilsCrossed,
  type LucideIcon,
} from 'lucide-react'

export interface Quote {
  text: string
  author: string
}

export const QUOTES: Quote[] = [
  { text: 'Whatever our souls are made of, his and mine are the same.', author: 'Emily Brontë' },
  { text: 'Love is composed of a single soul inhabiting two bodies.', author: 'Aristotle' },
  { text: 'To love and be loved is to feel the sun from both sides.', author: 'David Viscott' },
  { text: 'Where there is love there is life.', author: 'Mahatma Gandhi' },
  { text: 'The best thing to hold onto in life is each other.', author: 'Audrey Hepburn' },
  { text: 'If I know what love is, it is because of you.', author: 'Hermann Hesse' },
  { text: 'You pierce my soul. I am half agony, half hope.', author: 'Jane Austen' },
  { text: 'Being deeply loved by someone gives you strength, while loving someone deeply gives you courage.', author: 'Lao Tzu' },
  { text: 'For it was not into my ear you whispered, but into my heart.', author: 'Judy Garland' },
  { text: 'I love you not only for what you are, but for what I am when I am with you.', author: 'Roy Croft' },
  { text: 'Grow old along with me! The best is yet to be.', author: 'Robert Browning' },
  { text: 'Love is friendship that has caught fire.', author: 'Ann Landers' },
  { text: 'I would rather share one lifetime with you than face all the ages of this world alone.', author: 'J.R.R. Tolkien' },
  { text: 'Love recognizes no barriers. It jumps hurdles, leaps fences, penetrates walls to arrive at its destination full of hope.', author: 'Maya Angelou' },
  { text: 'Distance means so little when someone means so much.', author: 'Unknown' },
  { text: 'In all the world, there is no heart for me like yours.', author: 'Maya Angelou' },
  { text: 'The best love is the kind that awakens the soul and makes us reach for more.', author: 'Nicholas Sparks' },
  { text: 'Yours is the light by which my spirit’s born: you are my sun, my moon, and all my stars.', author: 'E. E. Cummings' },
]

export const ASK_PROMPTS: string[] = [
  'What is your favorite memory of us so far?',
  'What is a small thing I do that makes you feel loved?',
  'If we could teleport anywhere for dinner tonight, where would we go?',
  'What song reminds you of us, and why?',
  'What are you most proud of me for?',
  'What is something you have been wanting to tell me lately?',
  'What does your ideal slow Sunday with me look like?',
  'What is a dream you want us to chase together?',
  'When did you first realize you liked me?',
  'What is one way I can make your week lighter?',
  'What is your favorite version of me — sleepy, silly, focused, or dressed up?',
  'If our love story became a movie, what would the title be?',
  'What is a tiny habit of mine you find endearing?',
  'What is something new you would love to try together this year?',
  'What do you miss most about me when we are apart?',
  'What is a promise you want to make to me right now?',
  'Which of our inside jokes makes you smile every time?',
  'How do you want to celebrate our next milestone?',
]

export const DARES: string[] = [
  'Send a voice note saying three things you love about me.',
  'Share a photo of something that made you think of me today.',
  'Describe our dream weekend together in five sentences.',
  'Write me a two-line poem using our names.',
  'Tell me the cheesiest pickup line you know — and mean it.',
  'Send a selfie with your best “thinking of you” face.',
  'List five reasons you are glad we are us.',
  'Plan a surprise virtual date for us this week.',
  'Tell me about a moment you felt proud to be my partner.',
  'Send me the emoji that describes how you feel about me right now and explain why.',
  'Share the last photo of us that you loved.',
  'Compliment me in a language you do not normally use.',
  'Describe what home feels like when we are together.',
  'Give me a 30-second hug in words — make it count.',
]

export interface ZodiacSign {
  id: string
  name: string
  dates: string
}

export const ZODIAC_SIGNS: ZodiacSign[] = [
  { id: 'aries', name: 'Aries', dates: 'Mar 21 – Apr 19' },
  { id: 'taurus', name: 'Taurus', dates: 'Apr 20 – May 20' },
  { id: 'gemini', name: 'Gemini', dates: 'May 21 – Jun 20' },
  { id: 'cancer', name: 'Cancer', dates: 'Jun 21 – Jul 22' },
  { id: 'leo', name: 'Leo', dates: 'Jul 23 – Aug 22' },
  { id: 'virgo', name: 'Virgo', dates: 'Aug 23 – Sep 22' },
  { id: 'libra', name: 'Libra', dates: 'Sep 23 – Oct 22' },
  { id: 'scorpio', name: 'Scorpio', dates: 'Oct 23 – Nov 21' },
  { id: 'sagittarius', name: 'Sagittarius', dates: 'Nov 22 – Dec 21' },
  { id: 'capricorn', name: 'Capricorn', dates: 'Dec 22 – Jan 19' },
  { id: 'aquarius', name: 'Aquarius', dates: 'Jan 20 – Feb 18' },
  { id: 'pisces', name: 'Pisces', dates: 'Feb 19 – Mar 20' },
]

export interface MoodChip {
  id: string
  label: string
  icon: LucideIcon
}

export const MOODS: MoodChip[] = [
  { id: 'missing-you', label: 'Missing you', icon: Heart },
  { id: 'studying', label: 'Studying', icon: BookOpen },
  { id: 'teaching', label: 'Teaching', icon: GraduationCap },
  { id: 'sleepy', label: 'Sleepy', icon: MoonStar },
  { id: 'free-to-call', label: 'Free to call', icon: Phone },
  { id: 'eating', label: 'Eating', icon: UtensilsCrossed },
]

/** Relationship milestones (in days) used by the Home progress bar. */
export const MILESTONES: number[] = [
  50, 100, 200, 300, 365, 500, 600, 730, 800, 900, 1000, 1095, 1500, 2000, 2500, 3000, 3650, 5000, 7300,
]

export const DAY_MS = 24 * 60 * 60 * 1000

export const DEFAULT_TIMEZONE = 'Asia/Jakarta'

export interface TimezoneOption {
  id: string
  label: string
}

export const COMMON_TIMEZONES: TimezoneOption[] = [
  { id: 'Asia/Jakarta', label: 'Jakarta (WIB · UTC+7)' },
  { id: 'Asia/Makassar', label: 'Makassar / Bali (WITA · UTC+8)' },
  { id: 'Asia/Jayapura', label: 'Jayapura (WIT · UTC+9)' },
  { id: 'Asia/Singapore', label: 'Singapore (SGT · UTC+8)' },
  { id: 'Asia/Tokyo', label: 'Tokyo (JST · UTC+9)' },
  { id: 'Asia/Seoul', label: 'Seoul (KST · UTC+9)' },
  { id: 'Asia/Yangon', label: 'Yangon / Myanmar (MMT)' },
  { id: 'Australia/Sydney', label: 'Sydney (AEST/AEDT)' },
  { id: 'Europe/London', label: 'London (GMT/BST)' },
  { id: 'Europe/Paris', label: 'Paris / Berlin (CET)' },
  { id: 'America/New_York', label: 'New York (EST/EDT)' },
  { id: 'America/Chicago', label: 'Chicago (CST/CDT)' },
  { id: 'America/Los_Angeles', label: 'Los Angeles (PST/PDT)' },
]

export const JOURNAL_QUESTIONS = {
  q1: 'Which actions did you make me feel loved?',
  q2: 'Which actions did I make you feel my love?',
  shareYourDay: 'Share your day',
} as const

export interface EmotionOption {
  label: string
  icon: string
  color: string
}

export const EMOTIONS_OF_DAY: EmotionOption[] = [
  { label: 'Loved', icon: '🥰', color: 'blush' },
  { label: 'Happy', icon: '😊', color: 'amber' },
  { label: 'Calm', icon: '🌿', color: 'matcha' },
  { label: 'Missing you', icon: '🥺', color: 'blush' },
  { label: 'Tired', icon: '😴', color: 'lavender' },
  { label: 'Stressed', icon: '😮‍💨', color: 'lavender' },
  { label: 'Excited', icon: '✨', color: 'amber' },
  { label: 'Grateful', icon: '🤍', color: 'matcha' },
]

export const WISHLIST_CATEGORIES: Array<{
  id: 'movies' | 'books' | 'trips' | 'plans' | 'other'
  label: string
}> = [
  { id: 'movies', label: 'Movies' },
  { id: 'books', label: 'Books' },
  { id: 'trips', label: 'Trips' },
  { id: 'plans', label: 'Plans' },
  { id: 'other', label: 'Other' },
]

export const STORAGE_KEYS = {
  theme: 'love-notes:theme',
  font: 'love-notes:font',
  draft: (uid: string, date: string) => `love-notes:draft:${uid}:${date}`,
} as const
