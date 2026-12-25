import { AnimatePresence, motion } from 'framer-motion'
import { Check, Hourglass, LoaderCircle, Lock, PenLine, Send, Sparkles, X } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { answerQA } from '../../firebase'
import { useToast } from '../../hooks/useToast'
import type { QA } from '../../types'
import { burstConfetti } from '../../utils/confetti'
import { formatRelativeTime } from '../../utils/text'

interface QACardProps {
  item: QA
  userId: string
  userName: string
  partnerName: string
}

/** One Ask Each Other question. Partner's answer stays sealed until both have answered. */
export default function QACard({ item, userId, userName, partnerName }: QACardProps) {
  const toast = useToast()

  const myAnswer = item.answers[userId] ?? null
  const partnerEntry = Object.entries(item.answers).find(([uid]) => uid !== userId)
  const partnerAnswer = partnerEntry ? partnerEntry[1] : null
  const bothAnswered = Boolean(myAnswer && partnerAnswer)
  const otherName = partnerAnswer?.name ?? partnerName

  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState('')
  const [sending, setSending] = useState(false)

  const bothRef = useRef(bothAnswered)
  useEffect(() => {
    if (bothAnswered && !bothRef.current) {
      toast.show('Both answers are in — unlocked!', 'heart')
      burstConfetti({ count: 52, spread: 8 })
    }
    bothRef.current = bothAnswered
  }, [bothAnswered, toast])

  const startEditing = () => {
    setDraft(myAnswer?.text ?? '')
    setEditing(true)
  }

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    const text = draft.trim()
    if (!text || sending) return
    setSending(true)
    try {
      await answerQA(item.id, { uid: userId, name: userName }, text.slice(0, 1200))
      setEditing(false)
      setDraft('')
      if (!partnerAnswer) {
        toast.show(`Answer saved — waiting for ${partnerName}`, 'success')
      }
    } catch {
      toast.show('Couldn’t save your answer. Try again.', 'error')
    } finally {
      setSending(false)
    }
  }

  return (
    <div
      className={`glass rounded-[28px] p-5 transition-shadow duration-500 sm:p-6 ${
        bothAnswered ? 'ring-1 ring-blush/45' : ''
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <p className="text-[11px] font-medium text-ink-faint">
          Asked by {item.askedById === userId ? 'you' : item.askedByName} ·{' '}
          {formatRelativeTime(item.createdAt)}
        </p>
        <AnimatePresence>
          {bothAnswered && (
            <motion.span
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.85 }}
              transition={{ type: 'spring', stiffness: 420, damping: 22 }}
              className="inline-flex items-center gap-1 rounded-full border border-blush/50 bg-blush-soft px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-rose"
            >
              <Sparkles size={11} />
              Unlocked
            </motion.span>
          )}
        </AnimatePresence>
      </div>

      <h4 className="mt-2 font-display text-lg font-bold leading-snug text-ink sm:text-xl">
        {item.prompt}
      </h4>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {/* Your answer */}
        <div className="rounded-2xl border border-blush/35 bg-blush-soft p-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-rose">
              Your answer
            </span>
            {myAnswer && !editing && (
              <button
                type="button"
                onClick={startEditing}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-ink-soft transition-colors hover:text-ink"
              >
                <PenLine size={11} />
                Edit
              </button>
            )}
          </div>

          {myAnswer && !editing ? (
            <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-relaxed text-ink">
              {myAnswer.text}
            </p>
          ) : (
            <form onSubmit={handleSubmit} className="mt-2">
              <textarea
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                rows={3}
                maxLength={1200}
                placeholder={myAnswer ? 'Update your answer…' : 'Write your honest answer…'}
                aria-label="Your answer"
                className="field min-h-[88px] resize-none bg-surface-3/70 text-sm leading-relaxed"
              />
              <div className="mt-2 flex gap-2">
                <motion.button
                  type="submit"
                  whileTap={{ scale: 0.96 }}
                  disabled={!draft.trim() || sending}
                  className="btn-primary flex-1 py-2.5 text-xs"
                >
                  {sending ? (
                    <LoaderCircle size={14} className="animate-spin" />
                  ) : (
                    <Send size={13} />
                  )}
                  {myAnswer ? 'Update answer' : 'Send answer'}
                </motion.button>
                {editing && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditing(false)
                      setDraft('')
                    }}
                    className="btn-ghost px-3 py-2.5 text-xs"
                  >
                    <X size={13} />
                    Cancel
                  </button>
                )}
              </div>
            </form>
          )}
        </div>

        {/* Partner's answer — locked until both have replied */}
        <div className="relative">
          <AnimatePresence mode="wait" initial={false}>
            {bothAnswered && partnerAnswer ? (
              <motion.div
                key="revealed"
                initial={{ opacity: 0, rotateY: -42, scale: 0.94 }}
                animate={{ opacity: 1, rotateY: 0, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                transition={{ type: 'spring', stiffness: 240, damping: 22 }}
                style={{ transformStyle: 'preserve-3d', transformPerspective: 800 }}
                className="h-full rounded-2xl border border-matcha/40 bg-matcha-soft p-3.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-moss">
                    {otherName}’s answer
                  </span>
                  <motion.span
                    initial={{ scale: 0, rotate: -30 }}
                    animate={{ scale: 1, rotate: 0 }}
                    transition={{ type: 'spring', stiffness: 480, damping: 18, delay: 0.12 }}
                    className="flex h-5 w-5 items-center justify-center rounded-full bg-btn text-btn-ink"
                  >
                    <Check size={12} strokeWidth={3} />
                  </motion.span>
                </div>
                <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-relaxed text-ink">
                  {partnerAnswer.text}
                </p>
              </motion.div>
            ) : (
              <motion.div
                key={partnerAnswer ? 'waiting' : myAnswer ? 'waiting-mine' : 'locked'}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.2 }}
                className="relative flex h-full min-h-[132px] flex-col items-center justify-center gap-1.5 overflow-hidden rounded-2xl border border-dashed border-line-strong bg-surface-2 p-4 text-center"
              >
                {(partnerAnswer || myAnswer) && (
                  <span className="shimmer pointer-events-none absolute inset-0 opacity-60" />
                )}
                <span className="relative flex h-9 w-9 items-center justify-center rounded-full bg-surface-3 text-ink-soft">
                  {partnerAnswer ? (
                    <Hourglass size={16} className="text-gold" />
                  ) : (
                    <Lock size={16} />
                  )}
                </span>
                <p className="relative font-display text-sm font-bold text-ink">
                  {partnerAnswer
                    ? `${partnerAnswer.name} has answered`
                    : myAnswer
                      ? `Waiting for ${partnerName}…`
                      : 'Sealed until you both answer'}
                </p>
                <p className="relative max-w-[15rem] text-xs leading-relaxed text-ink-soft">
                  {partnerAnswer
                    ? 'Send your answer to unlock what they wrote.'
                    : myAnswer
                      ? 'Their answer will appear here the moment they reply.'
                      : 'No peeking — answer on your side to open theirs.'}
                </p>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  )
}
