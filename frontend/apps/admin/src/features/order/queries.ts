import type { AdminOrderQuery, Order } from '@campus-mall/shared'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { invalidateAdminCatalog } from '@/features/catalog/queries'
import { orderApi, useAuthStore } from '@/lib/runtime'

export const adminOrderKeys = {
  all: ['private', 'admin-orders'] as const,
  list: (adminId: string, query: AdminOrderQuery) =>
    ['private', 'admin-orders', adminId, 'list', query] as const,
  detail: (adminId: string, orderNo: string) =>
    ['private', 'admin-orders', adminId, 'detail', orderNo] as const,
}

export function useAdminOrders(query: AdminOrderQuery) {
  const adminId = useAuthStore((state) => state.session?.account.id)

  return useQuery({
    queryKey: adminOrderKeys.list(adminId ?? '', query),
    queryFn: () => orderApi.listAdminOrders(query),
    enabled: Boolean(adminId),
    placeholderData: (prev) => prev,
    staleTime: 10_000,
  })
}

export function useAdminOrder(orderNo: string | null) {
  const adminId = useAuthStore((state) => state.session?.account.id)

  return useQuery({
    queryKey: adminOrderKeys.detail(adminId ?? '', orderNo ?? ''),
    queryFn: () => orderApi.getAdminOrder(orderNo ?? ''),
    enabled: Boolean(adminId && orderNo),
    staleTime: 10_000,
  })
}

export function useBatchCompleteOrders() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (orderNos: string[]) =>
      orderApi.batchCompleteOrders({ order_nos: orderNos }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: adminOrderKeys.all })
      void queryClient.invalidateQueries({ queryKey: ['private', 'admin-stats'] })
    },
    onError: () => {
      void queryClient.invalidateQueries({ queryKey: adminOrderKeys.all })
    },
  })
}

export function useCancelAdminOrder() {
  const queryClient = useQueryClient()
  const adminId = useAuthStore((state) => state.session?.account.id)

  return useMutation({
    mutationFn: ({ orderNo, reason }: { orderNo: string; reason: string }) =>
      orderApi.cancelAdminOrder(orderNo, { reason }),
    onSuccess: async (order) => {
      if (adminId) {
        const detailKey = adminOrderKeys.detail(adminId, order.order_no)
        await queryClient.cancelQueries({ queryKey: detailKey })
        queryClient.setQueryData<Order>(detailKey, order)
      }
      void queryClient.invalidateQueries({ queryKey: adminOrderKeys.all })
      void queryClient.invalidateQueries({ queryKey: ['private', 'admin-wallet'] })
      void queryClient.invalidateQueries({ queryKey: ['private', 'admin-stats'] })
      invalidateAdminCatalog(queryClient)
    },
    onError: () => {
      void queryClient.invalidateQueries({ queryKey: adminOrderKeys.all })
      void queryClient.invalidateQueries({ queryKey: ['private', 'admin-wallet'] })
      void queryClient.invalidateQueries({ queryKey: ['private', 'admin-stats'] })
      invalidateAdminCatalog(queryClient)
    },
  })
}
