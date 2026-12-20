import { useId } from 'react'
import { cn } from '@campus-mall/shared'

export interface PrismSceneProps {
  className?: string
  variant?: 'stage' | 'compact'
}

/**
 * 纯代码光学棱镜几何主视觉
 * 直接绑定晴空棱镜色板，无外框裁切与硬编码文字，适配任意容器比例
 */
export function PrismScene({
  className,
  variant = 'stage',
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
        'relative select-none',
        isCompact ? 'h-full w-full' : 'h-full min-h-[260px] w-full',
        className,
      )}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 420 420"
        fill="none"
        className="h-full w-full overflow-visible"
      >
        <defs>
          <radialGradient id={haloId} cx="50%" cy="50%" r="44%">
            <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.22" />
            <stop offset="48%" stopColor="#60a5fa" stopOpacity="0.10" />
            <stop offset="78%" stopColor="#6366f1" stopOpacity="0.04" />
            <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
          </radialGradient>
          <linearGradient
            id={beamId}
            x1="50"
            y1="110"
            x2="370"
            y2="300"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#38bdf8" stopOpacity="0" />
            <stop offset="46%" stopColor="#38bdf8" stopOpacity="0.26" />
            <stop offset="100%" stopColor="#6366f1" stopOpacity="0" />
          </linearGradient>
          <linearGradient
            id={faceAId}
            x1="120"
            y1="90"
            x2="210"
            y2="310"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.96" />
            <stop offset="52%" stopColor="#dbeafe" stopOpacity="0.72" />
            <stop offset="100%" stopColor="#60a5fa" stopOpacity="0.48" />
          </linearGradient>
          <linearGradient
            id={faceBId}
            x1="210"
            y1="88"
            x2="308"
            y2="300"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#bae6fd" stopOpacity="0.86" />
            <stop offset="58%" stopColor="#38bdf8" stopOpacity="0.44" />
            <stop offset="100%" stopColor="#6366f1" stopOpacity="0.34" />
          </linearGradient>
          <linearGradient
            id={faceCId}
            x1="130"
            y1="250"
            x2="290"
            y2="310"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#93c5fd" stopOpacity="0.54" />
            <stop offset="100%" stopColor="#fef3c7" stopOpacity="0.52" />
          </linearGradient>
        </defs>

        {/* 自然衰减的同心光学光晕（边界透明，无矩形接缝） */}
        <circle cx="210" cy="210" r="196" fill={`url(#${haloId})`} />
        <circle
          cx="210"
          cy="210"
          r="152"
          stroke="#1d4ed8"
          strokeOpacity="0.11"
          strokeDasharray="3 9"
        />
        <circle
          cx="210"
          cy="210"
          r="118"
          stroke="#0ea5e9"
          strokeOpacity="0.20"
          strokeWidth="1"
        />
        <circle
          cx="210"
          cy="210"
          r="82"
          stroke="#ffffff"
          strokeOpacity="0.78"
          strokeWidth="1.2"
        />

        {/* 斜向柔和折射光束 */}
        <polygon points="28,136 392,240 392,286 28,182" fill={`url(#${beamId})`} />

        {/* 精密十字准星刻度 */}
        <line x1="34" y1="210" x2="68" y2="210" stroke="#1e3a8a" strokeOpacity="0.18" />
        <line x1="352" y1="210" x2="386" y2="210" stroke="#1e3a8a" strokeOpacity="0.18" />
        <line x1="210" y1="34" x2="210" y2="62" stroke="#1e3a8a" strokeOpacity="0.18" />
        <line x1="210" y1="358" x2="210" y2="386" stroke="#1e3a8a" strokeOpacity="0.18" />

        {/* 主悬浮棱镜晶体 */}
        <g className="prism-float">
          <polygon
            points="210,82 118,248 210,296"
            fill={`url(#${faceAId})`}
            stroke="white"
            strokeOpacity="0.92"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <polygon
            points="210,82 302,248 210,296"
            fill={`url(#${faceBId})`}
            stroke="white"
            strokeOpacity="0.80"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <polygon
            points="118,248 210,214 302,248 210,296"
            fill={`url(#${faceCId})`}
            stroke="white"
            strokeOpacity="0.74"
            strokeWidth="1"
            strokeLinejoin="round"
          />
          {/* 棱镜核心琥珀晶核 */}
          <polygon
            points="210,168 232,208 210,236 188,208"
            fill="#f59e0b"
            fillOpacity="0.82"
          />
          <polygon
            points="210,168 232,208 210,208"
            fill="#fef3c7"
            fillOpacity="0.95"
          />
          <line
            x1="210"
            y1="82"
            x2="210"
            y2="296"
            stroke="white"
            strokeOpacity="0.92"
            strokeWidth="1.3"
          />
        </g>

        {/* 次级悬浮碎晶 */}
        <g className="prism-float-delayed">
          <polygon
            points="316,120 336,144 316,162 296,144"
            fill="white"
            fillOpacity="0.78"
            stroke="#38bdf8"
            strokeOpacity="0.48"
            strokeWidth="1"
          />
          <circle
            cx="104"
            cy="148"
            r="14"
            fill="white"
            fillOpacity="0.62"
            stroke="#6366f1"
            strokeOpacity="0.30"
          />
          <circle cx="104" cy="148" r="4" fill="#3b82f6" fillOpacity="0.80" />
          <circle cx="320" cy="294" r="5.5" fill="#f59e0b" fillOpacity="0.78" />
        </g>
      </svg>
    </div>
  )
}
