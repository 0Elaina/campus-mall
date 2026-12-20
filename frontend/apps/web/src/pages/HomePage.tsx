import { useEffect, useMemo, useState } from 'react'
import { CATALOG_RULES, type ProductSort } from '@campus-mall/shared'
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
import { StoreStatusBadge } from '@campus-mall/ui/components/store-status-badge'
import { PRISM_SPRING } from '@campus-mall/ui/lib/motion'
import { motion } from 'framer-motion'
import {
  Clock3,
  MapPin,
  PackageOpen,
  RefreshCw,
  Search,
  X,
} from 'lucide-react'
import { useSearchParams } from 'react-router'
import { ProductCard } from '@/features/catalog/components/ProductCard'
import {
  usePublicCategories,
  usePublicProducts,
} from '@/features/catalog/queries'
import { useStoreInfo } from '@/features/store/queries'

const SORT_OPTIONS: { value: ProductSort; label: string }[] = [
  { value: 'newest', label: '最新上架' },
  { value: 'sales_desc', label: '销量优先' },
  { value: 'price_asc', label: '价格从低到高' },
  { value: 'price_desc', label: '价格从高到低' },
]

function parseSort(value: string | null): ProductSort {
  if (
    value === 'price_asc' ||
    value === 'price_desc' ||
    value === 'sales_desc'
  ) {
    return value
  }
  return 'newest'
}

function parsePage(value: string | null): number {
  const num = Number(value)
  return Number.isInteger(num) && num >= 1 ? num : 1
}

export function HomePage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const categoryId = searchParams.get('category_id') ?? ''
  const urlKeyword = searchParams.get('keyword') ?? ''
  const sort = parseSort(searchParams.get('sort'))
  const page = parsePage(searchParams.get('page'))

  const [prevUrlKeyword, setPrevUrlKeyword] = useState(urlKeyword)
  const [keywordInput, setKeywordInput] = useState(urlKeyword)

  if (prevUrlKeyword !== urlKeyword) {
    setPrevUrlKeyword(urlKeyword)
    setKeywordInput(urlKeyword)
  }

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const trimmed = keywordInput.trim()
      if (trimmed === urlKeyword) {
        return
      }
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev)
          if (trimmed) {
            next.set('keyword', trimmed)
          } else {
            next.delete('keyword')
          }
          next.delete('page')
          return next
        },
        { replace: true },
      )
    }, 300)
    return () => window.clearTimeout(timer)
  }, [keywordInput, urlKeyword, setSearchParams])

  const storeQuery = useStoreInfo()
  const store = storeQuery.data
  const categoriesQuery = usePublicCategories()
  const productsQuery = usePublicProducts({
    page,
    page_size: CATALOG_RULES.publicPageSize,
    category_id: categoryId || undefined,
    keyword: urlKeyword || undefined,
    sort,
  })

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

  const hasFilters = Boolean(categoryId || urlKeyword || sort !== 'newest')
  const products = productsQuery.data?.items ?? []
  const total = productsQuery.data?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / CATALOG_RULES.publicPageSize))

  // 当前页越界（如末页商品全部下架）时自动回退到有效末页
  useEffect(() => {
    if (
      productsQuery.isLoading ||
      productsQuery.isPlaceholderData ||
      productsQuery.isError ||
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
    productsQuery.isLoading,
    productsQuery.isPlaceholderData,
    productsQuery.isError,
    total,
    page,
    totalPages,
    setSearchParams,
  ])

  return (
    <div className="space-y-5">
      {/* 精简门店状态栏 */}
      {store ? (
        <section className="glass-card flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3 text-xs sm:px-5 sm:text-sm">
          <div className="flex flex-wrap items-center gap-3">
            <StoreStatusBadge status={store.status} size="sm" />
            {store.business_hours && (
              <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                <Clock3 className="size-3.5 text-primary" />
                {store.business_hours}
              </span>
            )}
            {store.pickup_address && (
              <span className="hidden items-center gap-1.5 text-muted-foreground sm:inline-flex">
                <MapPin className="size-3.5 text-sky-600" />
                {store.pickup_address}
              </span>
            )}
          </div>
          <span className="font-mono-num text-xs text-muted-foreground">
            1 代币 = ¥1.00
          </span>
        </section>
      ) : storeQuery.isError ? (
        <section className="glass-card flex items-center justify-between gap-3 rounded-2xl px-4 py-2.5 text-xs text-muted-foreground sm:px-5">
          <span>门店信息加载失败</span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void storeQuery.refetch()}
            className="h-7.5 rounded-full bg-white px-3 text-xs"
          >
            <RefreshCw className="size-3" />
            重试
          </Button>
        </section>
      ) : null}

      {/* 筛选工具栏：分类胶囊 + 搜索 + 排序 */}
      <section className="glass-card space-y-3.5 rounded-[1.75rem] p-4 sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 sm:max-w-sm">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={keywordInput}
              onChange={(event) => setKeywordInput(event.target.value)}
              placeholder="搜索商品名称或简介"
              aria-label="搜索商品"
              className="h-10 rounded-full border-input/80 bg-white/85 pl-9 pr-9 focus-visible:bg-white"
            />
            {keywordInput && (
              <button
                type="button"
                aria-label="清空搜索"
                onClick={() => setKeywordInput('')}
                className="absolute top-1/2 right-3 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              >
                <X className="size-3.5" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <Select
              value={sort}
              onValueChange={(value) =>
                updateParams({
                  sort: value === 'newest' ? null : value,
                  page: null,
                })
              }
            >
              <SelectTrigger
                aria-label="排序方式"
                className="h-10 w-40 rounded-full border-input/80 bg-white/85 text-sm"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="glass-panel rounded-2xl">
                {SORT_OPTIONS.map((option) => (
                  <SelectItem
                    key={option.value}
                    value={option.value}
                    className="rounded-xl"
                  >
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {hasFilters && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  setKeywordInput('')
                  setSearchParams({})
                }}
                className="h-10 rounded-full px-3 text-xs text-muted-foreground hover:text-foreground"
              >
                重置
              </Button>
            )}
          </div>
        </div>

        {/* 分类胶囊条 */}
        {categoriesQuery.isError ? (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-border/80 bg-white/60 px-3.5 py-2 text-xs text-muted-foreground">
            <span>分类加载失败</span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void categoriesQuery.refetch()}
              className="h-7 rounded-full bg-white px-3 text-xs"
            >
              <RefreshCw className="size-3" />
              重试
            </Button>
          </div>
        ) : (
          <div
            className="flex items-center gap-1.5 overflow-x-auto pb-0.5"
            role="tablist"
            aria-label="商品分类"
          >
            <button
              type="button"
              role="tab"
              aria-selected={!categoryId}
              onClick={() => updateParams({ category_id: null, page: null })}
              className="relative shrink-0 rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors sm:text-sm"
            >
              {!categoryId && (
                <motion.span
                  layoutId="catalog-category-pill"
                  transition={PRISM_SPRING.indicator}
                  className="prism-primary-btn absolute inset-0 rounded-full"
                />
              )}
              <span
                className={`relative z-10 ${
                  !categoryId
                    ? 'text-white'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                全部
              </span>
            </button>

            {categoriesQuery.isLoading
              ? Array.from({ length: 4 }).map((_, index) => (
                  <Skeleton
                    key={index}
                    className="h-8 w-16 shrink-0 rounded-full"
                  />
                ))
              : categories.map((category) => {
                  const active = categoryId === category.id
                  return (
                    <button
                      key={category.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() =>
                        updateParams({
                          category_id: category.id,
                          page: null,
                        })
                      }
                      className="relative shrink-0 rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors sm:text-sm"
                    >
                      {active && (
                        <motion.span
                          layoutId="catalog-category-pill"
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
                        {category.name}
                      </span>
                    </button>
                  )
                })}
          </div>
        )}
      </section>

      {/* 商品网格 */}
      {productsQuery.isLoading ? (
        <section className="grid grid-cols-2 gap-3.5 sm:gap-4 md:grid-cols-3 lg:grid-cols-4">
          {Array.from({ length: 8 }).map((_, index) => (
            <div
              key={index}
              className="glass-card space-y-3 rounded-[1.5rem] p-3"
            >
              <Skeleton className="aspect-square w-full rounded-2xl" />
              <Skeleton className="h-4 w-3/4 rounded-md" />
              <Skeleton className="h-5 w-1/2 rounded-md" />
            </div>
          ))}
        </section>
      ) : productsQuery.isError ? (
        <section className="glass-card flex flex-col items-center justify-center gap-3 rounded-[1.75rem] px-6 py-16 text-center">
          <p className="text-sm font-medium text-foreground">商品加载失败</p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void productsQuery.refetch()}
            className="h-9 rounded-full bg-white px-4 text-xs"
          >
            <RefreshCw className="size-3.5" />
            重试
          </Button>
        </section>
      ) : products.length === 0 ? (
        <>
          <section className="glass-card flex flex-col items-center justify-center gap-3 rounded-[1.75rem] px-6 py-16 text-center">
            <PackageOpen className="size-10 text-muted-foreground/60" />
            <p className="text-sm font-medium text-foreground">
              {total > 0
                ? '当前页已无商品，正在返回有效页'
                : hasFilters
                  ? '没有找到匹配的商品'
                  : '暂无在售商品'}
            </p>
            {hasFilters && total === 0 && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setKeywordInput('')
                  setSearchParams({})
                }}
                className="h-9 rounded-full bg-white px-4 text-xs"
              >
                查看全部商品
              </Button>
            )}
          </section>

          {total > 0 && (
            <PaginationBar
              page={page}
              pageSize={CATALOG_RULES.publicPageSize}
              total={total}
              onPageChange={(nextPage) =>
                updateParams({ page: nextPage <= 1 ? null : String(nextPage) })
              }
              className="pt-2"
            />
          )}
        </>
      ) : (
        <>
          <section
            className={`grid grid-cols-2 gap-3.5 transition-opacity sm:gap-4 md:grid-cols-3 lg:grid-cols-4 ${
              productsQuery.isFetching ? 'opacity-70' : 'opacity-100'
            }`}
          >
            {products.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                categoryName={categoryMap.get(product.category_id)}
              />
            ))}
          </section>

          <PaginationBar
            page={page}
            pageSize={CATALOG_RULES.publicPageSize}
            total={total}
            onPageChange={(nextPage) =>
              updateParams({ page: nextPage <= 1 ? null : String(nextPage) })
            }
            className="pt-2"
          />
        </>
      )}
    </div>
  )
}
