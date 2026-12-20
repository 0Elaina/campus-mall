import type { ProductStatus } from './catalog'

export type StatsTrendDays = 7 | 14 | 30

export type StatsTopRange = 'all' | '7d' | '14d' | '30d'

export const STATS_RULES = {
  defaultLowStockThreshold: 10,
  defaultTopLimit: 10,
  trendDayOptions: [7, 14, 30] as const,
} as const

export const STATS_TOP_RANGE_LABELS: Record<StatsTopRange, string> = {
  all: '累计销量',
  '7d': '近 7 天',
  '14d': '近 14 天',
  '30d': '近 30 天',
}

export interface StatsPeriodSummary {
  paid_order_count: number
  gmv_cents: number
  refund_order_count: number
  refund_cents: number
  net_sales_cents: number
  recharge_cents: number
}

export interface StatsOverview {
  today: StatsPeriodSummary
  total: StatsPeriodSummary
  pending_payment_orders: number
  pending_fulfill_orders: number
  on_sale_products: number
  low_stock_threshold: number
  low_stock_products: number
  total_customers: number
  total_balance_cents: number
}

export interface StatsTrendPoint {
  date: string
  paid_order_count: number
  gmv_cents: number
  refund_order_count: number
  refund_cents: number
  net_sales_cents: number
  new_customers: number
}

export interface StatsTrends {
  days: number
  timezone: string
  items: StatsTrendPoint[]
}

export interface StatsTopProductItem {
  product_id: string
  name: string
  cover_path: string
  price_cents: number
  stock: number
  status: ProductStatus
  sales_count: number
  sales_amount_cents?: number
}

export interface StatsTopProducts {
  range: StatsTopRange
  items: StatsTopProductItem[]
}
