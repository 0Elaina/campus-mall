import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from 'react'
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

export function ProductFormSheet({
  open,
  onOpenChange,
  product,
  categories,
}: ProductFormSheetProps) {
  const queryClient = useQueryClient()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const formSessionRef = useRef(0)
  const lastInitKeyRef = useRef('')
  const categoriesRef = useRef(categories)

  const [pendingCover, setPendingCover] = useState<File | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string>('')
  const [currentCoverPath, setCurrentCoverPath] = useState<string>('')
  const [sessionKey, setSessionKey] = useState<string>('closed')

  const isEditing = Boolean(product)
  const nextSessionKey = open ? `${product?.id ?? 'new'}` : 'closed'

  useEffect(() => {
    categoriesRef.current = categories
  }, [categories])

  if (nextSessionKey !== sessionKey) {
    setSessionKey(nextSessionKey)
    if (open) {
      setPendingCover(null)
      setPreviewUrl('')
      setCurrentCoverPath(product?.cover_path ?? '')
    }
  }

  const form = useForm<ProductFormValues>({
    resolver: zodResolver(productFormSchema),
    defaultValues: {
      category_id: '',
      name: '',
      description: '',
      price_yuan: '',
      stock: '0',
      status: 'ON_SALE',
    },
  })

  const productId = product?.id ?? null

  // 每次打开抽屉或切换编辑对象 ID 时递增实例代号，防止迟到响应污染新表单
  useEffect(() => {
    formSessionRef.current += 1
    if (!open) {
      lastInitKeyRef.current = ''
      return
    }
    const initKey = productId ?? 'new'
    if (lastInitKeyRef.current === initKey) {
      return
    }
    lastInitKeyRef.current = initKey

    if (product) {
      form.reset({
        category_id: product.category_id,
        name: product.name,
        description: product.description,
        price_yuan: formatCentsToYuanInput(product.price_cents),
        stock: String(product.stock),
        status: product.status,
      })
    } else {
      const list = categoriesRef.current
      const firstActive = list.find((c) => c.status === 'ACTIVE')
      form.reset({
        category_id: firstActive?.id ?? list[0]?.id ?? '',
        name: '',
        description: '',
        price_yuan: '',
        stock: '0',
        status: 'ON_SALE',
      })
    }
    // 仅响应抽屉开关与目标 ID 变化，避免后台刷新同商品时重置表单
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, productId, form])

  // 分类加载晚于打开新增抽屉时，仅补填尚未选择的默认分类，不重置已填字段
  useEffect(() => {
    if (!open || isEditing || categories.length === 0) {
      return
    }
    if (form.getValues('category_id')) {
      return
    }
    const firstActive = categories.find((c) => c.status === 'ACTIVE')
    form.setValue('category_id', firstActive?.id ?? categories[0].id, {
      shouldDirty: false,
    })
  }, [open, isEditing, categories, form])

  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl)
      }
    }
  }, [previewUrl])

  const uploadCoverMutation = useMutation({
    mutationFn: async ({
      id,
      file,
      requestSession,
    }: {
      id: string
      file: File
      requestSession: number
    }) => ({
      updated: await catalogApi.uploadProductCover(id, file),
      requestSession,
    }),
    onSuccess: ({ updated, requestSession }) => {
      invalidateAdminCatalog(queryClient)
      if (formSessionRef.current !== requestSession) {
        return
      }
      setCurrentCoverPath(updated.cover_path)
      toast.success('封面已更新')
    },
  })

  const saveMutation = useMutation({
    mutationFn: async ({
      values,
      targetProduct,
      coverFile,
      requestSession,
    }: {
      values: ProductFormValues
      targetProduct: Product | null
      coverFile: File | null
      requestSession: number
    }) => {
      const priceCents = parseYuanToCents(values.price_yuan)
      if (priceCents === null) {
        throw new Error('价格格式无效')
      }
      if (targetProduct) {
        return {
          product: await catalogApi.updateProduct(targetProduct.id, {
            category_id: values.category_id,
            name: values.name,
            description: values.description || undefined,
            price_cents: priceCents,
            status: values.status,
          }),
          coverFailed: false,
          wasEditing: true,
          requestSession,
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
      if (!coverFile) {
        return {
          product: created,
          coverFailed: false,
          wasEditing: false,
          requestSession,
        }
      }
      try {
        const withCover = await catalogApi.uploadProductCover(
          created.id,
          coverFile,
        )
        return {
          product: withCover,
          coverFailed: false,
          wasEditing: false,
          requestSession,
        }
      } catch {
        return {
          product: created,
          coverFailed: true,
          wasEditing: false,
          requestSession,
        }
      }
    },
    onSuccess: ({ coverFailed, wasEditing, requestSession }) => {
      invalidateAdminCatalog(queryClient)
      if (formSessionRef.current !== requestSession) {
        return
      }
      if (coverFailed) {
        toast.warning('商品已创建，但封面上传失败，可在编辑中重试')
      } else {
        toast.success(wasEditing ? '商品已更新' : '商品已创建')
      }
      onOpenChange(false)
    },
  })

  const handleCoverPick = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) {
      return
    }
    const err = validateImageFile(file)
    if (err) {
      toast.error(err)
      return
    }
    if (product) {
      uploadCoverMutation.mutate({
        id: product.id,
        file,
        requestSession: formSessionRef.current,
      })
      return
    }
    setPendingCover(file)
    setPreviewUrl(URL.createObjectURL(file))
  }

  const handleFormSubmit = (event: FormEvent<HTMLFormElement>) => {
    const requestSession = formSessionRef.current
    void form.handleSubmit((values) =>
      saveMutation.mutate({
        values,
        targetProduct: product,
        coverFile: pendingCover,
        requestSession,
      }),
    )(event)
  }

  const displayCover = previewUrl || resolveMediaUrl(currentCoverPath)

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        className="glass-panel flex w-full flex-col overflow-hidden p-0 sm:max-w-lg"
      >
        <SheetHeader className="border-b border-border/70 px-6 py-5">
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
              {uploadCoverMutation.isPending && (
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
                disabled={uploadCoverMutation.isPending}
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

        <SheetFooter className="flex-row justify-end gap-2 border-t border-border/70 px-6 py-4">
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
            form="product-form"
            disabled={saveMutation.isPending || categories.length === 0}
            className="prism-primary-btn rounded-full border-0 px-6"
          >
            {saveMutation.isPending && (
              <Loader2 className="size-4 animate-spin" />
            )}
            保存
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  )
}
