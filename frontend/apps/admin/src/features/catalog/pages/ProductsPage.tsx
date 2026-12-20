import { useEffect, useMemo, useState } from 'react'
import {
  CATALOG_RULES,
  type Product,
  type ProductSort,
  type ProductStatus,
} from '@campus-mall/shared'
import { Button } from '@campus-mall/ui/components/button'
import { PaginationBar } from '@campus-mall/ui/components/pagination-bar'
import { Skeleton } from '@campus-mall/ui/components/skeleton'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@campus-mall/ui/components/table'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useTable, type RowSelectionState } from '@tanstack/react-table'
import { Package, Plus, RefreshCw } from 'lucide-react'
import { useSearchParams } from 'react-router'
import { toast } from 'sonner'
import { ProductFilterBar } from '@/features/catalog/components/ProductFilterBar'
import { ProductFormSheet } from '@/features/catalog/components/ProductFormSheet'
import {
  buildProductColumns,
  productTableFeatures,
} from '@/features/catalog/components/ProductTableColumns'
import { StockAdjustDialog } from '@/features/catalog/components/StockAdjustDialog'
import {
  invalidateAdminCatalog,
  useAdminCategories,
  useAdminProducts,
} from '@/features/catalog/queries'
import { catalogApi } from '@/lib/runtime'

export function ProductsPage() {
  const queryClient = useQueryClient()
  const [searchParams, setSearchParams] = useSearchParams()
  const urlMaxStock = searchParams.get('max_stock') ?? ''
  const maxStockInput = /^\d+$/.test(urlMaxStock) ? urlMaxStock : ''
  const [page, setPage] = useState(1)
  const [keywordInput, setKeywordInput] = useState('')
  const [keyword, setKeyword] = useState('')
  const [categoryId, setCategoryId] = useState('')
  const [status, setStatus] = useState<ProductStatus | ''>('')
  const [sort, setSort] = useState<ProductSort>('newest')
  const [rowSelection, setRowSelection] = useState<RowSelectionState>({})

  const [sheetOpen, setSheetOpen] = useState(false)
  const [editing, setEditing] = useState<Product | null>(null)
  const [adjusting, setAdjusting] = useState<Product | null>(null)

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const trimmed = keywordInput.trim()
      if (trimmed !== keyword) {
        setKeyword(trimmed)
        setPage(1)
        setRowSelection({})
      }
    }, 300)
    return () => window.clearTimeout(timer)
  }, [keywordInput, keyword])

  const categoriesQuery = useAdminCategories()
  const categories = useMemo(
    () => categoriesQuery.data ?? [],
    [categoriesQuery.data],
  )
  const categoryMap = useMemo(() => {
    const map = new Map<string, string>()
    for (const item of categories) {
      map.set(item.id, item.name)
    }
    return map
  }, [categories])

  const maxStock =
    maxStockInput !== '' && /^\d+$/.test(maxStockInput)
      ? Number(maxStockInput)
      : undefined

  const productsQuery = useAdminProducts({
    page,
    page_size: CATALOG_RULES.adminPageSize,
    category_id: categoryId || undefined,
    keyword: keyword || undefined,
    status: status || undefined,
    max_stock: maxStock,
    sort,
  })

  const statusMutation = useMutation({
    mutationFn: ({
      ids,
      target,
    }: {
      ids: string[]
      target: ProductStatus
    }) => catalogApi.batchUpdateProductStatus({ ids, status: target }),
    onSuccess: (result, { target }) => {
      invalidateAdminCatalog(queryClient)
      setRowSelection({})
      toast.success(
        `已${target === 'ON_SALE' ? '上架' : '下架'} ${result.updated_count} 件商品`,
      )
    },
  })

  const products = useMemo(
    () => productsQuery.data?.items ?? [],
    [productsQuery.data?.items],
  )
  const total = productsQuery.data?.total ?? 0
  const isStaleData = productsQuery.isPlaceholderData

  const columns = useMemo(
    () =>
      buildProductColumns({
        categoryMap,
        busyStatus: statusMutation.isPending,
        selectionDisabled: isStaleData,
        onEdit: (product) => {
          setEditing(product)
          setSheetOpen(true)
        },
        onAdjustStock: (product) => setAdjusting(product),
        onToggleStatus: (product, target) =>
          statusMutation.mutate({ ids: [product.id], target }),
      }),
    [categoryMap, statusMutation, isStaleData, setEditing, setSheetOpen, setAdjusting],
  )

  const table = useTable({
    features: productTableFeatures,
    data: products,
    columns,
    getRowId: (row) => row.id,
    state: { rowSelection: isStaleData ? {} : rowSelection },
    onRowSelectionChange: setRowSelection,
  })

  const selectedIds = isStaleData
    ? []
    : products.filter((item) => Boolean(rowSelection[item.id])).map((item) => item.id)

  const handleBatchStatus = (target: ProductStatus) => {
    if (selectedIds.length === 0) {
      return
    }
    if (selectedIds.length > CATALOG_RULES.batchStatusMax) {
      toast.error(`单次最多批量操作 ${CATALOG_RULES.batchStatusMax} 件商品`)
      return
    }
    statusMutation.mutate({ ids: selectedIds, target })
  }

  const hasFilters = Boolean(
    keyword || categoryId || status || maxStockInput || sort !== 'newest',
  )

  const resetFilters = () => {
    setKeywordInput('')
    setKeyword('')
    setCategoryId('')
    setStatus('')
    setSort('newest')
    setPage(1)
    setRowSelection({})
    if (searchParams.has('max_stock')) {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev)
          next.delete('max_stock')
          return next
        },
        { replace: true },
      )
    }
  }

  return (
    <div className="space-y-4">
      <section className="solid-panel flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4 sm:p-5">
        <div className="flex items-center gap-2.5">
          <span className="flex size-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <Package className="size-4.5" />
          </span>
          <div>
            <h2 className="text-sm font-semibold text-foreground">商品列表</h2>
            <p className="text-xs text-muted-foreground">
              管理上架商品、封面与库存；支持多选批量上下架
            </p>
          </div>
        </div>

        <Button
          type="button"
          onClick={() => {
            setEditing(null)
            setSheetOpen(true)
          }}
          className="prism-primary-btn prism-glint h-9.5 rounded-full border-0 px-4 text-sm font-medium"
        >
          <Plus className="size-4" />
          新增商品
        </Button>
      </section>

      {categoriesQuery.isError && (
        <div className="solid-panel flex flex-wrap items-center justify-between gap-3 rounded-2xl border-amber-500/25 bg-amber-soft/55 px-4 py-2.5 text-xs text-amber-foreground">
          <span>分类列表加载失败，商品新增与编辑暂不可用</span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void categoriesQuery.refetch()}
            className="h-7.5 rounded-full bg-white px-3 text-xs text-foreground"
          >
            <RefreshCw className="size-3" />
            重试分类
          </Button>
        </div>
      )}

      <ProductFilterBar
        keywordInput={keywordInput}
        onKeywordChange={setKeywordInput}
        categoryId={categoryId}
        onCategoryChange={(value) => {
          setCategoryId(value)
          setPage(1)
          setRowSelection({})
        }}
        status={status}
        onStatusChange={(value) => {
          setStatus(value)
          setPage(1)
          setRowSelection({})
        }}
        sort={sort}
        onSortChange={(value) => {
          setSort(value)
          setPage(1)
          setRowSelection({})
        }}
        maxStockInput={maxStockInput}
        onMaxStockChange={(value) => {
          const cleaned = /^\d+$/.test(value) ? value : ''
          setSearchParams(
            (prev) => {
              const next = new URLSearchParams(prev)
              if (cleaned) {
                next.set('max_stock', cleaned)
              } else {
                next.delete('max_stock')
              }
              return next
            },
            { replace: true },
          )
          setPage(1)
          setRowSelection({})
        }}
        categories={categories}
        hasFilters={hasFilters}
        onReset={resetFilters}
      />

      {selectedIds.length > 0 && (
        <div className="glass-card flex flex-wrap items-center justify-between gap-3 rounded-2xl border-primary/20 px-4 py-2.5">
          <span className="text-xs font-medium text-foreground">
            已选择 <span className="font-mono-num">{selectedIds.length}</span> 件商品
          </span>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={statusMutation.isPending}
              onClick={() => handleBatchStatus('ON_SALE')}
              className="h-8 rounded-full bg-white px-3 text-xs"
            >
              批量上架
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={statusMutation.isPending}
              onClick={() => handleBatchStatus('OFF_SALE')}
              className="h-8 rounded-full bg-white px-3 text-xs"
            >
              批量下架
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => setRowSelection({})}
              className="h-8 rounded-full px-2.5 text-xs text-muted-foreground"
            >
              取消
            </Button>
          </div>
        </div>
      )}

      <section className="solid-panel overflow-hidden rounded-2xl">
        {productsQuery.isLoading ? (
          <div className="space-y-3 p-5">
            {Array.from({ length: 6 }).map((_, index) => (
              <Skeleton key={index} className="h-14 w-full rounded-xl" />
            ))}
          </div>
        ) : productsQuery.isError ? (
          <div className="flex flex-col items-center gap-3 py-14 text-sm text-muted-foreground">
            <span>商品加载失败</span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void productsQuery.refetch()}
              className="rounded-full"
            >
              <RefreshCw className="size-3.5" />
              重试
            </Button>
          </div>
        ) : products.length === 0 ? (
          <div className="flex flex-col items-center gap-3 py-14 text-sm text-muted-foreground">
            <span>{hasFilters ? '没有符合筛选条件的商品' : '暂无商品'}</span>
            {hasFilters && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={resetFilters}
                className="rounded-full"
              >
                清空筛选
              </Button>
            )}
          </div>
        ) : (
          <div
            className={
              isStaleData || productsQuery.isFetching
                ? 'pointer-events-none opacity-65 transition-opacity'
                : 'transition-opacity'
            }
          >
            <Table>
              <TableHeader>
                {table.getHeaderGroups().map((headerGroup) => (
                  <TableRow
                    key={headerGroup.id}
                    className="bg-muted/35 hover:bg-muted/35"
                  >
                    {headerGroup.headers.map((header) => (
                      <TableHead
                        key={header.id}
                        className="first:w-12 first:pl-4 last:pr-4"
                      >
                        {header.isPlaceholder ? null : (
                          <table.FlexRender header={header} />
                        )}
                      </TableHead>
                    ))}
                  </TableRow>
                ))}
              </TableHeader>
              <TableBody>
                {table.getRowModel().rows.map((row) => (
                  <TableRow
                    key={row.id}
                    data-state={row.getIsSelected() ? 'selected' : undefined}
                  >
                    {row.getAllCells().map((cell) => (
                      <TableCell
                        key={cell.id}
                        className="first:pl-4 last:pr-4"
                      >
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
        pageSize={CATALOG_RULES.adminPageSize}
        total={total}
        onPageChange={(nextPage) => {
          setPage(nextPage)
          setRowSelection({})
        }}
      />

      <ProductFormSheet
        open={sheetOpen}
        onOpenChange={setSheetOpen}
        product={editing}
        categories={categories}
      />

      <StockAdjustDialog
        product={adjusting}
        onClose={() => setAdjusting(null)}
      />
    </div>
  )
}
