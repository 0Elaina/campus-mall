import { AiChatSheet } from '@campus-mall/ui/components/ai-chat-sheet'
import { useAiChat } from '@campus-mall/ui/lib/use-ai-chat'
import { aiApi, useAuthStore } from '@/lib/runtime'

const ADMIN_QUICK_PROMPTS = [
  '汇总今日经营概览',
  '分析近 7 天成交趋势',
  '近 30 天热销商品排行',
  '库存低于 10 的商品',
  '待处理订单与店铺状态',
] as const

export function AiAssistantWidget() {
  const accountId = useAuthStore((state) => state.session?.account.id ?? null)

  const chat = useAiChat({
    accountId,
    streamFn: aiApi.streamAdminChat,
  })

  return (
    <AiChatSheet
      launcherLabel="经营助手"
      live2dStorageKey="campus-mall:admin:live2d-enabled"
      title="AI 经营助手"
      subtitle="只读查询经营概览、趋势、热销与低库存"
      quickPrompts={ADMIN_QUICK_PROMPTS}
      messages={chat.messages}
      isStreaming={chat.isStreaming}
      disabledMessage={chat.disabledMessage}
      onSend={chat.sendMessage}
      onStop={chat.stopStreaming}
      onClear={chat.clearMessages}
    />
  )
}
