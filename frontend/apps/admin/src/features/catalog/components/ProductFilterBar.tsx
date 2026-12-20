import {
  CATALOG_RULES,
  type Category,
  type ProductSort,
  type ProductStatus,
} from '@campus-mall/shared'
import { Button } from '@campus-mall/ui/components/button'
import { Input } from '@campus-mall/ui/components/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@campus-mall/ui/components/select'
import { Search, X } from 'lucide-react'

interface ProductFilterBarProps {
  keywordInput: string
  onKeywordChange: (value: string) => void
  categoryId: string
  onCategoryChange: (value: string) => void
  status: ProductStatus | ''
  onStatusChange: (value: ProductStatus | '') => void
  sort: ProductSort
  onSortChange: (value: ProductSort) => void
  maxStockInput: string
  onMaxStockChange: (value: string) => void
  categories: Category[]
  hasFilters: boolean
  onReset: () => void
}

const LOW_STOCK_VALUE = String(CATALOG_RULES.lowStockThreshold)

export function ProductFilterBar({
  keywordInput,
  onKeywordChange,
  categoryId,
  onCategoryChange,
  status,
  onStatusChange,
  sort,
  onSortChange,
  maxStockInput,
  onMaxStockChange,
  categories,
  hasFilters,
  onReset,
}: ProductFilterBarProps) {
  const stockPreset =
    maxStockInput === ''
      ? 'all'
      : maxStockInput === '0'
        ? 'zero'
        : maxStockInput === LOW_STOCK_VALUE
          ? 'low'
          : 'custom'

  return (
    <section className="solid-panel space-y-3 rounded-2xl p-4">
      <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
        <div className="relative sm:col-span-2 lg:col-span-2">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={keywordInput}
            onChange={(event) => onKeywordChange(event.target.value)}
            placeholder="搜索商品名称或简介"
            aria-label="搜索商品"
            className="h-9.5 rounded-xl bg-white pl-9 pr-8"
          />
          {keywordInput && (
            <button
              type="button"
              aria-label="清空搜索"
              onClick={() => onKeywordChange('')}
              className="absolute top-1/2 right-2.5 -translate-y-1/2 text-muted-foreground hover:text-foreground"
            >
              <X className="size-3.5" />
            </button>
          )}
        </div>

        <Select
          value={categoryId || 'all'}
          onValueChange={(value) => onCategoryChange(value === 'all' ? '' : value)}
        >
          <SelectTrigger aria-label="筛选分类" className="h-9.5 rounded-xl bg-white">
            <SelectValue placeholder="全部分类" />
          </SelectTrigger>
          <SelectContent className="rounded-xl">
            <SelectItem value="all">全部分类</SelectItem>
            {categories.map((item) => (
              <SelectItem key={item.id} value={item.id}>
                {item.name}
                {item.status === 'DISABLED' ? '（已禁用）' : ''}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select
          value={status || 'all'}
          onValueChange={(value) =>
            onStatusChange(
              value === 'all' ? '' : (value as ProductStatus),
            )
          }
        >
          <SelectTrigger aria-label="筛选状态" className="h-9.5 rounded-xl bg-white">
            <SelectValue placeholder="全部状态" />
          </SelectTrigger>
          <SelectContent className="rounded-xl">
            <SelectItem value="all">全部状态</SelectItem>
            <SelectItem value="ON_SALE">上架中</SelectItem>
            <SelectItem value="OFF_SALE">已下架</SelectItem>
          </SelectContent>
        </Select>

        <Select
          value={sort}
          onValueChange={(value) => onSortChange(value as ProductSort)}
        >
          <SelectTrigger aria-label="排序方式" className="h-9.5 rounded-xl bg-white">
            <SelectValue />
          </SelectTrigger>
          <SelectContent className="rounded-xl">
            <SelectItem value="newest">最新创建</SelectItem>
            <SelectItem value="sales_desc">销量优先</SelectItem>
            <SelectItem value="price_asc">价格从低到高</SelectItem>
            <SelectItem value="price_desc">价格从高到低</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2.5 pt-0.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-xs text-muted-foreground">库存筛选</span>
          {[
            { id: 'all', label: '全部', value: '' },
            {
              id: 'low',
              label: `低库存 (≤ ${LOW_STOCK_VALUE})`,
              value: LOW_STOCK_VALUE,
            },
            { id: 'zero', label: '已售罄', value: '0' },
          ].map((preset) => {
            const active = stockPreset === preset.id
            return (
              <Button
                key={preset.id}
                type="button"
                variant={active ? 'default' : 'outline'}
                size="sm"
                onClick={() => onMaxStockChange(preset.value)}
                className="h-7.5 rounded-full px-3 text-xs"
              >
                {preset.label}
              </Button>
            )
          })}

          <div className="ml-1 flex items-center gap-1.5">
            <span className="text-xs text-muted-foreground">≤</span>
            <Input
              value={maxStockInput}
              onChange={(event) => {
                const raw = event.target.value.trim()
                if (raw === '' || /^\d+$/.test(raw)) {
                  onMaxStockChange(raw)
                }
              }}
              inputMode="numeric"
              placeholder="自定义"
              aria-label="最大库存阈值"
              className="font-mono-num h-7.5 w-20 rounded-full bg-white px-2.5 text-xs"
            />
          </div>
        </div>

        {hasFilters && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onReset}
            className="h-7.5 rounded-full px-3 text-xs text-muted-foreground hover:text-foreground"
          >
            重置筛选
          </Button>
        )}
      </div>
    </section>
  )
}
