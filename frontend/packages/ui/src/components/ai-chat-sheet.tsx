import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { AI_RULES, cn } from '@campus-mall/shared'
import {
  AlertCircle,
  Loader2,
  Maximize2,
  Minimize2,
  Send,
  Smile,
  Sparkles,
  Square,
  Trash2,
  X,
} from 'lucide-react'
import type { AiUiMessage } from '../lib/use-ai-chat'
import { AiMarkdown } from './ai-markdown'
import { Button } from './button'
import { Live2dCompanion } from './live2d-companion'
import { Textarea } from './textarea'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from './tooltip'

function readLive2dPref(storageKey: string): boolean {
  try {
    return window.localStorage.getItem(storageKey) === '1'
  } catch {
    return false
  }
}

export interface AiChatSheetProps {
  launcherLabel: string
  live2dStorageKey: string
  title: string
  subtitle: string
  placeholder?: string
  quickPrompts: readonly string[]
  messages: AiUiMessage[]
  isStreaming: boolean
  disabledMessage: string | null
  onSend: (text: string) => Promise<boolean>
  onStop: () => void
  onClear: () => void
  unauthenticatedContent?: (close: () => void) => ReactNode
  renderMessageFooter?: (message: AiUiMessage, close: () => void) => ReactNode
}

/**
 * 双端统一的右下角悬浮 AI 对话窗（Live2D 半身像收进窗内专属玻璃舞台，默认关闭）
 */
export function AiChatSheet({
  launcherLabel,
  live2dStorageKey,
  title,
  subtitle,
  placeholder = '输入问题，Enter 发送',
  quickPrompts,
  messages,
  isStreaming,
  disabledMessage,
  onSend,
  onStop,
  onClear,
  unauthenticatedContent,
  renderMessageFooter,
}: AiChatSheetProps) {
  const [open, setOpen] = useState(false)
  const [expanded, setExpanded] = useState(false)
  const [input, setInput] = useState('')
  const [live2dEnabled, setLive2dEnabled] = useState(() =>
    readLive2dPref(live2dStorageKey),
  )
  const [live2dError, setLive2dError] = useState<string | null>(null)
  const bottomRef = useRef<HTMLDivElement | null>(null)

  const showLive2d = open && live2dEnabled && !live2dError
  const useSidebarStage = showLive2d && expanded
  const close = useCallback(() => setOpen(false), [])

  useEffect(() => {
    if (!open) return
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [open, messages])

  useEffect(() => {
    if (!open) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open])

  const handleToggleLive2d = useCallback(() => {
    setLive2dEnabled((prev) => {
      const next = !prev
      setLive2dError(null)
      try {
        window.localStorage.setItem(live2dStorageKey, next ? '1' : '0')
      } catch {
        // 忽略本地存储不可用场景
      }
      return next
    })
  }, [live2dStorageKey])

  const handleLive2dError = useCallback((message: string) => {
    setLive2dError(message)
  }, [])

  const handleLive2dReady = useCallback(() => {
    setLive2dError(null)
  }, [])

  const submit = async (text = input) => {
    const trimmed = text.trim()
    if (!trimmed || isStreaming) return
    const ok = await onSend(trimmed)
    if (ok && text === input) {
      setInput('')
    }
  }

  const unauthNode = unauthenticatedContent?.(close)

  return (
    <TooltipProvider delayDuration={200}>
      {/* 右下角无文字玻璃圆形主按钮（页面零遮挡） */}
      <div className="fixed right-5 bottom-5 z-40">
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              type="button"
              size="icon"
              onClick={() => setOpen((prev) => !prev)}
              aria-label={open ? `收起${launcherLabel}` : `打开${launcherLabel}`}
              className="prism-primary-btn size-13 rounded-full border-0 shadow-lg transition-transform hover:scale-105 active:scale-95"
            >
              {open ? (
                <X className="size-5" />
              ) : (
                <Sparkles className="size-5" />
              )}
            </Button>
          </TooltipTrigger>
          <TooltipContent side="left" className="rounded-full text-xs">
            {open ? '收起对话' : launcherLabel}
          </TooltipContent>
        </Tooltip>
      </div>

      {/* 右下角悬浮圆角玻璃对话窗 */}
      {open && (
        <section
          role="dialog"
          aria-label={title}
          className={cn(
            'glass-panel fixed right-4 bottom-20 left-4 z-50 flex flex-col overflow-hidden rounded-[26px] transition-[width,height] duration-200 ease-out sm:right-5 sm:left-auto',
            expanded
              ? 'h-[min(760px,calc(100vh-6rem))] sm:w-[min(680px,calc(100vw-2.5rem))]'
              : 'h-[min(640px,calc(100vh-6rem))] sm:w-[420px]',
          )}
        >
          {/* 顶栏 */}
          <header className="flex shrink-0 items-center justify-between gap-2 border-b border-border/70 px-4 py-3">
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                <Sparkles className="size-4" />
              </span>
              <div className="min-w-0">
                <h2 className="truncate text-sm font-semibold text-foreground">
                  {title}
                </h2>
                <p className="truncate text-[11px] text-muted-foreground">
                  {subtitle}
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1">
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    onClick={handleToggleLive2d}
                    aria-label={
                      live2dEnabled ? '隐藏 Live2D 形象' : '显示 Live2D 形象'
                    }
                    aria-pressed={live2dEnabled}
                    className={cn(
                      'rounded-full',
                      live2dEnabled
                        ? 'bg-primary/12 text-primary hover:bg-primary/18 hover:text-primary'
                        : 'text-muted-foreground hover:text-foreground',
                    )}
                  >
                    <Smile className="size-4" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent side="bottom" className="text-xs">
                  {live2dEnabled ? '隐藏 Live2D 形象' : '显示 Live2D 形象'}
                </TooltipContent>
              </Tooltip>

              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => setExpanded((prev) => !prev)}
                    aria-label={expanded ? '还原窗口尺寸' : '展开窗口尺寸'}
                    className="hidden rounded-full text-muted-foreground hover:text-foreground sm:inline-flex"
                  >
                    {expanded ? (
                      <Minimize2 className="size-4" />
                    ) : (
                      <Maximize2 className="size-4" />
                    )}
                  </Button>
                </TooltipTrigger>
                <TooltipContent side="bottom" className="text-xs">
                  {expanded ? '还原' : '展开'}
                </TooltipContent>
              </Tooltip>

              {!unauthNode && messages.length > 0 && (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      onClick={onClear}
                      aria-label="清空对话"
                      className="rounded-full text-muted-foreground hover:text-foreground"
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent side="bottom" className="text-xs">
                    清空对话
                  </TooltipContent>
                </Tooltip>
              )}

              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                onClick={close}
                aria-label="关闭对话窗"
                className="rounded-full text-muted-foreground hover:text-foreground"
              >
                <X className="size-4" />
              </Button>
            </div>
          </header>

          {live2dEnabled && live2dError && (
            <div className="flex shrink-0 items-center justify-between gap-2 border-b border-amber-500/20 bg-amber-soft/70 px-4 py-1.5 text-[11px] text-amber-foreground">
              <span className="truncate">{live2dError}</span>
              <button
                type="button"
                onClick={handleToggleLive2d}
                className="shrink-0 font-medium underline underline-offset-2"
              >
                关闭
              </button>
            </div>
          )}

          {/* 主体：紧凑态上下排布，展开宽窗态切换为左侧 Live2D 竖向舞台 + 右侧对话 */}
          <div
            className={cn(
              'flex min-h-0 flex-1',
              useSidebarStage ? 'flex-col sm:flex-row' : 'flex-col',
            )}
          >
            {showLive2d && (
              <Live2dCompanion
                mode={useSidebarStage ? 'sidebar' : 'banner'}
                onError={handleLive2dError}
                onReady={handleLive2dReady}
                className={cn(
                  'shrink-0 border-border/60',
                  useSidebarStage
                    ? 'h-[180px] border-b sm:h-auto sm:w-[230px] sm:border-r sm:border-b-0'
                    : 'h-[180px] w-full border-b',
                )}
              />
            )}

            <div className="flex min-h-0 min-w-0 flex-1 flex-col">
              {unauthNode ? (
                <div className="flex flex-1 flex-col items-center justify-center px-6 py-8 text-center">
                  {unauthNode}
                </div>
              ) : (
                <>
                  {/* 消息区 */}
                  <div className="flex-1 space-y-3.5 overflow-y-auto px-4 py-4">
                    {disabledMessage && (
                      <div className="flex items-start gap-2 rounded-2xl border border-amber-500/25 bg-amber-soft/75 px-3.5 py-2.5 text-xs text-amber-foreground">
                        <AlertCircle className="mt-0.5 size-4 shrink-0 text-amber" />
                        <span>{disabledMessage}</span>
                      </div>
                    )}

                    {messages.length === 0 ? (
                      <div className="flex h-full flex-col items-center justify-center gap-4 px-2 text-center">
                        <div className="flex flex-col items-center gap-2">
                          {!showLive2d && (
                            <span className="flex size-11 items-center justify-center rounded-2xl bg-gradient-to-br from-primary/15 via-prism-cyan/15 to-prism-iris/15 text-primary ring-1 ring-primary/15">
                              <Sparkles className="size-5" />
                            </span>
                          )}
                          <p className="max-w-[260px] text-xs leading-relaxed text-muted-foreground">
                            {subtitle}
                          </p>
                        </div>

                        <div className="flex flex-wrap justify-center gap-2">
                          {quickPrompts.map((prompt) => (
                            <button
                              key={prompt}
                              type="button"
                              disabled={isStreaming}
                              onClick={() => void submit(prompt)}
                              className="rounded-full border border-white/85 bg-white/85 px-3 py-1.5 text-xs font-medium text-foreground shadow-xs transition hover:border-primary/30 hover:bg-white hover:text-primary disabled:opacity-50"
                            >
                              {prompt}
                            </button>
                          ))}
                        </div>
                      </div>
                    ) : (
                      messages.map((msg) => (
                        <div
                          key={msg.id}
                          className={cn(
                            'flex flex-col gap-2',
                            msg.role === 'user' ? 'items-end' : 'items-start',
                          )}
                        >
                          <div
                            className={cn(
                              'max-w-[90%] rounded-2xl px-3.5 py-2.5 shadow-xs',
                              msg.role === 'user'
                                ? 'rounded-br-md bg-primary text-sm whitespace-pre-wrap text-primary-foreground'
                                : msg.isError
                                  ? 'rounded-bl-md border border-destructive/25 bg-destructive/5 text-destructive'
                                  : 'rounded-bl-md border border-white/90 bg-white/90 text-foreground',
                            )}
                          >
                            {msg.role === 'assistant' &&
                              msg.statusText &&
                              !msg.content && (
                                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                                  <Loader2 className="size-3.5 animate-spin text-primary" />
                                  <span>{msg.statusText}</span>
                                </div>
                              )}
                            {msg.content &&
                              (msg.role === 'assistant' ? (
                                <AiMarkdown content={msg.content} />
                              ) : (
                                msg.content
                              ))}
                            {msg.role === 'assistant' &&
                              msg.statusText &&
                              msg.content && (
                                <div className="mt-2 flex items-center gap-1.5 text-xs text-muted-foreground">
                                  <Loader2 className="size-3 animate-spin text-primary" />
                                  <span>{msg.statusText}</span>
                                </div>
                              )}
                          </div>
                          {msg.role === 'assistant' &&
                            renderMessageFooter?.(msg, close)}
                        </div>
                      ))
                    )}
                    <div ref={bottomRef} />
                  </div>

                  {/* 极简输入框 */}
                  <div className="shrink-0 p-3 pt-1">
                    <div className="flex items-end gap-2 rounded-[20px] border border-white/90 bg-white/90 p-1.5 pl-3.5 shadow-sm ring-1 ring-border/50 focus-within:ring-2 focus-within:ring-primary/25">
                      <Textarea
                        value={input}
                        onChange={(e) => setInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (
                            e.key === 'Enter' &&
                            !e.shiftKey &&
                            !e.nativeEvent.isComposing
                          ) {
                            e.preventDefault()
                            void submit()
                          }
                        }}
                        maxLength={AI_RULES.maxMessageChars}
                        rows={1}
                        placeholder={placeholder}
                        className="min-h-9 max-h-28 resize-none border-0 bg-transparent px-0 py-2 text-sm shadow-none focus-visible:ring-0"
                      />
                      {isStreaming ? (
                        <Button
                          type="button"
                          variant="outline"
                          size="icon"
                          onClick={onStop}
                          aria-label="停止生成"
                          className="size-9 shrink-0 rounded-full bg-white"
                        >
                          <Square className="size-3.5 fill-current" />
                        </Button>
                      ) : (
                        <Button
                          type="button"
                          size="icon"
                          disabled={!input.trim()}
                          onClick={() => void submit()}
                          aria-label="发送消息"
                          className="prism-primary-btn size-9 shrink-0 rounded-full border-0"
                        >
                          <Send className="size-4" />
                        </Button>
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </section>
      )}
    </TooltipProvider>
  )
}
