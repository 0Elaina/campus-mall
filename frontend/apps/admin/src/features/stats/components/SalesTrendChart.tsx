import { useState } from 'react'
import {
  STATS_RULES,
  formatPrice,
  type StatsTrendDays,
} from '@campus-mall/shared'
import { Button } from '@campus-mall/ui/components/button'
import { Skeleton } from '@campus-mall/ui/components/skeleton'
import { RefreshCw, TrendingUp } from 'lucide-react'
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { useStatsTrends } from '@/features/stats/queries'

export function SalesTrendChart() {
  const [days, setDays] = useState<StatsTrendDays>(7)
  const trendsQuery = useStatsTrends(days)

  const chartData = (trendsQuery.data?.items ?? []).map((item) => ({
    label: item.date.slice(5),
    date: item.date,
    netSalesYuan: item.net_sales_cents / 100,
    gmvYuan: item.gmv_cents / 100,
    refundYuan: item.refund_cents / 100,
    orders: item.paid_order_count,
    newCustomers: item.new_customers,
  }))

  return (
    <section className="solid-panel flex h-full flex-col gap-4 rounded-2xl p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="flex size-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <TrendingUp className="size-4.5" />
          </span>
          <div>
            <h3 className="text-sm font-semibold text-foreground">经营趋势</h3>
            <p className="text-xs text-muted-foreground">
              按 {trendsQuery.data?.timezone ?? 'UTC+8'} 发生额口径统计
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 rounded-full bg-muted/70 p-1">
          {STATS_RULES.trendDayOptions.map((option) => {
            const active = days === option
            return (
              <button
                key={option}
                type="button"
                onClick={() => setDays(option)}
                className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                  active
                    ? 'bg-white text-foreground shadow-xs'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                近 {option} 天
              </button>
            )
          })}
        </div>
      </div>

      {trendsQuery.isLoading ? (
        <Skeleton className="h-64 w-full rounded-xl" />
      ) : trendsQuery.isError ? (
        <div className="flex h-64 flex-col items-center justify-center gap-3 rounded-xl border border-border/80 bg-muted/30 text-sm text-muted-foreground">
          <span>趋势数据加载失败</span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void trendsQuery.refetch()}
            className="rounded-full bg-white px-4"
          >
            <RefreshCw className="size-3.5" />
            重试
          </Button>
        </div>
      ) : (
        <div
          className={`h-64 w-full min-w-0 transition-opacity ${
            trendsQuery.isFetching ? 'opacity-70' : 'opacity-100'
          }`}
        >
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart
              data={chartData}
              margin={{ top: 8, right: 12, left: -12, bottom: 0 }}
            >
              <defs>
                <linearGradient id="statsNetGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#2563eb" stopOpacity={0.28} />
                  <stop offset="95%" stopColor="#2563eb" stopOpacity={0.02} />
                </linearGradient>
                <linearGradient id="statsGmvGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#0ea5e9" stopOpacity={0.18} />
                  <stop offset="95%" stopColor="#0ea5e9" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid
                strokeDasharray="3 3"
                vertical={false}
                stroke="#e2e8f0"
              />
              <XAxis
                dataKey="label"
                tick={{ fontSize: 11, fill: '#64748b' }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                tick={{ fontSize: 11, fill: '#64748b' }}
                axisLine={false}
                tickLine={false}
                tickFormatter={(value: number) => `¥${value}`}
              />
              <Tooltip
                contentStyle={{
                  borderRadius: '14px',
                  border: '1px solid #e2e8f0',
                  boxShadow: '0 8px 24px rgba(15, 23, 42, 0.08)',
                  fontSize: '12px',
                }}
                formatter={(value, name) => {
                  const num = Number(value ?? 0)
                  const labelMap: Record<string, string> = {
                    netSalesYuan: '净销售额',
                    gmvYuan: '成交额',
                    refundYuan: '退款额',
                  }
                  return [
                    formatPrice(Math.round(num * 100)),
                    labelMap[String(name)] ?? String(name),
                  ]
                }}
                labelFormatter={(_label, payload) => {
                  const row = payload?.[0]?.payload as
                    | { date?: string; orders?: number; newCustomers?: number }
                    | undefined
                  if (!row?.date) {
                    return ''
                  }
                  return `${row.date} · 成交 ${row.orders ?? 0} 笔 · 新增 ${row.newCustomers ?? 0} 人`
                }}
              />
              <Area
                type="monotone"
                dataKey="gmvYuan"
                stroke="#0ea5e9"
                strokeWidth={1.75}
                fill="url(#statsGmvGrad)"
              />
              <Area
                type="monotone"
                dataKey="netSalesYuan"
                stroke="#2563eb"
                strokeWidth={2.25}
                fill="url(#statsNetGrad)"
              />
              <Area
                type="monotone"
                dataKey="refundYuan"
                stroke="#f59e0b"
                strokeWidth={1.5}
                fill="none"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-4 text-[11px] text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <span className="size-2 rounded-full bg-blue-600" />
          净销售额
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="size-2 rounded-full bg-sky-500" />
          成交额
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="size-2 rounded-full bg-amber-500" />
          退款额
        </span>
      </div>
    </section>
  )
}
