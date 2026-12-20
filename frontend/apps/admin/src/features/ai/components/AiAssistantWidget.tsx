import { useState } from 'react'
import { AiChatSheet } from '@campus-mall/ui/components/ai-chat-sheet'
import { Button } from '@campus-mall/ui/components/button'
import { useAiChat } from '@campus-mall/ui/lib/use-ai-chat'
import { Sparkles } from 'lucide-react'
import { aiApi, useAuthStore } from '@/lib/runtime'

const ADMIN_QUICK_PROMPTS = [
  '汇总今天的经营概览',
  '分析近 7 天的成交趋势',
  '近 30 天销量最高的商品有哪些',
  '检查库存低于 10 的低库存商品',
  '查一下当前待处理订单和店铺状态',
] as const

export function AiAssistantWidget() {
  const [open, setOpen] = useState(false)
  const accountId = useAuthStore((state) => state.session?.account.id ?? null)

  const chat = useAiChat({
    accountId,
    streamFn: aiApi.streamAdminChat,
  })

  return (
    <>
      <Button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="打开经营 AI 助手"
        className="prism-primary-btn prism-glint fixed right-5 bottom-5 z-40 h-12 gap-2 rounded-full border-0 px-4 shadow-lg sm:right-6 sm:bottom-6"
      >
        <Sparkles className="size-4" />
        <span className="text-sm font-medium">经营助手</span>
      </Button>

      <AiChatSheet
        open={open}
        onOpenChange={setOpen}
        title="AI 经营问答助手"
        description="只读查询统计概览、趋势、热销、低库存与订单"
        quickPrompts={ADMIN_QUICK_PROMPTS}
        messages={chat.messages}
        isStreaming={chat.isStreaming}
        disabledMessage={chat.disabledMessage}
        onSend={chat.sendMessage}
        onStop={chat.stopStreaming}
        onClear={chat.clearMessages}
      />
    </>
  )
}
