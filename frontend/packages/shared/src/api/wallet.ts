import type { HttpClient } from '../http/client'
import type { PageResult } from '../types/api'
import type {
  AdminWalletTransactionQuery,
  Wallet,
  WalletAdjustPayload,
  WalletMutationResult,
  WalletRechargePayload,
  WalletTransaction,
  WalletTransactionQuery,
} from '../types/wallet'

export interface WalletApi {
  getMyWallet(): Promise<Wallet>
  recharge(
    payload: WalletRechargePayload,
    idempotencyKey: string,
  ): Promise<WalletMutationResult>
  listMyTransactions(
    query?: WalletTransactionQuery,
  ): Promise<PageResult<WalletTransaction>>
  getAdminWallet(accountId: string): Promise<Wallet>
  adjustWallet(
    accountId: string,
    payload: WalletAdjustPayload,
    idempotencyKey: string,
  ): Promise<WalletMutationResult>
  listAdminTransactions(
    query?: AdminWalletTransactionQuery,
  ): Promise<PageResult<WalletTransaction>>
}

export function createWalletApi(http: HttpClient): WalletApi {
  return {
    getMyWallet: () => http.get<Wallet>('/wallet'),
    recharge: (payload, idempotencyKey) =>
      http.post<WalletMutationResult>('/wallet/recharges', payload, {
        headers: { 'Idempotency-Key': idempotencyKey },
      }),
    listMyTransactions: (query) =>
      http.get<PageResult<WalletTransaction>>('/wallet/transactions', {
        params: query,
      }),
    getAdminWallet: (accountId) =>
      http.get<Wallet>(`/admin/wallets/${encodeURIComponent(accountId)}`),
    adjustWallet: (accountId, payload, idempotencyKey) =>
      http.post<WalletMutationResult>(
        `/admin/wallets/${encodeURIComponent(accountId)}/adjust`,
        payload,
        { headers: { 'Idempotency-Key': idempotencyKey } },
      ),
    listAdminTransactions: (query) =>
      http.get<PageResult<WalletTransaction>>('/admin/wallet-transactions', {
        params: query,
      }),
  }
}
