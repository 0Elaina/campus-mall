import type { HttpClient } from '../http/client'
import type {
  AddCartItemPayload,
  CartSnapshot,
  RemoveCartItemsPayload,
  UpdateCartQuantityPayload,
  UpdateCartSelectedPayload,
} from '../types/cart'

export interface CartApi {
  getCart(): Promise<CartSnapshot>
  addItem(payload: AddCartItemPayload): Promise<CartSnapshot>
  updateQuantity(
    productId: string,
    payload: UpdateCartQuantityPayload,
  ): Promise<CartSnapshot>
  setSelected(payload: UpdateCartSelectedPayload): Promise<CartSnapshot>
  removeItems(payload: RemoveCartItemsPayload): Promise<CartSnapshot>
  clearCart(): Promise<CartSnapshot>
}

export function createCartApi(http: HttpClient): CartApi {
  return {
    getCart: () => http.get<CartSnapshot>('/cart'),
    addItem: (payload) => http.post<CartSnapshot>('/cart/items', payload),
    updateQuantity: (productId, payload) =>
      http.put<CartSnapshot>(
        `/cart/items/${encodeURIComponent(productId)}`,
        payload,
      ),
    setSelected: (payload) =>
      http.patch<CartSnapshot>('/cart/items/selected', payload),
    removeItems: (payload) =>
      http.post<CartSnapshot>('/cart/items/remove', payload),
    clearCart: () => http.delete<CartSnapshot>('/cart'),
  }
}
