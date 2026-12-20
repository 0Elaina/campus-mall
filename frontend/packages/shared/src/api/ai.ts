import type { AuthStore } from '../auth/auth-store'
import { ApiError } from '../http/api-error'
import type { HttpClient } from '../http/client'
import type {
  AiChatMessage,
  AiDeltaEvent,
  AiDoneEvent,
  AiErrorEvent,
  AiStatusEvent,
  AiStreamHandlers,
} from '../types/ai'
import type { ApiResponse } from '../types/api'

export interface AiApi {
  streamCustomerChat(
    messages: AiChatMessage[],
    handlers: AiStreamHandlers,
    signal?: AbortSignal,
  ): Promise<void>
  streamAdminChat(
    messages: AiChatMessage[],
    handlers: AiStreamHandlers,
    signal?: AbortSignal,
  ): Promise<void>
}

function isApiEnvelope(value: unknown): value is ApiResponse {
  return (
    typeof value === 'object' &&
    value !== null &&
    'code' in value &&
    typeof value.code === 'string' &&
    'message' in value &&
    typeof value.message === 'string'
  )
}

async function parseErrorResponse(res: Response): Promise<ApiError> {
  try {
    const body: unknown = await res.json()
    if (isApiEnvelope(body)) {
      return new ApiError(res.status, body.code, body.message, body.errors)
    }
  } catch {
    // 非 JSON 响应走通用错误
  }
  return new ApiError(res.status, 'INTERNAL_ERROR', '请求失败, 请稍后重试')
}

function dispatchSseFrame(frame: string, handlers: AiStreamHandlers): boolean {
  const lines = frame.split('\n')
  let eventName = 'message'
  const dataLines: string[] = []

  for (const line of lines) {
    if (line.startsWith('event:')) {
      eventName = line.slice(6).trim()
    } else if (line.startsWith('data:')) {
      dataLines.push(line.slice(5).trimStart())
    }
  }

  if (dataLines.length === 0) {
    return false
  }

  const rawData = dataLines.join('\n')
  let parsed: unknown
  try {
    parsed = JSON.parse(rawData)
  } catch {
    return false
  }

  if (eventName === 'status') {
    handlers.onStatus?.(parsed as AiStatusEvent)
    return false
  }
  if (eventName === 'delta') {
    handlers.onDelta?.(parsed as AiDeltaEvent)
    return false
  }
  if (eventName === 'done') {
    handlers.onDone?.(parsed as AiDoneEvent)
    return true
  }
  if (eventName === 'error') {
    handlers.onError?.(parsed as AiErrorEvent)
    return true
  }
  return false
}

async function readSseStream(
  res: Response,
  handlers: AiStreamHandlers,
): Promise<void> {
  const reader = res.body?.getReader()
  if (!reader) {
    throw new ApiError(502, 'AI_UPSTREAM_ERROR', 'AI 响应流不可用, 请稍后重试')
  }

  const decoder = new TextDecoder('utf-8')
  let buffer = ''
  let receivedTerminal = false

  try {
    while (true) {
      const { value, done } = await reader.read()
      if (done) {
        break
      }
      buffer += decoder.decode(value, { stream: true }).replaceAll('\r\n', '\n')

      let separatorIndex = buffer.indexOf('\n\n')
      while (separatorIndex !== -1) {
        const frame = buffer.slice(0, separatorIndex)
        buffer = buffer.slice(separatorIndex + 2)
        if (frame.trim()) {
          if (dispatchSseFrame(frame, handlers)) {
            receivedTerminal = true
          }
        }
        separatorIndex = buffer.indexOf('\n\n')
      }
    }

    buffer += decoder.decode().replaceAll('\r\n', '\n')
    if (buffer.trim()) {
      if (dispatchSseFrame(buffer, handlers)) {
        receivedTerminal = true
      }
    }

    if (!receivedTerminal) {
      throw new ApiError(502, 'AI_UPSTREAM_ERROR', 'AI 响应意外中断, 请稍后重试')
    }
  } finally {
    reader.releaseLock()
  }
}

export function createAiApi(http: HttpClient, authStore: AuthStore): AiApi {
  async function streamChat(
    path: string,
    messages: AiChatMessage[],
    handlers: AiStreamHandlers,
    signal?: AbortSignal,
    overrideToken?: string,
  ): Promise<void> {
    const originSession = authStore.getState().session
    const originAccountId = originSession?.account.id
    const originToken = overrideToken ?? originSession?.access_token

    if (!originToken) {
      throw new ApiError(401, 'UNAUTHORIZED', '请先登录后使用 AI 助手')
    }

    let res: Response
    try {
      res = await fetch(`${http.baseURL}${path}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'text/event-stream',
          Authorization: `Bearer ${originToken}`,
        },
        body: JSON.stringify({ messages }),
        signal,
      })
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        throw err
      }
      throw new ApiError(0, 'NETWORK_ERROR', '网络连接失败, 请检查网络或后端服务')
    }

    if (!res.ok) {
      const apiError = await parseErrorResponse(res)
      const currentSession = authStore.getState().session

      if (originAccountId && currentSession?.account.id !== originAccountId) {
        throw apiError
      }

      if (
        !overrideToken &&
        apiError.status === 401 &&
        apiError.code === 'TOKEN_EXPIRED'
      ) {
        const currentToken = currentSession?.access_token
        const nextToken =
          currentToken && currentToken !== originToken
            ? currentToken
            : await http.refreshAccessToken()

        if (
          originAccountId &&
          authStore.getState().session?.account.id !== originAccountId
        ) {
          throw apiError
        }
        if (nextToken) {
          return streamChat(path, messages, handlers, signal, nextToken)
        }
      }

      if (
        apiError.code === 'ACCOUNT_DISABLED' ||
        (apiError.status === 401 && apiError.code === 'UNAUTHORIZED')
      ) {
        http.handleAuthInvalidation(apiError)
        throw new ApiError(
          apiError.status,
          apiError.code,
          apiError.message,
          apiError.errors,
          true,
        )
      }

      throw apiError
    }

    await readSseStream(res, handlers)
  }

  return {
    streamCustomerChat: (messages, handlers, signal) =>
      streamChat('/ai/chat', messages, handlers, signal),
    streamAdminChat: (messages, handlers, signal) =>
      streamChat('/admin/ai/chat', messages, handlers, signal),
  }
}
