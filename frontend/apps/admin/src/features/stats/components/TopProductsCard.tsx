import { useState } from 'react'
import {
  STATS_RULES,
  STATS_TOP_RANGE_LABELS,
  formatPrice,
  resolveMediaUrl,
  type StatsTopRange,
} from '@campus-mall/shared'
import { Badge } from '@campus-mall/ui/components/badge'
import { Button } from '@campus-mall/ui/components/button'
import { Skeleton } from '@campus-mall/ui/components/skeleton'
import { Flame, Package, RefreshCw } from 'lucide-react'
import { useStatsTopProducts } from '@/features/stats/queries'

const RANGE_OPTIONS: StatsTopRange[] = ['all', '7d', '14d', '30d']

export function TopProductsCard() {
  const [range, setRange] = useState<StatsTopRange>('7d')
  const topQuery = useStatsTopProducts(range, STATS_RULES.defaultTopLimit)
  const items = topQuery.data?.items ?? []

  return (
    <section className="solid-panel flex h-full flex-col gap-4 rounded-2xl p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5">
          <span className="flex size-9 items-center justify-center rounded-xl bg-amber-soft text-amber">
            <Flame className="size-4.5" />
          </span>
          <div>
            <h3 className="text-sm font-semibold text-foreground">热销排行</h3>
            <p className="text-xs text-muted-foreground">
              {STATS_TOP_RANGE_LABELS[range]}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1 rounded-full bg-muted/70 p-1">
          {RANGE_OPTIONS.map((option) => {
            const active = range === option
            return (
              <button
                key={option}
                type="button"
                onClick={() => setRange(option)}
                className={`rounded-full px-2.5 py-1 text-[11px] font-medium transition ${
                  active
                    ? 'bg-white text-foreground shadow-xs'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {option === 'all' ? '累计' : option.toUpperCase()}
              </button>
            )
          })}
        </div>
      </div>

      {topQuery.isLoading ? (
        <div className="space-y-2.5">
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="h-12 w-full rounded-xl" />
          ))}
        </div>
      ) : topQuery.isError ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 rounded-xl border border-border/80 bg-muted/30 p-6 text-sm text-muted-foreground">
          <span>排行数据加载失败</span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void topQuery.refetch()}
            className="rounded-full bg-white px-4"
          >
            <RefreshCw className="size-3.5" />
            重试
          </Button>
        </div>
      ) : items.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-2 rounded-xl border border-border/80 bg-muted/30 p-8 text-xs text-muted-foreground">
          <Package className="size-7 text-muted-foreground/50" />
          <span>当前统计周期暂无热销数据</span>
        </div>
      ) : (
        <ol
          className={`space-y-2 transition-opacity ${
            topQuery.isFetching ? 'opacity-70' : 'opacity-100'
          }`}
        >
          {items.map((item, index) => {
            const coverSrc = resolveMediaUrl(item.cover_path)
            const rankClass =
              index === 0
                ? 'bg-amber text-white'
                : index === 1
                  ? 'bg-slate-700 text-white'
                  : index === 2
                    ? 'bg-sky-600 text-white'
                    : 'bg-muted text-muted-foreground'

            return (
              <li
                key={item.product_id}
                className="flex items-center gap-3 rounded-xl border border-border/70 bg-muted/25 px-3 py-2"
              >
                <span
                  className={`font-mono-num flex size-5.5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${rankClass}`}
                >
                  {index + 1}
                </span>

                <div className="size-9 shrink-0 overflow-hidden rounded-lg bg-slate-100">
                  {coverSrc ? (
                    <img
                      src={coverSrc}
                      alt={item.name}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-muted-foreground/45">
                      <Package className="size-4" />
                    </div>
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <p className="truncate text-xs font-medium text-foreground">
                      {item.name}
                    </p>
                    {item.status === 'OFF_SALE' && (
                      <Badge
                        variant="secondary"
                        className="shrink-0 rounded-full px-1.5 py-0 text-[10px]"
                      >
                        下架
                      </Badge>
                    )}
                  </div>
                  <p className="font-mono-num text-[11px] text-muted-foreground">
                    {formatPrice(item.price_cents)} · 库存 {item.stock}
                  </p>
                </div>

                <div className="shrink-0 text-right">
                  <p className="font-mono-num text-xs font-semibold text-foreground">
                    {item.sales_count} 件
                  </p>
                  {item.sales_amount_cents !== undefined && (
                    <p className="font-mono-num text-[11px] text-muted-foreground">
                      {formatPrice(item.sales_amount_cents)}
                    </p>
                  )}
                </div>
              </li>
            )
          })}
        </ol>
      )}
    </section>
  )
}
