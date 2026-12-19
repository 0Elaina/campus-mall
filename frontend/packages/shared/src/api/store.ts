import type { HttpClient } from '../http/client'
import type { StoreInfo } from '../types/store'

export interface StoreApi {
  getStore(): Promise<StoreInfo>
}

export function createStoreApi(http: HttpClient): StoreApi {
  return {
    getStore: () => http.get<StoreInfo>('/store', { skipAuth: true }),
  }
}
