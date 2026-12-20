import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { cn } from '@campus-mall/shared'

export interface AiMarkdownProps {
  content: string
  className?: string
}

/**
 * 共享 AI 回复 Markdown 渲染器（基于 @tailwindcss/typography 与 remark-gfm）
 */
export function AiMarkdown({ content, className }: AiMarkdownProps) {
  return (
    <div
      className={cn(
        'prose prose-sm prose-slate max-w-none break-words prose-headings:my-2 prose-p:my-1.5 prose-ul:my-1.5 prose-ol:my-1.5 prose-li:my-0.5 prose-pre:rounded-xl prose-pre:bg-slate-900 prose-a:text-primary prose-table:my-0 prose-th:bg-slate-100/80 prose-th:px-2.5 prose-th:py-1.5 prose-td:px-2.5 prose-td:py-1.5',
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
            <div className="my-2 overflow-x-auto rounded-lg border border-border/70 bg-white/80">
              <table>{children}</table>
            </div>
          ),
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  )
}
