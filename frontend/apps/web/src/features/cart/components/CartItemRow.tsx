import {
  CART_RULES,
  formatPrice,
  resolveMediaUrl,
  type CartItem,
} from '@campus-mall/shared'
import { Badge } from '@campus-mall/ui/components/badge'
import { Button } from '@campus-mall/ui/components/button'
import { Checkbox } from '@campus-mall/ui/components/checkbox'
import { Package, Trash2 } from 'lucide-react'
import { Link } from 'react-router'
import { QuantityStepper } from '@campus-mall/ui/components/quantity-stepper'

interface CartItemRowProps {
  item: CartItem
  busy: boolean
  onToggleSelected: (productId: string, selected: boolean) => void
  onQuantityChange: (productId: string, quantity: number) => void
  onRemove: (productId: string) => void
}

export function CartItemRow({
  item,
  busy,
  onToggleSelected,
  onQuantityChange,
  onRemove,
}: CartItemRowProps) {
  const coverSrc = resolveMediaUrl(item.cover_path)
  const canClampToStock =
    !item.available &&
    item.unavailable_reason === CART_RULES.stockInsufficientReason &&
    item.stock > 0
  const maxQuantity = Math.min(CART_RULES.maxItemQuantity, item.stock)
  const canLinkDetail = item.available || canClampToStock

  return (
    <article
      className={`glass-card flex flex-col gap-3 rounded-2xl p-3.5 transition-opacity sm:flex-row sm:items-center sm:gap-4 sm:p-4 ${
        item.available ? '' : 'bg-white/55'
      } ${busy ? 'opacity-70' : ''}`}
    >
      <div className="flex min-w-0 flex-1 items-start gap-3 sm:items-center sm:gap-3.5">
        <Checkbox
          checked={item.selected}
          disabled={busy}
          aria-label={`选择 ${item.product_name}`}
          onCheckedChange={(checked) =>
            onToggleSelected(item.product_id, checked === true)
          }
          className="mt-2 shrink-0 sm:mt-0"
        />

        {canLinkDetail ? (
          <Link
            to={`/products/${item.product_id}`}
            className="relative size-20 shrink-0 overflow-hidden rounded-xl bg-gradient-to-br from-sky-50 via-white to-indigo-50/80 sm:size-22"
          >
            {coverSrc ? (
              <img
                src={coverSrc}
                alt={item.product_name}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center text-primary/35">
                <Package className="size-7" strokeWidth={1.5} />
              </div>
            )}
          </Link>
        ) : (
          <div className="relative size-20 shrink-0 overflow-hidden rounded-xl bg-gradient-to-br from-slate-100 via-white to-slate-100/80 sm:size-22">
            {coverSrc ? (
              <img
                src={coverSrc}
                alt={item.product_name}
                className="h-full w-full object-cover opacity-55 grayscale-[35%]"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center text-muted-foreground/40">
                <Package className="size-7" strokeWidth={1.5} />
              </div>
            )}
          </div>
        )}

        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            {canLinkDetail ? (
              <Link
                to={`/products/${item.product_id}`}
                className="line-clamp-2 text-sm font-semibold text-foreground transition-colors hover:text-primary sm:text-[15px]"
              >
                {item.product_name}
              </Link>
            ) : (
              <h3 className="line-clamp-2 text-sm font-semibold text-muted-foreground sm:text-[15px]">
                {item.product_name}
              </h3>
            )}

            {!item.available && (
              <Badge
                variant="outline"
                className="shrink-0 rounded-full border-amber-500/30 bg-amber-soft px-2.5 py-0.5 text-[11px] font-medium text-amber-foreground"
              >
                {item.unavailable_reason || '暂不可购'}
              </Badge>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
            <span className="font-mono-num">
              单价 {formatPrice(item.price_cents)}
            </span>
            {item.available ? (
              <span className="font-mono-num">库存 {item.stock} 件</span>
            ) : canClampToStock ? (
              <span className="font-mono-num text-amber-foreground">
                当前库存仅 {item.stock} 件
              </span>
            ) : (
              <span>不计入可结算金额</span>
            )}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/60 pt-3 pl-7 sm:shrink-0 sm:justify-end sm:border-t-0 sm:pt-0 sm:pl-0">
        {canClampToStock ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={busy}
            onClick={() => onQuantityChange(item.product_id, maxQuantity)}
            className="h-8 rounded-full border-amber-500/35 bg-white px-3 text-xs text-amber-foreground hover:bg-amber-soft/70"
          >
            调至 {maxQuantity} 件
          </Button>
        ) : (
          <QuantityStepper
            size="sm"
            value={item.quantity}
            min={1}
            max={Math.max(1, maxQuantity)}
            disabled={busy || !item.available}
            ariaLabel={`${item.product_name} 购买数量`}
            onChange={(next) => onQuantityChange(item.product_id, next)}
          />
        )}

        <span
          className={`font-mono-num min-w-20 text-right text-sm font-bold sm:text-base ${
            item.available
              ? 'text-foreground'
              : 'text-muted-foreground line-through'
          }`}
        >
          {formatPrice(item.subtotal_cents)}
        </span>

        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          disabled={busy}
          aria-label={`移除 ${item.product_name}`}
          onClick={() => onRemove(item.product_id)}
          className="rounded-full text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
        >
          <Trash2 className="size-4" />
        </Button>
      </div>
    </article>
  )
}
