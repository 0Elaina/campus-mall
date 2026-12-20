import type { PageQuery } from './api'

export type WalletBizType =
  | 'RECHARGE'
  | 'ORDER_PAY'
  | 'ORDER_REFUND'
  | 'MANUAL_ADJUST'

export type WalletDirection = 'IN' | 'OUT'

export const WALLET_RULES = {
  maxRechargeCents: 100_000,
  remarkMax: 120,
  idempotencyMax: 64,
  pageSize: 20,
  recentDrawerSize: 5,
  rechargePresetsYuan: ['10', '50', '100', '500'] as const,
} as const

export const WALLET_BIZ_TYPE_LABELS: Record<WalletBizType, string> = {
  RECHARGE: '模拟充值',
  ORDER_PAY: '订单支付',
  ORDER_REFUND: '订单退款',
  MANUAL_ADJUST: '人工调账',
}

export const WALLET_DIRECTION_LABELS: Record<WalletDirection, string> = {
  IN: '入账',
  OUT: '出账',
}

export interface Wallet {
  id: string
  account_id: string
  balance_cents: number
  updated_at: string
}

export interface WalletTransaction {
  id: string
  tx_no: string
  wallet_id: string
  account_id: string
  biz_type: WalletBizType
  biz_no: string
  direction: WalletDirection
  amount_cents: number
  balance_after_cents: number
  operator_id: string
  remark: string
  created_at: string
}

export interface WalletMutationResult {
  wallet: Wallet
  transaction: WalletTransaction
}

export interface WalletRechargePayload {
  amount_cents: number
  remark?: string
}

export interface WalletAdjustPayload {
  delta_cents: number
  remark: string
}

export interface WalletTransactionQuery extends PageQuery {
  biz_type?: WalletBizType
  direction?: WalletDirection
  tx_no?: string
  biz_no?: string
}

export interface AdminWalletTransactionQuery extends WalletTransactionQuery {
  account_id?: string
}
