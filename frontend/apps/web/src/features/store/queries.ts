import { useQuery } from '@tanstack/react-query'
import { storeApi } from '@/lib/runtime'

export const storeKeys = {
  info: ['store', 'info'] as const,
}

export function useStoreInfo() {
  return useQuery({
    queryKey: storeKeys.info,
    queryFn: () => storeApi.getStore(),
    staleTime: 60_000,
  })
}
