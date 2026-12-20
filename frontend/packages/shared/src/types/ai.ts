export const AI_RULES = {
  maxHistoryMessages: 20,
  maxMessageChars: 2000,
} as const

export type AiChatRole = 'user' | 'assistant'

export interface AiChatMessage {
  role: AiChatRole
  content: string
}

export interface AiRecommendedProduct {
  product_id: string
  name: string
  cover_path: string
  price_cents: number
  stock: number
}

export interface AiStatusEvent {
  tool: string
  message: string
}

export interface AiDeltaEvent {
  content: string
}

export interface AiDoneEvent {
  used_tools: string[]
  recommended_products: AiRecommendedProduct[]
}

export interface AiErrorEvent {
  code: string
  message: string
}

export interface AiStreamHandlers {
  onStatus?: (event: AiStatusEvent) => void
  onDelta?: (event: AiDeltaEvent) => void
  onDone?: (event: AiDoneEvent) => void
  onError?: (event: AiErrorEvent) => void
}
