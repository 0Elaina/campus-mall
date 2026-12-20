import type { HttpClient } from '../http/client'
import type {
  StatsOverview,
  StatsTopProducts,
  StatsTopRange,
  StatsTrendDays,
  StatsTrends,
} from '../types/stats'

export interface StatsApi {
  getOverview(lowStockThreshold?: number): Promise<StatsOverview>
  getTrends(days?: StatsTrendDays): Promise<StatsTrends>
  getTopProducts(params?: {
    range?: StatsTopRange
    limit?: number
  }): Promise<StatsTopProducts>
}

export function createStatsApi(http: HttpClient): StatsApi {
  return {
    getOverview: (lowStockThreshold) =>
      http.get<StatsOverview>('/admin/stats/overview', {
        params:
          lowStockThreshold !== undefined
            ? { low_stock_threshold: lowStockThreshold }
            : undefined,
      }),
    getTrends: (days = 7) =>
      http.get<StatsTrends>('/admin/stats/trends', { params: { days } }),
    getTopProducts: (params) =>
      http.get<StatsTopProducts>('/admin/stats/top-products', { params }),
  }
}
