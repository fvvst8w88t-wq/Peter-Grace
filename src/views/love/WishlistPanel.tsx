import { AnimatePresence, motion } from 'framer-motion'
import { Check, ListTodo, Plus, Trash2 } from 'lucide-react'
import { useEffect, useMemo, useState, type FormEvent } from 'react'
import GlassCard from '../../components/GlassCard'
import { WISHLIST_CATEGORIES } from '../../constants'
import {
  addWishlistItem,
  deleteWishlistItem,
  subscribeWishlists,
  toggleWishlistItem,
} from '../../firebase'
import { useToast } from '../../hooks/useToast'
import type { WishlistCategory, WishlistItem } from '../../types'
import { burstConfetti } from '../../utils/confetti'

interface WishlistPanelProps {
  userId: string
  userName: string
}

/** Shared Wishlist across Movies, Books, Trips, Plans, and Other. */
export default function WishlistPanel({ userId, userName }: WishlistPanelProps) {
  const toast = useToast()
  const [items, setItems] = useState<WishlistItem[]>([])
  const [loading, setLoading] = useState(true)
  const [title, setTitle] = useState('')
  const [category, setCategory] = useState<WishlistCategory>('movies')
  const [filter, setFilter] = useState<'all' | WishlistCategory>('all')
  const [adding, setAdding] = useState(false)

  useEffect(() => {
    const unsub = subscribeWishlists(
      (next) => {
        setItems(next)
        setLoading(false)
      },
      () => {
        setLoading(false)
      },
    )
    return unsub
  }, [])

  const filtered = useMemo(
    () => (filter === 'all' ? items : items.filter((item) => item.category === filter)),
    [items, filter],
  )

  const handleAdd = async (e: FormEvent) => {
    e.preventDefault()
    const clean = title.trim()
    if (!clean || adding) return
    setAdding(true)
    try {
      await addWishlistItem({
        title: clean.slice(0, 120),
        category,
        addedById: userId,
        addedByName: userName,
      })
      setTitle('')
      toast.show('Added to your wishlist', 'success')
    } catch {
      toast.show('Couldn’t add that item right now.', 'error')
    } finally {
      setAdding(false)
    }
  }

  const handleToggle = async (item: WishlistItem) => {
    const nextDone = !item.done
    try {
      await toggleWishlistItem(item.id, nextDone)
      if (nextDone) {
        burstConfetti({ y: window.innerHeight * 0.45, count: 40, spread: 8 })
      }
    } catch {
      toast.show('Couldn’t update that item.', 'error')
    }
  }

  const handleDelete = async (id: string) => {
    try {
      await deleteWishlistItem(id)
    } catch {
      toast.show('Couldn’t delete that item.', 'error')
    }
  }

  return (
    <div className="space-y-4">
      <GlassCard delay={0}>
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-matcha-soft text-moss">
            <ListTodo size={19} />
          </div>
          <div className="min-w-0">
            <h3 className="font-display text-lg font-bold text-ink">Shared wishlist</h3>
            <p className="text-xs text-ink-soft">
              Movies to watch, books to read, trips &amp; plans together.
            </p>
          </div>
        </div>

        <form onSubmit={handleAdd} className="mt-4 space-y-2.5">
          <div className="flex gap-2">
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={120}
              placeholder="Add something to do together…"
              className="field min-w-0 flex-1"
            />
            <motion.button
              type="submit"
              whileTap={{ scale: 0.94 }}
              disabled={!title.trim() || adding}
              aria-label="Add wishlist item"
              className="btn-primary shrink-0 px-4"
            >
              <Plus size={17} />
            </motion.button>
          </div>

          <div className="no-scrollbar flex w-full flex-nowrap items-center gap-1.5 overflow-x-auto pb-0.5">
            {WISHLIST_CATEGORIES.map((cat) => {
              const active = category === cat.id
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategory(cat.id)}
                  className={`shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                    active
                      ? 'border-matcha bg-matcha-soft text-moss'
                      : 'border-line bg-surface-2 text-ink-soft hover:text-ink'
                  }`}
                >
                  {cat.label}
                </button>
              )
            })}
          </div>
        </form>
      </GlassCard>

      {/* Category filter */}
      <div className="no-scrollbar flex w-full flex-nowrap items-center gap-1.5 overflow-x-auto px-1">
        <button
          type="button"
          onClick={() => setFilter('all')}
          className={`shrink-0 rounded-full border px-3 py-1 text-[11px] font-bold transition-colors ${
            filter === 'all'
              ? 'border-transparent bg-btn text-btn-ink'
              : 'border-line bg-surface-2 text-ink-soft'
          }`}
        >
          All ({items.length})
        </button>
        {WISHLIST_CATEGORIES.map((cat) => {
          const active = filter === cat.id
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => setFilter(cat.id)}
              className={`shrink-0 rounded-full border px-3 py-1 text-[11px] font-bold transition-colors ${
                active
                  ? 'border-transparent bg-btn text-btn-ink'
                  : 'border-line bg-surface-2 text-ink-soft'
              }`}
            >
              {cat.label}
            </button>
          )
        })}
      </div>

      {/* Items list */}
      {loading ? (
        <div className="glass shimmer h-36 rounded-[28px]" />
      ) : filtered.length === 0 ? (
        <div className="rounded-[28px] border border-dashed border-line-strong px-5 py-8 text-center">
          <p className="font-display text-sm font-bold text-ink">Nothing here yet</p>
          <p className="mt-1 text-xs text-ink-soft">Add your first idea above!</p>
        </div>
      ) : (
        <div className="space-y-2">
          <AnimatePresence initial={false}>
            {filtered.map((item) => (
              <motion.div
                key={item.id}
                layout
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="glass flex items-center gap-3 rounded-2xl px-3.5 py-3"
              >
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.88 }}
                  onClick={() => handleToggle(item)}
                  aria-label={item.done ? 'Mark as not done' : 'Mark as done'}
                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border transition-colors ${
                    item.done
                      ? 'border-matcha bg-matcha text-white'
                      : 'border-line-strong bg-surface-2 text-transparent hover:border-matcha'
                  }`}
                >
                  <Check size={13} strokeWidth={3} />
                </motion.button>

                <div className="min-w-0 flex-1">
                  <p
                    className={`break-words text-sm font-semibold ${
                      item.done ? 'text-ink-faint line-through' : 'text-ink'
                    }`}
                  >
                    {item.title}
                  </p>
                  <p className="text-[10px] font-medium text-ink-faint">
                    {WISHLIST_CATEGORIES.find((c) => c.id === item.category)?.label ?? 'Other'} · by{' '}
                    {item.addedByName}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => handleDelete(item.id)}
                  aria-label="Delete item"
                  className="icon-btn h-8 w-8 shrink-0 text-ink-faint hover:text-rose"
                >
                  <Trash2 size={14} />
                </button>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      )}
    </div>
  )
}
