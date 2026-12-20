import {
  captureSessionIdentity,
  isSameSession,
  type AdminAccountQuery,
  type BatchAccountStatusPayload,
  type BatchAccountStatusResult,
  type SessionIdentity,
} from '@campus-mall/shared'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { accountApi, useAuthStore, useSessionMutation } from '@/lib/runtime'

export const adminAccountKeys = {
  all: ['private', 'admin-accounts'] as const,
  list: (adminId: string, query: AdminAccountQuery) =>
    ['private', 'admin-accounts', adminId, query] as const,
}

function invalidateIfSameSession(
  queryClient: ReturnType<typeof useQueryClient>,
  started: SessionIdentity,
): void {
  if (!started.accountId || !isSameSession(useAuthStore, started)) {
    return
  }
  void queryClient.invalidateQueries({
    queryKey: ['private', 'admin-accounts', started.accountId],
  })
}

export function useAdminAccounts(query: AdminAccountQuery) {
  const adminId = useAuthStore((state) => state.session?.account.id)

  return useQuery({
    queryKey: adminAccountKeys.list(adminId ?? '', query),
    queryFn: () => {
      const expectedSession = captureSessionIdentity(useAuthStore)
      return accountApi.listAdminAccounts(query, { expectedSession })
    },
    enabled: Boolean(adminId),
    placeholderData: (prev) => prev,
    staleTime: 15_000,
  })
}

export function useBatchUpdateAccountStatus() {
  const queryClient = useQueryClient()

  return useSessionMutation<
    BatchAccountStatusPayload,
    BatchAccountStatusResult
  >({
    mutationFn: (payload, started) =>
      accountApi.batchUpdateAccountStatus(payload, {
        expectedSession: started,
      }),
    onSuccess: (_result, { started }) => {
      invalidateIfSameSession(queryClient, started)
    },
  })
}

export function useResetAccountPassword() {
  return useSessionMutation<{ id: string; new_password: string }, void>({
    mutationFn: ({ id, new_password }, started) =>
      accountApi.resetAccountPassword(
        id,
        { new_password },
        { expectedSession: started },
      ),
  })
}
