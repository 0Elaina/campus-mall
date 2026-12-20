import {
  formatDateTime,
  formatPrice,
  type Order,
} from '@campus-mall/shared'
import { Button } from '@campus-mall/ui/components/button'
import { Checkbox } from '@campus-mall/ui/components/checkbox'
import {
  FulfillmentBadge,
  OrderStatusBadge,
} from '@campus-mall/ui/components/order-status-badge'
import {
  createColumnHelper,
  rowSelectionFeature,
  tableFeatures,
} from '@tanstack/react-table'
import { Eye } from 'lucide-react'

export const orderTableFeatures = tableFeatures({
  rowSelectionFeature,
})

const columnHelper = createColumnHelper<typeof orderTableFeatures, Order>()

interface BuildOrderColumnsOptions {
  selectionDisabled: boolean
  onOpenDetail: (orderNo: string) => void
}

export function buildOrderColumns({
  selectionDisabled,
  onOpenDetail,
}: BuildOrderColumnsOptions) {
  return columnHelper.columns([
    columnHelper.display({
      id: 'select',
      header: ({ table }) => {
        const selectableRows = table
          .getRowModel()
          .rows.filter((row) => row.original.status === 'PAID')
        const allSelected =
          selectableRows.length > 0 &&
          selectableRows.every((row) => row.getIsSelected())
        const someSelected = selectableRows.some((row) => row.getIsSelected())
        return (
          <Checkbox
            disabled={selectionDisabled || selectableRows.length === 0}
            checked={
              allSelected ? true : someSelected ? 'indeterminate' : false
            }
            onCheckedChange={(checked) => {
              const next = Boolean(checked)
              for (const row of selectableRows) {
                row.toggleSelected(next)
              }
            }}
            aria-label="全选当前页已支付订单"
          />
        )
      },
      cell: ({ row }) => {
        const isPaid = row.original.status === 'PAID'
        return (
          <Checkbox
            disabled={selectionDisabled || !isPaid}
            checked={row.getIsSelected()}
            onCheckedChange={(checked) => row.toggleSelected(Boolean(checked))}
            aria-label={`选择订单 ${row.original.order_no}`}
          />
        )
      },
    }),
    columnHelper.display({
      id: 'order_no',
      header: '订单号 / 时间',
      cell: ({ row }) => {
        const order = row.original
        return (
          <div className="min-w-44 space-y-0.5">
            <p className="font-mono-num text-xs font-medium text-foreground">
              {order.order_no}
            </p>
            <p className="font-mono-num text-[11px] text-muted-foreground">
              {formatDateTime(order.created_at)} · 用户 ID {order.account_id}
            </p>
          </div>
        )
      },
    }),
    columnHelper.display({
      id: 'fulfillment',
      header: '履约方式',
      cell: ({ row }) => {
        const order = row.original
        return (
          <div className="space-y-1">
            <FulfillmentBadge type={order.fulfillment_type} />
            {order.fulfillment_type === 'PICKUP' && order.pickup_code ? (
              <p className="font-mono-num text-[11px] font-semibold text-primary">
                码 {order.pickup_code}
              </p>
            ) : order.fulfillment_type === 'DELIVERY' ? (
              <p className="text-[11px] text-muted-foreground">
                {order.delivery_building} {order.delivery_room}
              </p>
            ) : null}
          </div>
        )
      },
    }),
    columnHelper.accessor('status', {
      header: '状态',
      cell: ({ getValue }) => <OrderStatusBadge status={getValue()} />,
    }),
    columnHelper.display({
      id: 'amount',
      header: () => <span className="block text-right">金额 / 件数</span>,
      cell: ({ row }) => (
        <div className="text-right whitespace-nowrap">
          <p className="font-mono-num text-sm font-semibold text-foreground">
            {formatPrice(row.original.total_amount_cents)}
          </p>
          <p className="font-mono-num text-[11px] text-muted-foreground">
            {row.original.item_count} 件
          </p>
        </div>
      ),
    }),
    columnHelper.display({
      id: 'actions',
      header: () => <span className="block text-right">操作</span>,
      cell: ({ row }) => (
        <div className="flex justify-end">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={selectionDisabled}
            onClick={() => onOpenDetail(row.original.order_no)}
            className="h-8 rounded-full px-3 text-xs text-primary hover:bg-primary/10"
          >
            <Eye className="size-3.5" />
            详情
          </Button>
        </div>
      ),
    }),
  ])
}
