import { motion } from 'framer-motion'
import { SmilePlus } from 'lucide-react'
import { useState } from 'react'
import { EMOTIONS_OF_DAY } from '../constants'
import { updateUserProfile } from '../firebase'
import { useToast } from '../hooks/useToast'
import type { EmotionOfDay } from '../types'
import { initialsOf } from '../utils/text'
import GlassCard from './GlassCard'

function colorClasses(color: string, active: boolean): string {
  if (!active) return 'border-line bg-surface-2 text-ink-soft hover:text-ink'
  switch (color) {
    case 'blush':
      return 'border-blush bg-blush-soft text-rose'
    case 'amber':
      return 'border-amber bg-amber-soft text-ink'
    case 'lavender':
      return 'border-lavender bg-lavender-soft text-lavender'
    default:
      return 'border-matcha bg-matcha-soft text-moss'
  }
}

function AvatarThumb({ name, src }: { name: string; src: string | null }) {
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

interface EmotionOfDayCardProps {
  uid: string
  myName: string
  partnerName: string
  myAvatar: string | null
  partnerAvatar: string | null
  myEmotion?: EmotionOfDay | null
  partnerEmotion?: EmotionOfDay | null
}

/** Sleek Emotion of the Day card showing both partners side-by-side + 8 tappable pills. */
export default function EmotionOfDayCard({
  uid,
  myName,
  partnerName,
  myAvatar,
  partnerAvatar,
  myEmotion,
  partnerEmotion,
}: EmotionOfDayCardProps) {
  const toast = useToast()
  const [saving, setSaving] = useState(false)

  const handleSelect = async (opt: { label: string; icon: string; color: string }) => {
    if (saving) return
    setSaving(true)
    try {
      await updateUserProfile(uid, {
        emotion: {
          label: opt.label,
          icon: opt.icon,
          color: opt.color,
          updatedAt: Date.now(),
        },
      })
    } catch {
      toast.show('Couldn’t update your emotion right now.', 'error')
    } finally {
      setSaving(false)
    }
  }

  return (
    <GlassCard delay={0.14} className="w-full min-w-0 max-w-full">
      <div className="flex items-center gap-2.5">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-blush-soft text-rose">
          <SmilePlus size={18} />
        </div>
        <div className="min-w-0">
          <h3 className="font-display text-base font-extrabold text-ink">Emotion of the day</h3>
          <p className="text-[11px] text-ink-soft">Tap how your heart feels right now.</p>
        </div>
      </div>

      {/* Side-by-side partners */}
      <div className="mt-3.5 grid grid-cols-2 gap-2.5">
        {[
          { name: myName.split(/\s+/)[0], avatar: myAvatar, emotion: myEmotion },
          { name: partnerName.split(/\s+/)[0], avatar: partnerAvatar, emotion: partnerEmotion },
        ].map((person, idx) => (
          <div
            key={idx}
            className="flex min-w-0 items-center gap-2.5 rounded-2xl border border-line bg-surface-2 p-2.5"
          >
            <AvatarThumb name={person.name} src={person.avatar} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[11px] font-semibold text-ink-soft">{person.name}</p>
              {person.emotion ? (
                <p className="truncate font-display text-xs font-extrabold text-ink">
                  <span className="mr-1">{person.emotion.icon}</span>
                  {person.emotion.label}
                </p>
              ) : (
                <p className="truncate text-[11px] text-ink-faint">Not set</p>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Emotion pills */}
      <div className="mt-3 grid grid-cols-2 gap-1.5 sm:grid-cols-4">
        {EMOTIONS_OF_DAY.map((opt) => {
          const active = myEmotion?.label === opt.label
          return (
            <motion.button
              key={opt.label}
              type="button"
              whileTap={{ scale: 0.95 }}
              disabled={saving}
              onClick={() => handleSelect(opt)}
              aria-pressed={active}
              className={`flex min-w-0 items-center justify-center gap-1.5 rounded-xl border px-2 py-2 text-xs font-semibold transition-colors ${colorClasses(
                opt.color,
                active,
              )}`}
            >
              <span aria-hidden="true">{opt.icon}</span>
              <span className="truncate">{opt.label}</span>
            </motion.button>
          )
        })}
      </div>
    </GlassCard>
  )
}
