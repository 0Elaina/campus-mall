import { useId } from 'react'
import { cn } from '@campus-mall/shared'

type BrandIconVariant = 'store' | 'admin'

interface BrandIconProps {
  variant?: BrandIconVariant
  className?: string
}

/** Campus Mall 定制几何折面品牌图标（支持商城与后台双变体）。 */
export function BrandIcon({ variant = 'store', className }: BrandIconProps) {
  const uid = useId().replace(/:/g, '')
  const bgId = `cm-bg-${uid}`
  const glowAId = `cm-ga-${uid}`
  const glowBId = `cm-gb-${uid}`
  const backId = `cm-back-${uid}`
  const frontId = `cm-front-${uid}`
  const handleId = `cm-handle-${uid}`

  const isAdmin = variant === 'admin'

  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={cn(
        'shrink-0 drop-shadow-[0_2px_6px_rgba(24,48,36,0.18)]',
        className,
      )}
    >
      <defs>
        <linearGradient
          id={bgId}
          x1="2"
          y1="0"
          x2="30"
          y2="32"
          gradientUnits="userSpaceOnUse"
        >
          {isAdmin ? (
            <>
              <stop offset="0%" stopColor="#2f3934" />
              <stop offset="58%" stopColor="#1e2521" />
              <stop offset="100%" stopColor="#141916" />
            </>
          ) : (
            <>
              <stop offset="0%" stopColor="#3c976b" />
              <stop offset="54%" stopColor="#286d4b" />
              <stop offset="100%" stopColor="#194b32" />
            </>
          )}
        </linearGradient>

        <radialGradient
          id={glowAId}
          cx="0"
          cy="0"
          r="1"
          gradientUnits="userSpaceOnUse"
          gradientTransform="translate(27 5) rotate(135) scale(20)"
        >
          <stop
            offset="0%"
            stopColor={isAdmin ? '#59c98f' : '#89e0b1'}
            stopOpacity={isAdmin ? '0.28' : '0.3'}
          />
          <stop offset="100%" stopColor="#59c98f" stopOpacity="0" />
        </radialGradient>

        <radialGradient
          id={glowBId}
          cx="0"
          cy="0"
          r="1"
          gradientUnits="userSpaceOnUse"
          gradientTransform="translate(5 29) rotate(-35) scale(18)"
        >
          <stop
            offset="0%"
            stopColor={isAdmin ? '#2f7d57' : '#f2954e'}
            stopOpacity={isAdmin ? '0.32' : '0.28'}
          />
          <stop offset="100%" stopColor="#f2954e" stopOpacity="0" />
        </radialGradient>

        <linearGradient
          id={backId}
          x1="15"
          y1="10"
          x2="25"
          y2="25"
          gradientUnits="userSpaceOnUse"
        >
          <stop
            offset="0%"
            stopColor={isAdmin ? '#5ed196' : '#ffffff'}
            stopOpacity={isAdmin ? '0.52' : '0.46'}
          />
          <stop
            offset="100%"
            stopColor={isAdmin ? '#2f7d57' : '#d5efe1'}
            stopOpacity={isAdmin ? '0.24' : '0.28'}
          />
        </linearGradient>

        <linearGradient
          id={frontId}
          x1="8"
          y1="10"
          x2="22"
          y2="25"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="100%" stopColor={isAdmin ? '#d9ebe1' : '#e6f5ec'} />
        </linearGradient>

        <linearGradient
          id={handleId}
          x1="11"
          y1="6"
          x2="21"
          y2="13"
          gradientUnits="userSpaceOnUse"
        >
          {isAdmin ? (
            <>
              <stop offset="0%" stopColor="#7ee0ad" />
              <stop offset="100%" stopColor="#3ca370" />
            </>
          ) : (
            <>
              <stop offset="0%" stopColor="#ffd199" />
              <stop offset="100%" stopColor="#f08338" />
            </>
          )}
        </linearGradient>
      </defs>

      <rect width="32" height="32" rx="8.5" fill={`url(#${bgId})`} />
      <rect width="32" height="32" rx="8.5" fill={`url(#${glowAId})`} />
      <rect width="32" height="32" rx="8.5" fill={`url(#${glowBId})`} />

      {/* 顶部拱形提手 */}
      <path
        d="M12.2 12.6V11C12.2 8.9 13.9 7.2 16 7.2C18.1 7.2 19.8 8.9 19.8 11V12.6"
        stroke={`url(#${handleId})`}
        strokeWidth="2.4"
        strokeLinecap="round"
      />

      {/* 后层折面翼（右袋身纵深） */}
      <path
        d="M18.2 12.2H22.1C23.5 12.2 24.6 13.2 24.8 14.6L25.6 21.1C25.8 22.8 24.5 24.3 22.8 24.3H15.8L18.2 12.2Z"
        fill={`url(#${backId})`}
      />

      {/* 前层折纸主面（形成辨识度极高的几何折角与 C 形负空间） */}
      <path
        d="M9.9 12.2H18.4C19.6 12.2 20.5 13.3 20.3 14.4L19.7 16.9C19.5 17.8 18.7 18.4 17.8 18.4H13.4C12.4 18.4 11.7 19.2 11.9 20.1C12.1 20.9 12.8 21.5 13.7 21.5H20.8C22 21.5 22.9 22.6 22.5 23.7C22.2 24.1 21.7 24.3 21.1 24.3H9.3C7.6 24.3 6.3 22.8 6.5 21.1L7.3 14.6C7.5 13.2 8.6 12.2 9.9 12.2Z"
        fill={`url(#${frontId})`}
      />

      {/* 极细顶部倒角高光描边 */}
      <rect
        x="0.5"
        y="0.5"
        width="31"
        height="31"
        rx="8"
        stroke="white"
        strokeOpacity="0.18"
        strokeWidth="1"
      />
    </svg>
  )
}
