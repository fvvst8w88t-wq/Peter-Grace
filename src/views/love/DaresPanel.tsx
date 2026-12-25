import { AnimatePresence, motion } from 'framer-motion'
import {
  Check,
  CheckCircle2,
  Clock3,
  Dices,
  Flame,
  LoaderCircle,
  PartyPopper,
  RotateCcw,
  Send,
  X,
} from 'lucide-react'
import { useEffect, useMemo, useState, type FormEvent } from 'react'
import GlassCard from '../../components/GlassCard'
import { DARES } from '../../constants'
import { deleteDare, sendDare, subscribeDares, updateDareStatus } from '../../firebase'
import { useToast } from '../../hooks/useToast'
import type { Dare, DareStatus } from '../../types'
import { burstConfetti } from '../../utils/confetti'
import { formatRelativeTime } from '../../utils/text'

interface DaresPanelProps {
  userId: string
  userName: string
  partnerId: string | null
  partnerName: string
}

const STATUS_META: Record<
  DareStatus,
  { label: string; className: string; Icon: typeof Clock3 }
> = {
  pending: { label: 'Pending', className: 'border-gold/40 bg-surface-2 text-ink-soft', Icon: Clock3 },
  accepted: { label: 'In progress', className: 'border-matcha/40 bg-matcha-soft text-moss', Icon: Flame },
  done: { label: 'Done', className: 'border-blush/50 bg-blush-soft text-rose', Icon: CheckCircle2 },
}

interface DareCardProps {
  dare: Dare
  userId: string
  partnerName: string
}

function DareCard({ dare, userId, partnerName }: DareCardProps) {
  const toast = useToast()
  const [busy, setBusy] = useState(false)
  const mine = dare.fromId === userId
  const meta = STATUS_META[dare.status]
  const StatusIcon = meta.Icon

  const setStatus = async (status: DareStatus) => {
    if (busy) return
    setBusy(true)
    try {
      await updateDareStatus(dare.id, status)
      if (status === 'accepted') toast.show('Dare accepted — have fun!', 'success')
      if (status === 'done') toast.show('Dare completed — proud of you!', 'heart')
    } catch {
      toast.show('Couldn’t update that dare. Try again.', 'error')
    } finally {
      setBusy(false)
    }
  }

  const handleDelete = async () => {
    if (busy) return
    setBusy(true)
    try {
      await deleteDare(dare.id)
      toast.show('Dare removed', 'info')
    } catch {
      toast.show('Couldn’t remove that dare. Try again.', 'error')
      setBusy(false)
    }
  }

  return (
    <div className="glass rounded-[26px] p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <span
            className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${meta.className}`}
          >
            <StatusIcon size={11} />
            {meta.label}
          </span>
          <p className="mt-2 text-[15px] font-medium leading-relaxed text-ink">{dare.text}</p>
          <p className="mt-1.5 text-[11px] font-medium text-ink-faint">
            {mine ? `From you · to ${partnerName}` : `From ${dare.fromName}`} ·{' '}
            {formatRelativeTime(dare.createdAt)}
          </p>
        </div>
        {mine && dare.status === 'pending' && (
          <button
            type="button"
            onClick={handleDelete}
            disabled={busy}
            aria-label="Cancel dare"
            className="icon-btn -mr-1 -mt-1 hover:text-rose disabled:opacity-50"
          >
            <X size={16} />
          </button>
        )}
      </div>

      {/* Actions */}
      {!mine && dare.status === 'pending' && (
        <div className="mt-3 flex gap-2">
          <motion.button
            type="button"
            whileTap={{ scale: 0.96 }}
            disabled={busy}
            onClick={() => setStatus('accepted')}
            className="btn-primary flex-1 py-2.5 text-[13px]"
          >
            {busy ? <LoaderCircle size={15} className="animate-spin" /> : <Check size={15} strokeWidth={2.6} />}
            Accept dare
          </motion.button>
        </div>
      )}

      {!mine && dare.status === 'accepted' && (
        <div className="mt-3 flex gap-2">
          <motion.button
            type="button"
            whileTap={{ scale: 0.96 }}
            disabled={busy}
            onClick={() => setStatus('done')}
            className="btn-primary flex-1 py-2.5 text-[13px]"
          >
            {busy ? (
              <LoaderCircle size={15} className="animate-spin" />
            ) : (
              <PartyPopper size={15} />
            )}
            I did it!
          </motion.button>
        </div>
      )}

      {mine && dare.status === 'pending' && (
        <p className="mt-2.5 text-[11px] font-medium text-ink-faint">
          Waiting for {partnerName} to accept…
        </p>
      )}

      {mine && dare.status === 'accepted' && (
        <p className="mt-2.5 text-[11px] font-medium text-ink-faint">
          {partnerName} accepted — in progress!
        </p>
      )}

      {dare.status === 'done' && (
        <p className="mt-2.5 text-[11px] font-medium text-ink-faint">
          Completed — a little memory made.
        </p>
      )}
    </div>
  )
}

/** Dares: send a playful challenge, accept it, and mark it done together. */
export default function DaresPanel({ userId, userName, partnerId, partnerName }: DaresPanelProps) {
  const toast = useToast()
  const [items, setItems] = useState<Dare[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)
  const [reloadKey, setReloadKey] = useState(0)
  const [text, setText] = useState('')
  const [sending, setSending] = useState(false)

  useEffect(() => {
    setLoading(true)
    const unsubscribe = subscribeDares(
      (next) => {
        setItems(next)
        setLoading(false)
        setLoadError(false)
      },
      () => {
        setLoadError(true)
        setLoading(false)
      },
    )
    return unsubscribe
  }, [reloadKey])

  const sorted = useMemo(
    () =>
      [...items].sort((a, b) => {
        const aDone = a.status === 'done' ? 1 : 0
        const bDone = b.status === 'done' ? 1 : 0
        return aDone - bDone || b.createdAt - a.createdAt
      }),
    [items],
  )

  const pickDare = () => {
    setText((current) => {
      if (DARES.length === 0) return current
      let next = DARES[Math.floor(Math.random() * DARES.length)]
      if (next === current) next = DARES[(DARES.indexOf(next) + 1) % DARES.length]
      return next
    })
  }

  const handleSend = async (event: FormEvent) => {
    event.preventDefault()
    const value = text.trim()
    if (!value || sending) return
    setSending(true)
    try {
      await sendDare({
        text: value.slice(0, 220),
        fromId: userId,
        fromName: userName,
        toId: partnerId,
      })
      setText('')
      toast.show(`Dare sent to ${partnerName}`, 'success')
      burstConfetti({ count: 50, spread: 9, y: window.innerHeight * 0.3 })
    } catch {
      toast.show('Couldn’t send that dare. Try again.', 'error')
    } finally {
      setSending(false)
    }
  }

  return (
    <div>
      <GlassCard delay={0}>
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-blush-soft text-rose">
            <Dices size={19} />
          </div>
          <div>
            <h3 className="font-display text-lg font-bold text-ink">Soft dares</h3>
            <p className="mt-0.5 text-xs leading-relaxed text-ink-soft">
              Playful little challenges to make each other smile across the miles.
            </p>
          </div>
        </div>

        <form onSubmit={handleSend} className="mt-4">
          <input
            type="text"
            value={text}
            onChange={(event) => setText(event.target.value)}
            maxLength={220}
            placeholder="Write a dare or pick one below…"
            aria-label="Write a dare"
            className="field"
          />
          <div className="mt-2.5 flex gap-2">
            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              onClick={pickDare}
              className="btn-ghost flex-1 py-3 text-[13px] sm:flex-none sm:px-4"
            >
              <Dices size={16} />
              Pick one
            </motion.button>
            <motion.button
              type="submit"
              whileTap={{ scale: 0.96 }}
              disabled={!text.trim() || sending}
              className="btn-primary flex-1 py-3 text-[13px]"
            >
              {sending ? <LoaderCircle size={16} className="animate-spin" /> : <Send size={15} />}
              Send dare
            </motion.button>
          </div>
        </form>
      </GlassCard>

      <div className="mb-2.5 mt-6 flex items-center justify-between px-1">
        <h4 className="eyebrow">Dares{items.length > 0 ? ` · ${items.length}` : ''}</h4>
      </div>

      {loading ? (
        <div className="space-y-3">
          <div className="glass shimmer h-28 overflow-hidden rounded-[26px]" />
          <div className="glass shimmer h-28 overflow-hidden rounded-[26px] opacity-70" />
        </div>
      ) : loadError && items.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-[28px] border border-rose/30 bg-blush-soft px-5 py-8 text-center">
          <p className="font-display text-sm font-bold text-ink">Couldn’t load your dares</p>
          <p className="-mt-1.5 text-xs text-ink-soft">Check your connection and try again.</p>
          <motion.button
            type="button"
            whileTap={{ scale: 0.96 }}
            onClick={() => setReloadKey((key) => key + 1)}
            className="btn-ghost px-4 py-2 text-xs"
          >
            <RotateCcw size={13} />
            Try again
          </motion.button>
        </div>
      ) : sorted.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-[28px] border border-dashed border-line-strong px-5 py-10 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-blush-soft text-rose">
            <Dices size={22} />
          </div>
          <p className="font-display text-sm font-bold text-ink">No dares yet</p>
          <p className="max-w-xs text-xs leading-relaxed text-ink-soft">
            Send the first one above — silly, sweet, or a little brave.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          <AnimatePresence initial={false}>
            {sorted.map((dare, index) => (
              <motion.div
                key={dare.id}
                layout
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.96, transition: { duration: 0.18 } }}
                transition={{
                  type: 'spring',
                  stiffness: 250,
                  damping: 26,
                  delay: Math.min(index, 5) * 0.04,
                }}
              >
                <DareCard dare={dare} userId={userId} partnerName={partnerName} />
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      )}
    </div>
  )
}
