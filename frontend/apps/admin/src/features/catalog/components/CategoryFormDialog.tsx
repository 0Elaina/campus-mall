import { useEffect, useRef, type FormEvent } from 'react'
import { type Category } from '@campus-mall/shared'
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@campus-mall/ui/components/select'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Loader2 } from 'lucide-react'
import { Controller, useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { invalidateAdminCatalog } from '@/features/catalog/queries'
import {
  categorySchema,
  type CategoryFormValues,
} from '@/features/catalog/schemas'
import { catalogApi } from '@/lib/runtime'

interface CategoryFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  category: Category | null
}

export function CategoryFormDialog({
  open,
  onOpenChange,
  category,
}: CategoryFormDialogProps) {
  const queryClient = useQueryClient()
  const formSessionRef = useRef(0)
  const isEditing = Boolean(category)

  const form = useForm<CategoryFormValues>({
    resolver: zodResolver(categorySchema),
    defaultValues: { name: '', sort_order: '0', status: 'ACTIVE' },
  })

  const categoryId = category?.id ?? null

  useEffect(() => {
    formSessionRef.current += 1
    if (!open) {
      return
    }
    if (category) {
      form.reset({
        name: category.name,
        sort_order: String(category.sort_order),
        status: category.status,
      })
    } else {
      form.reset({ name: '', sort_order: '0', status: 'ACTIVE' })
    }
    // 仅响应弹窗开关与目标 ID 变化，避免后台刷新同分类时重置输入
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, categoryId, form])

  const saveMutation = useMutation({
    mutationFn: async ({
      values,
      targetCategory,
      requestSession,
    }: {
      values: CategoryFormValues
      targetCategory: Category | null
      requestSession: number
    }) => {
      const payload = {
        name: values.name,
        sort_order: values.sort_order === '' ? 0 : Number(values.sort_order),
        status: values.status,
      }
      const saved = targetCategory
        ? await catalogApi.updateCategory(targetCategory.id, payload)
        : await catalogApi.createCategory(payload)
      return { saved, wasEditing: Boolean(targetCategory), requestSession }
    },
    onSuccess: ({ wasEditing, requestSession }) => {
      invalidateAdminCatalog(queryClient)
      if (formSessionRef.current !== requestSession) {
        return
      }
      toast.success(wasEditing ? '分类已更新' : '分类已创建')
      onOpenChange(false)
    },
  })

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    const requestSession = formSessionRef.current
    void form.handleSubmit((values) => {
      saveMutation.mutate({ values, targetCategory: category, requestSession })
    })(event)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="glass-panel rounded-3xl sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{isEditing ? '编辑分类' : '新增分类'}</DialogTitle>
          <DialogDescription>
            禁用分类后，其下属商品将不会出现在前台货架
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 pt-1" noValidate>
          <div className="space-y-1.5">
            <Label htmlFor="cat-name">分类名称</Label>
            <Input
              id="cat-name"
              placeholder="例如：零食饮料"
              className="h-10 rounded-xl bg-white"
              aria-invalid={Boolean(form.formState.errors.name)}
              {...form.register('name')}
            />
            {form.formState.errors.name && (
              <p className="text-xs text-destructive">
                {form.formState.errors.name.message}
              </p>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="cat-sort">排序值</Label>
              <Input
                id="cat-sort"
                inputMode="numeric"
                placeholder="0"
                className="font-mono-num h-10 rounded-xl bg-white"
                aria-invalid={Boolean(form.formState.errors.sort_order)}
                {...form.register('sort_order')}
              />
              {form.formState.errors.sort_order && (
                <p className="text-xs text-destructive">
                  {form.formState.errors.sort_order.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="cat-status">状态</Label>
              <Controller
                control={form.control}
                name="status"
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger
                      id="cat-status"
                      className="h-10 rounded-xl bg-white"
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="rounded-xl">
                      <SelectItem value="ACTIVE">启用</SelectItem>
                      <SelectItem value="DISABLED">禁用</SelectItem>
                    </SelectContent>
                  </Select>
                )}
              />
            </div>
          </div>

          <DialogFooter className="pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              className="rounded-full"
            >
              取消
            </Button>
            <Button
              type="submit"
              disabled={saveMutation.isPending}
              className="prism-primary-btn rounded-full border-0 px-5"
            >
              {saveMutation.isPending && (
                <Loader2 className="size-4 animate-spin" />
              )}
              保存
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
