import { useEffect } from 'react'
import {
  ORDER_RULES,
  ORDER_STATUS_LABELS,
  formatDateTime,
  formatPrice,
  resolveMediaUrl,
  type OrderStatus,
} from '@campus-mall/shared'
import { Button } from '@campus-mall/ui/components/button'
import {
  FulfillmentBadge,
  OrderStatusBadge,
} from '@campus-mall/ui/components/order-status-badge'
import { PaginationBar } from '@campus-mall/ui/components/pagination-bar'
import { Skeleton } from '@campus-mall/ui/components/skeleton'
import { PRISM_EASE, PRISM_SPRING } from '@campus-mall/ui/lib/motion'
import { motion } from 'framer-motion'
import { ClipboardList, Package, RefreshCw } from 'lucide-react'
import { Link, useSearchParams } from 'react-router'
import { useMyOrders } from '@/features/order/queries'

const STATUS_TABS: { value: OrderStatus | ''; label: string }[] = [
  { value: '', label: '全部' },
  { value: 'PENDING_PAYMENT', label: ORDER_STATUS_LABELS.PENDING_PAYMENT },
  { value: 'PAID', label: ORDER_STATUS_LABELS.PAID },
  { value: 'COMPLETED', label: ORDER_STATUS_LABELS.COMPLETED },
  { value: 'CANCELLED', label: ORDER_STATUS_LABELS.CANCELLED },
]

function parseStatus(raw: string | null): OrderStatus | '' {
  if (
    raw === 'PENDING_PAYMENT' ||
    raw === 'PAID' ||
    raw === 'COMPLETED' ||
    raw === 'CANCELLED'
  ) {
    return raw
  }
  return ''
}

function parsePage(raw: string | null): number {
  const num = Number(raw)
  return Number.isInteger(num) && num >= 1 ? num : 1
}

export function OrdersPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const status = parseStatus(searchParams.get('status'))
  const page = parsePage(searchParams.get('page'))

  const ordersQuery = useMyOrders({
    page,
    page_size: ORDER_RULES.publicPageSize,
    status: status || undefined,
  })

  const items = ordersQuery.data?.items ?? []
  const total = ordersQuery.data?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / ORDER_RULES.publicPageSize))

  useEffect(() => {
    if (
      ordersQuery.isLoading ||
      ordersQuery.isPlaceholderData ||
      ordersQuery.isError ||
      total <= 0 ||
      page <= totalPages
    ) {
      return
    }
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        if (totalPages <= 1) {
          next.delete('page')
        } else {
          next.set('page', String(totalPages))
        }
        return next
      },
      { replace: true },
    )
  }, [
    ordersQuery.isLoading,
    ordersQuery.isPlaceholderData,
    ordersQuery.isError,
    total,
    page,
    totalPages,
    setSearchParams,
  ])

  const updateParams = (patch: Record<string, string | null>) => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev)
      for (const [key, value] of Object.entries(patch)) {
        if (value) {
          next.set(key, value)
        } else {
          next.delete(key)
        }
      }
      return next
    })
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.32, ease: PRISM_EASE.enter }}
      className="mx-auto max-w-4xl space-y-4"
    >
      <section className="glass-card flex flex-col gap-3 rounded-2xl p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
        <div className="flex items-center gap-2.5">
          <span className="flex size-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <ClipboardList className="size-4.5" />
          </span>
          <h1 className="font-display text-lg font-bold text-foreground">
            我的订单
          </h1>
        </div>

        <div
          className="flex items-center gap-1 overflow-x-auto pb-0.5 sm:pb-0"
          role="tablist"
          aria-label="订单状态筛选"
        >
          {STATUS_TABS.map((tab) => {
            const active = status === tab.value
            return (
              <button
                key={tab.value || 'ALL'}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() =>
                  updateParams({ status: tab.value || null, page: null })
                }
                className="relative shrink-0 rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors sm:text-sm"
              >
                {active && (
                  <motion.span
                    layoutId="web-order-status-pill"
                    transition={PRISM_SPRING.indicator}
                    className="prism-primary-btn absolute inset-0 rounded-full"
                  />
                )}
                <span
                  className={`relative z-10 ${
                    active
                      ? 'text-white'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {tab.label}
                </span>
              </button>
            )
          })}
        </div>
      </section>

      {ordersQuery.isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, index) => (
            <Skeleton key={index} className="h-32 w-full rounded-2xl" />
          ))}
        </div>
      ) : ordersQuery.isError ? (
        <section className="glass-card flex flex-col items-center gap-3 rounded-[2rem] px-6 py-14 text-center">
          <ClipboardList className="size-10 text-muted-foreground/60" />
          <p className="text-sm font-medium text-foreground">订单加载失败</p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void ordersQuery.refetch()}
            className="rounded-full bg-white px-4"
          >
            <RefreshCw className="size-3.5" />
            重试
          </Button>
        </section>
      ) : items.length === 0 ? (
        <>
          <section className="glass-card flex flex-col items-center gap-4 rounded-[2rem] px-6 py-16 text-center">
            <span className="flex size-16 items-center justify-center rounded-full bg-primary/10 text-primary">
              <ClipboardList className="size-8" strokeWidth={1.6} />
            </span>
            <p className="text-sm font-medium text-foreground">
              {total > 0
                ? '当前页已无订单，正在返回有效页'
                : status
                  ? `暂无${ORDER_STATUS_LABELS[status]}订单`
                  : '还没有任何订单'}
            </p>
            {total === 0 && !status && (
              <Button
                asChild
                className="prism-primary-btn rounded-full border-0 px-6"
              >
                <Link to="/">去逛货架</Link>
              </Button>
            )}
          </section>

          {total > 0 && (
            <PaginationBar
              page={page}
              pageSize={ORDER_RULES.publicPageSize}
              total={total}
              disabled={ordersQuery.isPlaceholderData}
              onPageChange={(nextPage) =>
                updateParams({ page: nextPage <= 1 ? null : String(nextPage) })
              }
            />
          )}
        </>
      ) : (
        <>
          <section
            className={`space-y-3 transition-opacity ${
              ordersQuery.isFetching ? 'opacity-70' : 'opacity-100'
            }`}
          >
            {items.map((order) => (
              <Link
                key={order.order_no}
                to={`/orders/${encodeURIComponent(order.order_no)}`}
                className="glass-card block rounded-2xl p-4 transition-shadow hover:shadow-md sm:p-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 pb-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <OrderStatusBadge status={order.status} />
                    <FulfillmentBadge type={order.fulfillment_type} />
                    <span className="font-mono-num text-[11px] text-muted-foreground">
                      {formatDateTime(order.created_at)}
                    </span>
                  </div>
                  {order.fulfillment_type === 'PICKUP' &&
                    order.status === 'PAID' &&
                    order.pickup_code && (
                      <span className="font-mono-num rounded-full bg-primary/10 px-3 py-0.5 text-xs font-bold text-primary">
                        取货码 {order.pickup_code}
                      </span>
                    )}
                </div>

                <div className="flex flex-col justify-between gap-3 pt-3 sm:flex-row sm:items-center">
                  <div className="flex min-w-0 items-center gap-2.5 overflow-x-auto">
                    {order.items.slice(0, 4).map((item) => {
                      const coverSrc = resolveMediaUrl(item.cover_path)
                      return (
                        <div
                          key={item.id}
                          className="size-13 shrink-0 overflow-hidden rounded-xl bg-gradient-to-br from-sky-50 via-white to-indigo-50/80"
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
                        </div>
                      )
                    })}
                    <div className="min-w-0 pl-1">
                      <p className="truncate text-sm font-medium text-foreground">
                        {order.items[0]?.product_name ?? '订单商品'}
                        {order.items.length > 1
                          ? ` 等 ${order.items.length} 种`
                          : ''}
                      </p>
                      <p className="font-mono-num mt-0.5 text-xs text-muted-foreground">
                        共 {order.item_count} 件
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-baseline justify-between gap-3 sm:flex-col sm:items-end sm:gap-0.5">
                    <span className="text-[11px] text-muted-foreground">
                      订单金额
                    </span>
                    <span className="font-mono-num text-lg font-bold text-foreground">
                      {formatPrice(order.total_amount_cents)}
                    </span>
                  </div>
                </div>
              </Link>
            ))}
          </section>

          <PaginationBar
            page={page}
            pageSize={ORDER_RULES.publicPageSize}
            total={total}
            disabled={ordersQuery.isPlaceholderData}
            onPageChange={(nextPage) =>
              updateParams({ page: nextPage <= 1 ? null : String(nextPage) })
            }
          />
        </>
      )}
    </motion.div>
  )
}
