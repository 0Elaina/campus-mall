import { useEffect, useMemo, useState } from 'react'
import {
  FULFILLMENT_TYPE_LABELS,
  ORDER_RULES,
  ORDER_STATUS_LABELS,
  type FulfillmentType,
  type OrderStatus,
} from '@campus-mall/shared'
import { Button } from '@campus-mall/ui/components/button'
import { Input } from '@campus-mall/ui/components/input'
import { PaginationBar } from '@campus-mall/ui/components/pagination-bar'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@campus-mall/ui/components/select'
import { Skeleton } from '@campus-mall/ui/components/skeleton'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@campus-mall/ui/components/table'
import { useTable, type RowSelectionState } from '@tanstack/react-table'
import {
  CheckCircle2,
  ClipboardList,
  RefreshCw,
  Search,
} from 'lucide-react'
import { useSearchParams } from 'react-router'
import { toast } from 'sonner'
import { OrderDetailSheet } from '@/features/order/components/OrderDetailSheet'
import {
  buildOrderColumns,
  orderTableFeatures,
} from '@/features/order/components/OrderTableColumns'
import {
  useAdminOrders,
  useBatchCompleteOrders,
} from '@/features/order/queries'

const ALL_VALUE = '__ALL__'

function parsePage(raw: string | null): number {
  const num = Number(raw)
  return Number.isInteger(num) && num >= 1 ? num : 1
}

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

function parseFulfillment(raw: string | null): FulfillmentType | '' {
  if (raw === 'DELIVERY' || raw === 'PICKUP') {
    return raw
  }
  return ''
}

export function OrdersPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const [rowSelection, setRowSelection] = useState<RowSelectionState>({})
  const [activeOrderNo, setActiveOrderNo] = useState<string | null>(null)

  const page = parsePage(searchParams.get('page'))
  const accountIdParam = searchParams.get('account_id') ?? ''
  const orderNoParam = searchParams.get('order_no') ?? ''
  const status = parseStatus(searchParams.get('status'))
  const fulfillment = parseFulfillment(searchParams.get('fulfillment_type'))

  const [prevKey, setPrevKey] = useState(`${accountIdParam}|${orderNoParam}`)
  const [accountIdInput, setAccountIdInput] = useState(accountIdParam)
  const [orderNoInput, setOrderNoInput] = useState(orderNoParam)
  const currentKey = `${accountIdParam}|${orderNoParam}`
  if (prevKey !== currentKey) {
    setPrevKey(currentKey)
    setAccountIdInput(accountIdParam)
    setOrderNoInput(orderNoParam)
  }

  const ordersQuery = useAdminOrders({
    page,
    page_size: ORDER_RULES.pageSize,
    account_id: accountIdParam || undefined,
    order_no: orderNoParam || undefined,
    status: status || undefined,
    fulfillment_type: fulfillment || undefined,
  })
  const completeMutation = useBatchCompleteOrders()

  const items = useMemo(
    () => ordersQuery.data?.items ?? [],
    [ordersQuery.data?.items],
  )
  const total = ordersQuery.data?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / ORDER_RULES.pageSize))
  const isStale = ordersQuery.isPlaceholderData
  const selectionDisabled = isStale || completeMutation.isPending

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

  const selectedOrderNos = useMemo(() => {
    if (isStale) {
      return []
    }
    return items
      .filter((item) => item.status === 'PAID' && rowSelection[item.order_no])
      .map((item) => item.order_no)
  }, [isStale, items, rowSelection])

  const updateParams = (patch: Record<string, string | null>) => {
    setRowSelection({})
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

  const handleBatchComplete = () => {
    if (selectedOrderNos.length === 0) {
      return
    }
    if (selectedOrderNos.length > ORDER_RULES.batchCompleteMax) {
      toast.error(`单次最多批量完成 ${ORDER_RULES.batchCompleteMax} 笔订单`)
      return
    }
    completeMutation.mutate(selectedOrderNos, {
      onSuccess: (result) => {
        setRowSelection({})
        toast.success(`已标记完成 ${result.completed_count} 笔订单`)
      },
    })
  }

  const columns = useMemo(
    () =>
      buildOrderColumns({
        selectionDisabled,
        onOpenDetail: (orderNo) => setActiveOrderNo(orderNo),
      }),
    [selectionDisabled],
  )

  const table = useTable({
    features: orderTableFeatures,
    data: items,
    columns,
    getRowId: (row) => row.order_no,
    state: { rowSelection: isStale ? {} : rowSelection },
    onRowSelectionChange: setRowSelection,
  })

  const hasFilters = Boolean(
    accountIdParam || orderNoParam || status || fulfillment,
  )

  return (
    <div className="space-y-4">
      <section className="solid-panel space-y-3 rounded-2xl p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="flex size-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <ClipboardList className="size-4.5" />
            </span>
            <div>
              <h2 className="text-sm font-semibold text-foreground">
                全平台订单
              </h2>
              <p className="text-xs text-muted-foreground">
                仅已支付订单支持勾选批量标记完成（单次上限{' '}
                {ORDER_RULES.batchCompleteMax} 笔）
              </p>
            </div>
          </div>

          {selectedOrderNos.length > 0 && (
            <Button
              type="button"
              size="sm"
              disabled={completeMutation.isPending}
              onClick={handleBatchComplete}
              className="prism-primary-btn h-9 rounded-full border-0 px-4 text-xs font-medium"
            >
              <CheckCircle2 className="size-3.5" />
              批量完成 ({selectedOrderNos.length})
            </Button>
          )}
        </div>

        <form
          onSubmit={(event) => {
            event.preventDefault()
            updateParams({
              account_id: accountIdInput.trim() || null,
              order_no: orderNoInput.trim() || null,
              page: null,
            })
          }}
          className="flex flex-wrap items-center gap-2.5"
        >
          <Input
            value={accountIdInput}
            onChange={(event) => setAccountIdInput(event.target.value)}
            placeholder="用户 ID"
            aria-label="筛选用户 ID"
            className="font-mono-num h-9 w-28 rounded-full bg-white text-sm"
          />
          <Input
            value={orderNoInput}
            onChange={(event) => setOrderNoInput(event.target.value)}
            placeholder="精确订单号"
            aria-label="筛选订单号"
            className="font-mono-num h-9 w-56 rounded-full bg-white text-sm"
          />

          <Select
            value={status || ALL_VALUE}
            onValueChange={(value) =>
              updateParams({
                status: value === ALL_VALUE ? null : value,
                page: null,
              })
            }
          >
            <SelectTrigger
              aria-label="订单状态"
              className="h-9 w-32 rounded-full bg-white text-sm"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="glass-panel rounded-2xl">
              <SelectItem value={ALL_VALUE} className="rounded-xl">
                全部状态
              </SelectItem>
              {(
                Object.entries(ORDER_STATUS_LABELS) as [OrderStatus, string][]
              ).map(([value, label]) => (
                <SelectItem key={value} value={value} className="rounded-xl">
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select
            value={fulfillment || ALL_VALUE}
            onValueChange={(value) =>
              updateParams({
                fulfillment_type: value === ALL_VALUE ? null : value,
                page: null,
              })
            }
          >
            <SelectTrigger
              aria-label="履约方式"
              className="h-9 w-32 rounded-full bg-white text-sm"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="glass-panel rounded-2xl">
              <SelectItem value={ALL_VALUE} className="rounded-xl">
                全部方式
              </SelectItem>
              {(
                Object.entries(FULFILLMENT_TYPE_LABELS) as [
                  FulfillmentType,
                  string,
                ][]
              ).map(([value, label]) => (
                <SelectItem key={value} value={value} className="rounded-xl">
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Button
            type="submit"
            size="sm"
            className="prism-primary-btn h-9 rounded-full border-0 px-4 text-xs font-medium"
          >
            <Search className="size-3.5" />
            查询
          </Button>

          {hasFilters && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                setAccountIdInput('')
                setOrderNoInput('')
                setRowSelection({})
                setSearchParams({})
              }}
              className="h-9 rounded-full px-3 text-xs text-muted-foreground hover:text-foreground"
            >
              重置
            </Button>
          )}
        </form>
      </section>

      <section className="solid-panel overflow-hidden rounded-2xl">
        {ordersQuery.isLoading ? (
          <div className="space-y-3 p-5">
            {Array.from({ length: 5 }).map((_, index) => (
              <Skeleton key={index} className="h-12 w-full rounded-xl" />
            ))}
          </div>
        ) : ordersQuery.isError ? (
          <div className="flex flex-col items-center gap-3 px-6 py-14 text-center">
            <p className="text-sm font-medium text-foreground">
              订单列表加载失败
            </p>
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
          </div>
        ) : items.length === 0 ? (
          <div className="flex flex-col items-center gap-2 px-6 py-14 text-center">
            <ClipboardList className="size-9 text-muted-foreground/50" />
            <p className="text-sm text-muted-foreground">
              {total > 0
                ? '当前页已无订单，正在返回有效页'
                : hasFilters
                  ? '没有匹配的订单'
                  : '暂无订单'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                {table.getHeaderGroups().map((headerGroup) => (
                  <TableRow key={headerGroup.id}>
                    {headerGroup.headers.map((header) => (
                      <TableHead key={header.id} className="px-4 py-3 text-xs">
                        {header.isPlaceholder ? null : (
                          <table.FlexRender header={header} />
                        )}
                      </TableHead>
                    ))}
                  </TableRow>
                ))}
              </TableHeader>
              <TableBody
                className={
                  ordersQuery.isFetching ? 'opacity-70 transition-opacity' : ''
                }
              >
                {table.getRowModel().rows.map((row) => (
                  <TableRow key={row.id}>
                    {row.getAllCells().map((cell) => (
                      <TableCell key={cell.id} className="px-4 py-3">
                        <table.FlexRender cell={cell} />
                      </TableCell>
                    ))}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </section>

      <PaginationBar
        page={page}
        pageSize={ORDER_RULES.pageSize}
        total={total}
        disabled={isStale}
        onPageChange={(nextPage) =>
          updateParams({ page: nextPage <= 1 ? null : String(nextPage) })
        }
      />

      <OrderDetailSheet
        orderNo={activeOrderNo}
        onClose={() => setActiveOrderNo(null)}
      />
    </div>
  )
}
