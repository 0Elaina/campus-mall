import type { SessionRequestOptions } from '../auth/auth-session'
import type { HttpClient } from '../http/client'
import type {
  AddCartItemPayload,
  CartSnapshot,
  RemoveCartItemsPayload,
  UpdateCartQuantityPayload,
  UpdateCartSelectedPayload,
} from '../types/cart'

export interface CartApi {
  getCart(options?: SessionRequestOptions): Promise<CartSnapshot>
  addItem(
    payload: AddCartItemPayload,
    options?: SessionRequestOptions,
  ): Promise<CartSnapshot>
  updateQuantity(
    productId: string,
    payload: UpdateCartQuantityPayload,
    options?: SessionRequestOptions,
  ): Promise<CartSnapshot>
  setSelected(
    payload: UpdateCartSelectedPayload,
    options?: SessionRequestOptions,
  ): Promise<CartSnapshot>
  removeItems(
    payload: RemoveCartItemsPayload,
    options?: SessionRequestOptions,
  ): Promise<CartSnapshot>
  clearCart(options?: SessionRequestOptions): Promise<CartSnapshot>
}

export function createCartApi(http: HttpClient): CartApi {
  return {
    getCart: (options) =>
      http.get<CartSnapshot>('/cart', {
        expectedSession: options?.expectedSession,
      }),
    addItem: (payload, options) =>
      http.post<CartSnapshot>('/cart/items', payload, {
        expectedSession: options?.expectedSession,
      }),
    updateQuantity: (productId, payload, options) =>
      http.put<CartSnapshot>(
        `/cart/items/${encodeURIComponent(productId)}`,
        payload,
        { expectedSession: options?.expectedSession },
      ),
    setSelected: (payload, options) =>
      http.patch<CartSnapshot>('/cart/items/selected', payload, {
        expectedSession: options?.expectedSession,
      }),
    removeItems: (payload, options) =>
      http.post<CartSnapshot>('/cart/items/remove', payload, {
        expectedSession: options?.expectedSession,
      }),
    clearCart: (options) =>
      http.delete<CartSnapshot>('/cart', {
        expectedSession: options?.expectedSession,
      }),
  }
}
