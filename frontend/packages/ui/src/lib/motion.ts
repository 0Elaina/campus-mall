/**
 * 晴空棱镜（Sky Prism Glass）统一动效物理参数
 * 零运行时依赖，供 C/B 端 Framer Motion 直接复用
 */
export const PRISM_EASE = {
  /** 轻盈锐利的光学阻尼曲线，用于位移与透明度入场 */
  enter: [0.22, 1, 0.36, 1] as const,
  /** 干脆迅速的退场曲线，避免拖泥带水 */
  exit: [0.4, 0, 1, 1] as const,
  /** 平滑光泽扫过与尺寸过渡 */
  smooth: [0.25, 0.1, 0.25, 1] as const,
} as const

export const PRISM_SPRING = {
  /** 导航胶囊与 layoutId 共享指示条 */
  indicator: { type: 'spring' as const, stiffness: 460, damping: 36, mass: 0.8 },
  /** 卡片轻弹与交互反馈 */
  tactile: { type: 'spring' as const, stiffness: 420, damping: 30, mass: 0.7 },
  /** 面板/浮层落位 */
  panel: { type: 'spring' as const, stiffness: 320, damping: 30, mass: 0.9 },
} as const

export const PRISM_VIEWPORT = {
  once: true,
  amount: 'some' as const,
}

export const PRISM_STAGGER = {
  fast: 0.045,
  normal: 0.075,
} as const

export function prismRiseVariants(distance = 14) {
  return {
    hidden: { opacity: 0, y: distance },
    visible: {
      opacity: 1,
      y: 0,
      transition: { duration: 0.42, ease: PRISM_EASE.enter },
    },
  }
}

export const prismStaggerContainer = {
  hidden: {},
  visible: {
    transition: { staggerChildren: PRISM_STAGGER.normal },
  },
}
