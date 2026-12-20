import type { PageQuery } from './api'

export type OrderSource = 'CART' | 'DIRECT'

export type FulfillmentType = 'DELIVERY' | 'PICKUP'

export type OrderStatus =
  | 'PENDING_PAYMENT'
  | 'PAID'
  | 'COMPLETED'
  | 'CANCELLED'

export type CancelActor = 'BUYER' | 'MERCHANT' | 'SYSTEM'

export const ORDER_RULES = {
  remarkMax: 120,
  cancelReasonMax: 120,
  batchCompleteMax: 50,
  directMaxItems: 50,
  pageSize: 20,
  publicPageSize: 10,
} as const

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  PENDING_PAYMENT: '待支付',
  PAID: '已支付',
  COMPLETED: '已完成',
  CANCELLED: '已取消',
}

export const FULFILLMENT_TYPE_LABELS: Record<FulfillmentType, string> = {
  DELIVERY: '宿舍配送',
  PICKUP: '到店自提',
}

export const CANCEL_ACTOR_LABELS: Record<CancelActor, string> = {
  BUYER: '买家取消',
  MERCHANT: '商家取消',
  SYSTEM: '超时自动关闭',
}

export interface OrderItem {
  id: string
  product_id: string
  product_name: string
  cover_path: string
  unit_price_cents: number
  quantity: number
  subtotal_cents: number
}

export interface Order {
  id: string
  order_no: string
  account_id: string
  fulfillment_type: FulfillmentType
  status: OrderStatus
  total_amount_cents: number
  item_count: number
  recipient_name: string
  recipient_phone: string
  delivery_building: string
  delivery_room: string
  pickup_code: string
  remark: string
  pay_expires_at: string
  paid_at?: string
  auto_complete_at?: string
  completed_at?: string
  cancelled_at?: string
  cancel_actor?: CancelActor
  cancel_reason?: string
  created_at: string
  updated_at: string
  items: OrderItem[]
}

export interface DirectOrderItemInput {
  product_id: string
  quantity: number
}

export interface CreateOrderPayload {
  source: OrderSource
  fulfillment_type: FulfillmentType
  address_id?: string
  recipient_name?: string
  recipient_phone?: string
  remark?: string
  items?: DirectOrderItemInput[]
}

export interface CancelOrderPayload {
  reason?: string
}

export interface AdminCancelOrderPayload {
  reason: string
}

export interface BatchCompleteOrdersPayload {
  order_nos: string[]
}

export interface BatchCompleteOrdersResult {
  completed_count: number
}

export interface OrderQuery extends PageQuery {
  status?: OrderStatus
  fulfillment_type?: FulfillmentType
  order_no?: string
}

export interface AdminOrderQuery extends OrderQuery {
  account_id?: string
}
