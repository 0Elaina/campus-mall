export const CART_RULES = {
  maxItems: 50,
  maxItemQuantity: 99,
  maxBatchSize: 50,
  badgeMaxCount: 99,
  stockInsufficientReason: '商品库存不足',
} as const

export interface CartItem {
  id: string
  product_id: string
  product_name: string
  cover_path: string
  price_cents: number
  stock: number
  quantity: number
  subtotal_cents: number
  selected: boolean
  available: boolean
  unavailable_reason: string
  updated_at: string
}

export interface CartSnapshot {
  items: CartItem[]
  total_items: number
  total_quantity: number
  unavailable_count: number
  selected_quantity: number
  selected_amount_cents: number
  all_selected: boolean
}

export interface AddCartItemPayload {
  product_id: string
  quantity: number
}

export interface UpdateCartQuantityPayload {
  quantity: number
}

export interface UpdateCartSelectedPayload {
  product_ids?: string[]
  all?: boolean
  selected: boolean
}

export interface RemoveCartItemsPayload {
  product_ids: string[]
}
