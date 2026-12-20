import { useEffect, useRef, type FormEvent } from 'react'
import { type Product } from '@campus-mall/shared'
import { Button } from '@campus-mall/ui/components/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@campus-mall/ui/components/dialog'
import { Input } from '@campus-mall/ui/components/input'
import { Label } from '@campus-mall/ui/components/label'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Loader2 } from 'lucide-react'
import { useForm, useWatch } from 'react-hook-form'
import { toast } from 'sonner'
import { invalidateAdminCatalog } from '@/features/catalog/queries'
import {
  stockDeltaSchema,
  type StockDeltaFormValues,
} from '@/features/catalog/schemas'
import { catalogApi } from '@/lib/runtime'

interface StockAdjustDialogProps {
  product: Product | null
  onClose: () => void
}

const QUICK_DELTAS = [10, 50, -1, -5] as const

export function StockAdjustDialog({
  product,
  onClose,
}: StockAdjustDialogProps) {
  const queryClient = useQueryClient()
  const formSessionRef = useRef(0)
  const productId = product?.id ?? null

  const form = useForm<StockDeltaFormValues>({
    resolver: zodResolver(stockDeltaSchema),
    defaultValues: { delta: '' },
  })

  useEffect(() => {
    formSessionRef.current += 1
    if (productId) {
      form.reset({ delta: '' })
    }
  }, [productId, form])

  const deltaRaw = useWatch({ control: form.control, name: 'delta' })
  const validInt = /^-?\d+$/.test((deltaRaw ?? '').trim())
  const deltaNum = validInt ? Number(deltaRaw.trim()) : null
  const previewStock =
    product && deltaNum !== null ? product.stock + deltaNum : null
  const snapshotNegative = previewStock !== null && previewStock < 0

  const adjustMutation = useMutation({
    mutationFn: async ({
      targetId,
      delta,
      requestSession,
    }: {
      targetId: string
      delta: number
      requestSession: number
    }) => ({
      updated: await catalogApi.adjustProductStock(targetId, { delta }),
      requestSession,
    }),
    onSuccess: ({ updated, requestSession }) => {
      invalidateAdminCatalog(queryClient)
      if (formSessionRef.current !== requestSession) {
        return
      }
      toast.success(`库存已调整为 ${updated.stock}`)
      onClose()
    },
  })

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    const requestSession = formSessionRef.current
    void form.handleSubmit((values) => {
      if (!product) {
        return
      }
      adjustMutation.mutate({
        targetId: product.id,
        delta: Number(values.delta.trim()),
        requestSession,
      })
    })(event)
  }

  return (
    <Dialog
      open={Boolean(product)}
      onOpenChange={(open) => {
        if (!open) {
          onClose()
        }
      }}
    >
      <DialogContent className="glass-panel rounded-3xl sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>调整库存</DialogTitle>
          <DialogDescription className="truncate">
            {product?.name}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 pt-1" noValidate>
          <div className="flex items-center justify-between rounded-xl border border-border/80 bg-white/70 px-4 py-3 text-sm">
            <span className="text-muted-foreground">当前库存（快照）</span>
            <span className="font-mono-num font-semibold text-foreground">
              {product?.stock ?? 0}
            </span>
          </div>

          <div className="space-y-2">
            <Label htmlFor="stock-delta">变更数量（正数补货，负数扣减）</Label>
            <Input
              id="stock-delta"
              inputMode="numeric"
              placeholder="例如：20 或 -5"
              className="font-mono-num h-10 rounded-xl bg-white"
              aria-invalid={Boolean(form.formState.errors.delta)}
              {...form.register('delta')}
            />
            <div className="flex flex-wrap gap-1.5">
              {QUICK_DELTAS.map((value) => (
                <Button
                  key={value}
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    form.setValue('delta', String(value), {
                      shouldValidate: true,
                    })
                  }
                  className="font-mono-num h-7 rounded-full bg-white px-2.5 text-xs"
                >
                  {value > 0 ? `+${value}` : value}
                </Button>
              ))}
            </div>
            {form.formState.errors.delta && (
              <p className="text-xs text-destructive">
                {form.formState.errors.delta.message}
              </p>
            )}
          </div>

          {previewStock !== null && deltaNum !== 0 && (
            <div
              className={
                snapshotNegative
                  ? 'rounded-xl border border-amber-500/25 bg-amber-soft/75 px-4 py-2.5 text-xs text-amber-foreground'
                  : 'flex items-center justify-between rounded-xl border border-primary/15 bg-primary/8 px-4 py-2.5 text-xs'
              }
            >
              {snapshotNegative ? (
                <p>
                  按当前快照预计为{' '}
                  <span className="font-mono-num font-semibold">
                    {previewStock}
                  </span>
                  ，提交后以服务端实时库存为准
                </p>
              ) : (
                <>
                  <span className="text-primary">预计调整后</span>
                  <span className="font-mono-num text-sm font-bold text-primary">
                    {previewStock}
                  </span>
                </>
              )}
            </div>
          )}

          <DialogFooter className="pt-1">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              className="rounded-full"
            >
              取消
            </Button>
            <Button
              type="submit"
              disabled={adjustMutation.isPending}
              className="prism-primary-btn rounded-full border-0 px-5"
            >
              {adjustMutation.isPending && (
                <Loader2 className="size-4 animate-spin" />
              )}
              确认调整
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
