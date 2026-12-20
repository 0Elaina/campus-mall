import {
  FULFILLMENT_TYPE_LABELS,
  ORDER_STATUS_LABELS,
  cn,
  type FulfillmentType,
  type OrderStatus,
} from '@campus-mall/shared'
import { Store, Truck } from 'lucide-react'
import { Badge } from './badge'

const STATUS_CLASSES: Record<OrderStatus, string> = {
  PENDING_PAYMENT: 'border-amber-500/30 bg-amber-soft text-amber-foreground',
  PAID: 'border-primary/25 bg-primary/10 text-primary',
  COMPLETED: 'border-emerald-500/25 bg-emerald-500/10 text-emerald-700',
  CANCELLED: 'border-slate-300/80 bg-slate-100 text-slate-600',
}

export interface OrderStatusBadgeProps {
  status: OrderStatus
  className?: string
}

export function OrderStatusBadge({ status, className }: OrderStatusBadgeProps) {
  return (
    <Badge
      variant="outline"
      className={cn(
        'shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-medium',
        STATUS_CLASSES[status],
        className,
      )}
    >
      {ORDER_STATUS_LABELS[status]}
    </Badge>
  )
}

export interface FulfillmentBadgeProps {
  type: FulfillmentType
  className?: string
}

export function FulfillmentBadge({ type, className }: FulfillmentBadgeProps) {
  const Icon = type === 'PICKUP' ? Store : Truck
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center gap-1 rounded-full border border-border/80 bg-white/80 px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground',
        className,
      )}
    >
      <Icon className="size-3 text-primary" />
      {FULFILLMENT_TYPE_LABELS[type]}
    </span>
  )
}
