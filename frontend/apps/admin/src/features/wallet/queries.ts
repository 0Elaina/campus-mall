import {
  captureSessionIdentity,
  isSameSession,
  type AdminWalletTransactionQuery,
  type Wallet,
  type WalletMutationResult,
} from '@campus-mall/shared'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuthStore, useSessionMutation, walletApi } from '@/lib/runtime'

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
    queryFn: () => {
      const expectedSession = captureSessionIdentity(useAuthStore)
      return walletApi.getAdminWallet(accountId ?? '', { expectedSession })
    },
    enabled: Boolean(adminId && accountId),
    staleTime: 10_000,
  })
}

export function useAdminWalletTransactions(
  query: AdminWalletTransactionQuery,
  enabled = true,
) {
  const adminId = useAuthStore((state) => state.session?.account.id)

  return useQuery({
    queryKey: adminWalletKeys.transactions(adminId ?? '', query),
    queryFn: () => {
      const expectedSession = captureSessionIdentity(useAuthStore)
      return walletApi.listAdminTransactions(query, { expectedSession })
    },
    enabled: Boolean(adminId && enabled),
    placeholderData: (prev) => prev,
    staleTime: 10_000,
  })
}

export function useAdjustAdminWallet(targetAccountId: string | null) {
  const queryClient = useQueryClient()
  const adminId = useAuthStore((state) => state.session?.account.id)

  return useSessionMutation<
    {
      accountId: string
      delta_cents: number
      remark: string
      idempotencyKey: string
    },
    WalletMutationResult
  >({
    scope: {
      id: `admin-wallet:${adminId ?? 'guest'}:${targetAccountId ?? 'none'}`,
    },
    mutationFn: ({ accountId, delta_cents, remark, idempotencyKey }, started) =>
      walletApi.adjustWallet(
        accountId,
        { delta_cents, remark },
        { idempotencyKey, expectedSession: started },
      ),
    onSuccess: async (result, { input, started }) => {
      if (!started.accountId || !isSameSession(useAuthStore, started)) {
        return
      }
      const balanceKey = adminWalletKeys.balance(
        started.accountId,
        input.accountId,
      )
      await queryClient.cancelQueries({ queryKey: balanceKey })
      if (!isSameSession(useAuthStore, started)) {
        return
      }
      queryClient.setQueryData<Wallet>(balanceKey, result.wallet)
      void queryClient.invalidateQueries({
        queryKey: ['private', 'admin-wallet', started.accountId, 'transactions'],
      })
    },
  })
}
