import { cn } from '@campus-mall/shared'

export interface StatusPillProps {
  status: 'OPEN' | 'CLOSED'
  className?: string
  label?: string
}

/**
 * 店铺营业状态液态玻璃胶囊
 * OPEN 状态带柔和呼吸光环，CLOSED 状态保持温润琥珀提示
 */
export function StatusPill({ status, className, label }: StatusPillProps) {
  const isOpen = status === 'OPEN'
  const text = label ?? (isOpen ? '营业中' : '已打烊')

  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center gap-2 rounded-full border px-3 py-1 text-xs font-medium tracking-wide whitespace-nowrap transition-colors',
        isOpen
          ? 'border-emerald-500/20 bg-status-open-soft text-status-open'
          : 'border-amber-500/25 bg-status-closed-soft text-status-closed',
        className,
      )}
    >
      <span
        className={cn(
          'relative inline-flex size-2 rounded-full',
          isOpen
            ? 'prism-pulse-dot bg-emerald-500 text-emerald-500'
            : 'bg-amber-500',
        )}
        aria-hidden="true"
      />
      <span>{text}</span>
    </span>
  )
}
