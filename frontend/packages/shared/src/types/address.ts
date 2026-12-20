export const ADDRESS_RULES = {
  maxAddresses: 10,
  recipientNameMax: 32,
  buildingMax: 64,
  roomMax: 32,
  phonePattern: /^1[3-9]\d{9}$/,
} as const

export interface Address {
  id: string
  account_id: string
  recipient_name: string
  phone: string
  building: string
  room: string
  is_default: boolean
  created_at: string
  updated_at: string
}

export interface SaveAddressPayload {
  recipient_name: string
  phone: string
  building: string
  room: string
  is_default?: boolean
}
