import type { StoreInfo, UpdateStorePayload } from '@campus-mall/shared'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { storeApi, useAuthStore } from '@/lib/runtime'

export const storeKeys = {
  info: ['store', 'info'] as const,
  admin: (adminId: string) => ['private', 'admin-store', adminId] as const,
}

export function useStoreInfo() {
  return useQuery({
    queryKey: storeKeys.info,
    queryFn: () => storeApi.getStore(),
    staleTime: 60_000,
  })
}

export function useAdminStore() {
  const adminId = useAuthStore((state) => state.session?.account.id)

  return useQuery({
    queryKey: storeKeys.admin(adminId ?? ''),
    queryFn: () => storeApi.getAdminStore(),
    enabled: Boolean(adminId),
    staleTime: 30_000,
  })
}

export function useUpdateAdminStore() {
  const queryClient = useQueryClient()
  const adminId = useAuthStore((state) => state.session?.account.id)

  return useMutation({
    mutationFn: (payload: UpdateStorePayload) =>
      storeApi.updateAdminStore(payload),
    onSuccess: (updated) => {
      queryClient.setQueryData<StoreInfo>(storeKeys.info, updated)
      if (adminId) {
        queryClient.setQueryData<StoreInfo>(storeKeys.admin(adminId), updated)
      }
    },
  })
}
