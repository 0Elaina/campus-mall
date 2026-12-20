import type { AdminProductQuery } from '@campus-mall/shared'
import { useQuery, type QueryClient } from '@tanstack/react-query'
import { catalogApi } from '@/lib/runtime'

export const adminCatalogKeys = {
  all: ['private', 'admin', 'catalog'] as const,
  categories: ['private', 'admin', 'catalog', 'categories'] as const,
  productsAll: ['private', 'admin', 'catalog', 'products'] as const,
  products: (query: AdminProductQuery) =>
    ['private', 'admin', 'catalog', 'products', query] as const,
}

export function useAdminCategories() {
  return useQuery({
    queryKey: adminCatalogKeys.categories,
    queryFn: () => catalogApi.listAdminCategories(),
    staleTime: 30_000,
  })
}

export function useAdminProducts(query: AdminProductQuery) {
  return useQuery({
    queryKey: adminCatalogKeys.products(query),
    queryFn: () => catalogApi.listAdminProducts(query),
    staleTime: 15_000,
    placeholderData: (prev) => prev,
  })
}

export function invalidateAdminCatalog(queryClient: QueryClient): void {
  void queryClient.invalidateQueries({ queryKey: adminCatalogKeys.all })
  void queryClient.invalidateQueries({ queryKey: ['private', 'admin-stats'] })
}
