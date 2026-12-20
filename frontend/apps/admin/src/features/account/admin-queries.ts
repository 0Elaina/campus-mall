import type {
  AdminAccountQuery,
  BatchAccountStatusPayload,
} from '@campus-mall/shared'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { accountApi, useAuthStore } from '@/lib/runtime'

export const adminAccountKeys = {
  all: ['private', 'admin-accounts'] as const,
  list: (adminId: string, query: AdminAccountQuery) =>
    ['private', 'admin-accounts', adminId, query] as const,
}

export function useAdminAccounts(query: AdminAccountQuery) {
  const adminId = useAuthStore((state) => state.session?.account.id)

  return useQuery({
    queryKey: adminAccountKeys.list(adminId ?? '', query),
    queryFn: () => accountApi.listAdminAccounts(query),
    enabled: Boolean(adminId),
    placeholderData: (prev) => prev,
    staleTime: 15_000,
  })
}

export function useBatchUpdateAccountStatus() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (payload: BatchAccountStatusPayload) =>
      accountApi.batchUpdateAccountStatus(payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: adminAccountKeys.all })
      void queryClient.invalidateQueries({ queryKey: ['private', 'admin-stats'] })
    },
  })
}

export function useResetAccountPassword() {
  return useMutation({
    mutationFn: ({ id, new_password }: { id: string; new_password: string }) =>
      accountApi.resetAccountPassword(id, { new_password }),
  })
}
