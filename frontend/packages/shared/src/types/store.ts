export type StoreStatus = 'OPEN' | 'CLOSED'

export interface StoreInfo {
  name: string
  status: StoreStatus
  business_hours: string
  pickup_address: string
  contact_phone: string
  notice: string
  updated_at: string
}
