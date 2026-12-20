import {
  WALLET_BIZ_TYPE_LABELS,
  cn,
  formatPrice,
  type WalletBizType,
  type WalletDirection,
} from '@campus-mall/shared'
import { Badge } from './badge'

const BIZ_TYPE_CLASSES: Record<WalletBizType, string> = {
  RECHARGE: 'border-emerald-500/25 bg-emerald-500/10 text-emerald-700',
  ORDER_PAY: 'border-primary/25 bg-primary/10 text-primary',
  ORDER_REFUND: 'border-amber-500/30 bg-amber-soft text-amber-foreground',
  MANUAL_ADJUST: 'border-slate-300/80 bg-slate-100 text-slate-700',
}

export interface WalletBizTypeBadgeProps {
  bizType: WalletBizType
  className?: string
}

export function WalletBizTypeBadge({
  bizType,
  className,
}: WalletBizTypeBadgeProps) {
  return (
    <Badge
      variant="outline"
      className={cn(
        'shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-medium',
        BIZ_TYPE_CLASSES[bizType],
        className,
      )}
    >
      {WALLET_BIZ_TYPE_LABELS[bizType]}
    </Badge>
  )
}

export interface WalletAmountTextProps {
  direction: WalletDirection
  amountCents: number
  className?: string
}

export function WalletAmountText({
  direction,
  amountCents,
  className,
}: WalletAmountTextProps) {
  const isIn = direction === 'IN'
  return (
    <span
      className={cn(
        'font-mono-num font-bold',
        isIn ? 'text-emerald-600' : 'text-foreground',
        className,
      )}
    >
      {isIn ? '+' : '-'}
      {formatPrice(Math.abs(amountCents))}
    </span>
  )
}
