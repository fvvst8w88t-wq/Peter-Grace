import { LayoutGroup, motion } from 'framer-motion'
import { BookOpen, Heart, House, MessageSquareHeart, Settings, type LucideIcon } from 'lucide-react'
import type { ViewKey } from '../types'

interface NavItem {
  id: ViewKey
  label: string
  icon: LucideIcon
}

const ITEMS: NavItem[] = [
  { id: 'home', label: 'Home', icon: House },
  { id: 'journal', label: 'Journal', icon: BookOpen },
  { id: 'love', label: 'Love', icon: Heart },
  { id: 'coach', label: 'Coach', icon: MessageSquareHeart },
  { id: 'settings', label: 'Settings', icon: Settings },
]

interface BottomNavProps {
  current: ViewKey
  onChange: (view: ViewKey) => void
}

/** Floating bottom navigation with a spring-animated sliding pill. */
export default function BottomNav({ current, onChange }: BottomNavProps) {
  return (
    <nav
      aria-label="Primary"
      className="pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center px-4 pb-[max(0.9rem,env(safe-area-inset-bottom))]"
    >
      <LayoutGroup>
        <div className="glass-strong pointer-events-auto flex w-full max-w-[26rem] items-center gap-1 rounded-full p-1.5">
          {ITEMS.map((item) => {
            const active = current === item.id
            const Icon = item.icon
            return (
              <motion.button
                key={item.id}
                type="button"
                onClick={() => onChange(item.id)}
                aria-current={active ? 'page' : undefined}
                whileTap={{ scale: 0.94 }}
                className={`relative flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-full px-1 py-2 font-display transition-colors duration-300 ${
                  active ? 'text-btn-ink' : 'text-ink-soft hover:text-ink'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="bottom-nav-pill"
                    className="absolute inset-0 rounded-full bg-btn"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  />
                )}
                <span className="relative z-10 flex flex-col items-center justify-center gap-0.5 overflow-visible">
                  <Icon
                    className="h-5 w-5 shrink-0"
                    strokeWidth={active ? 2.4 : 2}
                    fill={active && item.id === 'love' ? 'currentColor' : 'none'}
                  />
                  <span className="whitespace-nowrap text-[10px] font-semibold leading-none sm:text-[11px]">
                    {item.label}
                  </span>
                </span>
              </motion.button>
            )
          })}
        </div>
      </LayoutGroup>
    </nav>
  )
}
