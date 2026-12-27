import { AnimatePresence, motion } from 'framer-motion'
import { Info, LoaderCircle, RotateCcw, Send, Sparkles } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { addCoachMessage, clearCoachMessages, subscribeCoachMessages } from '../firebase'
import { useToast } from '../hooks/useToast'
import type { CoachMessage } from '../types'
import { initialsOf } from '../utils/text'

interface CoachProps {
  userId: string
  userName: string
  partnerName: string
  myAvatar: string | null
  partnerAvatar: string | null
}

function formatMessageTime(ts: number): string {
  if (!ts) return ''
  const date = new Date(ts)
  if (Number.isNaN(date.getTime())) return ''
  const sameDay = date.toDateString() === new Date().toDateString()
  const time = date.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })
  if (sameDay) return time
  return `${date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} · ${time}`
}

function AvatarCircle({
  name,
  src,
  isCoach,
}: {
  name: string
  src?: string | null
  isCoach?: boolean
}) {
  if (isCoach) {
    return (
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-lavender-soft text-lavender ring-1 ring-lavender/30">
        <Sparkles size={14} />
      </div>
    )
  }
  return (
    <div className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full border border-line bg-surface-3">
      {src ? (
        <img
          src={src}
          alt={name}
          referrerPolicy="no-referrer"
          className="h-full w-full object-cover"
        />
      ) : (
        <span className="font-display text-[11px] font-bold text-moss">{initialsOf(name)}</span>
      )}
    </div>
  )
}

/** Shared real-time group chat with an on-demand AI Relationship Coach (/api/coach). */
export default function Coach({
  userId,
  userName,
  partnerName,
  myAvatar,
  partnerAvatar,
}: CoachProps) {
  const toast = useToast()
  const [messages, setMessages] = useState<CoachMessage[]>([])
  const [loading, setLoading] = useState(true)
  const [text, setText] = useState('')
  const [sending, setSending] = useState(false)
  const [askingCoach, setAskingCoach] = useState(false)
  const listRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    const unsub = subscribeCoachMessages(
      (next) => {
        setMessages(next)
        setLoading(false)
      },
      () => {
        setLoading(false)
      },
    )
    return unsub
  }, [])

  useEffect(() => {
    if (loading) return
    const frame = window.requestAnimationFrame(() => {
      const el = listRef.current
      if (!el) return
      el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' })
    })
    return () => window.cancelAnimationFrame(frame)
  }, [messages, loading])

  const handleSend = async (e: FormEvent) => {
    e.preventDefault()
    const clean = text.trim()
    if (!clean || sending) return
    setSending(true)
    try {
      await addCoachMessage({
        senderId: userId,
        senderName: userName,
        role: 'user',
        text: clean.slice(0, 2000),
      })
      setText('')
    } catch {
      toast.show('Couldn’t send message right now.', 'error')
    } finally {
      setSending(false)
    }
  }

  const handleAskCoach = async () => {
    if (askingCoach) return
    setAskingCoach(true)
    try {
      const res = await fetch('/api/coach', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          partnerNames: [userName, partnerName],
          messages: messages.slice(-20).map((m) => ({
            senderName: m.senderName,
            role: m.role,
            text: m.text,
          })),
        }),
      })

      const data = (await res.json()) as { reply?: string; error?: string }
      if (!res.ok || !data.reply) {
        throw new Error(data.error || 'Coach unavailable')
      }

      await addCoachMessage({
        senderId: 'ai-coach',
        senderName: 'Love Coach',
        role: 'assistant',
        text: data.reply,
      })
    } catch (caught) {
      toast.show(
        caught instanceof Error ? caught.message : 'Couldn’t reach the AI coach right now.',
        'error',
      )
    } finally {
      setAskingCoach(false)
    }
  }

  const handleClear = async () => {
    if (messages.length === 0) return
    if (!window.confirm('Clear this conversation and start a fresh topic?')) return
    try {
      await clearCoachMessages()
      toast.show('Started a fresh session', 'info')
    } catch {
      toast.show('Couldn’t clear the session right now.', 'error')
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-[520px] min-w-0 flex-col gap-4 overflow-x-hidden pb-28">
      <motion.header
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
        className="flex items-start justify-between gap-3 px-1"
      >
        <div className="min-w-0">
          <p className="eyebrow">Shared space</p>
          <h2 className="mt-1 font-display text-2xl font-extrabold text-ink sm:text-3xl">
            Relationship Coach
          </h2>
        </div>
        {messages.length > 0 && (
          <button
            type="button"
            onClick={handleClear}
            className="btn-ghost mt-1 shrink-0 px-3 py-1.5 text-xs"
          >
            <RotateCcw size={13} />
            New topic
          </button>
        )}
      </motion.header>

      {/* Disclaimer */}
      <div className="glass-soft flex items-start gap-2.5 rounded-2xl px-3.5 py-2.5 text-[11px] leading-relaxed text-ink-soft">
        <Info size={14} className="mt-0.5 shrink-0 text-lavender" />
        <p>
          This is an AI relationship coach inspired by Gottman, EFT, and the 5 Love Languages — not
          a licensed therapist.
        </p>
      </div>

      {/* Chat Thread */}
      <div className="glass flex min-h-[300px] w-full min-w-0 flex-col overflow-hidden rounded-[28px] p-4">
        <div
          ref={listRef}
          className="no-scrollbar flex-1 min-h-[260px] max-h-[55dvh] space-y-3 overflow-y-auto scroll-smooth pr-0.5"
        >
          {loading ? (
            <div className="glass shimmer h-32 rounded-2xl" />
          ) : messages.length === 0 ? (
            <div className="flex h-full min-h-[200px] flex-col items-center justify-center gap-2 text-center">
              <div className="flex h-11 w-11 items-center justify-center rounded-full bg-lavender-soft text-lavender">
                <Sparkles size={20} />
              </div>
              <p className="font-display text-sm font-bold text-ink">
                A safe space for the two of you
              </p>
              <p className="max-w-xs text-xs leading-relaxed text-ink-soft">
                Talk together here anytime, and tap <strong>Ask Coach</strong> whenever you’d like
                gentle questions or a balanced perspective.
              </p>
            </div>
          ) : (
            <AnimatePresence initial={false}>
              {messages.map((msg) => {
                const isCoach = msg.role === 'assistant'
                const isMine = !isCoach && msg.senderId === userId
                return (
                  <motion.div
                    key={msg.id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    className={`flex items-end gap-2 ${isMine ? 'flex-row-reverse' : 'flex-row'}`}
                  >
                    <AvatarCircle
                      name={isCoach ? 'Coach' : msg.senderName || (isMine ? userName : partnerName)}
                      src={isCoach ? null : isMine ? myAvatar : partnerAvatar}
                      isCoach={isCoach}
                    />
                    <div
                      className={`min-w-0 max-w-[82%] rounded-2xl text-sm shadow-soft ${
                        isCoach
                          ? 'rounded-bl-md border border-lavender/50 bg-surface-3 p-4 text-ink'
                          : isMine
                            ? 'rounded-br-md bg-btn px-3.5 py-2.5 text-btn-ink'
                            : 'rounded-bl-md border border-line bg-surface-3 px-3.5 py-2.5 text-ink'
                      }`}
                    >
                      <div
                        className={`mb-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 ${
                          isMine ? 'justify-end' : ''
                        }`}
                      >
                        {isCoach ? (
                          <span className="inline-flex items-center rounded-full bg-lavender px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-btn-ink">
                            Coach
                          </span>
                        ) : (
                          <span className="text-[11px] font-bold">
                            {msg.senderName || (isMine ? userName : partnerName)}
                          </span>
                        )}
                        <span
                          className={`text-[10px] tabular-nums ${
                            isMine ? 'opacity-75' : 'text-ink-faint'
                          }`}
                        >
                          {formatMessageTime(msg.ts)}
                        </span>
                      </div>
                      <p className="whitespace-pre-wrap break-words leading-relaxed">{msg.text}</p>
                    </div>
                  </motion.div>
                )
              })}
            </AnimatePresence>
          )}
        </div>

        {/* Ask Coach action */}
        <div className="mt-3 flex justify-center border-t border-line pt-3">
          <motion.button
            type="button"
            whileTap={{ scale: 0.96 }}
            disabled={askingCoach}
            onClick={handleAskCoach}
            className="inline-flex items-center gap-1.5 rounded-full border border-lavender/40 bg-lavender-soft px-4 py-2 font-display text-xs font-bold text-lavender transition-colors hover:bg-lavender hover:text-white disabled:opacity-50"
          >
            {askingCoach ? (
              <LoaderCircle size={14} className="animate-spin" />
            ) : (
              <Sparkles size={14} />
            )}
            {askingCoach ? 'Coach is reflecting…' : 'Ask Coach'}
          </motion.button>
        </div>
      </div>

      {/* Message Composer */}
      <form onSubmit={handleSend} className="flex w-full min-w-0 items-center gap-2">
        <input
          type="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={2000}
          placeholder="Message Grace..."
          className="field min-w-0 flex-1"
        />
        <motion.button
          type="submit"
          whileTap={{ scale: 0.92 }}
          disabled={!text.trim() || sending}
          aria-label="Send message"
          className="btn-primary h-11 w-11 shrink-0 p-0"
        >
          {sending ? <LoaderCircle size={16} className="animate-spin" /> : <Send size={16} />}
        </motion.button>
      </form>
    </div>
  )
}
