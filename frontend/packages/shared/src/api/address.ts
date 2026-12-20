import type { SessionRequestOptions } from '../auth/auth-session'
import type { HttpClient } from '../http/client'
import type { Address, SaveAddressPayload } from '../types/address'

export interface AddressApi {
  listAddresses(options?: SessionRequestOptions): Promise<Address[]>
  createAddress(
    payload: SaveAddressPayload,
    options?: SessionRequestOptions,
  ): Promise<Address>
  updateAddress(
    id: string,
    payload: SaveAddressPayload,
    options?: SessionRequestOptions,
  ): Promise<Address>
  setDefaultAddress(
    id: string,
    options?: SessionRequestOptions,
  ): Promise<Address>
  deleteAddress(id: string, options?: SessionRequestOptions): Promise<void>
}

export function createAddressApi(http: HttpClient): AddressApi {
  return {
    listAddresses: (options) =>
      http.get<Address[]>('/addresses', {
        expectedSession: options?.expectedSession,
      }),
    createAddress: (payload, options) =>
      http.post<Address>('/addresses', payload, {
        expectedSession: options?.expectedSession,
      }),
    updateAddress: (id, payload, options) =>
      http.put<Address>(`/addresses/${encodeURIComponent(id)}`, payload, {
        expectedSession: options?.expectedSession,
      }),
    setDefaultAddress: (id, options) =>
      http.patch<Address>(
        `/addresses/${encodeURIComponent(id)}/default`,
        undefined,
        { expectedSession: options?.expectedSession },
      ),
    deleteAddress: (id, options) =>
      http.delete<void>(`/addresses/${encodeURIComponent(id)}`, {
        expectedSession: options?.expectedSession,
      }),
  }
}
