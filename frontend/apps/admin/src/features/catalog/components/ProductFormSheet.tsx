import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import {
  formatCentsToYuanInput,
  IMAGE_UPLOAD_RULES,
  parseYuanToCents,
  resolveMediaUrl,
  validateImageFile,
  type Category,
  type Product,
} from '@campus-mall/shared'
import { Button } from '@campus-mall/ui/components/button'
import { Input } from '@campus-mall/ui/components/input'
import { Label } from '@campus-mall/ui/components/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@campus-mall/ui/components/select'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@campus-mall/ui/components/sheet'
import { Textarea } from '@campus-mall/ui/components/textarea'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { ImagePlus, Loader2, Package } from 'lucide-react'
import { Controller, useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { invalidateAdminCatalog } from '@/features/catalog/queries'
import {
  productFormSchema,
  type ProductFormValues,
} from '@/features/catalog/schemas'
import { catalogApi } from '@/lib/runtime'

interface ProductFormSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  product: Product | null
  categories: Category[]
}

function defaultCategoryId(categories: Category[]): string {
  const firstActive = categories.find((item) => item.status === 'ACTIVE')
  return firstActive?.id ?? categories[0]?.id ?? ''
}

export function ProductFormSheet({
  open,
  onOpenChange,
  product,
  categories,
}: ProductFormSheetProps) {
  const queryClient = useQueryClient()
  const activeIdRef = useRef<string | null>(null)
  const [uploadedCoverMap, setUploadedCoverMap] = useState<
    Record<string, string>
  >({})

  useEffect(() => {
    activeIdRef.current = open ? (product?.id ?? 'new') : null
  }, [open, product?.id])

  // 将变更 mutation 留在常驻外壳层，确保关闭/重开抽屉期间在途请求仍受互斥保护
  const uploadCoverMutation = useMutation({
    mutationFn: ({ id, file }: { id: string; file: File }) =>
      catalogApi.uploadProductCover(id, file),
    onSuccess: (updated, { id }) => {
      invalidateAdminCatalog(queryClient)
      if (activeIdRef.current === id) {
        setUploadedCoverMap((prev) => ({ ...prev, [id]: updated.cover_path }))
        toast.success('封面已更新')
      }
    },
  })

  const saveMutation = useMutation({
    mutationFn: async ({
      values,
      targetProduct,
      pendingCover,
    }: {
      values: ProductFormValues
      targetProduct: Product | null
      pendingCover: File | null
    }) => {
      const priceCents = parseYuanToCents(values.price_yuan)
      if (priceCents === null) {
        throw new Error('价格格式无效')
      }
      if (targetProduct) {
        await catalogApi.updateProduct(targetProduct.id, {
          category_id: values.category_id,
          name: values.name,
          description: values.description || undefined,
          price_cents: priceCents,
          status: values.status,
        })
        return {
          coverFailed: false,
          wasEditing: true,
          targetKey: targetProduct.id,
        }
      }
      const created = await catalogApi.createProduct({
        category_id: values.category_id,
        name: values.name,
        description: values.description || undefined,
        price_cents: priceCents,
        stock: values.stock === '' ? 0 : Number(values.stock),
        status: values.status,
      })
      if (!pendingCover) {
        return { coverFailed: false, wasEditing: false, targetKey: 'new' }
      }
      try {
        await catalogApi.uploadProductCover(created.id, pendingCover)
        return { coverFailed: false, wasEditing: false, targetKey: 'new' }
      } catch {
        return { coverFailed: true, wasEditing: false, targetKey: 'new' }
      }
    },
    onSuccess: ({ coverFailed, wasEditing, targetKey }) => {
      invalidateAdminCatalog(queryClient)
      if (coverFailed) {
        toast.warning('商品已创建，但封面上传失败，可在编辑中重试')
      } else {
        toast.success(wasEditing ? '商品已更新' : '商品已创建')
      }
      if (activeIdRef.current === targetKey) {
        onOpenChange(false)
      }
    },
  })

  const isBusy = saveMutation.isPending || uploadCoverMutation.isPending

  return (
    <Sheet
      open={open}
      onOpenChange={(next) => {
        if (!next && isBusy) return
        onOpenChange(next)
      }}
    >
      <SheetContent
        side="right"
        className="glass-panel flex w-full flex-col gap-0 overflow-hidden p-0 sm:max-w-lg"
      >
        {open && (
          <ProductFormBody
            key={product?.id ?? 'new'}
            product={product}
            categories={categories}
            uploadedCoverPath={
              product ? uploadedCoverMap[product.id] : undefined
            }
            isSaving={saveMutation.isPending}
            isUploadingCover={uploadCoverMutation.isPending}
            onUploadCover={(id, file) => {
              if (uploadCoverMutation.isPending) return
              uploadCoverMutation.mutate({ id, file })
            }}
            onSubmitSave={(values, pendingCover) => {
              if (saveMutation.isPending) return
              saveMutation.mutate({
                values,
                targetProduct: product,
                pendingCover,
              })
            }}
            onClose={() => {
              if (!isBusy) onOpenChange(false)
            }}
          />
        )}
      </SheetContent>
    </Sheet>
  )
}

interface ProductFormBodyProps {
  product: Product | null
  categories: Category[]
  uploadedCoverPath?: string
  isSaving: boolean
  isUploadingCover: boolean
  onUploadCover: (id: string, file: File) => void
  onSubmitSave: (values: ProductFormValues, pendingCover: File | null) => void
  onClose: () => void
}

function ProductFormBody({
  product,
  categories,
  uploadedCoverPath,
  isSaving,
  isUploadingCover,
  onUploadCover,
  onSubmitSave,
  onClose,
}: ProductFormBodyProps) {
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [pendingCover, setPendingCover] = useState<File | null>(null)
  const [previewUrl, setPreviewUrl] = useState('')

  const isEditing = Boolean(product)

  const form = useForm<ProductFormValues>({
    resolver: zodResolver(productFormSchema),
    defaultValues: product
      ? {
          category_id: product.category_id,
          name: product.name,
          description: product.description,
          price_yuan: formatCentsToYuanInput(product.price_cents),
          stock: String(product.stock),
          status: product.status,
        }
      : {
          category_id: defaultCategoryId(categories),
          name: '',
          description: '',
          price_yuan: '',
          stock: '0',
          status: 'ON_SALE',
        },
  })

  // 分类加载晚于打开新增抽屉时，仅补填尚未选择的默认分类
  useEffect(() => {
    if (isEditing || categories.length === 0 || form.getValues('category_id')) {
      return
    }
    form.setValue('category_id', defaultCategoryId(categories), {
      shouldDirty: false,
    })
  }, [isEditing, categories, form])

  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl)
      }
    }
  }, [previewUrl])

  const handleCoverPick = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file || isUploadingCover) return
    const err = validateImageFile(file)
    if (err) {
      toast.error(err)
      return
    }
    if (product) {
      onUploadCover(product.id, file)
      return
    }
    setPendingCover(file)
    setPreviewUrl(URL.createObjectURL(file))
  }

  const handleFormSubmit = form.handleSubmit((values) => {
    onSubmitSave(values, pendingCover)
  })

  const displayCover =
    previewUrl || resolveMediaUrl(uploadedCoverPath ?? product?.cover_path ?? '')

  return (
    <>
      <SheetHeader className="shrink-0 border-b border-border/70 px-6 py-5 pr-12">
        <SheetTitle>{isEditing ? '编辑商品' : '新增商品'}</SheetTitle>
        <SheetDescription>
          {isEditing
            ? '编辑基础信息不会覆盖当前库存，如需调库存请使用列表调库存按钮'
            : '填写基础信息并设置初始库存'}
        </SheetDescription>
      </SheetHeader>

      <form
        id="product-form"
        onSubmit={handleFormSubmit}
        className="flex-1 space-y-4 overflow-y-auto px-6 py-5"
        noValidate
      >
        <div className="flex items-center gap-4 rounded-2xl border border-border/80 bg-white/65 p-3.5">
          <div className="relative flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-muted/60 text-muted-foreground/50">
            {displayCover ? (
              <img
                src={displayCover}
                alt="商品封面预览"
                className="h-full w-full object-cover"
              />
            ) : (
              <Package className="size-7" />
            )}
            {isUploadingCover && (
              <div className="absolute inset-0 flex items-center justify-center bg-white/70">
                <Loader2 className="size-5 animate-spin text-primary" />
              </div>
            )}
          </div>
          <div className="min-w-0 flex-1 space-y-1.5">
            <p className="text-sm font-medium text-foreground">商品封面</p>
            <p className="text-xs text-muted-foreground">
              JPG/PNG/WEBP/GIF，默认上限 {IMAGE_UPLOAD_RULES.defaultMaxSizeMB}MB（以服务端配置为准）
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isUploadingCover || isSaving}
              onClick={() => fileInputRef.current?.click()}
              className="h-8 rounded-full bg-white px-3 text-xs"
            >
              <ImagePlus className="size-3.5" />
              {displayCover ? '更换封面' : '选择图片'}
            </Button>
            <input
              ref={fileInputRef}
              type="file"
              accept={IMAGE_UPLOAD_RULES.acceptAttr}
              className="hidden"
              onChange={handleCoverPick}
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="prod-name">商品名称</Label>
          <Input
            id="prod-name"
            placeholder="例如：冰镇可乐 500ml"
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
            <Label htmlFor="prod-category">所属分类</Label>
            <Controller
              control={form.control}
              name="category_id"
              render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger
                    id="prod-category"
                    className="h-10 rounded-xl bg-white"
                  >
                    <SelectValue placeholder="请选择分类" />
                  </SelectTrigger>
                  <SelectContent className="rounded-xl">
                    {categories.map((item) => (
                      <SelectItem key={item.id} value={item.id}>
                        {item.name}
                        {item.status === 'DISABLED' ? '（已禁用）' : ''}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
            {form.formState.errors.category_id && (
              <p className="text-xs text-destructive">
                {form.formState.errors.category_id.message}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="prod-status">上架状态</Label>
            <Controller
              control={form.control}
              name="status"
              render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger
                    id="prod-status"
                    className="h-10 rounded-xl bg-white"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="rounded-xl">
                    <SelectItem value="ON_SALE">上架中</SelectItem>
                    <SelectItem value="OFF_SALE">已下架</SelectItem>
                  </SelectContent>
                </Select>
              )}
            />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="prod-price">价格（元）</Label>
            <Input
              id="prod-price"
              inputMode="decimal"
              placeholder="0.00"
              className="font-mono-num h-10 rounded-xl bg-white"
              aria-invalid={Boolean(form.formState.errors.price_yuan)}
              {...form.register('price_yuan')}
            />
            {form.formState.errors.price_yuan && (
              <p className="text-xs text-destructive">
                {form.formState.errors.price_yuan.message}
              </p>
            )}
          </div>

          {!isEditing && (
            <div className="space-y-1.5">
              <Label htmlFor="prod-stock">初始库存</Label>
              <Input
                id="prod-stock"
                inputMode="numeric"
                placeholder="0"
                className="font-mono-num h-10 rounded-xl bg-white"
                aria-invalid={Boolean(form.formState.errors.stock)}
                {...form.register('stock')}
              />
              {form.formState.errors.stock && (
                <p className="text-xs text-destructive">
                  {form.formState.errors.stock.message}
                </p>
              )}
            </div>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="prod-desc">商品简介（可选）</Label>
          <Textarea
            id="prod-desc"
            rows={4}
            placeholder="简要描述规格、口味或使用说明"
            className="resize-none rounded-xl bg-white"
            aria-invalid={Boolean(form.formState.errors.description)}
            {...form.register('description')}
          />
          {form.formState.errors.description && (
            <p className="text-xs text-destructive">
              {form.formState.errors.description.message}
            </p>
          )}
        </div>
      </form>

      <SheetFooter className="shrink-0 flex-row justify-end gap-2 border-t border-border/70 px-6 py-4">
        <Button
          type="button"
          variant="outline"
          disabled={isSaving || isUploadingCover}
          onClick={onClose}
          className="rounded-full"
        >
          取消
        </Button>
        <Button
          type="submit"
          form="product-form"
          disabled={isSaving || isUploadingCover || categories.length === 0}
          className="prism-primary-btn rounded-full border-0 px-6"
        >
          {isSaving && <Loader2 className="size-4 animate-spin" />}
          保存
        </Button>
      </SheetFooter>
    </>
  )
}
