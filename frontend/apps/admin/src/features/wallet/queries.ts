import {
  captureSessionIdentity,
  idempotentIntentStore,
  isSameSession,
  shouldClearIdempotentIntent,
  type AdminWalletTransactionQuery,
  type Wallet,
  type WalletDirection,
  type WalletMutationResult,
} from '@campus-mall/shared'
import { useIsMutating, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuthStore, useSessionMutation, walletApi } from '@/lib/runtime'

export interface AdjustWalletIntentPayload {
  direction: WalletDirection
  amount_yuan: string
  remark: string
}

export function getAdjustWalletIntentScope(
  adminId: string,
  targetAccountId: string,
): string {
  return adminId && targetAccountId
    ? `admin:wallet-adjust:${adminId}:${targetAccountId}`
    : ''
}

export const adminWalletKeys = {
  all: ['private', 'admin-wallet'] as const,
  balance: (adminId: string, accountId: string) =>
    ['private', 'admin-wallet', adminId, 'balance', accountId] as const,
  adjustMutation: (adminId: string, accountId: string) =>
    ['private', 'admin-wallet', adminId, 'adjust', accountId] as const,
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
  options?: { enabled?: boolean; keepPreviousData?: boolean },
) {
  const adminId = useAuthStore((state) => state.session?.account.id)
  const enabled = options?.enabled ?? true
  const keepPreviousData = options?.keepPreviousData ?? false

  return useQuery({
    queryKey: adminWalletKeys.transactions(adminId ?? '', query),
    queryFn: () => {
      const expectedSession = captureSessionIdentity(useAuthStore)
      return walletApi.listAdminTransactions(query, { expectedSession })
    },
    enabled: Boolean(adminId && enabled),
    // 仅在开启复用且筛选账号 ID 未变化时保留上一页占位数据，避免跨用户展示旧流水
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

  return useSessionMutation<
    {
      accountId: string
      delta_cents: number
      remark: string
      idempotencyKey: string
      intentScopeKey: string
      isRetry: boolean
    },
    WalletMutationResult
  >({
    mutationKey: adminWalletKeys.adjustMutation(
      adminId ?? '',
      targetAccountId ?? '',
    ),
    scope: {
      id: `admin-wallet:${adminId ?? 'guest'}:${targetAccountId ?? 'none'}`,
    },
    mutationFn: (
      {
        accountId,
        delta_cents,
        remark,
        idempotencyKey,
        intentScopeKey: _intentScopeKey,
        isRetry: _isRetry,
      },
      started,
    ) => {
      void _intentScopeKey
      void _isRetry
      return walletApi.adjustWallet(
        accountId,
        { delta_cents, remark },
        { idempotencyKey, expectedSession: started },
      )
    },
    onSuccess: async (result, { input, started }) => {
      idempotentIntentStore.clear(input.intentScopeKey, input.idempotencyKey)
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
    onError: (err, { input }) => {
      if (shouldClearIdempotentIntent(err, input.isRetry)) {
        idempotentIntentStore.clear(input.intentScopeKey, input.idempotencyKey)
      }
    },
  })
}

export function useIsAdjustingAdminWallet(
  targetAccountId: string | null,
): boolean {
  const adminId = useAuthStore((state) => state.session?.account.id)
  const count = useIsMutating({
    mutationKey: adminWalletKeys.adjustMutation(
      adminId ?? '',
      targetAccountId ?? '',
    ),
  })
  return Boolean(adminId && targetAccountId) && count > 0
}
