import { STATS_RULES, formatPrice } from '@campus-mall/shared'
import { Button } from '@campus-mall/ui/components/button'
import { Skeleton } from '@campus-mall/ui/components/skeleton'
import { StoreStatusBadge } from '@campus-mall/ui/components/store-status-badge'
import {
  prismRiseVariants,
  prismStaggerContainer,
} from '@campus-mall/ui/lib/motion'
import { motion } from 'framer-motion'
import {
  AlertTriangle,
  ArrowRight,
  CircleDollarSign,
  ClipboardList,
  Clock3,
  PackageCheck,
  RefreshCw,
  Store,
  Users,
  Wallet,
} from 'lucide-react'
import { useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router'
import { SalesTrendChart } from '@/features/stats/components/SalesTrendChart'
import { TopProductsCard } from '@/features/stats/components/TopProductsCard'
import { statsKeys, useStatsOverview } from '@/features/stats/queries'
import { useStoreInfo } from '@/features/store/queries'
import { useAuthStore } from '@/lib/runtime'

export function WorkspacePage() {
  const queryClient = useQueryClient()
  const account = useAuthStore((state) => state.session?.account)
  const overviewQuery = useStatsOverview(STATS_RULES.defaultLowStockThreshold)
  const { data: store } = useStoreInfo()

  const overview = overviewQuery.data
  const handleRefresh = () => {
    void queryClient.invalidateQueries({ queryKey: statsKeys.all })
  }

  return (
    <motion.div
      variants={prismStaggerContainer}
      initial="hidden"
      animate="visible"
      className="space-y-4"
    >
      {/* 顶部欢迎与门店状态栏 */}
      <motion.section
        variants={prismRiseVariants(12)}
        className="solid-panel flex flex-col justify-between gap-4 rounded-2xl p-5 sm:flex-row sm:items-center sm:p-6"
      >
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="font-display text-xl font-bold tracking-tight text-foreground sm:text-2xl">
              你好，{account?.nickname || account?.username || '管理员'}
            </h2>
            {store && <StoreStatusBadge status={store.status} size="sm" />}
          </div>
          <p className="text-xs text-muted-foreground">
            {store?.notice?.trim()
              ? `当前公告：${store.notice.trim()}`
              : '实时经营数据按 UTC+8 自然日与发生额口径汇总'}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={handleRefresh}
            disabled={overviewQuery.isFetching}
            className="h-9.5 rounded-full bg-white px-4 text-sm font-medium"
          >
            <RefreshCw
              className={`size-4 ${overviewQuery.isFetching ? 'animate-spin' : ''}`}
            />
            刷新
          </Button>
          <Button
            asChild
            variant="outline"
            className="h-9.5 rounded-full bg-white px-4 text-sm font-medium"
          >
            <Link to="/store">
              <Store className="size-4 text-primary" />
              店铺设置
              <ArrowRight className="size-4" />
            </Link>
          </Button>
        </div>
      </motion.section>

      {/* 核心指标 KPI 卡片 */}
      <motion.section variants={prismRiseVariants(12)}>
        {overviewQuery.isLoading ? (
          <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, index) => (
              <Skeleton key={index} className="h-28 w-full rounded-2xl" />
            ))}
          </div>
        ) : overviewQuery.isError ? (
          <div className="solid-panel flex items-center justify-between gap-3 rounded-2xl p-5 text-sm text-muted-foreground">
            <span>经营概览加载失败</span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void overviewQuery.refetch()}
              className="rounded-full bg-white px-4"
            >
              <RefreshCw className="size-3.5" />
              重试
            </Button>
          </div>
        ) : overview ? (
          <div className="space-y-3.5">
            <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
              <div className="solid-panel rounded-2xl p-4 sm:p-5">
                <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                  <span>今日净销售额</span>
                  <span className="flex size-8 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    <CircleDollarSign className="size-4" />
                  </span>
                </div>
                <p className="font-mono-num mt-2 text-2xl font-bold text-foreground">
                  {formatPrice(overview.today.net_sales_cents)}
                </p>
                <p className="font-mono-num mt-1 text-[11px] text-muted-foreground">
                  成交 {overview.today.paid_order_count} 笔 · 退款{' '}
                  {formatPrice(overview.today.refund_cents)}
                </p>
              </div>

              <div className="solid-panel rounded-2xl p-4 sm:p-5">
                <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                  <span>累计净销售额</span>
                  <span className="flex size-8 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600">
                    <Wallet className="size-4" />
                  </span>
                </div>
                <p className="font-mono-num mt-2 text-2xl font-bold text-foreground">
                  {formatPrice(overview.total.net_sales_cents)}
                </p>
                <p className="font-mono-num mt-1 text-[11px] text-muted-foreground">
                  成交 {overview.total.paid_order_count} 笔 · GMV{' '}
                  {formatPrice(overview.total.gmv_cents)}
                </p>
              </div>

              <Link
                to="/orders?status=PAID"
                className="solid-panel block rounded-2xl p-4 transition-shadow hover:shadow-md sm:p-5"
              >
                <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                  <span>待履约订单</span>
                  <span className="flex size-8 items-center justify-center rounded-xl bg-sky-500/10 text-sky-600">
                    <ClipboardList className="size-4" />
                  </span>
                </div>
                <p className="font-mono-num mt-2 text-2xl font-bold text-foreground">
                  {overview.pending_fulfill_orders}
                </p>
                <p className="font-mono-num mt-1 text-[11px] text-muted-foreground">
                  待支付 {overview.pending_payment_orders} 笔 · 点击处理
                </p>
              </Link>

              <Link
                to={`/products?max_stock=${overview.low_stock_threshold}`}
                className="solid-panel block rounded-2xl p-4 transition-shadow hover:shadow-md sm:p-5"
              >
                <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                  <span>低库存预警</span>
                  <span className="flex size-8 items-center justify-center rounded-xl bg-amber-soft text-amber">
                    <AlertTriangle className="size-4" />
                  </span>
                </div>
                <p className="font-mono-num mt-2 text-2xl font-bold text-foreground">
                  {overview.low_stock_products}
                </p>
                <p className="font-mono-num mt-1 text-[11px] text-muted-foreground">
                  库存 ≤ {overview.low_stock_threshold} · 在售{' '}
                  {overview.on_sale_products} 件
                </p>
              </Link>
            </div>

            <div className="grid gap-3.5 sm:grid-cols-3">
              <Link
                to="/users"
                className="solid-panel flex items-center justify-between gap-3 rounded-2xl px-5 py-3.5 transition-shadow hover:shadow-md"
              >
                <div className="flex items-center gap-3">
                  <span className="flex size-9 items-center justify-center rounded-xl bg-indigo-500/10 text-indigo-600">
                    <Users className="size-4" />
                  </span>
                  <div>
                    <p className="text-xs text-muted-foreground">C 端用户总数</p>
                    <p className="font-mono-num text-lg font-bold text-foreground">
                      {overview.total_customers}
                    </p>
                  </div>
                </div>
                <ArrowRight className="size-4 text-muted-foreground" />
              </Link>

              <Link
                to="/wallet-transactions?biz_type=RECHARGE"
                className="solid-panel flex items-center justify-between gap-3 rounded-2xl px-5 py-3.5 transition-shadow hover:shadow-md"
              >
                <div className="flex items-center gap-3">
                  <span className="flex size-9 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600">
                    <Clock3 className="size-4" />
                  </span>
                  <div>
                    <p className="text-xs text-muted-foreground">累计模拟充值</p>
                    <p className="font-mono-num text-lg font-bold text-foreground">
                      {formatPrice(overview.total.recharge_cents)}
                    </p>
                  </div>
                </div>
                <ArrowRight className="size-4 text-muted-foreground" />
              </Link>

              <Link
                to="/wallet-transactions"
                className="solid-panel flex items-center justify-between gap-3 rounded-2xl px-5 py-3.5 transition-shadow hover:shadow-md"
              >
                <div className="flex items-center gap-3">
                  <span className="flex size-9 items-center justify-center rounded-xl bg-slate-900 text-sky-400">
                    <PackageCheck className="size-4" />
                  </span>
                  <div>
                    <p className="text-xs text-muted-foreground">平台代币总余额</p>
                    <p className="font-mono-num text-lg font-bold text-foreground">
                      {formatPrice(overview.total_balance_cents)}
                    </p>
                  </div>
                </div>
                <ArrowRight className="size-4 text-muted-foreground" />
              </Link>
            </div>
          </div>
        ) : null}
      </motion.section>

      {/* 趋势图与热销排行 */}
      <div className="grid gap-4 lg:grid-cols-12">
        <motion.div variants={prismRiseVariants(12)} className="lg:col-span-7">
          <SalesTrendChart />
        </motion.div>
        <motion.div variants={prismRiseVariants(12)} className="lg:col-span-5">
          <TopProductsCard />
        </motion.div>
      </div>
    </motion.div>
  )
}
