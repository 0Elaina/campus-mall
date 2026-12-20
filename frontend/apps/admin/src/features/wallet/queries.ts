import type { AdminWalletTransactionQuery, Wallet } from '@campus-mall/shared'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuthStore, walletApi } from '@/lib/runtime'

export const adminWalletKeys = {
  all: ['private', 'admin-wallet'] as const,
  balance: (adminId: string, accountId: string) =>
    ['private', 'admin-wallet', adminId, 'balance', accountId] as const,
  transactions: (adminId: string, query: AdminWalletTransactionQuery) =>
    ['private', 'admin-wallet', adminId, 'transactions', query] as const,
}

export function useAdminWallet(accountId: string | null) {
  const adminId = useAuthStore((state) => state.session?.account.id)

  return useQuery({
    queryKey: adminWalletKeys.balance(adminId ?? '', accountId ?? ''),
    queryFn: () => walletApi.getAdminWallet(accountId ?? ''),
    enabled: Boolean(adminId && accountId),
    staleTime: 10_000,
  })
}

export function useAdminWalletTransactions(
  query: AdminWalletTransactionQuery,
  options?: { enabled?: boolean; keepPreviousData?: boolean },
) {
  const adminId = useAuthStore((state) => state.session?.account.id)
  const enabled = options?.enabled ?? true
  const keepPreviousData = options?.keepPreviousData ?? false

  return useQuery({
    queryKey: adminWalletKeys.transactions(adminId ?? '', query),
    queryFn: () => walletApi.listAdminTransactions(query),
    enabled: Boolean(adminId && enabled),
    placeholderData: keepPreviousData
      ? (prev, prevQuery) => {
          const prevParams = prevQuery?.queryKey?.[4] as
            | AdminWalletTransactionQuery
            | undefined
          return prevParams?.account_id === query.account_id ? prev : undefined
        }
      : undefined,
    staleTime: 10_000,
  })
}

export function useAdjustAdminWallet(targetAccountId: string | null) {
  const queryClient = useQueryClient()
  const adminId = useAuthStore((state) => state.session?.account.id)

  return useMutation({
    scope: {
      id: `admin-wallet:${adminId ?? 'guest'}:${targetAccountId ?? 'none'}`,
    },
    mutationFn: ({
      accountId,
      delta_cents,
      remark,
      idempotencyKey,
    }: {
      accountId: string
      delta_cents: number
      remark: string
      idempotencyKey: string
    }) => walletApi.adjustWallet(accountId, { delta_cents, remark }, idempotencyKey),
    onSuccess: async (result, { accountId }) => {
      if (!adminId) {
        return
      }
      const balanceKey = adminWalletKeys.balance(adminId, accountId)
      await queryClient.cancelQueries({ queryKey: balanceKey })
      queryClient.setQueryData<Wallet>(balanceKey, result.wallet)
      void queryClient.invalidateQueries({
        queryKey: ['private', 'admin-wallet', adminId, 'transactions'],
      })
      void queryClient.invalidateQueries({ queryKey: ['private', 'admin-stats'] })
    },
  })
}
