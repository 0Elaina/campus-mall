import { useState, type ReactNode } from 'react'
import { AiChatSheet } from '@campus-mall/ui/components/ai-chat-sheet'
import { Button } from '@campus-mall/ui/components/button'
import { useAiChat } from '@campus-mall/ui/lib/use-ai-chat'
import { LogIn, Sparkles } from 'lucide-react'
import { Link, useLocation } from 'react-router'
import { RecommendedProductCards } from '@/features/ai/components/RecommendedProductCards'
import { aiApi, useAuthStore } from '@/lib/runtime'

const CUSTOMER_QUICK_PROMPTS = [
  '推荐 10 元以内的解渴饮料',
  '有没有适合夜宵的零食',
  '店铺现在营业吗，自提点在哪',
  '查一下我最近的订单和钱包余额',
] as const

export interface AiAssistantWidgetProps {
  headerExtra?: ReactNode
}

export function AiAssistantWidget({ headerExtra }: AiAssistantWidgetProps) {
  const [open, setOpen] = useState(false)
  const location = useLocation()
  const accountId = useAuthStore((state) => state.session?.account.id ?? null)

  const chat = useAiChat({
    accountId,
    streamFn: aiApi.streamCustomerChat,
  })

  const redirectPath = `${location.pathname}${location.search}`

  return (
    <>
      <Button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="打开 AI 导购助手"
        className="prism-primary-btn prism-glint fixed right-5 bottom-5 z-40 h-12 gap-2 rounded-full border-0 px-4 shadow-lg sm:right-6 sm:bottom-6"
      >
        <Sparkles className="size-4" />
        <span className="text-sm font-medium">AI 导购</span>
      </Button>

      <AiChatSheet
        open={open}
        onOpenChange={setOpen}
        title="AI 智能导购"
        description="实时查商品、店铺公告、本人订单与钱包"
        quickPrompts={CUSTOMER_QUICK_PROMPTS}
        messages={chat.messages}
        isStreaming={chat.isStreaming}
        disabledMessage={chat.disabledMessage}
        onSend={chat.sendMessage}
        onStop={chat.stopStreaming}
        onClear={chat.clearMessages}
        headerExtra={headerExtra}
        unauthenticatedContent={
          accountId ? undefined : (
            <div className="flex max-w-xs flex-col items-center gap-3">
              <span className="flex size-12 items-center justify-center rounded-full bg-primary/10 text-primary">
                <Sparkles className="size-6" />
              </span>
              <div className="space-y-1">
                <p className="text-base font-semibold text-foreground">
                  登录后体验 AI 导购
                </p>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  支持按预算推荐在售商品、查询店铺自提点及本人订单与余额
                </p>
              </div>
              <Button
                asChild
                onClick={() => setOpen(false)}
                className="prism-primary-btn mt-1 rounded-full border-0 px-6"
              >
                <Link to={`/login?redirect=${encodeURIComponent(redirectPath)}`}>
                  <LogIn className="size-4" />
                  立即登录
                </Link>
              </Button>
            </div>
          )
        }
        renderMessageFooter={(msg) =>
          msg.recommendedProducts && msg.recommendedProducts.length > 0 ? (
            <RecommendedProductCards
              products={msg.recommendedProducts}
              onNavigate={() => setOpen(false)}
            />
          ) : null
        }
      />
    </>
  )
}
