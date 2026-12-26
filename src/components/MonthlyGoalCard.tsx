import { motion } from 'framer-motion'
import { CheckCircle2, Pencil, Target } from 'lucide-react'
import { useState } from 'react'
import { updateCouple } from '../firebase'
import { useToast } from '../hooks/useToast'
import type { MonthlyGoal } from '../types'
import { burstConfetti } from '../utils/confetti'
import BottomSheet from './BottomSheet'
import GlassCard from './GlassCard'

interface MonthlyGoalCardProps {
  goal?: MonthlyGoal | null
}

/** Compact, editable Goal of the Month card on Home (`couple/main.monthlyGoal`). */
export default function MonthlyGoalCard({ goal }: MonthlyGoalCardProps) {
  const toast = useToast()
  const [sheetOpen, setSheetOpen] = useState(false)
  const [title, setTitle] = useState(goal?.title ?? '')
  const [progress, setProgress] = useState(goal?.progress ?? 0)
  const [saving, setSaving] = useState(false)

  const monthLabel = new Date().toLocaleDateString(undefined, { month: 'long' })

  const openEditor = () => {
    setTitle(goal?.title ?? '')
    setProgress(goal?.progress ?? 0)
    setSheetOpen(true)
  }

  const handleSave = async () => {
    const clean = title.trim()
    if (!clean || saving) return
    setSaving(true)
    try {
      await updateCouple({
        monthlyGoal: {
          title: clean.slice(0, 120),
          progress,
          updatedAt: Date.now(),
        },
      })
      setSheetOpen(false)
      toast.show('Monthly goal saved', 'success')
      if (progress >= 100) {
        burstConfetti({ y: window.innerHeight * 0.4, count: 45, spread: 8 })
      }
    } catch {
      toast.show('Couldn’t save monthly goal right now.', 'error')
    } finally {
      setSaving(false)
    }
  }

  const handleQuickBump = async () => {
    if (!goal || saving) return
    const next = goal.progress >= 100 ? 0 : Math.min(100, goal.progress + 25)
    setSaving(true)
    try {
      await updateCouple({
        monthlyGoal: {
          title: goal.title,
          progress: next,
          updatedAt: Date.now(),
        },
      })
      if (next >= 100) {
        burstConfetti({ y: window.innerHeight * 0.4, count: 50, spread: 9 })
        toast.show('Monthly goal completed!', 'heart')
      }
    } catch {
      toast.show('Couldn’t update progress right now.', 'error')
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <GlassCard delay={0.16} className="w-full min-w-0 max-w-full">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-matcha-soft text-moss">
              <Target size={18} />
            </div>
            <div className="min-w-0">
              <p className="eyebrow">{monthLabel} goal</p>
              <h3 className="truncate font-display text-sm font-extrabold text-ink sm:text-base">
                {goal?.title || 'Set a shared goal for this month'}
              </h3>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {goal && (
              <motion.button
                type="button"
                whileTap={{ scale: 0.94 }}
                disabled={saving}
                onClick={handleQuickBump}
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 font-display text-[11px] font-bold transition-colors ${
                  goal.progress >= 100
                    ? 'border-matcha bg-matcha-soft text-moss'
                    : 'border-line bg-surface-2 text-ink-soft hover:text-ink'
                }`}
              >
                <CheckCircle2 size={12} />
                {goal.progress >= 100 ? 'Done' : '+25%'}
              </motion.button>
            )}
            <button
              type="button"
              onClick={openEditor}
              aria-label="Edit monthly goal"
              className="icon-btn glass-soft h-8 w-8 border border-line"
            >
              <Pencil size={13} />
            </button>
          </div>
        </div>

        {goal ? (
          <div className="mt-3">
            <div className="mb-1 flex items-center justify-between text-[11px] font-semibold text-ink-faint">
              <span>Progress</span>
              <span className="tabular-nums text-ink">{goal.progress}%</span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-track">
              <motion.div
                initial={false}
                animate={{ width: `${Math.max(4, goal.progress)}%` }}
                transition={{ type: 'spring', stiffness: 180, damping: 24 }}
                className="h-full rounded-full bg-linear-to-r from-matcha to-blush"
              />
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={openEditor}
            className="btn-ghost mt-3 w-full py-2.5 text-xs"
          >
            Add {monthLabel}’s goal
          </button>
        )}
      </GlassCard>

      <BottomSheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        title={`${monthLabel}’s shared goal`}
        subtitle="Something small and meaningful to do together this month."
      >
        <div className="space-y-4">
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold text-ink-soft">Goal</span>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={120}
              placeholder="e.g. Call before sleep every night"
              className="field"
            />
          </label>

          <div className="rounded-2xl border border-line bg-surface-2 p-3.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-ink-soft">Progress</span>
              <span className="font-display text-base font-extrabold tabular-nums text-ink">
                {progress}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={progress}
              onChange={(e) => setProgress(Number(e.target.value))}
              className="mt-2 w-full accent-[var(--matcha)]"
            />
          </div>

          <motion.button
            type="button"
            whileTap={{ scale: 0.96 }}
            disabled={!title.trim() || saving}
            onClick={handleSave}
            className="btn-primary w-full py-3.5 text-sm"
          >
            {saving ? 'Saving…' : 'Save goal'}
          </motion.button>
        </div>
      </BottomSheet>
    </>
  )
}
