import { useState } from 'react'
import { CART_RULES, formatPrice } from '@campus-mall/shared'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@campus-mall/ui/components/alert-dialog'
import { Button } from '@campus-mall/ui/components/button'
import { Checkbox } from '@campus-mall/ui/components/checkbox'
import { Skeleton } from '@campus-mall/ui/components/skeleton'
import { PRISM_EASE } from '@campus-mall/ui/lib/motion'
import { motion } from 'framer-motion'
import {
  AlertTriangle,
  RefreshCw,
  ShoppingBag,
  Sparkles,
  Trash2,
} from 'lucide-react'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { CartItemRow } from '@/features/cart/components/CartItemRow'
import {
  useCart,
  useClearCart,
  useRemoveCartItems,
  useSetCartSelected,
  useUpdateCartQuantity,
} from '@/features/cart/queries'

export function CartPage() {
  const cartQuery = useCart()
  const updateQuantity = useUpdateCartQuantity()
  const setSelected = useSetCartSelected()
  const removeItems = useRemoveCartItems()
  const clearCart = useClearCart()
  const [confirmAction, setConfirmAction] = useState<
    'clear' | 'remove-selected' | null
  >(null)

  const cart = cartQuery.data
  const items = cart?.items ?? []
  const selectedIds = items
    .filter((item) => item.selected)
    .map((item) => item.product_id)
  const unavailableIds = items
    .filter((item) => !item.available)
    .map((item) => item.product_id)

  const isBusy =
    updateQuantity.isPending ||
    setSelected.isPending ||
    removeItems.isPending ||
    clearCart.isPending

  const handleToggleAll = (checked: boolean) => {
    setSelected.mutate({ all: true, selected: checked })
  }

  const handleToggleItem = (productId: string, selected: boolean) => {
    setSelected.mutate({ product_ids: [productId], selected })
  }

  const handleQuantityChange = (productId: string, quantity: number) => {
    updateQuantity.mutate({ productId, quantity })
  }

  const handleRemoveItem = (productId: string) => {
    removeItems.mutate(
      { product_ids: [productId] },
      {
        onSuccess: () => {
          toast.success('已移出购物车')
        },
      },
    )
  }

  const handleCleanupUnavailable = () => {
    if (unavailableIds.length === 0) {
      return
    }
    removeItems.mutate(
      { product_ids: unavailableIds },
      {
        onSuccess: () => {
          toast.success(`已清理 ${unavailableIds.length} 件失效商品`)
        },
      },
    )
  }

  const handleConfirmAction = () => {
    if (confirmAction === 'remove-selected') {
      if (selectedIds.length === 0) {
        setConfirmAction(null)
        return
      }
      const targetIds = selectedIds
      removeItems.mutate(
        { product_ids: targetIds },
        {
          onSuccess: () => {
            setConfirmAction(null)
            toast.success(`已移除 ${targetIds.length} 种已选商品`)
          },
        },
      )
      return
    }

    if (confirmAction === 'clear') {
      clearCart.mutate(undefined, {
        onSuccess: () => {
          setConfirmAction(null)
          toast.success('购物车已清空')
        },
      })
    }
  }

  if (cartQuery.isLoading) {
    return (
      <div className="mx-auto max-w-4xl space-y-4">
        <Skeleton className="h-14 w-full rounded-2xl" />
        {Array.from({ length: 3 }).map((_, index) => (
          <Skeleton key={index} className="h-28 w-full rounded-2xl" />
        ))}
      </div>
    )
  }

  if (cartQuery.isError) {
    return (
      <section className="glass-card mx-auto flex max-w-md flex-col items-center gap-4 rounded-[2rem] p-10 text-center">
        <ShoppingBag className="size-10 text-muted-foreground/60" />
        <h1 className="font-display text-xl font-bold text-foreground">
          购物车加载失败
        </h1>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => void cartQuery.refetch()}
          className="rounded-full bg-white px-5"
        >
          <RefreshCw className="size-3.5" />
          重试
        </Button>
      </section>
    )
  }

  if (!cart || items.length === 0) {
    return (
      <motion.section
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.32, ease: PRISM_EASE.enter }}
        className="glass-card mx-auto flex max-w-lg flex-col items-center gap-4 rounded-[2rem] px-6 py-16 text-center"
      >
        <span className="flex size-16 items-center justify-center rounded-full bg-primary/10 text-primary">
          <ShoppingBag className="size-8" strokeWidth={1.6} />
        </span>
        <div className="space-y-1.5">
          <h1 className="font-display text-xl font-bold text-foreground">
            购物车还是空的
          </h1>
          <p className="text-sm text-muted-foreground">
            逛逛校园超市货架，把常备好物放进购物袋
          </p>
        </div>
        <Button
          asChild
          className="prism-primary-btn prism-glint mt-1 rounded-full border-0 px-6"
        >
          <Link to="/">去逛货架</Link>
        </Button>
      </motion.section>
    )
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.32, ease: PRISM_EASE.enter }}
      className="mx-auto max-w-4xl space-y-4"
    >
      {/* 顶部全选与批量操作栏 */}
      <section className="glass-card flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3 sm:px-5">
        <div className="flex flex-wrap items-center gap-3">
          <label className="flex cursor-pointer items-center gap-2.5 text-sm font-medium text-foreground">
            <Checkbox
              checked={cart.all_selected}
              disabled={isBusy}
              onCheckedChange={(checked) => handleToggleAll(checked === true)}
            />
            <span>全选</span>
          </label>
          <span className="font-mono-num text-xs text-muted-foreground">
            {cart.total_items} / {CART_RULES.maxItems} 种商品 · 共{' '}
            {cart.total_quantity} 件
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {selectedIds.length > 0 && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isBusy}
              onClick={() => setConfirmAction('remove-selected')}
              className="h-8 rounded-full border-border bg-white px-3 text-xs text-foreground hover:border-destructive/35 hover:bg-destructive/5 hover:text-destructive"
            >
              <Trash2 className="size-3.5" />
              移除已选 ({selectedIds.length})
            </Button>
          )}
          {unavailableIds.length > 0 && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isBusy}
              onClick={handleCleanupUnavailable}
              className="h-8 rounded-full border-amber-500/35 bg-white px-3 text-xs text-amber-foreground hover:bg-amber-soft/70"
            >
              <Sparkles className="size-3.5" />
              清理失效商品 ({unavailableIds.length})
            </Button>
          )}
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={isBusy}
            onClick={() => setConfirmAction('clear')}
            className="h-8 rounded-full px-3 text-xs text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
          >
            <Trash2 className="size-3.5" />
            清空
          </Button>
        </div>
      </section>

      {cart.unavailable_count > 0 && (
        <div className="flex items-center gap-2.5 rounded-2xl border border-amber-500/25 bg-amber-soft/65 px-4 py-2.5 text-xs text-amber-foreground">
          <AlertTriangle className="size-4 shrink-0 text-amber" />
          <span>
            有 {cart.unavailable_count}{' '}
            件商品当前不可购，已自动排除出可结算件数与金额
          </span>
        </div>
      )}

      {/* 商品条目列表 */}
      <section className="space-y-3">
        {items.map((item) => (
          <CartItemRow
            key={item.product_id}
            item={item}
            busy={isBusy}
            onToggleSelected={handleToggleItem}
            onQuantityChange={handleQuantityChange}
            onRemove={handleRemoveItem}
          />
        ))}
      </section>

      {/* 可结算汇总栏 */}
      <section className="glass-card prism-edge flex flex-wrap items-center justify-between gap-4 rounded-[1.5rem] px-5 py-4">
        <div className="space-y-0.5 text-xs text-muted-foreground">
          <p>
            已选可购{' '}
            <span className="font-mono-num font-semibold text-foreground">
              {cart.selected_quantity}
            </span>{' '}
            件
          </p>
          <p>1 代币 = ¥1.00，实时按货架价格与库存汇总</p>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-baseline gap-2.5">
            <span className="text-xs text-muted-foreground">可结算合计</span>
            <span className="font-mono-num text-2xl font-bold text-foreground">
              {formatPrice(cart.selected_amount_cents)}
            </span>
          </div>

          {cart.selected_quantity > 0 && !isBusy ? (
            <Button
              asChild
              className="prism-primary-btn prism-glint h-10 rounded-full border-0 px-6 text-sm font-medium"
            >
              <Link to="/checkout">去结算 ({cart.selected_quantity})</Link>
            </Button>
          ) : (
            <Button
              type="button"
              disabled
              className="h-10 rounded-full px-6 text-sm font-medium"
            >
              {cart.selected_quantity > 0
                ? `去结算 (${cart.selected_quantity})`
                : '去结算'}
            </Button>
          )}
        </div>
      </section>

      <AlertDialog
        open={confirmAction !== null}
        onOpenChange={(open) => {
          if (!open) {
            setConfirmAction(null)
          }
        }}
      >
        <AlertDialogContent className="glass-panel rounded-[1.75rem]">
          <AlertDialogHeader>
            <AlertDialogTitle>
              {confirmAction === 'remove-selected'
                ? '移除已选商品'
                : '清空购物车'}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {confirmAction === 'remove-selected'
                ? `将移除已勾选的 ${selectedIds.length} 种商品，操作不可撤销。`
                : `将移除全部 ${cart.total_items} 种（共 ${cart.total_quantity} 件）商品，操作不可撤销。`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="rounded-full">取消</AlertDialogCancel>
            <AlertDialogAction
              disabled={clearCart.isPending || removeItems.isPending}
              onClick={(event) => {
                event.preventDefault()
                handleConfirmAction()
              }}
              className="rounded-full bg-destructive text-white hover:bg-destructive/90"
            >
              {clearCart.isPending || removeItems.isPending
                ? '处理中...'
                : confirmAction === 'remove-selected'
                  ? '确认移除'
                  : '确认清空'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </motion.div>
  )
}
