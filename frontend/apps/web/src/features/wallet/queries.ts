import {
  captureSessionIdentity,
  idempotentIntentStore,
  isSameSession,
  shouldClearIdempotentIntent,
  type Wallet,
  type WalletMutationResult,
  type WalletTransactionQuery,
} from '@campus-mall/shared'
import { useIsMutating, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuthStore, useSessionMutation, walletApi } from '@/lib/runtime'

export interface RechargeIntentPayload {
  amount_yuan: string
  remark: string
}

export function getRechargeIntentScope(accountId: string): string {
  return accountId ? `web:recharge:${accountId}` : ''
}

export const walletKeys = {
  all: ['private', 'wallet'] as const,
  account: (accountId: string) => ['private', 'wallet', accountId] as const,
  balance: (accountId: string) =>
    ['private', 'wallet', accountId, 'balance'] as const,
  rechargeMutation: (accountId: string) =>
    ['private', 'wallet', accountId, 'recharge'] as const,
  transactions: (accountId: string, query: WalletTransactionQuery) =>
    ['private', 'wallet', accountId, 'transactions', query] as const,
}

export function useMyWallet() {
  const accountId = useAuthStore((state) => state.session?.account.id)

  return useQuery({
    queryKey: walletKeys.balance(accountId ?? ''),
    queryFn: () => {
      const expectedSession = captureSessionIdentity(useAuthStore)
      return walletApi.getMyWallet({ expectedSession })
    },
    enabled: Boolean(accountId),
    staleTime: 15_000,
  })
}

export function useMyWalletTransactions(query: WalletTransactionQuery) {
  const accountId = useAuthStore((state) => state.session?.account.id)

  return useQuery({
    queryKey: walletKeys.transactions(accountId ?? '', query),
    queryFn: () => {
      const expectedSession = captureSessionIdentity(useAuthStore)
      return walletApi.listMyTransactions(query, { expectedSession })
    },
    enabled: Boolean(accountId),
    placeholderData: (prev) => prev,
    staleTime: 15_000,
  })
}

export function useRechargeWallet() {
  const queryClient = useQueryClient()
  const accountId = useAuthStore((state) => state.session?.account.id)

  return useSessionMutation<
    {
      amount_cents: number
      remark?: string
      idempotencyKey: string
      intentScopeKey: string
      isRetry: boolean
    },
    WalletMutationResult
  >({
    mutationKey: walletKeys.rechargeMutation(accountId ?? ''),
    scope: { id: `wallet:${accountId ?? 'guest'}` },
    mutationFn: (
      {
        idempotencyKey,
        intentScopeKey: _intentScopeKey,
        isRetry: _isRetry,
        ...payload
      },
      started,
    ) => {
      void _intentScopeKey
      void _isRetry
      return walletApi.recharge(payload, {
        idempotencyKey,
        expectedSession: started,
      })
    },
    onSuccess: async (result, { input, started }) => {
      idempotentIntentStore.clear(input.intentScopeKey, input.idempotencyKey)
      if (!started.accountId || !isSameSession(useAuthStore, started)) {
        return
      }
      const balanceKey = walletKeys.balance(started.accountId)
      await queryClient.cancelQueries({ queryKey: balanceKey })
      if (!isSameSession(useAuthStore, started)) {
        return
      }
      queryClient.setQueryData<Wallet>(balanceKey, result.wallet)
      void queryClient.invalidateQueries({
        queryKey: [...walletKeys.account(started.accountId), 'transactions'],
      })
    },
    onError: (err, { input }) => {
      if (shouldClearIdempotentIntent(err, input.isRetry)) {
        idempotentIntentStore.clear(input.intentScopeKey, input.idempotencyKey)
      }
    },
  })
}

export function useIsRechargingWallet(accountId: string | undefined): boolean {
  const count = useIsMutating({
    mutationKey: walletKeys.rechargeMutation(accountId ?? ''),
  })
  return Boolean(accountId) && count > 0
}
