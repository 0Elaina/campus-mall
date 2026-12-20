import { useEffect, useRef } from 'react'
import { cn } from '@campus-mall/shared'

const CUBISM_CORE_SRC = '/live2d/live2dcubismcore.min.js'
const DEFAULT_MODEL_URL = '/live2d/nepgear/model0.json'

interface CubismWindow extends Window {
  Live2DCubismCore?: unknown
  PIXI?: unknown
}

let cubismCorePromise: Promise<void> | null = null

function loadCubismCore(): Promise<void> {
  if ((window as CubismWindow).Live2DCubismCore) {
    return Promise.resolve()
  }
  if (cubismCorePromise) {
    return cubismCorePromise
  }

  cubismCorePromise = new Promise<void>((resolve, reject) => {
    const script = document.createElement('script')
    script.src = CUBISM_CORE_SRC
    script.async = true
    script.onload = () => {
      if ((window as CubismWindow).Live2DCubismCore) {
        resolve()
      } else {
        cubismCorePromise = null
        reject(new Error('live2dcubismcore.min.js 已加载但未检测到运行时'))
      }
    }
    script.onerror = () => {
      cubismCorePromise = null
      script.remove()
      reject(
        new Error('缺少 /live2d/live2dcubismcore.min.js，已回退为圆形按钮'),
      )
    }
    document.head.appendChild(script)
  })

  return cubismCorePromise
}

export interface Live2dCompanionProps {
  ariaLabel: string
  shifted?: boolean
  expanded?: boolean
  modelUrl?: string
  onToggleChat: () => void
  onError: (message: string) => void
  onReady?: () => void
}

/**
 * 双端共享的 Live2D 懒加载入口形象（开启后作为 AI 助手本体，对话窗打开时自动避让到左侧）
 */
export function Live2dCompanion({
  ariaLabel,
  shifted = false,
  expanded = false,
  modelUrl = DEFAULT_MODEL_URL,
  onToggleChat,
  onError,
  onReady,
}: Live2dCompanionProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const onErrorRef = useRef(onError)
  const onReadyRef = useRef(onReady)

  useEffect(() => {
    onErrorRef.current = onError
    onReadyRef.current = onReady
  }, [onError, onReady])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) {
      return
    }

    let cancelled = false
    let app: { destroy: (removeView?: boolean, options?: object) => void } | null =
      null

    async function mount() {
      const testCanvas = document.createElement('canvas')
      const hasWebGL = Boolean(
        testCanvas.getContext('webgl2') || testCanvas.getContext('webgl'),
      )
      if (!hasWebGL) {
        onErrorRef.current('浏览器不支持 WebGL，已回退为圆形按钮')
        return
      }

      await loadCubismCore()
      if (cancelled) return

      const PIXI = await import('pixi.js')
      if (cancelled) return
      ;(window as CubismWindow).PIXI = PIXI

      const { Live2DModel } = await import('pixi-live2d-display/cubism4')
      if (cancelled) return

      const width = 200
      const height = 260
      const pixiApp = new PIXI.Application({
        view: canvas ?? undefined,
        width,
        height,
        transparent: true,
        antialias: true,
        autoStart: true,
        resolution: Math.min(window.devicePixelRatio || 1, 2),
      })
      app = pixiApp

      const model = await Live2DModel.from(modelUrl, {
        autoInteract: true,
      })
      if (cancelled) {
        model.destroy()
        pixiApp.destroy(false, { children: true, texture: true, baseTexture: true })
        app = null
        return
      }

      const scale = Math.min(width / model.width, height / model.height) * 0.96
      model.scale.set(scale)
      model.anchor.set(0.5, 1)
      model.position.set(width / 2, height)
      pixiApp.stage.addChild(model)
      onReadyRef.current?.()
    }

    void mount().catch((err: unknown) => {
      if (cancelled) return
      const message =
        err instanceof Error ? err.message : 'Live2D 加载失败，已回退为圆形按钮'
      onErrorRef.current(message)
    })

    return () => {
      cancelled = true
      if (app) {
        app.destroy(false, { children: true, texture: true, baseTexture: true })
        app = null
      }
    }
  }, [modelUrl])

  return (
    <button
      type="button"
      onClick={onToggleChat}
      aria-label={ariaLabel}
      className={cn(
        'group fixed bottom-3 z-40 cursor-pointer border-0 bg-transparent p-0 transition-all duration-300 ease-out hover:scale-[1.03]',
        shifted
          ? expanded
            ? 'right-[708px] hidden lg:block'
            : 'right-[448px] hidden sm:block'
          : 'right-3 hidden sm:block',
      )}
    >
      <canvas ref={canvasRef} className="block h-[260px] w-[200px]" />
      <span className="pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full border border-white/85 bg-white/90 px-2.5 py-1 text-[11px] font-medium text-foreground opacity-0 shadow-sm backdrop-blur-md transition-opacity group-hover:opacity-100">
        {shifted ? '收起对话' : '打开对话'}
      </span>
    </button>
  )
}
