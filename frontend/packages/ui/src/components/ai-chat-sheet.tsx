import { useEffect, useRef, useState, type ReactNode } from 'react'
import { AI_RULES, cn } from '@campus-mall/shared'
import {
  AlertCircle,
  Loader2,
  Send,
  Sparkles,
  Square,
  Trash2,
} from 'lucide-react'
import type { AiUiMessage } from '../lib/use-ai-chat'
import { AiMarkdown } from './ai-markdown'
import { Button } from './button'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from './sheet'
import { Textarea } from './textarea'

export interface AiChatSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description: string
  placeholder?: string
  quickPrompts: readonly string[]
  messages: AiUiMessage[]
  isStreaming: boolean
  disabledMessage: string | null
  onSend: (text: string) => Promise<boolean>
  onStop: () => void
  onClear: () => void
  headerExtra?: ReactNode
  unauthenticatedContent?: ReactNode
  renderMessageFooter?: (message: AiUiMessage) => ReactNode
}

/**
 * 双端复用的晴空棱镜风格 AI 对话抽屉
 */
export function AiChatSheet({
  open,
  onOpenChange,
  title,
  description,
  placeholder = '输入问题，Enter 发送，Shift+Enter 换行',
  quickPrompts,
  messages,
  isStreaming,
  disabledMessage,
  onSend,
  onStop,
  onClear,
  headerExtra,
  unauthenticatedContent,
  renderMessageFooter,
}: AiChatSheetProps) {
  const [input, setInput] = useState('')
  const bottomRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (!open) return
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [open, messages])

  const submit = async (text = input) => {
    const trimmed = text.trim()
    if (!trimmed || isStreaming) return
    const ok = await onSend(trimmed)
    if (ok && text === input) {
      setInput('')
    }
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        className="glass-panel flex w-full flex-col gap-0 overflow-hidden p-0 sm:max-w-lg"
      >
        <SheetHeader className="shrink-0 space-y-2 border-b border-border/70 px-6 py-4 pr-12">
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                <Sparkles className="size-4" />
              </span>
              <div className="min-w-0">
                <SheetTitle className="truncate text-base font-semibold">
                  {title}
                </SheetTitle>
                <SheetDescription className="truncate text-xs">
                  {description}
                </SheetDescription>
              </div>
            </div>
            {!unauthenticatedContent && messages.length > 0 && (
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                onClick={onClear}
                title="清空对话"
                aria-label="清空对话"
                className="shrink-0 rounded-full text-muted-foreground hover:text-foreground"
              >
                <Trash2 className="size-4" />
              </Button>
            )}
          </div>
          {headerExtra}
        </SheetHeader>

        {unauthenticatedContent ? (
          <div className="flex flex-1 flex-col items-center justify-center px-6 py-10 text-center">
            {unauthenticatedContent}
          </div>
        ) : (
          <>
            <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
              {disabledMessage && (
                <div className="flex items-start gap-2.5 rounded-2xl border border-amber-500/25 bg-amber-soft/75 px-4 py-3 text-xs text-amber-foreground">
                  <AlertCircle className="mt-0.5 size-4 shrink-0 text-amber" />
                  <div className="space-y-0.5">
                    <p className="font-medium">AI 助手暂未启用</p>
                    <p className="opacity-90">{disabledMessage}</p>
                  </div>
                </div>
              )}

              {messages.length === 0 ? (
                <div className="flex flex-col gap-4 pt-6">
                  <div className="rounded-2xl border border-white/80 bg-white/70 p-4 text-sm text-muted-foreground shadow-xs">
                    <p className="font-medium text-foreground">你可以直接问我：</p>
                    <p className="mt-1 text-xs">
                      所有商品、订单、钱包与经营数据均实时查询自系统，不会代你执行写操作
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {quickPrompts.map((prompt) => (
                      <button
                        key={prompt}
                        type="button"
                        disabled={isStreaming}
                        onClick={() => void submit(prompt)}
                        className="rounded-full border border-white/85 bg-white/80 px-3.5 py-2 text-left text-xs font-medium text-foreground shadow-xs transition hover:border-primary/30 hover:bg-white hover:text-primary disabled:opacity-50"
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
                        'max-w-[92%] rounded-2xl px-4 py-2.5 shadow-xs',
                        msg.role === 'user'
                          ? 'bg-primary text-sm whitespace-pre-wrap text-primary-foreground'
                          : msg.isError
                            ? 'border border-destructive/25 bg-destructive/5 text-destructive'
                            : 'border border-white/85 bg-white/85 text-foreground',
                      )}
                    >
                      {msg.role === 'assistant' && msg.statusText && !msg.content && (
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
                      {msg.role === 'assistant' && msg.statusText && msg.content && (
                        <div className="mt-2 flex items-center gap-1.5 text-xs text-muted-foreground">
                          <Loader2 className="size-3 animate-spin text-primary" />
                          <span>{msg.statusText}</span>
                        </div>
                      )}
                    </div>
                    {msg.role === 'assistant' && renderMessageFooter?.(msg)}
                  </div>
                ))
              )}
              <div ref={bottomRef} />
            </div>

            <div className="shrink-0 border-t border-border/70 bg-white/75 px-4 py-3 backdrop-blur-md">
              <div className="flex items-end gap-2">
                <Textarea
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                      e.preventDefault()
                      void submit()
                    }
                  }}
                  maxLength={AI_RULES.maxMessageChars}
                  rows={2}
                  placeholder={placeholder}
                  className="min-h-11 max-h-32 resize-none rounded-2xl border-white/85 bg-white/90 text-sm shadow-xs"
                />
                {isStreaming ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    onClick={onStop}
                    aria-label="停止生成"
                    className="size-10 shrink-0 rounded-full bg-white"
                  >
                    <Square className="size-4 fill-current" />
                  </Button>
                ) : (
                  <Button
                    type="button"
                    size="icon"
                    disabled={!input.trim()}
                    onClick={() => void submit()}
                    aria-label="发送消息"
                    className="prism-primary-btn size-10 shrink-0 rounded-full border-0"
                  >
                    <Send className="size-4" />
                  </Button>
                )}
              </div>
              <div className="mt-1.5 flex items-center justify-between px-1 text-[11px] text-muted-foreground">
                <span>AI 回答仅供参考，金额与库存以实时数据为准</span>
                <span className="font-mono-num">
                  {input.length}/{AI_RULES.maxMessageChars}
                </span>
              </div>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  )
}
