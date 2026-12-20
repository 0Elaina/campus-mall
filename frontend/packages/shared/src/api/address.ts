import type { HttpClient } from '../http/client'
import type { Address, SaveAddressPayload } from '../types/address'

export interface AddressApi {
  listAddresses(): Promise<Address[]>
  createAddress(payload: SaveAddressPayload): Promise<Address>
  updateAddress(id: string, payload: SaveAddressPayload): Promise<Address>
  setDefaultAddress(id: string): Promise<Address>
  deleteAddress(id: string): Promise<void>
}

export function createAddressApi(http: HttpClient): AddressApi {
  return {
    listAddresses: () => http.get<Address[]>('/addresses'),
    createAddress: (payload) => http.post<Address>('/addresses', payload),
    updateAddress: (id, payload) =>
      http.put<Address>(`/addresses/${encodeURIComponent(id)}`, payload),
    setDefaultAddress: (id) =>
      http.patch<Address>(`/addresses/${encodeURIComponent(id)}/default`),
    deleteAddress: (id) =>
      http.delete<void>(`/addresses/${encodeURIComponent(id)}`),
  }
}
