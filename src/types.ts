export type ThemeMode = 'light' | 'dark' | 'auto'

export type ViewKey = 'home' | 'journal' | 'love' | 'settings'

export type LoveTab = 'quotes' | 'ask' | 'dares' | 'secrets'

/** Battery & charging status synced via Battery API or manual iOS picker. */
export interface DeviceStatus {
  /** 0–100 */
  level: number
  charging: boolean
  updatedAt: number
  manual?: boolean
}

/** Firestore: users/{uid} */
export interface UserProfile {
  uid: string
  name: string
  email: string
  photoURL: string | null
  timezone?: string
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
  updatedAt?: number
}

/** Firestore: journals/{YYYY-MM-DD}_{uid} — short voice memo per partner per day */
export interface JournalVoiceMemo {
  date: string
  uid: string
  authorName: string
  /** Base64 audio data URL (WebM/MP4, <=30s) or null when cleared */
  voiceMemo: string | null
  durationSec?: number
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
