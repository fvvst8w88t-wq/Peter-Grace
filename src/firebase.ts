import { getApp, getApps, initializeApp } from 'firebase/app'
import {
  EmailAuthProvider,
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  getAuth,
  onAuthStateChanged,
  reauthenticateWithCredential,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updatePassword,
  updateProfile,
  type User as FirebaseUser,
} from 'firebase/auth'
import {
  addDoc,
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  getFirestore,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type DocumentData,
  type Unsubscribe,
} from 'firebase/firestore'
import { DAY_MS, DEFAULT_TIMEZONE } from './constants'
import type {
  CoachMessage,
  Couple,
  Dare,
  DareStatus,
  DeviceStatus,
  EmotionOfDay,
  HeartbeatPing,
  JournalEntry,
  MonthlyGoal,
  Note,
  PartnerJournalEntry,
  PrivateDailySecret,
  QA,
  QAAnswer,
  Secret,
  SecretAppeal,
  UserProfile,
  WishlistCategory,
  WishlistItem,
} from './types'
import { isValidDateKey, toDateKey } from './utils/date'

/* -------------------------------------------------------------------------- */
/*  Firebase config — project: peterandgrace                                  */
/* -------------------------------------------------------------------------- */

const env = import.meta.env
const rawApiKey = env.VITE_FIREBASE_API_KEY ?? ''
const rawAppId = env.VITE_FIREBASE_APP_ID ?? ''

/** False until the Firebase web app keys from the console are supplied. */
export const isFirebaseConfigured = Boolean(rawApiKey && rawAppId)

export const firebaseConfig = {
  // A placeholder keeps `getAuth()` from throwing at import time when keys are
  // missing, so the login screen can render and explain what still needs to be set.
  apiKey: rawApiKey || 'demo-api-key',
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN ?? 'peterandgrace.firebaseapp.com',
  projectId: env.VITE_FIREBASE_PROJECT_ID ?? 'peterandgrace',
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET ?? 'peterandgrace.firebasestorage.app',
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID ?? '',
  appId: rawAppId || '1:000000000000:web:0000000000000000000000',
}

export const firebaseApp = getApps().length ? getApp() : initializeApp(firebaseConfig)
export const auth = getAuth(firebaseApp)
export const db = getFirestore(firebaseApp)
export const googleProvider = new GoogleAuthProvider()

/* -------------------------------------------------------------------------- */
/*  Firestore layout                                                          */
/*    users/{uid}            profile                                          */
/*    couple/main            relationship settings, love meter, 24h notes     */
/*    journals/{YYYY-MM-DD}  one shared entry per day                         */
/*    secrets/{autoId}       letters, optionally sealed behind an appeal      */
/*    qa/{autoId}            Ask Each Other questions + answers by uid        */
/*    dares/{autoId}         playful dares sent between partners              */
/* -------------------------------------------------------------------------- */

const COUPLE_DOC = () => doc(db, 'couple', 'main')

/* -------------------------------------------------------------------------- */
/*  Auth                                                                      */
/* -------------------------------------------------------------------------- */

export function subscribeAuth(callback: (user: FirebaseUser | null) => void): Unsubscribe {
  return onAuthStateChanged(auth, callback)
}

export async function signInWithEmail(email: string, password: string): Promise<void> {
  await signInWithEmailAndPassword(auth, email, password)
}

export async function signUpWithEmail(name: string, email: string, password: string): Promise<void> {
  const credential = await createUserWithEmailAndPassword(auth, email, password)
  await updateProfile(credential.user, { displayName: name })
  await ensureUserProfile(credential.user, name)
}

export async function signInWithGoogle(): Promise<void> {
  const credential = await signInWithPopup(auth, googleProvider)
  await ensureUserProfile(credential.user)
}

export async function signOutUser(): Promise<void> {
  await signOut(auth)
}

export async function changeUserPassword(
  currentPassword: string,
  newPassword: string,
): Promise<void> {
  const currentUser = auth.currentUser
  if (!currentUser || !currentUser.email) {
    throw new Error('Password change is only available for email/password accounts.')
  }
  const credential = EmailAuthProvider.credential(currentUser.email, currentPassword)
  await reauthenticateWithCredential(currentUser, credential)
  await updatePassword(currentUser, newPassword)
}

/* -------------------------------------------------------------------------- */
/*  Normalisers (tolerant of missing or legacy-shaped fields)                 */
/* -------------------------------------------------------------------------- */

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' ? (value as Record<string, unknown>) : {}
}

function asString(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback
}

function asBool(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback
}

function asStringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : []
}

/** Converts Firestore Timestamps, millis, ISO strings, and Dates to epoch millis. */
export function toMillis(value: unknown, fallback: number = Date.now()): number {
  if (typeof value === 'number' && Number.isFinite(value)) return value
  if (value instanceof Date) return value.getTime()
  if (typeof value === 'string') {
    const parsed = Date.parse(value)
    if (!Number.isNaN(parsed)) return parsed
  }
  if (value && typeof value === 'object' && 'toMillis' in value) {
    const fn = (value as { toMillis?: unknown }).toMillis
    if (typeof fn === 'function') {
      const millis = (fn as () => number).call(value)
      if (Number.isFinite(millis)) return millis
    }
  }
  if (value && typeof value === 'object' && 'seconds' in value) {
    const seconds = (value as { seconds?: unknown }).seconds
    if (typeof seconds === 'number') return seconds * 1000
  }
  return fallback
}

function defaultStartDate(): string {
  return toDateKey(new Date())
}

export function defaultCouple(memberUid?: string): Couple {
  return {
    startDate: defaultStartDate(),
    peterName: 'Peter',
    graceName: 'Grace',
    peterZodiac: null,
    graceZodiac: null,
    loveMeter: 80,
    notes: [],
    members: memberUid ? [memberUid] : [],
  }
}

/* -------------------------------------------------------------------------- */
/*  Users                                                                     */
/* -------------------------------------------------------------------------- */

function normalizeDevice(raw: unknown): DeviceStatus | null {
  if (!raw || typeof raw !== 'object') return null
  const data = asRecord(raw)
  if (typeof data.level !== 'number' || !Number.isFinite(data.level)) return null
  return {
    level: Math.min(100, Math.max(0, Math.round(data.level))),
    charging: asBool(data.charging, false),
    updatedAt: toMillis(data.updatedAt),
    manual: asBool(data.manual, false),
  }
}

function normalizeEmotion(raw: unknown): EmotionOfDay | null {
  if (!raw || typeof raw !== 'object') return null
  const data = asRecord(raw)
  const label = asString(data.label)
  if (!label) return null
  return {
    label,
    icon: asString(data.icon) || '🤍',
    color: asString(data.color) || 'matcha',
    updatedAt: toMillis(data.updatedAt),
  }
}

function normalizeUser(uid: string, data: DocumentData): UserProfile {
  const raw = asRecord(data)
  const bday = asString(raw.birthday)
  return {
    uid,
    name: asString(raw.name) || asString(raw.displayName) || 'Lovebird',
    email: asString(raw.email),
    photoURL: asString(raw.photoURL) || null,
    avatar: asString(raw.avatar) || null,
    timezone: asString(raw.timezone) || DEFAULT_TIMEZONE,
    birthday: isValidDateKey(bday) ? bday : null,
    emotion: normalizeEmotion(raw.emotion),
    device: normalizeDevice(raw.device),
    createdAt: toMillis(raw.createdAt),
  }
}

export async function ensureUserProfile(fbUser: FirebaseUser, preferredName?: string): Promise<void> {
  const ref = doc(db, 'users', fbUser.uid)
  const snap = await getDoc(ref)
  const fallbackName =
    preferredName?.trim() ||
    fbUser.displayName?.trim() ||
    fbUser.email?.split('@')[0] ||
    'Lovebird'

  if (!snap.exists()) {
    await setDoc(ref, {
      uid: fbUser.uid,
      name: fallbackName,
      email: fbUser.email ?? '',
      photoURL: fbUser.photoURL ?? null,
      createdAt: serverTimestamp(),
    })
    return
  }

  const raw = asRecord(snap.data())
  const patch: Record<string, unknown> = {}
  if (!asString(raw.name)) patch.name = fallbackName
  if (asString(raw.email) !== (fbUser.email ?? '')) patch.email = fbUser.email ?? ''
  if (fbUser.photoURL && raw.photoURL !== fbUser.photoURL) patch.photoURL = fbUser.photoURL
  if (Object.keys(patch).length > 0) await updateDoc(ref, patch)
}

export function subscribeProfile(
  uid: string,
  callback: (profile: UserProfile | null) => void,
  onError?: (error: Error) => void,
): Unsubscribe {
  return onSnapshot(
    doc(db, 'users', uid),
    (snap) => callback(snap.exists() ? normalizeUser(uid, snap.data()) : null),
    (error) => {
      console.error('[Firestore] subscribeProfile error:', error)
      onError?.(error)
    },
  )
}

export function subscribePartnerProfile(
  uid: string | null,
  callback: (profile: UserProfile | null) => void,
  onError?: (error: Error) => void,
): Unsubscribe {
  if (!uid) {
    callback(null)
    return () => undefined
  }
  return subscribeProfile(uid, callback, onError)
}

export async function updateUserProfile(
  uid: string,
  patch: {
    name?: string
    timezone?: string
    birthday?: string | null
    avatar?: string | null
    emotion?: EmotionOfDay | null
    device?: DeviceStatus | null
  },
): Promise<void> {
  await setDoc(doc(db, 'users', uid), { ...patch, updatedAt: serverTimestamp() }, { merge: true })
}

/* -------------------------------------------------------------------------- */
/*  Couple (couple/main)                                                      */
/* -------------------------------------------------------------------------- */

function normalizeNote(raw: unknown): Note | null {
  const data = asRecord(raw)
  const text = asString(data.text) || asString(data.content)
  if (!text) return null
  return {
    id: asString(data.id) || `${asString(data.authorId, 'note')}-${toMillis(data.createdAt)}`,
    text,
    mood: asString(data.mood) || null,
    authorId: asString(data.authorId),
    authorName: asString(data.authorName) || 'Lovebird',
    createdAt: toMillis(data.createdAt),
  }
}

function normalizePing(raw: unknown): HeartbeatPing | null {
  if (!raw || typeof raw !== 'object') return null
  const data = asRecord(raw)
  const fromId = asString(data.fromId)
  if (!fromId) return null
  return {
    fromId,
    fromName: asString(data.fromName) || 'Lovebird',
    at: toMillis(data.at),
  }
}

function normalizeMonthlyGoal(raw: unknown): MonthlyGoal | null {
  if (!raw || typeof raw !== 'object') return null
  const data = asRecord(raw)
  const title = asString(data.title)
  if (!title) return null
  return {
    title,
    progress:
      typeof data.progress === 'number' && Number.isFinite(data.progress)
        ? Math.min(100, Math.max(0, Math.round(data.progress)))
        : 0,
    updatedAt: toMillis(data.updatedAt),
  }
}

function normalizeCouple(data: DocumentData): Couple {
  const raw = asRecord(data)
  const startDateCandidate = raw.startDate ?? raw.start ?? raw.anniversary ?? raw.togetherSince
  const nextVisitCandidate = asString(raw.nextVisit)
  return {
    startDate: isValidDateKey(asString(startDateCandidate)) ? asString(startDateCandidate) : defaultStartDate(),
    peterName: asString(raw.peterName) || 'Peter',
    graceName: asString(raw.graceName) || 'Grace',
    peterZodiac: asString(raw.peterZodiac) || null,
    graceZodiac: asString(raw.graceZodiac) || null,
    loveMeter:
      typeof raw.loveMeter === 'number' && Number.isFinite(raw.loveMeter)
        ? Math.min(100, Math.max(0, Math.round(raw.loveMeter)))
        : 80,
    notes: (Array.isArray(raw.notes) ? raw.notes : [])
      .map(normalizeNote)
      .filter((note): note is Note => note !== null),
    members: asStringArray(raw.members),
    nextVisit: isValidDateKey(nextVisitCandidate) ? nextVisitCandidate : null,
    ping: normalizePing(raw.ping),
    monthlyGoal: normalizeMonthlyGoal(raw.monthlyGoal),
    updatedAt: raw.updatedAt ? toMillis(raw.updatedAt) : undefined,
  }
}

export function subscribeCouple(
  callback: (couple: Couple | null) => void,
  onError?: (error: Error) => void,
): Unsubscribe {
  return onSnapshot(
    COUPLE_DOC(),
    (snap) => callback(snap.exists() ? normalizeCouple(snap.data()) : null),
    (error) => {
      console.error('[Firestore] subscribeCouple error:', error)
      onError?.(error)
    },
  )
}

/**
 * Makes sure couple/main exists and records this user as a member so the app
 * can find their partner's profile and photo.
 */
export async function ensureCoupleMembership(uid: string): Promise<void> {
  const ref = COUPLE_DOC()
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref)
    if (!snap.exists()) {
      tx.set(ref, {
        ...defaultCouple(uid),
        notes: [],
        updatedAt: serverTimestamp(),
      })
      return
    }
    const raw = asRecord(snap.data())
    const members = asStringArray(raw.members)
    if (!members.includes(uid)) {
      tx.update(ref, { members: arrayUnion(uid), updatedAt: serverTimestamp() })
    }
  })
}

export type CouplePatch = Partial<
  Pick<
    Couple,
    | 'startDate'
    | 'peterName'
    | 'graceName'
    | 'peterZodiac'
    | 'graceZodiac'
    | 'loveMeter'
    | 'nextVisit'
    | 'monthlyGoal'
  >
>

export async function updateCouple(patch: CouplePatch): Promise<void> {
  await setDoc(COUPLE_DOC(), { ...patch, updatedAt: serverTimestamp() }, { merge: true })
}

export async function sendHeartbeatPing(fromId: string, fromName: string): Promise<void> {
  await setDoc(
    COUPLE_DOC(),
    {
      ping: { fromId, fromName, at: Date.now() },
      updatedAt: serverTimestamp(),
    },
    { merge: true },
  )
}

export async function addNote(input: {
  authorId: string
  authorName: string
  text: string
  mood: string | null
}): Promise<Note> {
  const ref = COUPLE_DOC()
  const now = Date.now()
  const note: Note = {
    id: `${input.authorId.slice(0, 8)}-${now}-${Math.random().toString(36).slice(2, 7)}`,
    text: input.text,
    mood: input.mood,
    authorId: input.authorId,
    authorName: input.authorName,
    createdAt: now,
  }

  await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref)
    if (!snap.exists()) {
      tx.set(ref, {
        ...defaultCouple(input.authorId),
        notes: [note],
        updatedAt: serverTimestamp(),
      })
      return
    }
    const raw = asRecord(snap.data())
    const activeNotes = (Array.isArray(raw.notes) ? raw.notes : [])
      .map(normalizeNote)
      .filter((existing): existing is Note => existing !== null && now - existing.createdAt < DAY_MS)
    tx.update(ref, { notes: [...activeNotes, note], updatedAt: serverTimestamp() })
  })

  return note
}

export async function deleteNote(noteId: string): Promise<void> {
  const ref = COUPLE_DOC()
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref)
    if (!snap.exists()) return
    const raw = asRecord(snap.data())
    const notes = (Array.isArray(raw.notes) ? raw.notes : [])
      .map(normalizeNote)
      .filter((note): note is Note => note !== null && note.id !== noteId)
    tx.update(ref, { notes, updatedAt: serverTimestamp() })
  })
}

/* -------------------------------------------------------------------------- */
/*  Journals (journals/{YYYY-MM-DD})                                          */
/* -------------------------------------------------------------------------- */

function normalizeJournal(date: string, data: DocumentData): JournalEntry {
  const raw = asRecord(data)
  return {
    date,
    content: asString(raw.content) || asString(raw.text) || asString(raw.entry),
    photo: asString(raw.photo) || asString(raw.photoUrl) || asString(raw.image) || null,
    authorId: asString(raw.authorId) || asString(raw.author) || asString(raw.updatedBy),
    authorName: asString(raw.authorName) || 'Lovebird',
    createdAt: raw.createdAt ? toMillis(raw.createdAt) : undefined,
    updatedAt: raw.updatedAt ? toMillis(raw.updatedAt) : undefined,
  }
}

export async function getJournal(date: string): Promise<JournalEntry | null> {
  const snap = await getDoc(doc(db, 'journals', date))
  return snap.exists() ? normalizeJournal(date, snap.data()) : null
}

export interface JournalInput {
  content: string
  photo: string | null
  authorId: string
  authorName: string
}

export async function saveJournal(date: string, input: JournalInput, isNew: boolean): Promise<JournalEntry> {
  const ref = doc(db, 'journals', date)
  const payload: Record<string, unknown> = {
    date,
    content: input.content,
    photo: input.photo,
    authorId: input.authorId,
    authorName: input.authorName,
    updatedAt: serverTimestamp(),
  }
  if (isNew) payload.createdAt = serverTimestamp()
  await setDoc(ref, payload, { merge: true })

  const now = Date.now()
  return {
    date,
    content: input.content,
    photo: input.photo,
    authorId: input.authorId,
    authorName: input.authorName,
    createdAt: isNew ? now : undefined,
    updatedAt: now,
  }
}

/* -------------------------------------------------------------------------- */
/*  Per-Partner Daily Journals (journals/{YYYY-MM-DD}_{uid})                  */
/* -------------------------------------------------------------------------- */

function normalizePartnerJournal(
  date: string,
  uid: string,
  data: DocumentData,
): PartnerJournalEntry {
  const raw = asRecord(data)
  return {
    date,
    uid,
    authorName: asString(raw.authorName) || 'Lovebird',
    q1: asString(raw.q1),
    q2: asString(raw.q2),
    shareYourDay: asString(raw.shareYourDay) || asString(raw.content),
    rating:
      typeof raw.rating === 'number' && Number.isFinite(raw.rating)
        ? Math.min(100, Math.max(0, Math.round(raw.rating)))
        : 80,
    photo: asString(raw.photo) || null,
    voiceMemo: asString(raw.voiceMemo) || null,
    durationSec: typeof raw.durationSec === 'number' ? raw.durationSec : undefined,
    appeal: normalizeAppeal(raw.appeal),
    createdAt: raw.createdAt ? toMillis(raw.createdAt) : undefined,
    updatedAt: raw.updatedAt ? toMillis(raw.updatedAt) : undefined,
  }
}

export function subscribePartnerJournal(
  date: string,
  uid: string | null,
  callback: (entry: PartnerJournalEntry | null) => void,
  onError?: (error: Error) => void,
): Unsubscribe {
  if (!uid) {
    callback(null)
    return () => undefined
  }
  const docId = `${date}_${uid}`
  return onSnapshot(
    doc(db, 'journals', docId),
    (snap) => {
      if (!snap.exists()) {
        callback(null)
        return
      }
      const entry = normalizePartnerJournal(date, uid, snap.data())
      const hasContent =
        Boolean(entry.q1) ||
        Boolean(entry.q2) ||
        Boolean(entry.shareYourDay) ||
        Boolean(entry.photo) ||
        Boolean(entry.voiceMemo)
      callback(hasContent ? entry : null)
    },
    (error) => {
      console.error('[Firestore] subscribePartnerJournal error:', error)
      onError?.(error)
    },
  )
}

export async function getPartnerJournal(
  date: string,
  uid: string,
): Promise<PartnerJournalEntry | null> {
  const docId = `${date}_${uid}`
  const snap = await getDoc(doc(db, 'journals', docId))
  if (!snap.exists()) return null
  const entry = normalizePartnerJournal(date, uid, snap.data())
  const hasContent =
    Boolean(entry.q1) ||
    Boolean(entry.q2) ||
    Boolean(entry.shareYourDay) ||
    Boolean(entry.photo) ||
    Boolean(entry.voiceMemo)
  return hasContent ? entry : null
}

export async function savePartnerJournal(input: {
  date: string
  uid: string
  authorName: string
  q1: string
  q2: string
  shareYourDay: string
  rating: number
  photo: string | null
  isNew: boolean
}): Promise<PartnerJournalEntry> {
  const docId = `${input.date}_${input.uid}`
  const ref = doc(db, 'journals', docId)
  const payload: Record<string, unknown> = {
    date: input.date,
    uid: input.uid,
    authorName: input.authorName,
    q1: input.q1,
    q2: input.q2,
    shareYourDay: input.shareYourDay,
    rating: Math.min(100, Math.max(0, Math.round(input.rating))),
    photo: input.photo,
    updatedAt: serverTimestamp(),
  }
  if (input.isNew) payload.createdAt = serverTimestamp()
  await setDoc(ref, payload, { merge: true })

  return {
    date: input.date,
    uid: input.uid,
    authorName: input.authorName,
    q1: input.q1,
    q2: input.q2,
    shareYourDay: input.shareYourDay,
    rating: Math.min(100, Math.max(0, Math.round(input.rating))),
    photo: input.photo,
    voiceMemo: null,
    updatedAt: Date.now(),
  }
}

export async function saveJournalVoiceMemo(input: {
  date: string
  uid: string
  authorName: string
  voiceMemo: string | null
  durationSec?: number
}): Promise<void> {
  const docId = `${input.date}_${input.uid}`
  const ref = doc(db, 'journals', docId)
  await setDoc(
    ref,
    {
      date: input.date,
      uid: input.uid,
      authorName: input.authorName,
      voiceMemo: input.voiceMemo,
      durationSec: input.voiceMemo ? (input.durationSec ?? 0) : 0,
      updatedAt: serverTimestamp(),
    },
    { merge: true },
  )
}

export async function sendJournalAppeal(
  date: string,
  targetUid: string,
  from: { uid: string; name: string },
  message: string,
): Promise<void> {
  const docId = `${date}_${targetUid}`
  await setDoc(
    doc(db, 'journals', docId),
    {
      appeal: {
        fromId: from.uid,
        fromName: from.name,
        message,
        status: 'pending',
        createdAt: Date.now(),
      },
      updatedAt: serverTimestamp(),
    },
    { merge: true },
  )
}

export async function respondToJournalAppeal(
  date: string,
  authorUid: string,
  accept: boolean,
): Promise<void> {
  const docId = `${date}_${authorUid}`
  await updateDoc(doc(db, 'journals', docId), {
    'appeal.status': accept ? 'accepted' : 'declined',
    'appeal.respondedAt': Date.now(),
    updatedAt: serverTimestamp(),
  })
}

/* -------------------------------------------------------------------------- */
/*  Private Daily Secret Note (secrets/{YYYY-MM-DD}_{uid})                    */
/* -------------------------------------------------------------------------- */

export async function getPrivateDailySecret(
  date: string,
  uid: string,
): Promise<PrivateDailySecret | null> {
  const snap = await getDoc(doc(db, 'secrets', `${date}_${uid}`))
  if (!snap.exists()) return null
  const raw = asRecord(snap.data())
  const content = asString(raw.content)
  if (!content) return null
  return {
    date,
    uid,
    content,
    privateOnly: true,
    updatedAt: raw.updatedAt ? toMillis(raw.updatedAt) : undefined,
  }
}

export async function savePrivateDailySecret(
  date: string,
  uid: string,
  content: string,
): Promise<void> {
  const ref = doc(db, 'secrets', `${date}_${uid}`)
  await setDoc(
    ref,
    {
      date,
      uid,
      content,
      privateOnly: true,
      updatedAt: serverTimestamp(),
    },
    { merge: true },
  )
}

/* -------------------------------------------------------------------------- */
/*  Ask Each Other (qa)                                                       */
/* -------------------------------------------------------------------------- */

function normalizeQA(id: string, data: DocumentData): QA {
  const raw = asRecord(data)
  const rawAnswers = asRecord(raw.answers)
  const answers: Record<string, QAAnswer> = {}
  for (const [uid, value] of Object.entries(rawAnswers)) {
    const answer = asRecord(value)
    const text = asString(answer.text)
    if (!text) continue
    answers[uid] = {
      name: asString(answer.name) || 'Lovebird',
      text,
      answeredAt: toMillis(answer.answeredAt),
    }
  }
  return {
    id,
    prompt: asString(raw.prompt) || asString(raw.question),
    answers,
    askedById: asString(raw.askedById),
    askedByName: asString(raw.askedByName) || 'Lovebird',
    createdAt: toMillis(raw.createdAt),
    updatedAt: raw.updatedAt ? toMillis(raw.updatedAt) : undefined,
  }
}

export function subscribeQA(
  callback: (items: QA[]) => void,
  onError?: (error: Error) => void,
): Unsubscribe {
  return onSnapshot(
    collection(db, 'qa'),
    (snap) => {
      const items = snap.docs
        .map((d) => normalizeQA(d.id, d.data()))
        .filter((item) => item.prompt.length > 0)
        .sort((a, b) => b.createdAt - a.createdAt)
      callback(items)
    },
    (error) => {
      console.error('[Firestore] subscribeQA error:', error)
      onError?.(error)
    },
  )
}

export async function createQA(input: { prompt: string; askedById: string; askedByName: string }): Promise<void> {
  await addDoc(collection(db, 'qa'), {
    prompt: input.prompt,
    answers: {},
    askedById: input.askedById,
    askedByName: input.askedByName,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  })
}

export async function answerQA(
  qaId: string,
  author: { uid: string; name: string },
  text: string,
): Promise<void> {
  await updateDoc(doc(db, 'qa', qaId), {
    [`answers.${author.uid}`]: { name: author.name, text, answeredAt: Date.now() },
    updatedAt: serverTimestamp(),
  })
}

/* -------------------------------------------------------------------------- */
/*  Dares (dares)                                                             */
/* -------------------------------------------------------------------------- */

function normalizeDare(id: string, data: DocumentData): Dare {
  const raw = asRecord(data)
  const statusRaw = asString(raw.status)
  const status: DareStatus = statusRaw === 'accepted' || statusRaw === 'done' ? statusRaw : 'pending'
  return {
    id,
    text: asString(raw.text) || asString(raw.dare),
    fromId: asString(raw.fromId) || asString(raw.from),
    fromName: asString(raw.fromName) || 'Lovebird',
    toId: asString(raw.toId) || null,
    status,
    createdAt: toMillis(raw.createdAt),
    updatedAt: raw.updatedAt ? toMillis(raw.updatedAt) : undefined,
  }
}

export function subscribeDares(
  callback: (items: Dare[]) => void,
  onError?: (error: Error) => void,
): Unsubscribe {
  return onSnapshot(
    collection(db, 'dares'),
    (snap) => {
      const items = snap.docs
        .map((d) => normalizeDare(d.id, d.data()))
        .filter((item) => item.text.length > 0)
        .sort((a, b) => b.createdAt - a.createdAt)
      callback(items)
    },
    (error) => {
      console.error('[Firestore] subscribeDares error:', error)
      onError?.(error)
    },
  )
}

export async function sendDare(input: {
  text: string
  fromId: string
  fromName: string
  toId: string | null
}): Promise<void> {
  await addDoc(collection(db, 'dares'), {
    text: input.text,
    fromId: input.fromId,
    fromName: input.fromName,
    toId: input.toId,
    status: 'pending',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  })
}

export async function updateDareStatus(dareId: string, status: DareStatus): Promise<void> {
  await updateDoc(doc(db, 'dares', dareId), { status, updatedAt: serverTimestamp() })
}

export async function deleteDare(dareId: string): Promise<void> {
  await deleteDoc(doc(db, 'dares', dareId))
}

/* -------------------------------------------------------------------------- */
/*  Secrets / sealed letters (secrets)                                        */
/* -------------------------------------------------------------------------- */

function normalizeAppeal(raw: unknown): SecretAppeal | null {
  if (!raw || typeof raw !== 'object') return null
  const data = asRecord(raw)
  const statusRaw = asString(data.status)
  const status = statusRaw === 'accepted' || statusRaw === 'declined' ? statusRaw : 'pending'
  return {
    fromId: asString(data.fromId),
    fromName: asString(data.fromName) || 'Lovebird',
    message: asString(data.message),
    status,
    createdAt: toMillis(data.createdAt),
    respondedAt: data.respondedAt ? toMillis(data.respondedAt) : undefined,
  }
}

function normalizeSecret(id: string, data: DocumentData): Secret {
  const raw = asRecord(data)
  const sealed = asBool(raw.sealed, asBool(raw.locked, true))
  return {
    id,
    title: asString(raw.title),
    content: asString(raw.content) || asString(raw.text) || asString(raw.message),
    authorId: asString(raw.authorId) || asString(raw.fromId) || asString(raw.createdBy),
    authorName: asString(raw.authorName) || asString(raw.fromName) || 'Lovebird',
    sealed,
    unlocked: asBool(raw.unlocked, !sealed),
    appeal: normalizeAppeal(raw.appeal),
    createdAt: toMillis(raw.createdAt),
    updatedAt: raw.updatedAt ? toMillis(raw.updatedAt) : undefined,
  }
}

export function subscribeSecrets(
  callback: (items: Secret[]) => void,
  onError?: (error: Error) => void,
  fallbackAuthorId?: string,
): Unsubscribe {
  let activeUnsub: Unsubscribe = () => undefined
  let cancelled = false

  activeUnsub = onSnapshot(
    collection(db, 'secrets'),
    (snap) => {
      const items = snap.docs
        .filter((d) => !/^\d{4}-\d{2}-\d{2}_/.test(d.id) && !d.data()?.privateOnly)
        .map((d) => normalizeSecret(d.id, d.data()))
        .filter((item) => item.content.length > 0)
        .sort((a, b) => b.createdAt - a.createdAt)
      callback(items)
    },
    (error) => {
      console.error('[Firestore] subscribeSecrets error:', error)
      if (fallbackAuthorId && !cancelled) {
        const ownQuery = query(collection(db, 'secrets'), where('authorId', '==', fallbackAuthorId))
        activeUnsub = onSnapshot(
          ownQuery,
          (snap) => {
            const items = snap.docs
              .filter((d) => !/^\d{4}-\d{2}-\d{2}_/.test(d.id) && !d.data()?.privateOnly)
              .map((d) => normalizeSecret(d.id, d.data()))
              .filter((item) => item.content.length > 0)
              .sort((a, b) => b.createdAt - a.createdAt)
            callback(items)
          },
          (fallbackErr) => {
            console.error('[Firestore] subscribeSecrets fallback error:', fallbackErr)
            onError?.(fallbackErr)
          },
        )
        return
      }
      onError?.(error)
    },
  )

  return () => {
    cancelled = true
    activeUnsub()
  }
}

export async function createSecret(input: {
  title: string
  content: string
  sealed: boolean
  authorId: string
  authorName: string
}): Promise<void> {
  await addDoc(collection(db, 'secrets'), {
    title: input.title,
    content: input.content,
    sealed: input.sealed,
    unlocked: !input.sealed,
    appeal: null,
    authorId: input.authorId,
    authorName: input.authorName,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  })
}

export async function sendSecretAppeal(
  secretId: string,
  author: { uid: string; name: string },
  message: string,
): Promise<void> {
  await updateDoc(doc(db, 'secrets', secretId), {
    appeal: {
      fromId: author.uid,
      fromName: author.name,
      message,
      status: 'pending',
      createdAt: Date.now(),
    },
    updatedAt: serverTimestamp(),
  })
}

export async function respondToAppeal(secretId: string, accept: boolean): Promise<void> {
  const patch: Record<string, unknown> = {
    'appeal.status': accept ? 'accepted' : 'declined',
    'appeal.respondedAt': Date.now(),
    updatedAt: serverTimestamp(),
  }
  if (accept) patch.unlocked = true
  await updateDoc(doc(db, 'secrets', secretId), patch)
}

/** Lets the author open a sealed letter for their partner without an appeal. */
export async function unsealSecret(secretId: string): Promise<void> {
  await updateDoc(doc(db, 'secrets', secretId), { unlocked: true, updatedAt: serverTimestamp() })
}

export async function deleteSecret(secretId: string): Promise<void> {
  await deleteDoc(doc(db, 'secrets', secretId))
}

/* -------------------------------------------------------------------------- */
/*  Shared Wishlists (wishlists)                                              */
/* -------------------------------------------------------------------------- */

function normalizeWishlistItem(id: string, data: DocumentData): WishlistItem {
  const raw = asRecord(data)
  const cat = asString(raw.category)
  const category: WishlistCategory =
    cat === 'movies' || cat === 'books' || cat === 'trips' || cat === 'plans' ? cat : 'other'
  return {
    id,
    title: asString(raw.title),
    category,
    done: asBool(raw.done, false),
    addedById: asString(raw.addedById),
    addedByName: asString(raw.addedByName) || 'Lovebird',
    createdAt: toMillis(raw.createdAt),
    updatedAt: raw.updatedAt ? toMillis(raw.updatedAt) : undefined,
  }
}

export function subscribeWishlists(
  callback: (items: WishlistItem[]) => void,
  onError?: (error: Error) => void,
): Unsubscribe {
  return onSnapshot(
    collection(db, 'wishlists'),
    (snap) => {
      const items = snap.docs
        .map((d) => normalizeWishlistItem(d.id, d.data()))
        .filter((item) => item.title.length > 0)
        .sort((a, b) => Number(a.done) - Number(b.done) || b.createdAt - a.createdAt)
      callback(items)
    },
    (error) => {
      console.error('[Firestore] subscribeWishlists error:', error)
      onError?.(error)
    },
  )
}

export async function addWishlistItem(input: {
  title: string
  category: WishlistCategory
  addedById: string
  addedByName: string
}): Promise<void> {
  await addDoc(collection(db, 'wishlists'), {
    title: input.title,
    category: input.category,
    done: false,
    addedById: input.addedById,
    addedByName: input.addedByName,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  })
}

export async function toggleWishlistItem(id: string, done: boolean): Promise<void> {
  await updateDoc(doc(db, 'wishlists', id), { done, updatedAt: serverTimestamp() })
}

export async function deleteWishlistItem(id: string): Promise<void> {
  await deleteDoc(doc(db, 'wishlists', id))
}

/* -------------------------------------------------------------------------- */
/*  AI Relationship Coach Chat (coachMessages)                                */
/* -------------------------------------------------------------------------- */

function normalizeCoachMessage(id: string, data: DocumentData): CoachMessage {
  const raw = asRecord(data)
  return {
    id,
    senderId: asString(raw.senderId),
    senderName: asString(raw.senderName) || 'Lovebird',
    role: raw.role === 'assistant' ? 'assistant' : 'user',
    text: asString(raw.text),
    ts: toMillis(raw.ts),
  }
}

export function subscribeCoachMessages(
  callback: (items: CoachMessage[]) => void,
  onError?: (error: Error) => void,
): Unsubscribe {
  return onSnapshot(
    collection(db, 'coachMessages'),
    (snap) => {
      const items = snap.docs
        .map((d) => normalizeCoachMessage(d.id, d.data()))
        .filter((item) => item.text.length > 0)
        .sort((a, b) => a.ts - b.ts)
      callback(items)
    },
    (error) => {
      console.error('[Firestore] subscribeCoachMessages error:', error)
      onError?.(error)
    },
  )
}

export async function addCoachMessage(input: {
  senderId: string
  senderName: string
  role: 'user' | 'assistant'
  text: string
}): Promise<void> {
  await addDoc(collection(db, 'coachMessages'), {
    senderId: input.senderId,
    senderName: input.senderName,
    role: input.role,
    text: input.text,
    ts: Date.now(),
  })
}

export async function clearCoachMessages(): Promise<void> {
  const snap = await getDocs(collection(db, 'coachMessages'))
  if (snap.empty) return
  const batch = writeBatch(db)
  snap.docs.forEach((d) => batch.delete(d.ref))
  await batch.commit()
}
