export type ThemeMode = 'light' | 'dark' | 'auto'

export type FontStyle = 'modern' | 'rounded' | 'editorial' | 'minimal'

export type ViewKey = 'home' | 'journal' | 'love' | 'coach' | 'settings'

export type LoveTab = 'quotes' | 'ask' | 'dares' | 'wishlist' | 'secrets'

/** Battery & charging status synced via Battery API or manual iOS picker. */
export interface DeviceStatus {
  /** 0–100 */
  level: number
  charging: boolean
  updatedAt: number
  manual?: boolean
}

export interface EmotionOfDay {
  label: string
  icon: string
  color: string
  updatedAt: number
}

/** Firestore: users/{uid} */
export interface UserProfile {
  uid: string
  name: string
  email: string
  photoURL: string | null
  avatar?: string | null
  timezone?: string
  birthday?: string | null
  emotion?: EmotionOfDay | null
  device?: DeviceStatus | null
  createdAt?: number
}

/** A short-lived note stored in couple/main.notes (expires 24h after createdAt). */
export interface Note {
  id: string
  text: string
  /** Mood chip id from MOODS, or null when no mood was picked. */
  mood: string | null
  authorId: string
  authorName: string
  /** Epoch milliseconds */
  createdAt: number
}

export interface HeartbeatPing {
  fromId: string
  fromName: string
  at: number
}

export interface MonthlyGoal {
  title: string
  progress: number
  updatedAt: number
}

/** Firestore: couple/main */
export interface Couple {
  /** YYYY-MM-DD — the day the two of you became "us". */
  startDate: string
  peterName: string
  graceName: string
  peterZodiac: string | null
  graceZodiac: string | null
  /** 0–100, shared between both partners. */
  loveMeter: number
  /** Active 24h notes (older ones are pruned on the next write). */
  notes: Note[]
  /** Firebase UIDs that have signed in to this shared space. */
  members: string[]
  /** Optional YYYY-MM-DD for next in-person visit countdown. */
  nextVisit?: string | null
  /** Latest "Thinking of you" heartbeat ping. */
  ping?: HeartbeatPing | null
  /** Current month's shared goal. */
  monthlyGoal?: MonthlyGoal | null
  updatedAt?: number
}

/** Firestore: journals/{YYYY-MM-DD}_{uid} — per-partner daily journal entry */
export interface PartnerJournalEntry {
  date: string
  uid: string
  authorName: string
  /** Q1: Which actions did you make me feel loved? */
  q1: string
  /** Q2: Which actions did I make you feel my love? */
  q2: string
  /** Share Your Day freeform reflection */
  shareYourDay: string
  /** 0–100 Love Meter rating for the day */
  rating: number
  /** Compressed JPEG data URL, or null */
  photo: string | null
  /** Base64 audio data URL (WebM/MP4, <=30s), or null */
  voiceMemo: string | null
  durationSec?: number
  /** Appeal state when rating <= 50 */
  appeal?: SecretAppeal | null
  createdAt?: number
  updatedAt?: number
}

/** Firestore: secrets/{YYYY-MM-DD}_{uid} — private daily secret note (only author can see) */
export interface PrivateDailySecret {
  date: string
  uid: string
  content: string
  privateOnly: true
  updatedAt?: number
}

/** Firestore: journals/{YYYY-MM-DD} */
export interface JournalEntry {
  date: string
  content: string
  /** Compressed data URL, or null when there is no photo. */
  photo: string | null
  authorId: string
  authorName: string
  createdAt?: number
  updatedAt?: number
}

export type AppealStatus = 'pending' | 'accepted' | 'declined'

export interface SecretAppeal {
  fromId: string
  fromName: string
  message: string
  status: AppealStatus
  createdAt: number
  respondedAt?: number
}

/** Firestore: secrets/{autoId} */
export interface Secret {
  id: string
  title: string
  content: string
  authorId: string
  authorName: string
  /** Sealed letters need an accepted appeal from the author before the partner can read them. */
  sealed: boolean
  /** True once the author accepts an appeal (or the letter was never sealed). */
  unlocked: boolean
  appeal: SecretAppeal | null
  createdAt: number
  updatedAt?: number
}

export interface QAAnswer {
  name: string
  text: string
  answeredAt: number
}

/** Firestore: qa/{autoId} — answers are keyed by Firebase UID. */
export interface QA {
  id: string
  prompt: string
  answers: Record<string, QAAnswer>
  askedById: string
  askedByName: string
  createdAt: number
  updatedAt?: number
}

export type DareStatus = 'pending' | 'accepted' | 'done'

export type WishlistCategory = 'movies' | 'books' | 'trips' | 'plans' | 'other'

/** Firestore: wishlists/{autoId} */
export interface WishlistItem {
  id: string
  title: string
  category: WishlistCategory
  done: boolean
  addedById: string
  addedByName: string
  createdAt: number
  updatedAt?: number
}

/** Firestore: coachMessages/{autoId} */
export interface CoachMessage {
  id: string
  senderId: string
  senderName: string
  role: 'user' | 'assistant'
  text: string
  ts: number
}

/** Firestore: dares/{autoId} */
export interface Dare {
  id: string
  text: string
  fromId: string
  fromName: string
  toId: string | null
  status: DareStatus
  createdAt: number
  updatedAt?: number
}
