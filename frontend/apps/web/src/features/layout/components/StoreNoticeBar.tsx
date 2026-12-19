import { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Megaphone, X } from 'lucide-react'

interface StoreNoticeBarProps {
  notice?: string
}

export function StoreNoticeBar({ notice }: StoreNoticeBarProps) {
  const [dismissedText, setDismissedText] = useState<string | null>(null)
  const content = notice?.trim() ?? ''
  const visible = content.length > 0 && dismissedText !== content

  return (
    <AnimatePresence initial={false}>
      {visible && (
        <motion.div
          key="notice-bar"
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ type: 'spring', stiffness: 380, damping: 32 }}
          className="mx-auto w-full max-w-6xl px-4 pt-3 sm:px-6"
        >
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-citrus/25 bg-citrus-soft/85 px-4 py-2 text-xs text-citrus-strong shadow-xs backdrop-blur-md">
            <div className="flex min-w-0 items-center gap-2">
              <Megaphone className="size-3.5 shrink-0" />
              <p className="truncate font-medium">{content}</p>
            </div>
            <button
              type="button"
              onClick={() => setDismissedText(content)}
              aria-label="关闭公告"
              className="inline-flex size-6 shrink-0 items-center justify-center rounded-full text-citrus-strong/80 transition-colors hover:bg-citrus/15 hover:text-citrus-strong"
            >
              <X className="size-3.5" />
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
