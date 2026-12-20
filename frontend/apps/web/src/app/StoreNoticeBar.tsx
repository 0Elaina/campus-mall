import { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Megaphone, X } from 'lucide-react'
import { PRISM_EASE } from '@campus-mall/ui/lib/motion'

interface StoreNoticeBarProps {
  notice?: string
}

export function StoreNoticeBar({ notice }: StoreNoticeBarProps) {
  const [dismissedText, setDismissedText] = useState<string | null>(null)
  const trimmed = notice?.trim() ?? ''
  const visible = Boolean(trimmed) && dismissedText !== trimmed

  return (
    <AnimatePresence initial={false}>
      {visible && (
        <motion.div
          key={trimmed}
          initial={{ opacity: 0, y: -10, scale: 0.985 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -8, scale: 0.985 }}
          transition={{ duration: 0.28, ease: PRISM_EASE.enter }}
          className="mx-auto w-full max-w-6xl px-4 pt-3 sm:px-6"
        >
          <div className="glass-card flex items-center gap-3 rounded-2xl border-amber-500/20 px-4 py-2.5">
            <span
              className="flex size-7 shrink-0 items-center justify-center rounded-xl bg-amber-soft text-amber"
              aria-hidden="true"
            >
              <Megaphone className="size-3.5" />
            </span>
            <p className="min-w-0 flex-1 text-xs leading-relaxed font-medium text-amber-foreground sm:text-sm">
              {trimmed}
            </p>
            <button
              type="button"
              onClick={() => setDismissedText(trimmed)}
              aria-label="收起公告"
              className="flex size-7 shrink-0 items-center justify-center rounded-full text-amber-foreground/70 transition-colors hover:bg-amber-soft hover:text-amber-foreground"
            >
              <X className="size-3.5" />
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
