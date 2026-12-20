import { useCallback, useEffect, useRef, useState } from 'react'
import {
  AI_RULES,
  isApiError,
  type AiChatMessage,
  type AiChatRole,
  type AiRecommendedProduct,
  type AiStreamHandlers,
} from '@campus-mall/shared'
import { toast } from 'sonner'

export interface AiUiMessage {
  id: string
  role: AiChatRole
  content: string
  statusText?: string
  usedTools?: string[]
  recommendedProducts?: AiRecommendedProduct[]
  isError?: boolean
}

export type AiStreamFn = (
  messages: AiChatMessage[],
  handlers: AiStreamHandlers,
  signal?: AbortSignal,
) => Promise<void>

export interface UseAiChatOptions {
  accountId: string | null
  streamFn: AiStreamFn
}

function createMessageId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
}

export function useAiChat({ accountId, streamFn }: UseAiChatOptions) {
  const [messages, setMessages] = useState<AiUiMessage[]>([])
  const [isStreaming, setIsStreaming] = useState(false)
  const [disabledMessage, setDisabledMessage] = useState<string | null>(null)
  const abortRef = useRef<AbortController | null>(null)
  const accountIdRef = useRef<string | null>(accountId)

  useEffect(() => {
    const prevAccountId = accountIdRef.current
    accountIdRef.current = accountId
    if (prevAccountId !== accountId) {
      abortRef.current?.abort()
      abortRef.current = null
      setIsStreaming(false)
      setMessages([])
      setDisabledMessage(null)
    }
  }, [accountId])

  useEffect(() => {
    return () => {
      abortRef.current?.abort()
    }
  }, [])

  const stopStreaming = useCallback(() => {
    abortRef.current?.abort()
    abortRef.current = null
    setIsStreaming(false)
    setMessages((prev) =>
      prev.map((item) =>
        item.statusText ? { ...item, statusText: undefined } : item,
      ),
    )
  }, [])

  const clearMessages = useCallback(() => {
    stopStreaming()
    setMessages([])
    setDisabledMessage(null)
  }, [stopStreaming])

  const sendMessage = useCallback(
    async (rawInput: string) => {
      const content = rawInput.trim()
      if (!content || isStreaming || !accountId) {
        return false
      }
      if (content.length > AI_RULES.maxMessageChars) {
        toast.error(`单条消息最多 ${AI_RULES.maxMessageChars} 个字符`)
        return false
      }

      const history: AiChatMessage[] = [
        ...messages
          .filter((item) => !item.isError && item.content.trim().length > 0)
          .map(
            (item): AiChatMessage => ({
              role: item.role,
              content: Array.from(item.content)
                .slice(0, AI_RULES.maxMessageChars)
                .join(''),
            }),
          ),
        { role: 'user' as const, content },
      ].slice(-AI_RULES.maxHistoryMessages)

      const userId = createMessageId()
      const assistantId = createMessageId()
      const requestAccountId = accountId
      const controller = new AbortController()
      abortRef.current = controller

      setDisabledMessage(null)
      setIsStreaming(true)
      setMessages((prev) => [
        ...prev,
        { id: userId, role: 'user', content },
        { id: assistantId, role: 'assistant', content: '', statusText: '正在思考...' },
      ])

      const isCurrent = () =>
        accountIdRef.current === requestAccountId && !controller.signal.aborted
      let resetOnNextDelta = false

      try {
        await streamFn(
          history,
          {
            onStatus: (ev) => {
              if (!isCurrent()) return
              resetOnNextDelta = true
              setMessages((prev) =>
                prev.map((item) =>
                  item.id === assistantId
                    ? { ...item, content: '', statusText: ev.message }
                    : item,
                ),
              )
            },
            onDelta: (ev) => {
              if (!isCurrent()) return
              const shouldReset = resetOnNextDelta
              resetOnNextDelta = false
              setMessages((prev) =>
                prev.map((item) =>
                  item.id === assistantId
                    ? {
                        ...item,
                        content: shouldReset
                          ? ev.content
                          : item.content + ev.content,
                        statusText: undefined,
                      }
                    : item,
                ),
              )
            },
            onDone: (ev) => {
              if (!isCurrent()) return
              setMessages((prev) =>
                prev.map((item) =>
                  item.id === assistantId
                    ? {
                        ...item,
                        statusText: undefined,
                        usedTools: ev.used_tools,
                        recommendedProducts: ev.recommended_products,
                      }
                    : item,
                ),
              )
            },
            onError: (ev) => {
              if (!isCurrent()) return
              setMessages((prev) =>
                prev.map((item) =>
                  item.id === assistantId
                    ? {
                        ...item,
                        content: item.content || ev.message,
                        statusText: undefined,
                        isError: true,
                      }
                    : item,
                ),
              )
            },
          },
          controller.signal,
        )
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return true
        }
        if (accountIdRef.current !== requestAccountId) {
          return false
        }
        if (isApiError(err) && err.code === 'AI_DISABLED') {
          setDisabledMessage(err.message)
          setMessages((prev) =>
            prev.filter((item) => item.id !== assistantId),
          )
          return false
        }
        const message = isApiError(err)
          ? err.message
          : '对话请求失败, 请稍后重试'
        setMessages((prev) =>
          prev.map((item) =>
            item.id === assistantId
              ? {
                  ...item,
                  content: item.content || message,
                  statusText: undefined,
                  isError: true,
                }
              : item,
          ),
        )
        if (!isApiError(err) || !err.silent) {
          toast.error(message)
        }
      } finally {
        if (abortRef.current === controller) {
          abortRef.current = null
          setIsStreaming(false)
        }
      }
      return true
    },
    [accountId, isStreaming, messages, streamFn],
  )

  return {
    messages,
    isStreaming,
    disabledMessage,
    sendMessage,
    stopStreaming,
    clearMessages,
  }
}
