import type { PublicProductQuery } from '@campus-mall/shared'
import { useQuery } from '@tanstack/react-query'
import { catalogApi } from '@/lib/runtime'

export const catalogKeys = {
  all: ['catalog'] as const,
  categories: ['catalog', 'categories'] as const,
  products: (query: PublicProductQuery) =>
    ['catalog', 'products', query] as const,
  detail: (id: string) => ['catalog', 'product', id] as const,
}

export function usePublicCategories() {
  return useQuery({
    queryKey: catalogKeys.categories,
    queryFn: () => catalogApi.listPublicCategories(),
    staleTime: 60_000,
  })
}

export function usePublicProducts(query: PublicProductQuery) {
  return useQuery({
    queryKey: catalogKeys.products(query),
    queryFn: () => catalogApi.listPublicProducts(query),
    staleTime: 30_000,
    placeholderData: (prev) => prev,
  })
}

export function usePublicProduct(id: string | undefined) {
  return useQuery({
    queryKey: catalogKeys.detail(id ?? ''),
    queryFn: () => catalogApi.getPublicProduct(id ?? ''),
    enabled: Boolean(id),
    retry: (failureCount, error) => {
      if (
        typeof error === 'object' &&
        error !== null &&
        'status' in error &&
        error.status === 404
      ) {
        return false
      }
      return failureCount < 2
    },
  })
}
