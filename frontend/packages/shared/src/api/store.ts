import type { HttpClient } from '../http/client'
import type { StoreInfo, UpdateStorePayload } from '../types/store'

export interface StoreApi {
  getStore(): Promise<StoreInfo>
  getAdminStore(): Promise<StoreInfo>
  updateAdminStore(payload: UpdateStorePayload): Promise<StoreInfo>
}

export function createStoreApi(http: HttpClient): StoreApi {
  return {
    getStore: () => http.get<StoreInfo>('/store', { skipAuth: true }),
    getAdminStore: () => http.get<StoreInfo>('/admin/store'),
    updateAdminStore: (payload) =>
      http.put<StoreInfo>('/admin/store', payload),
  }
}
