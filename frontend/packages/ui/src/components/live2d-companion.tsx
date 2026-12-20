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
      reject(new Error('缺少 /live2d/live2dcubismcore.min.js'))
    }
    document.head.appendChild(script)
  })

  return cubismCorePromise
}

interface FrameableModel {
  internalModel: { originalWidth: number; originalHeight: number }
  anchor: { set: (x: number, y: number) => void }
  scale: { set: (value: number) => void }
  position: { set: (x: number, y: number) => void }
  destroy: () => void
}

function fitPortraitModel(
  model: FrameableModel,
  width: number,
  height: number,
  mode: 'banner' | 'sidebar',
): void {
  const baseWidth = Math.max(model.internalModel.originalWidth, 1)
  const baseHeight = Math.max(model.internalModel.originalHeight, 1)

  if (mode === 'sidebar') {
    // 左侧竖向舞台：展示自然半身至七分身
    const scale = Math.max((width / baseWidth) * 1.12, (height / baseHeight) * 1.05)
    model.scale.set(scale)
    model.anchor.set(0.5, 0)
    model.position.set(width / 2, height * 0.02)
    return
  }

  // 顶部横向紧凑舞台：聚焦头肩胸像特写，避免全身缩小
  const scale = Math.max((height / baseHeight) * 2.15, (width / baseWidth) * 0.62)
  model.scale.set(scale)
  model.anchor.set(0.5, 0)
  model.position.set(width / 2, -height * 0.06)
}

export interface Live2dCompanionProps {
  mode: 'banner' | 'sidebar'
  modelUrl?: string
  className?: string
  onError: (message: string) => void
  onReady?: () => void
}

/**
 * 嵌入对话窗内的 Live2D 半身像舞台（支持顶部紧凑横幅与展开左栏竖版自动重排）
 */
export function Live2dCompanion({
  mode,
  modelUrl = DEFAULT_MODEL_URL,
  className,
  onError,
  onReady,
}: Live2dCompanionProps) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const modeRef = useRef(mode)
  const modelRef = useRef<FrameableModel | null>(null)
  const appRef = useRef<{
    renderer: { resize: (w: number, h: number) => void }
    destroy: (removeView?: boolean, options?: object) => void
  } | null>(null)
  const onErrorRef = useRef(onError)
  const onReadyRef = useRef(onReady)

  useEffect(() => {
    onErrorRef.current = onError
    onReadyRef.current = onReady
  }, [onError, onReady])

  useEffect(() => {
    modeRef.current = mode
    const container = containerRef.current
    const model = modelRef.current
    const app = appRef.current
    if (container && model && app) {
      const width = Math.max(container.clientWidth, 1)
      const height = Math.max(container.clientHeight, 1)
      app.renderer.resize(width, height)
      fitPortraitModel(model, width, height, mode)
    }
  }, [mode])

  useEffect(() => {
    const container = containerRef.current
    const canvas = canvasRef.current
    if (!container || !canvas) {
      return
    }

    let cancelled = false
    let observer: ResizeObserver | null = null

    async function mount() {
      const testCanvas = document.createElement('canvas')
      const hasWebGL = Boolean(
        testCanvas.getContext('webgl2') || testCanvas.getContext('webgl'),
      )
      if (!hasWebGL) {
        onErrorRef.current('当前浏览器不支持 WebGL')
        return
      }

      await loadCubismCore()
      if (cancelled) return

      const PIXI = await import('pixi.js')
      if (cancelled) return
      ;(window as CubismWindow).PIXI = PIXI

      const { Live2DModel } = await import('pixi-live2d-display/cubism4')
      if (cancelled) return

      const initialWidth = Math.max(container?.clientWidth ?? 360, 1)
      const initialHeight = Math.max(container?.clientHeight ?? 180, 1)
      const pixiApp = new PIXI.Application({
        view: canvas ?? undefined,
        width: initialWidth,
        height: initialHeight,
        transparent: true,
        antialias: true,
        autoStart: true,
        resolution: Math.min(window.devicePixelRatio || 1, 2),
        autoDensity: true,
      })
      appRef.current = pixiApp

      const model = (await Live2DModel.from(modelUrl, {
        autoInteract: true,
      })) as unknown as FrameableModel

      if (cancelled) {
        model.destroy()
        pixiApp.destroy(false, { children: true, texture: true, baseTexture: true })
        appRef.current = null
        return
      }

      modelRef.current = model
      fitPortraitModel(model, initialWidth, initialHeight, modeRef.current)
      pixiApp.stage.addChild(model as unknown as Parameters<typeof pixiApp.stage.addChild>[0])

      observer = new ResizeObserver(() => {
        if (cancelled || !containerRef.current || !appRef.current || !modelRef.current) {
          return
        }
        const width = Math.max(containerRef.current.clientWidth, 1)
        const height = Math.max(containerRef.current.clientHeight, 1)
        appRef.current.renderer.resize(width, height)
        fitPortraitModel(modelRef.current, width, height, modeRef.current)
      })
      if (containerRef.current) {
        observer.observe(containerRef.current)
      }

      onReadyRef.current?.()
    }

    void mount().catch((err: unknown) => {
      if (cancelled) return
      const message =
        err instanceof Error ? err.message : 'Live2D 模型加载失败'
      onErrorRef.current(message)
    })

    return () => {
      cancelled = true
      observer?.disconnect()
      modelRef.current = null
      if (appRef.current) {
        appRef.current.destroy(false, {
          children: true,
          texture: true,
          baseTexture: true,
        })
        appRef.current = null
      }
    }
  }, [modelUrl])

  return (
    <div
      ref={containerRef}
      className={cn(
        'relative overflow-hidden bg-[radial-gradient(ellipse_85%_80%_at_50%_20%,rgba(14,165,233,0.16),rgba(99,102,241,0.08)_55%,rgba(255,255,255,0.45)_100%)]',
        className,
      )}
    >
      <canvas ref={canvasRef} className="block size-full" />
      <div
        aria-hidden="true"
        className={cn(
          'pointer-events-none absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-white/75 to-transparent',
          mode === 'sidebar' && 'h-16',
        )}
      />
    </div>
  )
}
