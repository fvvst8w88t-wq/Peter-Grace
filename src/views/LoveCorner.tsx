import { AnimatePresence, LayoutGroup, motion } from 'framer-motion'
import { Dices, Mail, MessageCircleHeart, Quote, type LucideIcon } from 'lucide-react'
import { useState } from 'react'
import type { LoveTab } from '../types'
import AskPanel from './love/AskPanel'
import DaresPanel from './love/DaresPanel'
import QuotesPanel from './love/QuotesPanel'
import SecretsPanel from './love/SecretsPanel'

interface LoveCornerProps {
  userId: string
  userName: string
  partnerId: string | null
  partnerName: string
}

interface TabDef {
  id: LoveTab
  label: string
  icon: LucideIcon
}

const TABS: TabDef[] = [
  { id: 'quotes', label: 'Quotes', icon: Quote },
  { id: 'ask', label: 'Ask', icon: MessageCircleHeart },
  { id: 'dares', label: 'Dares', icon: Dices },
  { id: 'secrets', label: 'Secrets', icon: Mail },
]

/** Love Corner: quotes, Ask Each Other, dares, and sealed letters in one cozy tabbed space. */
export default function LoveCorner({ userId, userName, partnerId, partnerName }: LoveCornerProps) {
  const [tab, setTab] = useState<LoveTab>('quotes')

  return (
    <div>
      <motion.header
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
        className="mb-5 px-1"
      >
        <p className="eyebrow">Love corner</p>
        <h2 className="mt-1 font-display text-2xl font-extrabold text-ink sm:text-3xl">
          Little ways to feel close
        </h2>
        <p className="mt-1 max-w-md text-sm text-ink-soft">
          Sweet words, curious questions, playful dares, and letters worth waiting for.
        </p>
      </motion.header>

      <div className="glass-strong sticky top-3 z-30 mb-5 rounded-full p-1.5">
        <LayoutGroup id="love-tabs">
          <div className="grid grid-cols-4 gap-1" role="tablist" aria-label="Love corner sections">
            {TABS.map((item) => {
              const active = tab === item.id
              const Icon = item.icon
              return (
                <motion.button
                  key={item.id}
                  type="button"
                  role="tab"
                  id={`love-tab-${item.id}`}
                  aria-selected={active}
                  aria-controls={`love-panel-${item.id}`}
                  onClick={() => setTab(item.id)}
                  whileTap={{ scale: 0.94 }}
                  className={`relative flex items-center justify-center gap-1.5 rounded-full px-1.5 py-2.5 font-display text-[12px] font-bold transition-colors duration-300 sm:text-[13px] ${
                    active ? 'text-btn-ink' : 'text-ink-soft hover:text-ink'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="love-tab-pill"
                      className="absolute inset-0 rounded-full bg-btn"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    />
                  )}
                  <span className="relative z-10 flex items-center gap-1.5">
                    <Icon size={15} strokeWidth={active ? 2.5 : 2.1} />
                    {item.label}
                  </span>
                </motion.button>
              )
            })}
          </div>
        </LayoutGroup>
      </div>

      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={tab}
          id={`love-panel-${tab}`}
          role="tabpanel"
          aria-labelledby={`love-tab-${tab}`}
          initial={{ opacity: 0, y: 14, scale: 0.985 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -10, scale: 0.985, transition: { duration: 0.16 } }}
          transition={{ type: 'spring', stiffness: 280, damping: 28 }}
        >
          {tab === 'quotes' && <QuotesPanel />}
          {tab === 'ask' && <AskPanel userId={userId} userName={userName} partnerName={partnerName} />}
          {tab === 'dares' && (
            <DaresPanel
              userId={userId}
              userName={userName}
              partnerId={partnerId}
              partnerName={partnerName}
            />
          )}
          {tab === 'secrets' && (
            <SecretsPanel userId={userId} userName={userName} partnerName={partnerName} />
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  )
}
