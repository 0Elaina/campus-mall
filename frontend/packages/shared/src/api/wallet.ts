import type { SessionRequestOptions } from '../auth/auth-session'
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

export interface WalletIdempotentOptions extends SessionRequestOptions {
  idempotencyKey: string
}

export interface WalletApi {
  getMyWallet(options?: SessionRequestOptions): Promise<Wallet>
  recharge(
    payload: WalletRechargePayload,
    options: WalletIdempotentOptions,
  ): Promise<WalletMutationResult>
  listMyTransactions(
    query?: WalletTransactionQuery,
    options?: SessionRequestOptions,
  ): Promise<PageResult<WalletTransaction>>
  getAdminWallet(
    accountId: string,
    options?: SessionRequestOptions,
  ): Promise<Wallet>
  adjustWallet(
    accountId: string,
    payload: WalletAdjustPayload,
    options: WalletIdempotentOptions,
  ): Promise<WalletMutationResult>
  listAdminTransactions(
    query?: AdminWalletTransactionQuery,
    options?: SessionRequestOptions,
  ): Promise<PageResult<WalletTransaction>>
}

export function createWalletApi(http: HttpClient): WalletApi {
  return {
    getMyWallet: (options) =>
      http.get<Wallet>('/wallet', {
        expectedSession: options?.expectedSession,
      }),
    recharge: (payload, options) =>
      http.post<WalletMutationResult>('/wallet/recharges', payload, {
        headers: { 'Idempotency-Key': options.idempotencyKey },
        expectedSession: options.expectedSession,
      }),
    listMyTransactions: (query, options) =>
      http.get<PageResult<WalletTransaction>>('/wallet/transactions', {
        params: query,
        expectedSession: options?.expectedSession,
      }),
    getAdminWallet: (accountId, options) =>
      http.get<Wallet>(`/admin/wallets/${encodeURIComponent(accountId)}`, {
        expectedSession: options?.expectedSession,
      }),
    adjustWallet: (accountId, payload, options) =>
      http.post<WalletMutationResult>(
        `/admin/wallets/${encodeURIComponent(accountId)}/adjust`,
        payload,
        {
          headers: { 'Idempotency-Key': options.idempotencyKey },
          expectedSession: options.expectedSession,
        },
      ),
    listAdminTransactions: (query, options) =>
      http.get<PageResult<WalletTransaction>>('/admin/wallet-transactions', {
        params: query,
        expectedSession: options?.expectedSession,
      }),
  }
}
