import { AnimatePresence, motion } from 'framer-motion'
import { Lock, LockOpen, Mail, PenLine, RotateCcw, Send } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import GlassCard from '../../components/GlassCard'
import { createSecret, subscribeSecrets } from '../../firebase'
import { useToast } from '../../hooks/useToast'
import type { Secret } from '../../types'
import SecretCard from './SecretCard'

interface SecretsPanelProps {
  userId: string
  userName: string
  partnerName: string
}

/** Sealed letters: write one, choose whether it stays sealed behind an appeal, and read together. */
export default function SecretsPanel({ userId, userName, partnerName }: SecretsPanelProps) {
  const toast = useToast()
  const [items, setItems] = useState<Secret[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)
  const [reloadKey, setReloadKey] = useState(0)

  const [composerOpen, setComposerOpen] = useState(false)
  const [title, setTitle] = useState('')
  const [content, setContent] = useState('')
  const [sealed, setSealed] = useState(true)
  const [sending, setSending] = useState(false)

  useEffect(() => {
    setLoading(true)
    const unsubscribe = subscribeSecrets(
      (next) => {
        setItems(next)
        setLoading(false)
        setLoadError(false)
      },
      (err) => {
        console.error('[SecretsPanel] failed to load letters:', err)
        setLoadError(true)
        setLoading(false)
      },
      userId,
    )
    return unsubscribe
  }, [reloadKey, userId])

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    const cleanContent = content.trim()
    if (!cleanContent || sending) return
    setSending(true)
    try {
      await createSecret({
        title: title.trim().slice(0, 80),
        content: cleanContent.slice(0, 4000),
        sealed,
        authorId: userId,
        authorName: userName,
      })
      setTitle('')
      setContent('')
      setSealed(true)
      setComposerOpen(false)
      toast.show(
        sealed ? `Sealed letter tucked away for ${partnerName}` : 'Open letter shared with your love',
        'heart',
      )
    } catch {
      toast.show('Couldn’t save that letter. Check your connection and try again.', 'error')
    } finally {
      setSending(false)
    }
  }

  return (
    <div>
      <GlassCard delay={0}>
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-blush-soft text-rose">
              <Mail size={19} />
            </div>
            <div>
              <h3 className="font-display text-lg font-bold text-ink">Sealed letters</h3>
              <p className="mt-0.5 text-xs leading-relaxed text-ink-soft">
                Write something honest. Seal it, and {partnerName} can only open it if you accept
                their appeal.
              </p>
            </div>
          </div>
        </div>

        <AnimatePresence initial={false} mode="wait">
          {composerOpen ? (
            <motion.form
              key="composer"
              onSubmit={handleSubmit}
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
              className="overflow-hidden"
            >
              <div className="mt-4 space-y-2.5">
                <input
                  type="text"
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                  maxLength={80}
                  placeholder="Title (optional) — e.g. For a hard day"
                  aria-label="Letter title"
                  className="field"
                />
                <textarea
                  value={content}
                  onChange={(event) => setContent(event.target.value)}
                  rows={5}
                  maxLength={4000}
                  placeholder={`Dear ${partnerName}, …`}
                  aria-label="Letter content"
                  className="field min-h-[140px] resize-y leading-relaxed"
                />

                <div className="grid grid-cols-2 gap-2" role="group" aria-label="Letter privacy">
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.97 }}
                    onClick={() => setSealed(true)}
                    aria-pressed={sealed}
                    className={`flex items-start gap-2.5 rounded-2xl border p-3 text-left transition-colors duration-200 ${
                      sealed
                        ? 'border-blush bg-blush-soft'
                        : 'border-line bg-surface-2 hover:border-line-strong'
                    }`}
                  >
                    <Lock
                      size={16}
                      className={`mt-0.5 shrink-0 ${sealed ? 'text-rose' : 'text-ink-soft'}`}
                    />
                    <span>
                      <span className="block font-display text-[13px] font-bold text-ink">
                        Seal it
                      </span>
                      <span className="mt-0.5 block text-[11px] leading-snug text-ink-soft">
                        Opens only if you accept an appeal.
                      </span>
                    </span>
                  </motion.button>
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.97 }}
                    onClick={() => setSealed(false)}
                    aria-pressed={!sealed}
                    className={`flex items-start gap-2.5 rounded-2xl border p-3 text-left transition-colors duration-200 ${
                      !sealed
                        ? 'border-matcha bg-matcha-soft'
                        : 'border-line bg-surface-2 hover:border-line-strong'
                    }`}
                  >
                    <LockOpen
                      size={16}
                      className={`mt-0.5 shrink-0 ${!sealed ? 'text-moss' : 'text-ink-soft'}`}
                    />
                    <span>
                      <span className="block font-display text-[13px] font-bold text-ink">
                        Leave it open
                      </span>
                      <span className="mt-0.5 block text-[11px] leading-snug text-ink-soft">
                        {partnerName} can read it right away.
                      </span>
                    </span>
                  </motion.button>
                </div>

                <div className="flex gap-2 pt-1">
                  <motion.button
                    type="submit"
                    whileTap={{ scale: 0.96 }}
                    disabled={!content.trim() || sending}
                    className="btn-primary flex-1 py-3 text-[13px]"
                  >
                    <Send size={15} />
                    {sending ? 'Tucking it away…' : sealed ? 'Seal & keep' : 'Share letter'}
                  </motion.button>
                  <button
                    type="button"
                    onClick={() => setComposerOpen(false)}
                    disabled={sending}
                    className="btn-ghost px-4 py-3 text-[13px]"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            </motion.form>
          ) : (
            <motion.button
              key="open-composer"
              type="button"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              whileTap={{ scale: 0.97 }}
              onClick={() => setComposerOpen(true)}
              className="btn-primary mt-4 w-full py-3.5 text-sm"
            >
              <PenLine size={16} />
              Write a letter
            </motion.button>
          )}
        </AnimatePresence>
      </GlassCard>

      <div className="mb-2.5 mt-6 flex items-center justify-between px-1">
        <h4 className="eyebrow">Letters{items.length > 0 ? ` · ${items.length}` : ''}</h4>
      </div>

      {loading ? (
        <div className="space-y-3">
          <div className="glass shimmer h-72 overflow-hidden rounded-[28px]" />
          <div className="glass shimmer h-72 overflow-hidden rounded-[28px] opacity-70" />
        </div>
      ) : loadError && items.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-[28px] border border-rose/30 bg-blush-soft px-5 py-8 text-center">
          <p className="font-display text-sm font-bold text-ink">Couldn’t load your letters</p>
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
      ) : items.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-[28px] border border-dashed border-line-strong px-5 py-10 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-blush-soft text-rose">
            <Mail size={22} />
          </div>
          <p className="font-display text-sm font-bold text-ink">No letters in the vault yet</p>
          <p className="max-w-xs text-xs leading-relaxed text-ink-soft">
            Write the first one above — a secret, a soft confession, or a note for a rainy day.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          <AnimatePresence initial={false}>
            {items.map((secret, index) => (
              <motion.div
                key={secret.id}
                layout
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.96, transition: { duration: 0.18 } }}
                transition={{
                  type: 'spring',
                  stiffness: 240,
                  damping: 26,
                  delay: Math.min(index, 5) * 0.045,
                }}
              >
                <SecretCard
                  secret={secret}
                  userId={userId}
                  userName={userName}
                  partnerName={partnerName}
                />
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      )}
    </div>
  )
}
