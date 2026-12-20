import { AiChatSheet } from '@campus-mall/ui/components/ai-chat-sheet'
import { Button } from '@campus-mall/ui/components/button'
import { useAiChat } from '@campus-mall/ui/lib/use-ai-chat'
import { LogIn, Sparkles } from 'lucide-react'
import { Link, useLocation } from 'react-router'
import { RecommendedProductCards } from '@/features/ai/components/RecommendedProductCards'
import { aiApi, useAuthStore } from '@/lib/runtime'

const CUSTOMER_QUICK_PROMPTS = [
  '推荐 10 元以内的饮料',
  '有没有适合夜宵的零食',
  '店铺营业时间和自提点',
  '查我的订单和钱包余额',
] as const

export function AiAssistantWidget() {
  const location = useLocation()
  const accountId = useAuthStore((state) => state.session?.account.id ?? null)

  const chat = useAiChat({
    accountId,
    streamFn: aiApi.streamCustomerChat,
  })

  const redirectPath = `${location.pathname}${location.search}`

  return (
    <AiChatSheet
      launcherLabel="AI 导购"
      live2dStorageKey="campus-mall:web:live2d-enabled"
      title="AI 智能导购"
      subtitle="实时查询商品、公告、订单与钱包"
      quickPrompts={CUSTOMER_QUICK_PROMPTS}
      messages={chat.messages}
      isStreaming={chat.isStreaming}
      disabledMessage={chat.disabledMessage}
      onSend={chat.sendMessage}
      onStop={chat.stopStreaming}
      onClear={chat.clearMessages}
      unauthenticatedContent={(close) =>
        accountId ? undefined : (
          <div className="flex max-w-[260px] flex-col items-center gap-3">
            <span className="flex size-12 items-center justify-center rounded-2xl bg-gradient-to-br from-primary/15 via-prism-cyan/15 to-prism-iris/15 text-primary ring-1 ring-primary/15">
              <Sparkles className="size-6" />
            </span>
            <div className="space-y-1">
              <p className="text-sm font-semibold text-foreground">
                登录后体验 AI 导购
              </p>
              <p className="text-xs leading-relaxed text-muted-foreground">
                支持按预算找商品、查询自提点及本人订单与余额
              </p>
            </div>
            <Button
              asChild
              onClick={close}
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
      renderMessageFooter={(msg, close) =>
        msg.recommendedProducts && msg.recommendedProducts.length > 0 ? (
          <RecommendedProductCards
            products={msg.recommendedProducts}
            onNavigate={close}
          />
        ) : null
      }
    />
  )
}
