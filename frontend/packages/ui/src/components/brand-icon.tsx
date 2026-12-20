import { useId } from 'react'
import { cn } from '@campus-mall/shared'

export interface BrandIconProps {
  className?: string
  variant?: 'web' | 'admin'
}

/**
 * Campus Mall 光学棱镜徽章
 * web 为晴空高亮玻璃版，admin 为深海曜石框体版以区分双端标签页
 */
export function BrandIcon({ className, variant = 'web' }: BrandIconProps) {
  const uid = useId().replace(/:/g, '')
  const frameId = `prism-frame-${uid}`
  const facetLeftId = `prism-left-${uid}`
  const facetRightId = `prism-right-${uid}`
  const sheenId = `prism-sheen-${uid}`

  const isAdmin = variant === 'admin'

  return (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      aria-hidden="true"
      className={cn('size-8 shrink-0', className)}
    >
      <defs>
        <linearGradient
          id={frameId}
          x1="4"
          y1="2"
          x2="36"
          y2="38"
          gradientUnits="userSpaceOnUse"
        >
          {isAdmin ? (
            <>
              <stop offset="0%" stopColor="#1e2f52" />
              <stop offset="55%" stopColor="#121e36" />
              <stop offset="100%" stopColor="#0f172a" />
            </>
          ) : (
            <>
              <stop offset="0%" stopColor="#2563eb" />
              <stop offset="55%" stopColor="#0ea5e9" />
              <stop offset="100%" stopColor="#6366f1" />
            </>
          )}
        </linearGradient>

        <linearGradient
          id={facetLeftId}
          x1="12"
          y1="10"
          x2="20"
          y2="30"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.96" />
          <stop offset="100%" stopColor={isAdmin ? '#38bdf8' : '#bfdbfe'} stopOpacity="0.88" />
        </linearGradient>

        <linearGradient
          id={facetRightId}
          x1="20"
          y1="10"
          x2="30"
          y2="29"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor={isAdmin ? '#60a5fa' : '#e0f2fe'} stopOpacity="0.95" />
          <stop offset="100%" stopColor={isAdmin ? '#818cf8' : '#7dd3fc'} stopOpacity="0.62" />
        </linearGradient>

        <linearGradient
          id={sheenId}
          x1="6"
          y1="4"
          x2="34"
          y2="20"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* 圆角方框底座 */}
      <rect width="40" height="40" rx="11" fill={`url(#${frameId})`} />
      <rect
        x="0.75"
        y="0.75"
        width="38.5"
        height="38.5"
        rx="10.25"
        stroke="white"
        strokeOpacity={isAdmin ? '0.2' : '0.32'}
        strokeWidth="1.5"
      />
      {/* 顶部斜向玻璃高光 */}
      <path
        d="M11 1H29C34.5 1 39 5.5 39 11V14C29 19 14 21 1 17V11C1 5.5 5.5 1 11 1Z"
        fill={`url(#${sheenId})`}
      />

      {/* 折叠光学棱镜主形 */}
      <polygon
        points="20,8 10.5,24.5 20,30.5"
        fill={`url(#${facetLeftId})`}
      />
      <polygon
        points="20,8 29.5,24.5 20,30.5"
        fill={`url(#${facetRightId})`}
      />
      <polyline
        points="10.5,24.5 20,21.5 29.5,24.5"
        stroke="white"
        strokeOpacity="0.85"
        strokeWidth="1.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* 折射核心菱形（琥珀光学亮点） */}
      <polygon points="20,17.2 22.4,21.4 20,24.2 17.6,21.4" fill="#fbbf24" />
      <polygon points="20,17.2 22.4,21.4 20,21.4" fill="#fef3c7" fillOpacity="0.9" />
    </svg>
  )
}
