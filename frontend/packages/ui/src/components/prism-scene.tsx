import { useId } from 'react'
import { cn } from '@campus-mall/shared'

export interface PrismSceneProps {
  className?: string
  variant?: 'stage' | 'compact'
  code?: string
}

/**
 * 纯代码光学棱镜几何主视觉
 * 直接绑定晴空棱镜色板，零外部位图依赖，自动适配高分屏
 */
export function PrismScene({
  className,
  variant = 'stage',
  code = 'CM-01 // PRISM',
}: PrismSceneProps) {
  const uid = useId().replace(/:/g, '')
  const haloId = `scene-halo-${uid}`
  const beamId = `scene-beam-${uid}`
  const faceAId = `scene-face-a-${uid}`
  const faceBId = `scene-face-b-${uid}`
  const faceCId = `scene-face-c-${uid}`

  const isCompact = variant === 'compact'

  return (
    <div
      className={cn(
        'relative overflow-hidden select-none',
        isCompact ? 'h-full w-full' : 'h-full min-h-[260px] w-full',
        className,
      )}
      aria-hidden="true"
    >
      {/* 柔和景深光斑 */}
      <div
        className="pointer-events-none absolute -top-16 -right-12 h-64 w-64 rounded-full blur-3xl"
        style={{
          background:
            'radial-gradient(circle, rgba(14,165,233,0.30) 0%, rgba(59,130,246,0.10) 58%, transparent 78%)',
        }}
      />
      <div
        className="pointer-events-none absolute -bottom-16 -left-10 h-60 w-60 rounded-full blur-3xl"
        style={{
          background:
            'radial-gradient(circle, rgba(99,102,241,0.22) 0%, rgba(245,158,11,0.12) 55%, transparent 78%)',
        }}
      />

      <svg
        viewBox="0 0 420 420"
        fill="none"
        className="absolute inset-0 h-full w-full object-cover"
      >
        <defs>
          <radialGradient id={haloId} cx="50%" cy="48%" r="48%">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.88" />
            <stop offset="52%" stopColor="#dbeafe" stopOpacity="0.34" />
            <stop offset="100%" stopColor="#dbeafe" stopOpacity="0" />
          </radialGradient>
          <linearGradient id={beamId} x1="40" y1="60" x2="390" y2="350" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0" />
            <stop offset="48%" stopColor="#38bdf8" stopOpacity="0.32" />
            <stop offset="100%" stopColor="#6366f1" stopOpacity="0" />
          </linearGradient>
          <linearGradient id={faceAId} x1="120" y1="90" x2="210" y2="310" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.92" />
            <stop offset="52%" stopColor="#dbeafe" stopOpacity="0.64" />
            <stop offset="100%" stopColor="#60a5fa" stopOpacity="0.46" />
          </linearGradient>
          <linearGradient id={faceBId} x1="210" y1="88" x2="308" y2="300" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#bae6fd" stopOpacity="0.82" />
            <stop offset="60%" stopColor="#38bdf8" stopOpacity="0.38" />
            <stop offset="100%" stopColor="#6366f1" stopOpacity="0.36" />
          </linearGradient>
          <linearGradient id={faceCId} x1="130" y1="250" x2="290" y2="310" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#93c5fd" stopOpacity="0.52" />
            <stop offset="100%" stopColor="#fef3c7" stopOpacity="0.48" />
          </linearGradient>
        </defs>

        {/* 背景同心光学光环与刻度 */}
        <circle cx="210" cy="210" r="176" fill={`url(#${haloId})`} />
        <circle
          cx="210"
          cy="210"
          r="156"
          stroke="#1d4ed8"
          strokeOpacity="0.10"
          strokeDasharray="3 9"
        />
        <circle
          cx="210"
          cy="210"
          r="122"
          stroke="#0ea5e9"
          strokeOpacity="0.18"
          strokeWidth="1"
        />
        <circle
          cx="210"
          cy="210"
          r="84"
          stroke="#ffffff"
          strokeOpacity="0.72"
          strokeWidth="1.2"
        />

        {/* 斜向折射光束 */}
        <polygon points="0,128 420,248 420,298 0,180" fill={`url(#${beamId})`} />

        {/* 精密十字准星线 */}
        <line x1="26" y1="210" x2="64" y2="210" stroke="#1e3a8a" strokeOpacity="0.18" />
        <line x1="356" y1="210" x2="394" y2="210" stroke="#1e3a8a" strokeOpacity="0.18" />
        <line x1="210" y1="28" x2="210" y2="58" stroke="#1e3a8a" strokeOpacity="0.18" />
        <line x1="210" y1="362" x2="210" y2="392" stroke="#1e3a8a" strokeOpacity="0.18" />

        {/* 主悬浮棱镜晶体 */}
        <g className="prism-float">
          <polygon
            points="210,82 118,248 210,296"
            fill={`url(#${faceAId})`}
            stroke="white"
            strokeOpacity="0.9"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <polygon
            points="210,82 302,248 210,296"
            fill={`url(#${faceBId})`}
            stroke="white"
            strokeOpacity="0.78"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <polygon
            points="118,248 210,214 302,248 210,296"
            fill={`url(#${faceCId})`}
            stroke="white"
            strokeOpacity="0.72"
            strokeWidth="1"
            strokeLinejoin="round"
          />
          {/* 棱镜核心琥珀能量晶核 */}
          <polygon
            points="210,168 232,208 210,236 188,208"
            fill="#f59e0b"
            fillOpacity="0.78"
          />
          <polygon
            points="210,168 232,208 210,208"
            fill="#fef3c7"
            fillOpacity="0.92"
          />
          <line
            x1="210"
            y1="82"
            x2="210"
            y2="296"
            stroke="white"
            strokeOpacity="0.9"
            strokeWidth="1.3"
          />
        </g>

        {/* 次级悬浮碎晶 */}
        <g className="prism-float-delayed">
          <polygon
            points="318,118 338,144 318,162 298,144"
            fill="white"
            fillOpacity="0.72"
            stroke="#38bdf8"
            strokeOpacity="0.45"
            strokeWidth="1"
          />
          <circle cx="102" cy="146" r="14" fill="white" fillOpacity="0.58" stroke="#6366f1" strokeOpacity="0.28" />
          <circle cx="102" cy="146" r="4" fill="#3b82f6" fillOpacity="0.75" />
          <circle cx="322" cy="296" r="5.5" fill="#f59e0b" fillOpacity="0.72" />
        </g>

        {/* 底部微型角标刻度 */}
        {!isCompact && (
          <g>
            <circle cx="48" cy="368" r="2.5" fill="#2563eb" fillOpacity="0.65" />
            <text
              x="58"
              y="372"
              fill="#334a73"
              fillOpacity="0.62"
              fontSize="10"
              letterSpacing="0.16em"
              fontFamily="JetBrains Mono, monospace"
            >
              {code}
            </text>
          </g>
        )}
      </svg>
    </div>
  )
}
