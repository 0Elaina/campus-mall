import {
  CATALOG_RULES,
  formatPrice,
  resolveMediaUrl,
  type Product,
  type ProductStatus,
} from '@campus-mall/shared'
import { Badge } from '@campus-mall/ui/components/badge'
import { Button } from '@campus-mall/ui/components/button'
import { Checkbox } from '@campus-mall/ui/components/checkbox'
import {
  createColumnHelper,
  rowSelectionFeature,
  tableFeatures,
} from '@tanstack/react-table'
import { ArrowUpDown, Package, Pencil } from 'lucide-react'

export const productTableFeatures = tableFeatures({
  rowSelectionFeature,
})

const columnHelper = createColumnHelper<typeof productTableFeatures, Product>()

interface BuildColumnsOptions {
  categoryMap: Map<string, string>
  busyStatus: boolean
  selectionDisabled: boolean
  onEdit: (product: Product) => void
  onAdjustStock: (product: Product) => void
  onToggleStatus: (product: Product, target: ProductStatus) => void
}

export function buildProductColumns({
  categoryMap,
  busyStatus,
  selectionDisabled,
  onEdit,
  onAdjustStock,
  onToggleStatus,
}: BuildColumnsOptions) {
  return columnHelper.columns([
    columnHelper.display({
      id: 'select',
      header: ({ table }) => (
        <Checkbox
          disabled={selectionDisabled}
          checked={
            table.getIsAllPageRowsSelected()
              ? true
              : table.getIsSomePageRowsSelected()
                ? 'indeterminate'
                : false
          }
          onCheckedChange={(checked) =>
            table.toggleAllPageRowsSelected(Boolean(checked))
          }
          aria-label="全选当前页"
        />
      ),
      cell: ({ row }) => (
        <Checkbox
          disabled={selectionDisabled}
          checked={row.getIsSelected()}
          onCheckedChange={(checked) => row.toggleSelected(Boolean(checked))}
          aria-label={`选择 ${row.original.name}`}
        />
      ),
    }),
    columnHelper.accessor('name', {
      header: '商品',
      cell: ({ row }) => {
        const product = row.original
        const coverSrc = resolveMediaUrl(product.cover_path)
        return (
          <div className="flex min-w-[200px] items-center gap-3">
            <div className="flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-muted/60 text-muted-foreground/50">
              {coverSrc ? (
                <img
                  src={coverSrc}
                  alt={product.name}
                  loading="lazy"
                  className="h-full w-full object-cover"
                />
              ) : (
                <Package className="size-4.5" />
              )}
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-foreground">
                {product.name}
              </p>
              <p className="truncate text-xs text-muted-foreground">
                {categoryMap.get(product.category_id) ?? '未分类'}
              </p>
            </div>
          </div>
        )
      },
    }),
    columnHelper.accessor('price_cents', {
      header: '价格',
      cell: ({ getValue }) => (
        <span className="font-mono-num font-medium text-foreground">
          {formatPrice(getValue())}
        </span>
      ),
    }),
    columnHelper.accessor('stock', {
      header: '库存',
      cell: ({ row }) => {
        const stock = row.original.stock
        const zero = stock <= 0
        const low = !zero && stock <= CATALOG_RULES.lowStockThreshold
        return (
          <Badge
            variant="outline"
            className={
              zero
                ? 'font-mono-num rounded-full border-red-500/20 bg-red-500/10 text-destructive'
                : low
                  ? 'font-mono-num rounded-full border-amber-500/25 bg-amber-soft text-amber-foreground'
                  : 'font-mono-num rounded-full border-border bg-muted/40 text-foreground'
            }
          >
            {stock}
          </Badge>
        )
      },
    }),
    columnHelper.accessor('sales_count', {
      header: '销量',
      cell: ({ getValue }) => (
        <span className="font-mono-num text-muted-foreground">
          {getValue()}
        </span>
      ),
    }),
    columnHelper.accessor('status', {
      header: '状态',
      cell: ({ getValue }) => {
        const onSale = getValue() === 'ON_SALE'
        return (
          <Badge
            variant="outline"
            className={
              onSale
                ? 'rounded-full border-emerald-500/20 bg-status-open-soft text-status-open'
                : 'rounded-full border-border bg-muted text-muted-foreground'
            }
          >
            {onSale ? '上架中' : '已下架'}
          </Badge>
        )
      },
    }),
    columnHelper.display({
      id: 'actions',
      header: () => <span className="sr-only">操作</span>,
      cell: ({ row }) => {
        const product = row.original
        const onSale = product.status === 'ON_SALE'
        return (
          <div className="flex items-center justify-end gap-1">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={busyStatus || selectionDisabled}
              onClick={() =>
                onToggleStatus(product, onSale ? 'OFF_SALE' : 'ON_SALE')
              }
              className="h-8 rounded-full px-2.5 text-xs text-muted-foreground hover:text-foreground"
            >
              {onSale ? '下架' : '上架'}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              disabled={selectionDisabled}
              aria-label={`调整 ${product.name} 库存`}
              onClick={() => onAdjustStock(product)}
              className="rounded-lg text-muted-foreground hover:text-primary"
            >
              <ArrowUpDown className="size-3.5" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              disabled={selectionDisabled}
              aria-label={`编辑 ${product.name}`}
              onClick={() => onEdit(product)}
              className="rounded-lg text-muted-foreground hover:text-foreground"
            >
              <Pencil className="size-3.5" />
            </Button>
          </div>
        )
      },
    }),
  ])
}
