import { useEffect, useRef, useState } from 'react'
import {
  CANCEL_ACTOR_LABELS,
  ORDER_RULES,
  formatDateTime,
  formatPrice,
  isApiError,
  newIdempotencyKey,
  resolveMediaUrl,
} from '@campus-mall/shared'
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@campus-mall/ui/components/dialog'
import { Label } from '@campus-mall/ui/components/label'
import {
  FulfillmentBadge,
  OrderStatusBadge,
} from '@campus-mall/ui/components/order-status-badge'
import { Skeleton } from '@campus-mall/ui/components/skeleton'
import { Textarea } from '@campus-mall/ui/components/textarea'
import { zodResolver } from '@hookform/resolvers/zod'
import { PRISM_EASE } from '@campus-mall/ui/lib/motion'
import { motion } from 'framer-motion'
import {
  ArrowLeft,
  CheckCircle2,
  ClipboardList,
  Clock3,
  Loader2,
  MapPin,
  Package,
  RefreshCw,
  Wallet,
} from 'lucide-react'
import { useForm } from 'react-hook-form'
import { Link, useNavigate, useParams } from 'react-router'
import { toast } from 'sonner'
import {
  useCancelMyOrder,
  useConfirmMyOrder,
  useMyOrder,
  usePayOrder,
} from '@/features/order/queries'
import {
  cancelOrderSchema,
  type CancelOrderFormValues,
} from '@/features/order/schemas'
import { useStoreInfo } from '@/features/store/queries'
import { useMyWallet } from '@/features/wallet/queries'

function useRemainingText(targetIso: string | undefined, active: boolean) {
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    if (!active || !targetIso) {
      return
    }
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [active, targetIso])

  if (!active || !targetIso) {
    return null
  }
  const diffMs = new Date(targetIso).getTime() - now
  if (!Number.isFinite(diffMs) || diffMs <= 0) {
    return { expired: true, text: '已超时，待系统自动关闭' }
  }
  const totalSec = Math.floor(diffMs / 1000)
  const mins = Math.floor(totalSec / 60)
  const secs = totalSec % 60
  return {
    expired: false,
    text: `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`,
  }
}

export function OrderDetailPage() {
  const { orderNo } = useParams<{ orderNo: string }>()
  const navigate = useNavigate()
  const payKeyRef = useRef<{ orderNo: string; key: string } | null>(null)

  const [cancelOpen, setCancelOpen] = useState(false)
  const [confirmOpen, setConfirmOpen] = useState(false)

  const orderQuery = useMyOrder(orderNo)
  const walletQuery = useMyWallet()
  const { data: store } = useStoreInfo()

  const payOrder = usePayOrder()
  const cancelOrder = useCancelMyOrder()
  const confirmOrder = useConfirmMyOrder()
  const isActionPending =
    payOrder.isPending || cancelOrder.isPending || confirmOrder.isPending

  const cancelForm = useForm<CancelOrderFormValues>({
    resolver: zodResolver(cancelOrderSchema),
    defaultValues: { reason: '' },
  })

  const order = orderQuery.data
  const countdown = useRemainingText(
    order?.pay_expires_at,
    order?.status === 'PENDING_PAYMENT',
  )

  const handlePay = () => {
    if (!order) {
      return
    }
    if (payKeyRef.current?.orderNo !== order.order_no) {
      payKeyRef.current = { orderNo: order.order_no, key: newIdempotencyKey() }
    }
    payOrder.mutate(
      { orderNo: order.order_no, idempotencyKey: payKeyRef.current.key },
      {
        onSuccess: () => {
          payKeyRef.current = null
          toast.success('支付成功，订单已进入履约中')
        },
      },
    )
  }

  const handleCancelSubmit = cancelForm.handleSubmit((values) => {
    if (!order) {
      return
    }
    cancelOrder.mutate(
      { orderNo: order.order_no, reason: values.reason || undefined },
      {
        onSuccess: () => {
          setCancelOpen(false)
          cancelForm.reset({ reason: '' })
          toast.success(
            order.status === 'PAID'
              ? '订单已取消，代币已全额退回钱包'
              : '订单已取消',
          )
        },
      },
    )
  })

  const handleConfirm = () => {
    if (!order) {
      return
    }
    confirmOrder.mutate(order.order_no, {
      onSuccess: () => {
        setConfirmOpen(false)
        toast.success('已确认完成')
      },
    })
  }

  if (orderQuery.isLoading) {
    return (
      <div className="mx-auto max-w-4xl space-y-4">
        <Skeleton className="h-9 w-24 rounded-full" />
        <Skeleton className="h-32 w-full rounded-2xl" />
        <Skeleton className="h-52 w-full rounded-2xl" />
      </div>
    )
  }

  if (orderQuery.isError) {
    const isNotFound =
      isApiError(orderQuery.error) && orderQuery.error.status === 404
    return (
      <section className="glass-card mx-auto flex max-w-md flex-col items-center gap-4 rounded-[2rem] p-10 text-center">
        <ClipboardList className="size-10 text-muted-foreground/60" />
        <h1 className="font-display text-xl font-bold text-foreground">
          {isNotFound ? '订单不存在' : '订单加载失败'}
        </h1>
        <div className="flex items-center gap-2.5">
          {!isNotFound && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void orderQuery.refetch()}
              className="rounded-full bg-white px-4"
            >
              <RefreshCw className="size-3.5" />
              重试
            </Button>
          )}
          <Button
            asChild
            size="sm"
            className="prism-primary-btn rounded-full border-0 px-5"
          >
            <Link to="/orders">返回订单列表</Link>
          </Button>
        </div>
      </section>
    )
  }

  if (!order) {
    return null
  }

  const walletBalance = walletQuery.data?.balance_cents
  const balanceInsufficient =
    order.status === 'PENDING_PAYMENT' &&
    walletBalance !== undefined &&
    walletBalance < order.total_amount_cents

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.32, ease: PRISM_EASE.enter }}
      className="mx-auto max-w-4xl space-y-4"
    >
      <div className="flex items-center justify-between gap-2">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => navigate('/orders')}
          className="rounded-full px-3 text-muted-foreground hover:bg-white/75 hover:text-foreground"
        >
          <ArrowLeft className="size-4" />
          订单列表
        </Button>
      </div>

      {/* 状态与主操作卡 */}
      <section className="glass-card prism-edge space-y-4 rounded-[2rem] p-5 sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <OrderStatusBadge status={order.status} />
              <FulfillmentBadge type={order.fulfillment_type} />
            </div>
            <p className="font-mono-num text-xs text-muted-foreground break-all">
              订单号：{order.order_no}
            </p>
          </div>

          <div className="text-left sm:text-right">
            <p className="text-xs text-muted-foreground">订单总额</p>
            <p className="font-mono-num text-3xl font-bold text-foreground">
              {formatPrice(order.total_amount_cents)}
            </p>
          </div>
        </div>

        {order.fulfillment_type === 'PICKUP' &&
          order.status === 'PAID' &&
          order.pickup_code && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-primary/20 bg-primary/6 px-5 py-4">
              <div className="space-y-0.5">
                <p className="text-xs font-medium text-primary">到店自提取货码</p>
                {store?.pickup_address && (
                  <p className="text-xs text-muted-foreground">
                    自提点：{store.pickup_address}
                  </p>
                )}
              </div>
              <span className="font-mono-num text-3xl font-bold tracking-[0.2em] text-primary">
                {order.pickup_code}
              </span>
            </div>
          )}

        {order.status === 'PENDING_PAYMENT' && (
          <div className="space-y-3 rounded-2xl border border-amber-500/25 bg-amber-soft/60 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 font-medium text-amber-foreground">
                <Clock3 className="size-4 text-amber" />
                {countdown?.expired
                  ? countdown.text
                  : `支付剩余时间 ${countdown?.text ?? ''}`}
              </span>
              <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                <Wallet className="size-3.5 text-primary" />
                钱包余额{' '}
                {walletBalance !== undefined ? (
                  <strong className="font-mono-num text-foreground">
                    {formatPrice(walletBalance)}
                  </strong>
                ) : (
                  '获取中'
                )}
              </span>
            </div>

            {balanceInsufficient && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white/75 px-3.5 py-2 text-xs text-amber-foreground">
                <span>当前代币余额不足以支付本订单</span>
                <Link
                  to="/wallet"
                  className="font-semibold text-primary hover:underline"
                >
                  去充值
                </Link>
              </div>
            )}
          </div>
        )}

        {order.status === 'CANCELLED' && (
          <div className="rounded-2xl border border-border/80 bg-white/60 px-4 py-3 text-xs text-muted-foreground">
            {order.cancel_actor ? CANCEL_ACTOR_LABELS[order.cancel_actor] : '已取消'}
            {order.cancel_reason ? `：${order.cancel_reason}` : ''}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-end gap-2.5 pt-1">
          {(order.status === 'PENDING_PAYMENT' || order.status === 'PAID') && (
            <Button
              type="button"
              variant="outline"
              disabled={isActionPending}
              onClick={() => {
                cancelForm.reset({ reason: '' })
                setCancelOpen(true)
              }}
              className="rounded-full bg-white"
            >
              取消订单
            </Button>
          )}

          {order.status === 'PENDING_PAYMENT' && (
            <Button
              type="button"
              disabled={isActionPending || countdown?.expired}
              onClick={handlePay}
              className="prism-primary-btn prism-glint rounded-full border-0 px-6"
            >
              {payOrder.isPending && (
                <Loader2 className="size-4 animate-spin" />
              )}
              立即支付
            </Button>
          )}

          {order.status === 'PAID' && (
            <Button
              type="button"
              disabled={isActionPending}
              onClick={() => setConfirmOpen(true)}
              className="prism-primary-btn prism-glint rounded-full border-0 px-6"
            >
              <CheckCircle2 className="size-4" />
              {order.fulfillment_type === 'PICKUP'
                ? '确认已自提'
                : '确认收货'}
            </Button>
          )}
        </div>
      </section>

      {/* 收货 / 自提信息 */}
      <section className="glass-card space-y-2.5 rounded-2xl p-5 sm:p-6">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-foreground">
          <MapPin className="size-4 text-primary" />
          {order.fulfillment_type === 'PICKUP' ? '自提信息' : '收货信息'}
        </h2>
        <div className="grid gap-2 text-sm sm:grid-cols-2">
          <p className="text-foreground">
            {order.recipient_name}{' '}
            <span className="font-mono-num ml-2 text-muted-foreground">
              {order.recipient_phone}
            </span>
          </p>
          <p className="text-muted-foreground">
            {order.fulfillment_type === 'DELIVERY'
              ? `${order.delivery_building} · ${order.delivery_room}`
              : store?.pickup_address || '门店自提点'}
          </p>
        </div>
        {order.remark && (
          <p className="text-xs text-muted-foreground">备注：{order.remark}</p>
        )}
      </section>

      {/* 商品明细 */}
      <section className="glass-card space-y-3 rounded-2xl p-5 sm:p-6">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-foreground">商品明细</h2>
          <span className="font-mono-num text-xs text-muted-foreground">
            共 {order.item_count} 件
          </span>
        </div>

        <div className="divide-y divide-border/60">
          {order.items.map((item) => {
            const coverSrc = resolveMediaUrl(item.cover_path)
            return (
              <div
                key={item.id}
                className="flex items-center gap-3.5 py-3 first:pt-1 last:pb-1"
              >
                <Link
                  to={`/products/${item.product_id}`}
                  className="size-15 shrink-0 overflow-hidden rounded-xl bg-gradient-to-br from-sky-50 via-white to-indigo-50/80"
                >
                  {coverSrc ? (
                    <img
                      src={coverSrc}
                      alt={item.product_name}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-primary/35">
                      <Package className="size-5" />
                    </div>
                  )}
                </Link>
                <div className="min-w-0 flex-1">
                  <Link
                    to={`/products/${item.product_id}`}
                    className="truncate text-sm font-medium text-foreground hover:text-primary"
                  >
                    {item.product_name}
                  </Link>
                  <p className="font-mono-num mt-0.5 text-xs text-muted-foreground">
                    {formatPrice(item.unit_price_cents)} × {item.quantity}
                  </p>
                </div>
                <span className="font-mono-num shrink-0 text-sm font-semibold text-foreground">
                  {formatPrice(item.subtotal_cents)}
                </span>
              </div>
            )
          })}
        </div>
      </section>

      {/* 时间轴 */}
      <section className="glass-card rounded-2xl p-5 sm:p-6">
        <dl className="grid gap-2 text-xs sm:grid-cols-2">
          <div className="flex justify-between gap-2">
            <dt className="text-muted-foreground">下单时间</dt>
            <dd className="font-mono-num text-foreground">
              {formatDateTime(order.created_at)}
            </dd>
          </div>
          {order.paid_at && (
            <div className="flex justify-between gap-2">
              <dt className="text-muted-foreground">支付时间</dt>
              <dd className="font-mono-num text-foreground">
                {formatDateTime(order.paid_at)}
              </dd>
            </div>
          )}
          {order.completed_at && (
            <div className="flex justify-between gap-2">
              <dt className="text-muted-foreground">完成时间</dt>
              <dd className="font-mono-num text-foreground">
                {formatDateTime(order.completed_at)}
              </dd>
            </div>
          )}
          {order.cancelled_at && (
            <div className="flex justify-between gap-2">
              <dt className="text-muted-foreground">取消时间</dt>
              <dd className="font-mono-num text-foreground">
                {formatDateTime(order.cancelled_at)}
              </dd>
            </div>
          )}
          {order.status === 'PAID' && order.auto_complete_at && (
            <div className="flex justify-between gap-2">
              <dt className="text-muted-foreground">自动完成时间</dt>
              <dd className="font-mono-num text-foreground">
                {formatDateTime(order.auto_complete_at)}
              </dd>
            </div>
          )}
        </dl>
      </section>

      {/* 取消订单弹窗 */}
      <Dialog open={cancelOpen} onOpenChange={setCancelOpen}>
        <DialogContent className="glass-panel rounded-[1.75rem] sm:max-w-md">
          <DialogHeader>
            <DialogTitle>取消订单</DialogTitle>
            <DialogDescription>
              {order.status === 'PAID'
                ? '取消后将全额退回代币至您的钱包，并恢复商品库存。'
                : '取消后将立即释放锁定的商品库存。'}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCancelSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="cancel-order-reason">取消原因（可选）</Label>
              <Textarea
                id="cancel-order-reason"
                rows={2}
                maxLength={ORDER_RULES.cancelReasonMax}
                placeholder="留空默认「买家主动取消」"
                className="rounded-xl bg-white/85"
                {...cancelForm.register('reason')}
              />
              {cancelForm.formState.errors.reason && (
                <p className="text-xs text-destructive">
                  {cancelForm.formState.errors.reason.message}
                </p>
              )}
            </div>
            <DialogFooter className="gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setCancelOpen(false)}
                className="rounded-full bg-white"
              >
                返回
              </Button>
              <Button
                type="submit"
                variant="destructive"
                disabled={isActionPending}
                className="rounded-full px-5"
              >
                {cancelOrder.isPending && (
                  <Loader2 className="size-4 animate-spin" />
                )}
                确认取消
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* 确认收货/自提弹窗 */}
      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent className="glass-panel rounded-[1.75rem]">
          <AlertDialogHeader>
            <AlertDialogTitle>
              {order.fulfillment_type === 'PICKUP'
                ? '确认已自提商品？'
                : '确认已收到商品？'}
            </AlertDialogTitle>
            <AlertDialogDescription>
              确认后订单状态将变更为「已完成」。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="rounded-full">取消</AlertDialogCancel>
            <AlertDialogAction
              disabled={isActionPending}
              onClick={(event) => {
                event.preventDefault()
                handleConfirm()
              }}
              className="prism-primary-btn rounded-full border-0"
            >
              {confirmOrder.isPending ? '处理中...' : '确认完成'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </motion.div>
  )
}
