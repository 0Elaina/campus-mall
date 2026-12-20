import { useCallback, useState } from 'react'
import { AiChatSheet } from '@campus-mall/ui/components/ai-chat-sheet'
import { Button } from '@campus-mall/ui/components/button'
import { Label } from '@campus-mall/ui/components/label'
import { Switch } from '@campus-mall/ui/components/switch'
import { useAiChat } from '@campus-mall/ui/lib/use-ai-chat'
import { LogIn, Sparkles } from 'lucide-react'
import { Link, useLocation } from 'react-router'
import { Live2dCompanion } from '@/features/ai/components/Live2dCompanion'
import { RecommendedProductCards } from '@/features/ai/components/RecommendedProductCards'
import { aiApi, useAuthStore } from '@/lib/runtime'

const LIVE2D_STORAGE_KEY = 'campus-mall:web:live2d-enabled'

function readLive2dPreference(): boolean {
  try {
    return window.localStorage.getItem(LIVE2D_STORAGE_KEY) === '1'
  } catch {
    return false
  }
}

const CUSTOMER_QUICK_PROMPTS = [
  '推荐 10 元以内的解渴饮料',
  '有没有适合夜宵的零食',
  '店铺现在营业吗，自提点在哪',
  '查一下我最近的订单和钱包余额',
] as const

export function AiAssistantWidget() {
  const [open, setOpen] = useState(false)
  const [live2dEnabled, setLive2dEnabled] = useState<boolean>(readLive2dPreference)
  const [live2dError, setLive2dError] = useState<string | null>(null)
  const location = useLocation()
  const accountId = useAuthStore((state) => state.session?.account.id ?? null)

  const chat = useAiChat({
    accountId,
    streamFn: aiApi.streamCustomerChat,
  })

  const handleToggleLive2d = (checked: boolean) => {
    setLive2dEnabled(checked)
    setLive2dError(null)
    try {
      window.localStorage.setItem(LIVE2D_STORAGE_KEY, checked ? '1' : '0')
    } catch {
      // 忽略本地存储禁用场景
    }
  }

  const handleLive2dError = useCallback((message: string) => {
    setLive2dError(message)
  }, [])

  const handleLive2dReady = useCallback(() => {
    setLive2dError(null)
  }, [])

  const redirectPath = `${location.pathname}${location.search}`

  return (
    <>
      {live2dEnabled && !live2dError && (
        <Live2dCompanion
          onOpenChat={() => setOpen(true)}
          onError={handleLive2dError}
          onReady={handleLive2dReady}
        />
      )}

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
        headerExtra={
          <div className="space-y-1.5 rounded-xl bg-white/65 px-3 py-2">
            <div className="flex items-center justify-between gap-2">
              <Label
                htmlFor="live2d-toggle"
                className="cursor-pointer text-xs font-medium text-foreground"
              >
                Live2D 看板娘（桌面端预览）
              </Label>
              <Switch
                id="live2d-toggle"
                checked={live2dEnabled}
                onCheckedChange={handleToggleLive2d}
              />
            </div>
            {live2dEnabled && live2dError && (
              <p className="text-[11px] leading-snug text-amber-foreground">
                {live2dError}
              </p>
            )}
          </div>
        }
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
