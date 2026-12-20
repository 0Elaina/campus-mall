import { cn, type StoreStatus } from '@campus-mall/shared'
import { Badge } from './badge'

export interface StoreStatusBadgeProps {
  status: StoreStatus
  size?: 'sm' | 'md'
  className?: string
}

const STATUS_META: Record<
  StoreStatus,
  { label: string; badgeClass: string; dotClass: string }
> = {
  OPEN: {
    label: '营业中',
    badgeClass: 'border-emerald-500/20 bg-status-open-soft text-status-open',
    dotClass: 'prism-pulse-dot bg-emerald-500 text-emerald-500',
  },
  CLOSED: {
    label: '已打烊',
    badgeClass: 'border-amber-500/25 bg-status-closed-soft text-status-closed',
    dotClass: 'bg-amber-500',
  },
}

/**
 * 基于 shadcn Badge 的共享门店营业状态徽标
 */
export function StoreStatusBadge({
  status,
  size = 'md',
  className,
}: StoreStatusBadgeProps) {
  const meta = STATUS_META[status]

  return (
    <Badge
      variant="outline"
      className={cn(
        'shrink-0 rounded-full font-medium whitespace-nowrap',
        size === 'sm' ? 'gap-1.5 px-2.5 py-0.5 text-xs' : 'gap-2 px-3 py-1 text-xs',
        meta.badgeClass,
        className,
      )}
    >
      <span
        className={cn(
          'relative inline-flex rounded-full',
          size === 'sm' ? 'size-1.5' : 'size-2',
          meta.dotClass,
        )}
        aria-hidden="true"
      />
      {meta.label}
    </Badge>
  )
}
