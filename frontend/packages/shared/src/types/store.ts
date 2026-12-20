export type StoreStatus = 'OPEN' | 'CLOSED'

export const STORE_RULES = {
  nameMax: 64,
  businessHoursMax: 64,
  pickupAddressMax: 120,
  contactPhoneMax: 32,
  noticeMax: 300,
} as const

export interface StoreInfo {
  name: string
  status: StoreStatus
  business_hours: string
  pickup_address: string
  contact_phone: string
  notice: string
  updated_at: string
}

export interface UpdateStorePayload {
  name: string
  status: StoreStatus
  business_hours?: string
  pickup_address?: string
  contact_phone?: string
  notice?: string
}
