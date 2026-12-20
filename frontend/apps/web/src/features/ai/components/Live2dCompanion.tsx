import { useEffect, useRef } from 'react'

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
        reject(new Error('live2dcubismcore.min.js 加载完成但未检测到运行时'))
      }
    }
    script.onerror = () => {
      cubismCorePromise = null
      script.remove()
      reject(
        new Error(
          '未找到 /live2d/live2dcubismcore.min.js，请放入 apps/web/public/live2d/ 后重试',
        ),
      )
    }
    document.head.appendChild(script)
  })

  return cubismCorePromise
}

export interface Live2dCompanionProps {
  onOpenChat: () => void
  onError: (message: string) => void
  onReady?: () => void
}

export function Live2dCompanion({
  onOpenChat,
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
        onErrorRef.current('当前浏览器不支持 WebGL，已保持普通悬浮按钮')
        return
      }

      await loadCubismCore()
      if (cancelled) return

      const PIXI = await import('pixi.js')
      if (cancelled) return
      ;(window as CubismWindow).PIXI = PIXI

      const { Live2DModel } = await import('pixi-live2d-display/cubism4')
      if (cancelled) return

      const width = 210
      const height = 270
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

      const model = await Live2DModel.from(DEFAULT_MODEL_URL, {
        autoInteract: true,
      })
      if (cancelled) {
        model.destroy()
        pixiApp.destroy(false, { children: true, texture: true, baseTexture: true })
        app = null
        return
      }

      const scale = Math.min(width / model.width, height / model.height) * 0.95
      model.scale.set(scale)
      model.anchor.set(0.5, 1)
      model.position.set(width / 2, height)
      pixiApp.stage.addChild(model)
      onReadyRef.current?.()
    }

    void mount().catch((err: unknown) => {
      if (cancelled) return
      const message =
        err instanceof Error ? err.message : 'Live2D 模型加载失败，已降级'
      onErrorRef.current(message)
    })

    return () => {
      cancelled = true
      if (app) {
        app.destroy(false, { children: true, texture: true, baseTexture: true })
        app = null
      }
    }
  }, [])

  return (
    <button
      type="button"
      onClick={onOpenChat}
      aria-label="点击 Live2D 看板娘打开 AI 导购"
      className="fixed right-2 bottom-16 z-30 hidden cursor-pointer border-0 bg-transparent p-0 transition-transform hover:scale-[1.03] sm:block"
    >
      <canvas ref={canvasRef} className="block h-[270px] w-[210px]" />
    </button>
  )
}
