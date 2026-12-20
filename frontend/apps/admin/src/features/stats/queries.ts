import type { StatsTopRange, StatsTrendDays } from '@campus-mall/shared'
import { useQuery } from '@tanstack/react-query'
import { statsApi, useAuthStore } from '@/lib/runtime'

export const statsKeys = {
  all: ['private', 'admin-stats'] as const,
  overview: (adminId: string, lowStockThreshold?: number) =>
    ['private', 'admin-stats', adminId, 'overview', lowStockThreshold] as const,
  trends: (adminId: string, days: StatsTrendDays) =>
    ['private', 'admin-stats', adminId, 'trends', days] as const,
  topProducts: (adminId: string, range: StatsTopRange, limit: number) =>
    ['private', 'admin-stats', adminId, 'top-products', range, limit] as const,
}

export function useStatsOverview(lowStockThreshold?: number) {
  const adminId = useAuthStore((state) => state.session?.account.id)

  return useQuery({
    queryKey: statsKeys.overview(adminId ?? '', lowStockThreshold),
    queryFn: () => statsApi.getOverview(lowStockThreshold),
    enabled: Boolean(adminId),
    staleTime: 30_000,
  })
}

export function useStatsTrends(days: StatsTrendDays) {
  const adminId = useAuthStore((state) => state.session?.account.id)

  return useQuery({
    queryKey: statsKeys.trends(adminId ?? '', days),
    queryFn: () => statsApi.getTrends(days),
    enabled: Boolean(adminId),
    placeholderData: (prev) => prev,
    staleTime: 30_000,
  })
}

export function useStatsTopProducts(range: StatsTopRange, limit = 10) {
  const adminId = useAuthStore((state) => state.session?.account.id)

  return useQuery({
    queryKey: statsKeys.topProducts(adminId ?? '', range, limit),
    queryFn: () => statsApi.getTopProducts({ range, limit }),
    enabled: Boolean(adminId),
    placeholderData: (prev) => prev,
    staleTime: 30_000,
  })
}
