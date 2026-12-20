import type { Wallet, WalletTransactionQuery } from '@campus-mall/shared'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuthStore, walletApi } from '@/lib/runtime'

export const walletKeys = {
  all: ['private', 'wallet'] as const,
  account: (accountId: string) => ['private', 'wallet', accountId] as const,
  balance: (accountId: string) =>
    ['private', 'wallet', accountId, 'balance'] as const,
  transactions: (accountId: string, query: WalletTransactionQuery) =>
    ['private', 'wallet', accountId, 'transactions', query] as const,
}

export function useMyWallet() {
  const accountId = useAuthStore((state) => state.session?.account.id)

  return useQuery({
    queryKey: walletKeys.balance(accountId ?? ''),
    queryFn: () => walletApi.getMyWallet(),
    enabled: Boolean(accountId),
    staleTime: 15_000,
  })
}

export function useMyWalletTransactions(query: WalletTransactionQuery) {
  const accountId = useAuthStore((state) => state.session?.account.id)

  return useQuery({
    queryKey: walletKeys.transactions(accountId ?? '', query),
    queryFn: () => walletApi.listMyTransactions(query),
    enabled: Boolean(accountId),
    placeholderData: (prev) => prev,
    staleTime: 15_000,
  })
}

export function useRechargeWallet() {
  const queryClient = useQueryClient()
  const accountId = useAuthStore((state) => state.session?.account.id)

  return useMutation({
    scope: { id: `wallet:${accountId ?? 'guest'}` },
    mutationFn: ({
      idempotencyKey,
      ...payload
    }: {
      amount_cents: number
      remark?: string
      idempotencyKey: string
    }) => walletApi.recharge(payload, idempotencyKey),
    onSuccess: async (result) => {
      if (!accountId) {
        return
      }
      const balanceKey = walletKeys.balance(accountId)
      await queryClient.cancelQueries({ queryKey: balanceKey })
      queryClient.setQueryData<Wallet>(balanceKey, result.wallet)
      void queryClient.invalidateQueries({
        queryKey: [...walletKeys.account(accountId), 'transactions'],
      })
    },
  })
}
