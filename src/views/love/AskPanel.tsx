import { motion } from 'framer-motion'
import { Dices, LoaderCircle, MessageCircleHeart, RotateCcw, Send } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import GlassCard from '../../components/GlassCard'
import { ASK_PROMPTS } from '../../constants'
import { createQA, subscribeQA } from '../../firebase'
import { useToast } from '../../hooks/useToast'
import type { QA } from '../../types'
import QACard from './QACard'

interface AskPanelProps {
  userId: string
  userName: string
  partnerName: string
}

/** Ask Each Other: share a question, both answer, then both answers reveal. */
export default function AskPanel({ userId, userName, partnerName }: AskPanelProps) {
  const toast = useToast()
  const [items, setItems] = useState<QA[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)
  const [reloadKey, setReloadKey] = useState(0)
  const [prompt, setPrompt] = useState('')
  const [asking, setAsking] = useState(false)

  useEffect(() => {
    setLoading(true)
    const unsubscribe = subscribeQA(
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

  const pickPrompt = () => {
    setPrompt((current) => {
      if (ASK_PROMPTS.length === 0) return current
      let next = ASK_PROMPTS[Math.floor(Math.random() * ASK_PROMPTS.length)]
      if (next === current) {
        next = ASK_PROMPTS[(ASK_PROMPTS.indexOf(next) + 1) % ASK_PROMPTS.length]
      }
      return next
    })
  }

  const handleAsk = async (event: FormEvent) => {
    event.preventDefault()
    const text = prompt.trim()
    if (!text || asking) return
    setAsking(true)
    try {
      await createQA({ prompt: text.slice(0, 240), askedById: userId, askedByName: userName })
      setPrompt('')
      toast.show('Question sent to both of you', 'success')
    } catch {
      toast.show('Couldn’t ask that right now. Try again.', 'error')
    } finally {
      setAsking(false)
    }
  }

  return (
    <div>
      <GlassCard delay={0}>
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-matcha-soft text-moss">
            <MessageCircleHeart size={19} />
          </div>
          <div>
            <h3 className="font-display text-lg font-bold text-ink">Ask each other</h3>
            <p className="mt-0.5 text-xs leading-relaxed text-ink-soft">
              Same question, two honest answers. Neither of you sees the other’s until you’ve both
              replied.
            </p>
          </div>
        </div>

        <form onSubmit={handleAsk} className="mt-4">
          <textarea
            value={prompt}
            onChange={(event) => setPrompt(event.target.value)}
            rows={2}
            maxLength={240}
            placeholder="Pick a prompt below or write your own…"
            aria-label="Question to ask each other"
            className="field min-h-[76px] resize-none leading-relaxed"
          />
          <div className="mt-2.5 flex gap-2">
            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              onClick={pickPrompt}
              className="btn-ghost flex-1 py-3 text-[13px] sm:flex-none sm:px-4"
            >
              <Dices size={16} />
              Surprise me
            </motion.button>
            <motion.button
              type="submit"
              whileTap={{ scale: 0.96 }}
              disabled={!prompt.trim() || asking}
              className="btn-primary flex-1 py-3 text-[13px]"
            >
              {asking ? (
                <LoaderCircle size={16} className="animate-spin" />
              ) : (
                <Send size={15} />
              )}
              Ask
            </motion.button>
          </div>
        </form>
      </GlassCard>

      <div className="mb-2.5 mt-6 flex items-center justify-between px-1">
        <h4 className="eyebrow">Questions{items.length > 0 ? ` · ${items.length}` : ''}</h4>
      </div>

      {loading ? (
        <div className="space-y-3">
          <div className="glass shimmer h-44 overflow-hidden rounded-[28px]" />
          <div className="glass shimmer h-44 overflow-hidden rounded-[28px] opacity-70" />
        </div>
      ) : loadError && items.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-[28px] border border-rose/30 bg-blush-soft px-5 py-8 text-center">
          <p className="font-display text-sm font-bold text-ink">Couldn’t load your questions</p>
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
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-matcha-soft text-moss">
            <MessageCircleHeart size={22} />
          </div>
          <p className="font-display text-sm font-bold text-ink">No questions on the table yet</p>
          <p className="max-w-xs text-xs leading-relaxed text-ink-soft">
            Ask the first one above — you might learn something new about each other.
          </p>
        </div>
      ) : (
        <div className="space-y-3.5">
          {items.map((item, index) => (
            <motion.div
              key={item.id}
              layout
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                type: 'spring',
                stiffness: 240,
                damping: 26,
                delay: Math.min(index, 5) * 0.045,
              }}
            >
              <QACard item={item} userId={userId} userName={userName} partnerName={partnerName} />
            </motion.div>
          ))}
        </div>
      )}
    </div>
  )
}
