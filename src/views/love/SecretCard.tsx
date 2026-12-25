import { AnimatePresence, motion } from 'framer-motion'
import {
  Check,
  Hourglass,
  LoaderCircle,
  Lock,
  LockOpen,
  MailQuestion,
  PenLine,
  Send,
  Trash2,
  X,
} from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { deleteSecret, respondToAppeal, sendSecretAppeal, unsealSecret } from '../../firebase'
import { useToast } from '../../hooks/useToast'
import type { Secret } from '../../types'
import { burstConfetti } from '../../utils/confetti'
import { formatRelativeTime } from '../../utils/text'
import Envelope from './Envelope'

interface SecretCardProps {
  secret: Secret
  userId: string
  userName: string
  partnerName: string
}

/**
 * One letter in the Secrets vault.
 * - Authors can read their own letters and answer appeals.
 * - Partners see a locked envelope until their appeal is accepted.
 */
export default function SecretCard({ secret, userId, userName, partnerName }: SecretCardProps) {
  const toast = useToast()
  const isMine = secret.authorId === userId
  const readable = isMine || !secret.sealed || secret.unlocked
  const appeal = secret.appeal
  const appealStatus = appeal?.status ?? null
  const pendingAppeal = appealStatus === 'pending'
  const declinedAppeal = appealStatus === 'declined'

  const [revealed, setRevealed] = useState(false)
  const [shakeSignal, setShakeSignal] = useState(0)
  const [appealOpen, setAppealOpen] = useState(false)
  const [appealDraft, setAppealDraft] = useState('')
  const [sendingAppeal, setSendingAppeal] = useState(false)
  const [responding, setResponding] = useState<'accept' | 'decline' | null>(null)
  const [unsealing, setUnsealing] = useState(false)
  const [deleting, setDeleting] = useState(false)

  const previousUnlocked = useRef(secret.unlocked)
  const hasMounted = useRef(false)

  /* Auto-open + celebrate when an appeal is accepted (or the author unseals) */
  useEffect(() => {
    const wasUnlocked = previousUnlocked.current
    previousUnlocked.current = secret.unlocked
    if (secret.unlocked && !wasUnlocked && hasMounted.current) {
      setRevealed(true)
      if (!isMine) {
        toast.show(
          appealStatus === 'accepted'
            ? `${secret.authorName} accepted your appeal — opening the letter`
            : `${secret.authorName} opened a sealed letter for you`,
          'heart',
        )
        burstConfetti({ count: 62, spread: 10 })
      }
    }
    hasMounted.current = true
  }, [secret.unlocked, isMine, secret.authorName, appealStatus, toast])

  const handleEnvelopeClick = () => {
    if (!readable) {
      setShakeSignal((value) => value + 1)
      return
    }
    setRevealed((value) => !value)
  }

  const handleAccept = async () => {
    if (responding) return
    setResponding('accept')
    try {
      await respondToAppeal(secret.id, true)
      setRevealed(true)
      toast.show('Appeal accepted — the letter is open', 'success')
      burstConfetti({ count: 64, spread: 10 })
    } catch {
      toast.show('Couldn’t accept that appeal. Try again.', 'error')
    } finally {
      setResponding(null)
    }
  }

  const handleDecline = async () => {
    if (responding) return
    setResponding('decline')
    try {
      await respondToAppeal(secret.id, false)
      toast.show('Appeal declined — maybe a tiny hint next time?', 'info')
    } catch {
      toast.show('Couldn’t update that appeal. Try again.', 'error')
    } finally {
      setResponding(null)
    }
  }

  const handleAppealSubmit = async (event: FormEvent) => {
    event.preventDefault()
    const message = appealDraft.trim()
    if (!message || sendingAppeal) return
    setSendingAppeal(true)
    try {
      await sendSecretAppeal(secret.id, { uid: userId, name: userName }, message.slice(0, 240))
      setAppealDraft('')
      setAppealOpen(false)
      toast.show(`Appeal sent to ${secret.authorName}`, 'success')
    } catch {
      toast.show('Couldn’t send that appeal. Try again.', 'error')
    } finally {
      setSendingAppeal(false)
    }
  }

  const handleUnseal = async () => {
    if (unsealing) return
    setUnsealing(true)
    try {
      await unsealSecret(secret.id)
      setRevealed(true)
      toast.show(`Letter opened for ${partnerName}`, 'success')
    } catch {
      toast.show('Couldn’t open that letter just now.', 'error')
    } finally {
      setUnsealing(false)
    }
  }

  const handleDelete = async () => {
    if (deleting) return
    if (!window.confirm('Delete this letter for both of you? This can’t be undone.')) return
    setDeleting(true)
    try {
      await deleteSecret(secret.id)
      toast.show('Letter deleted', 'info')
    } catch {
      toast.show('Couldn’t delete that letter. Try again.', 'error')
      setDeleting(false)
    }
  }

  const title = secret.title || (secret.sealed ? 'A sealed letter' : 'An open letter')
  const badgeLabel = !secret.sealed ? 'Open' : secret.unlocked ? 'Unsealed' : 'Sealed'
  const showSealedBadge = secret.sealed && !secret.unlocked
  const snippet = secret.content.length > 110 ? `${secret.content.slice(0, 110).trimEnd()}…` : secret.content

  return (
    <div className="glass rounded-[28px] p-5 sm:p-6">
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h4 className="truncate font-display text-base font-bold text-ink">{title}</h4>
            <span
              className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                showSealedBadge
                  ? 'border-blush/50 bg-blush-soft text-rose'
                  : 'border-line bg-surface-2 text-ink-soft'
              }`}
            >
              {showSealedBadge ? <Lock size={10} /> : <LockOpen size={10} />}
              {badgeLabel}
            </span>
          </div>
          <p className="mt-1 text-xs text-ink-faint">
            {isMine ? 'From you' : `From ${secret.authorName}`} · {formatRelativeTime(secret.createdAt)}
          </p>
        </div>
        {isMine && (
          <button
            type="button"
            onClick={handleDelete}
            disabled={deleting}
            aria-label="Delete letter"
            className="icon-btn -mr-1 -mt-1 hover:text-rose disabled:opacity-50"
          >
            <Trash2 size={15} />
          </button>
        )}
      </div>

      {/* Author's appeal inbox */}
      {isMine && pendingAppeal && appeal && (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="mt-3 rounded-2xl border border-blush/50 bg-blush-soft p-3.5"
        >
          <p className="flex items-center gap-2 text-xs font-bold text-rose">
            <MailQuestion size={14} />
            {appeal.fromName} is asking to open this letter
          </p>
          <p className="mt-2 rounded-xl bg-surface-3 px-3 py-2 text-sm italic leading-relaxed text-ink">
            “{appeal.message}”
          </p>
          <div className="mt-3 flex gap-2">
            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              onClick={handleAccept}
              disabled={responding !== null}
              className="btn-primary flex-1 py-2.5 text-[13px]"
            >
              {responding === 'accept' ? (
                <LoaderCircle size={15} className="animate-spin" />
              ) : (
                <Check size={15} strokeWidth={2.6} />
              )}
              Accept &amp; unlock
            </motion.button>
            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              onClick={handleDecline}
              disabled={responding !== null}
              className="btn-ghost px-3.5 py-2.5 text-[13px]"
            >
              {responding === 'decline' ? (
                <LoaderCircle size={15} className="animate-spin" />
              ) : (
                <X size={15} />
              )}
              Decline
            </motion.button>
          </div>
        </motion.div>
      )}

      {/* Envelope */}
      <div className="mt-2">
        <Envelope
          open={revealed && readable}
          locked={!readable}
          onClick={handleEnvelopeClick}
          shakeSignal={shakeSignal}
          ariaLabel={
            readable
              ? `${revealed ? 'Fold' : 'Open'} letter ${secret.title || 'from ' + secret.authorName}`
              : `Sealed letter from ${secret.authorName} — tap to rattle it`
          }
          title={secret.title || `Dear ${partnerName}`}
          snippet={snippet}
        />
      </div>

      {/* Hint under the envelope */}
      {readable ? (
        <p className="mt-1 text-center text-[11px] font-medium text-ink-faint">
          Tap the envelope to {revealed ? 'fold it back' : 'open it'}
        </p>
      ) : (
        <p className="mt-1 text-center text-[11px] font-medium text-ink-faint">
          {pendingAppeal ? 'Sealed tight — your appeal is on its way' : 'Sealed tight — tap it to rattle the lock'}
        </p>
      )}

      {/* Partner's appeal flow (when the letter is locked to them) */}
      {!readable && (
        <div className="mt-3">
          {pendingAppeal ? (
            <div className="flex items-center justify-center gap-2 rounded-2xl border border-line bg-surface-2 px-3.5 py-3 text-xs font-semibold text-ink-soft">
              <Hourglass size={14} className="text-gold" />
              Appeal sent — waiting for {secret.authorName}
            </div>
          ) : (
            <>
              {declinedAppeal && (
                <p className="mb-2 text-center text-xs font-medium text-rose">
                  Your last appeal was declined — try again with extra sweetness.
                </p>
              )}
              <AnimatePresence initial={false} mode="wait">
                {appealOpen ? (
                  <motion.form
                    key="appeal-form"
                    onSubmit={handleAppealSubmit}
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                    className="overflow-hidden"
                  >
                    <div className="rounded-2xl border border-line bg-surface-2 p-2.5">
                      <textarea
                        value={appealDraft}
                        onChange={(event) => setAppealDraft(event.target.value)}
                        rows={2}
                        maxLength={240}
                        placeholder={`Tell ${secret.authorName} why this letter is worth opening…`}
                        aria-label="Appeal message"
                        className="w-full resize-none bg-transparent px-1.5 py-1 text-sm leading-relaxed text-ink outline-none placeholder:text-ink-faint"
                      />
                      <div className="mt-1 flex justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => setAppealOpen(false)}
                          className="rounded-xl px-3 py-2 text-xs font-semibold text-ink-soft transition-colors hover:text-ink"
                        >
                          Not yet
                        </button>
                        <motion.button
                          type="submit"
                          whileTap={{ scale: 0.96 }}
                          disabled={!appealDraft.trim() || sendingAppeal}
                          className="btn-primary px-3.5 py-2 text-xs"
                        >
                          {sendingAppeal ? (
                            <LoaderCircle size={13} className="animate-spin" />
                          ) : (
                            <Send size={13} />
                          )}
                          Send appeal
                        </motion.button>
                      </div>
                    </div>
                  </motion.form>
                ) : (
                  <motion.button
                    key="appeal-button"
                    type="button"
                    whileTap={{ scale: 0.96 }}
                    onClick={() => setAppealOpen(true)}
                    className="btn-primary w-full py-3 text-sm"
                  >
                    <MailQuestion size={16} />
                    {declinedAppeal ? 'Appeal again' : 'Appeal to open'}
                  </motion.button>
                )}
              </AnimatePresence>
            </>
          )}
        </div>
      )}

      {/* Letter body revealed beneath the envelope */}
      <AnimatePresence initial={false}>
        {readable && revealed && (
          <motion.div
            key="letter-body"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.36, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden"
          >
            <div className="mt-3 border-t border-line pt-4">
              <p className="whitespace-pre-wrap break-words text-[15px] leading-relaxed text-ink">
                {secret.content}
              </p>
              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-[11px] font-medium text-ink-faint">
                <span className="inline-flex items-center gap-1.5">
                  <PenLine size={12} />
                  {isMine ? 'Written by you' : `Written by ${secret.authorName}`} ·{' '}
                  {formatRelativeTime(secret.createdAt)}
                </span>
                {isMine && secret.sealed && !secret.unlocked && !pendingAppeal && (
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.95 }}
                    onClick={handleUnseal}
                    disabled={unsealing}
                    className="btn-ghost px-3 py-1.5 text-[11px]"
                  >
                    {unsealing ? (
                      <LoaderCircle size={12} className="animate-spin" />
                    ) : (
                      <LockOpen size={12} />
                    )}
                    Open for {partnerName}
                  </motion.button>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
