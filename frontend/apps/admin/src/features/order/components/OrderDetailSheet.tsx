import { useEffect, useRef, useState, type FormEvent } from 'react'
import {
  CANCEL_ACTOR_LABELS,
  ORDER_RULES,
  formatDateTime,
  formatPrice,
  resolveMediaUrl,
} from '@campus-mall/shared'
import { Button } from '@campus-mall/ui/components/button'
import { Label } from '@campus-mall/ui/components/label'
import {
  FulfillmentBadge,
  OrderStatusBadge,
} from '@campus-mall/ui/components/order-status-badge'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@campus-mall/ui/components/sheet'
import { Skeleton } from '@campus-mall/ui/components/skeleton'
import { Textarea } from '@campus-mall/ui/components/textarea'
import { zodResolver } from '@hookform/resolvers/zod'
import {
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  Loader2,
  MapPin,
  Package,
  RefreshCw,
} from 'lucide-react'
import { useForm } from 'react-hook-form'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { z } from 'zod'
import {
  useAdminOrder,
  useBatchCompleteOrders,
  useCancelAdminOrder,
} from '@/features/order/queries'

const cancelSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(1, '请填写取消原因')
    .max(
      ORDER_RULES.cancelReasonMax,
      `取消原因最多 ${ORDER_RULES.cancelReasonMax} 个字符`,
    ),
})

type CancelFormValues = z.infer<typeof cancelSchema>

interface OrderDetailSheetProps {
  orderNo: string | null
  onClose: () => void
}

export function OrderDetailSheet({ orderNo, onClose }: OrderDetailSheetProps) {
  const activeOrderNoRef = useRef<string | null>(null)
  const [showCancelForm, setShowCancelForm] = useState(false)

  const orderQuery = useAdminOrder(orderNo)
  const completeMutation = useBatchCompleteOrders()
  const cancelMutation = useCancelAdminOrder()
  const isActionPending = completeMutation.isPending || cancelMutation.isPending

  const cancelForm = useForm<CancelFormValues>({
    resolver: zodResolver(cancelSchema),
    defaultValues: { reason: '' },
  })

  const [prevOrderNo, setPrevOrderNo] = useState(orderNo)
  if (prevOrderNo !== orderNo) {
    setPrevOrderNo(orderNo)
    setShowCancelForm(false)
  }

  useEffect(() => {
    activeOrderNoRef.current = orderNo
    if (orderNo) {
      cancelForm.reset({ reason: '' })
    }
  }, [orderNo, cancelForm])

  const order = orderQuery.data

  const handleComplete = () => {
    if (!order) {
      return
    }
    const targetNo = order.order_no
    completeMutation.mutate([targetNo], {
      onSuccess: () => {
        if (activeOrderNoRef.current !== targetNo) {
          return
        }
        toast.success('订单已标记为完成')
      },
    })
  }

  const handleCancelSubmit = (event: FormEvent<HTMLFormElement>) => {
    void cancelForm.handleSubmit((values) => {
      if (!order) {
        return
      }
      const targetNo = order.order_no
      const wasPaid = order.status === 'PAID'
      cancelMutation.mutate(
        { orderNo: targetNo, reason: values.reason },
        {
          onSuccess: () => {
            if (activeOrderNoRef.current !== targetNo) {
              return
            }
            setShowCancelForm(false)
            cancelForm.reset({ reason: '' })
            toast.success(
              wasPaid ? '订单已取消并全额退回代币' : '订单已取消并回补库存',
            )
          },
        },
      )
    })(event)
  }

  return (
    <Sheet
      open={Boolean(orderNo)}
      onOpenChange={(open) => {
        if (!open) {
          onClose()
        }
      }}
    >
      <SheetContent
        side="right"
        className="glass-panel flex w-full flex-col gap-0 overflow-hidden p-0 sm:max-w-lg"
      >
        <SheetHeader className="shrink-0 border-b border-border/70 px-6 py-5 pr-12">
          <SheetTitle className="flex items-center gap-2">
            <ClipboardList className="size-4.5 text-primary" />
            订单详情
          </SheetTitle>
          <SheetDescription className="font-mono-num break-all text-xs">
            {orderNo}
          </SheetDescription>
        </SheetHeader>

        <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
          {orderQuery.isLoading ? (
            <div className="space-y-3">
              <Skeleton className="h-24 w-full rounded-2xl" />
              <Skeleton className="h-32 w-full rounded-2xl" />
              <Skeleton className="h-28 w-full rounded-2xl" />
            </div>
          ) : orderQuery.isError ? (
            <div className="solid-panel flex flex-col items-center gap-3 rounded-2xl p-6 text-center text-sm text-muted-foreground">
              <span>订单详情加载失败</span>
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
            </div>
          ) : order ? (
            <>
              <section className="solid-panel space-y-3 rounded-2xl p-4 sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <OrderStatusBadge status={order.status} />
                    <FulfillmentBadge type={order.fulfillment_type} />
                  </div>
                  <span className="font-mono-num text-xl font-bold text-foreground">
                    {formatPrice(order.total_amount_cents)}
                  </span>
                </div>

                {order.fulfillment_type === 'PICKUP' && order.pickup_code && (
                  <div className="flex items-center justify-between rounded-xl bg-primary/8 px-3.5 py-2.5 text-xs">
                    <span className="font-medium text-primary">取货码</span>
                    <span className="font-mono-num text-lg font-bold tracking-[0.2em] text-primary">
                      {order.pickup_code}
                    </span>
                  </div>
                )}

                <div className="flex items-center justify-between border-t border-border/60 pt-2.5 text-xs">
                  <span className="font-mono-num text-muted-foreground">
                    用户 ID：{order.account_id}
                  </span>
                  <Link
                    to={`/wallet-transactions?account_id=${encodeURIComponent(order.account_id)}`}
                    onClick={onClose}
                    className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
                  >
                    查看用户流水
                    <ArrowRight className="size-3" />
                  </Link>
                </div>
              </section>

              <section className="solid-panel space-y-2 rounded-2xl p-4 sm:p-5 text-sm">
                <h3 className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                  <MapPin className="size-3.5 text-primary" />
                  {order.fulfillment_type === 'PICKUP' ? '自提信息' : '收货信息'}
                </h3>
                <p className="text-foreground">
                  {order.recipient_name}{' '}
                  <span className="font-mono-num ml-2 text-xs text-muted-foreground">
                    {order.recipient_phone}
                  </span>
                </p>
                {order.fulfillment_type === 'DELIVERY' && (
                  <p className="text-xs text-muted-foreground">
                    {order.delivery_building} · {order.delivery_room}
                  </p>
                )}
                {order.remark && (
                  <p className="text-xs text-muted-foreground">
                    备注：{order.remark}
                  </p>
                )}
              </section>

              <section className="solid-panel space-y-2.5 rounded-2xl p-4 sm:p-5">
                <div className="flex items-center justify-between text-xs">
                  <h3 className="font-semibold text-foreground">商品快照</h3>
                  <span className="font-mono-num text-muted-foreground">
                    共 {order.item_count} 件
                  </span>
                </div>
                <div className="divide-y divide-border/60">
                  {order.items.map((item) => {
                    const coverSrc = resolveMediaUrl(item.cover_path)
                    return (
                      <div
                        key={item.id}
                        className="flex items-center gap-3 py-2.5 first:pt-1 last:pb-0"
                      >
                        <div className="size-11 shrink-0 overflow-hidden rounded-lg bg-slate-100">
                          {coverSrc ? (
                            <img
                              src={coverSrc}
                              alt={item.product_name}
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center text-muted-foreground/45">
                              <Package className="size-4" />
                            </div>
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-medium text-foreground">
                            {item.product_name}
                          </p>
                          <p className="font-mono-num text-[11px] text-muted-foreground">
                            {formatPrice(item.unit_price_cents)} ×{' '}
                            {item.quantity}
                          </p>
                        </div>
                        <span className="font-mono-num shrink-0 text-xs font-semibold text-foreground">
                          {formatPrice(item.subtotal_cents)}
                        </span>
                      </div>
                    )
                  })}
                </div>
              </section>

              <section className="solid-panel rounded-2xl p-4 sm:p-5">
                <dl className="space-y-2 text-xs">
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
                    <>
                      <div className="flex justify-between gap-2">
                        <dt className="text-muted-foreground">取消时间</dt>
                        <dd className="font-mono-num text-foreground">
                          {formatDateTime(order.cancelled_at)}
                        </dd>
                      </div>
                      <div className="flex justify-between gap-2">
                        <dt className="text-muted-foreground">取消说明</dt>
                        <dd className="text-right text-foreground">
                          {order.cancel_actor
                            ? CANCEL_ACTOR_LABELS[order.cancel_actor]
                            : '已取消'}
                          {order.cancel_reason ? `：${order.cancel_reason}` : ''}
                        </dd>
                      </div>
                    </>
                  )}
                </dl>
              </section>

              {(order.status === 'PENDING_PAYMENT' ||
                order.status === 'PAID') && (
                <section className="solid-panel space-y-3 rounded-2xl p-4 sm:p-5">
                  {showCancelForm ? (
                    <form onSubmit={handleCancelSubmit} className="space-y-3">
                      <div className="space-y-1.5">
                        <Label htmlFor="admin-cancel-reason">
                          取消原因（必填）
                        </Label>
                        <Textarea
                          id="admin-cancel-reason"
                          rows={2}
                          maxLength={ORDER_RULES.cancelReasonMax}
                          placeholder={
                            order.status === 'PAID'
                              ? '取消后将全额退回代币并回补库存'
                              : '取消后将立即回补锁定库存'
                          }
                          className="rounded-xl bg-white"
                          {...cancelForm.register('reason')}
                        />
                        {cancelForm.formState.errors.reason && (
                          <p className="text-xs text-destructive">
                            {cancelForm.formState.errors.reason.message}
                          </p>
                        )}
                      </div>
                      <div className="flex justify-end gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setShowCancelForm(false)}
                          className="rounded-full bg-white"
                        >
                          返回
                        </Button>
                        <Button
                          type="submit"
                          variant="destructive"
                          size="sm"
                          disabled={isActionPending}
                          className="rounded-full px-4"
                        >
                          {cancelMutation.isPending && (
                            <Loader2 className="size-3.5 animate-spin" />
                          )}
                          确认取消{order.status === 'PAID' ? '并退款' : ''}
                        </Button>
                      </div>
                    </form>
                  ) : (
                    <div className="flex flex-wrap justify-end gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={isActionPending}
                        onClick={() => setShowCancelForm(true)}
                        className="rounded-full border-destructive/30 bg-white text-destructive hover:bg-destructive/10"
                      >
                        取消{order.status === 'PAID' ? '并退款' : '订单'}
                      </Button>
                      {order.status === 'PAID' && (
                        <Button
                          type="button"
                          size="sm"
                          disabled={isActionPending}
                          onClick={handleComplete}
                          className="prism-primary-btn rounded-full border-0 px-4"
                        >
                          {completeMutation.isPending ? (
                            <Loader2 className="size-3.5 animate-spin" />
                          ) : (
                            <CheckCircle2 className="size-3.5" />
                          )}
                          标记完成
                        </Button>
                      )}
                    </div>
                  )}
                </section>
              )}
            </>
          ) : null}
        </div>
      </SheetContent>
    </Sheet>
  )
}
