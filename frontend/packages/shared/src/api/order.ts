import type { HttpClient } from '../http/client'
import type { PageResult } from '../types/api'
import type {
  AdminCancelOrderPayload,
  AdminOrderQuery,
  BatchCompleteOrdersPayload,
  BatchCompleteOrdersResult,
  CancelOrderPayload,
  CreateOrderPayload,
  Order,
  OrderQuery,
} from '../types/order'

export interface OrderApi {
  createOrder(
    payload: CreateOrderPayload,
    idempotencyKey: string,
  ): Promise<Order>
  listMyOrders(query?: OrderQuery): Promise<PageResult<Order>>
  getMyOrder(orderNo: string): Promise<Order>
  payOrder(orderNo: string, idempotencyKey: string): Promise<Order>
  cancelMyOrder(orderNo: string, payload?: CancelOrderPayload): Promise<Order>
  confirmMyOrder(orderNo: string): Promise<Order>
  listAdminOrders(query?: AdminOrderQuery): Promise<PageResult<Order>>
  getAdminOrder(orderNo: string): Promise<Order>
  batchCompleteOrders(
    payload: BatchCompleteOrdersPayload,
  ): Promise<BatchCompleteOrdersResult>
  cancelAdminOrder(
    orderNo: string,
    payload: AdminCancelOrderPayload,
  ): Promise<Order>
}

export function createOrderApi(http: HttpClient): OrderApi {
  return {
    createOrder: (payload, idempotencyKey) =>
      http.post<Order>('/orders', payload, {
        headers: { 'Idempotency-Key': idempotencyKey },
      }),
    listMyOrders: (query) =>
      http.get<PageResult<Order>>('/orders', { params: query }),
    getMyOrder: (orderNo) =>
      http.get<Order>(`/orders/${encodeURIComponent(orderNo)}`),
    payOrder: (orderNo, idempotencyKey) =>
      http.post<Order>(
        `/orders/${encodeURIComponent(orderNo)}/pay`,
        undefined,
        { headers: { 'Idempotency-Key': idempotencyKey } },
      ),
    cancelMyOrder: (orderNo, payload) =>
      http.post<Order>(
        `/orders/${encodeURIComponent(orderNo)}/cancel`,
        payload ?? {},
      ),
    confirmMyOrder: (orderNo) =>
      http.post<Order>(`/orders/${encodeURIComponent(orderNo)}/confirm`),
    listAdminOrders: (query) =>
      http.get<PageResult<Order>>('/admin/orders', { params: query }),
    getAdminOrder: (orderNo) =>
      http.get<Order>(`/admin/orders/${encodeURIComponent(orderNo)}`),
    batchCompleteOrders: (payload) =>
      http.post<BatchCompleteOrdersResult>('/admin/orders/complete', payload),
    cancelAdminOrder: (orderNo, payload) =>
      http.post<Order>(
        `/admin/orders/${encodeURIComponent(orderNo)}/cancel`,
        payload,
      ),
  }
}
