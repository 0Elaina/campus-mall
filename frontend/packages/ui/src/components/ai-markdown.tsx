import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { cn } from '@campus-mall/shared'

export interface AiMarkdownProps {
  content: string
  className?: string
}

/**
 * 共享 AI 回复 Markdown 渲染器（支持标题层级、GFM 表格横向滚动与安全外链）
 */
export function AiMarkdown({ content, className }: AiMarkdownProps) {
  return (
    <div
      className={cn(
        'space-y-2.5 text-sm leading-relaxed break-words [&_a]:text-primary [&_a]:underline [&_blockquote]:border-l-2 [&_blockquote]:border-primary/40 [&_blockquote]:pl-3 [&_blockquote]:text-muted-foreground [&_code]:rounded [&_code]:bg-slate-900/5 [&_code]:px-1 [&_code]:py-0.5 [&_code]:font-mono [&_code]:text-xs [&_h1]:mt-3 [&_h1]:mb-1.5 [&_h1]:text-base [&_h1]:font-semibold [&_h1:first-child]:mt-0 [&_h2]:mt-3 [&_h2]:mb-1.5 [&_h2]:text-[15px] [&_h2]:font-semibold [&_h2:first-child]:mt-0 [&_h3]:mt-2.5 [&_h3]:mb-1 [&_h3]:text-sm [&_h3]:font-semibold [&_h3:first-child]:mt-0 [&_h4]:mt-2 [&_h4]:mb-1 [&_h4]:text-sm [&_h4]:font-medium [&_hr]:my-3 [&_hr]:border-border/70 [&_li]:ml-4 [&_ol]:list-decimal [&_ol]:space-y-1 [&_p]:whitespace-pre-wrap [&_pre]:overflow-x-auto [&_pre]:rounded-xl [&_pre]:bg-slate-900 [&_pre]:p-3 [&_pre]:text-xs [&_pre]:text-slate-100 [&_pre_code]:bg-transparent [&_pre_code]:p-0 [&_strong]:font-semibold [&_ul]:list-disc [&_ul]:space-y-1',
        className,
      )}
    >
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          a: ({ href, children }) => (
            <a href={href} target="_blank" rel="noopener noreferrer">
              {children}
            </a>
          ),
          table: ({ children }) => (
            <div className="my-2 overflow-x-auto rounded-xl border border-border/70 bg-white/70">
              <table className="w-full border-collapse text-xs [&_tbody_tr:last-child_td]:border-b-0 [&_td]:border-b [&_td]:border-r [&_td]:border-border/60 [&_td]:px-2.5 [&_td]:py-1.5 [&_td:last-child]:border-r-0 [&_th]:border-b [&_th]:border-r [&_th]:border-border/70 [&_th]:bg-slate-100/80 [&_th]:px-2.5 [&_th]:py-1.5 [&_th]:text-left [&_th]:font-semibold [&_th:last-child]:border-r-0">
                {children}
              </table>
            </div>
          ),
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  )
}
