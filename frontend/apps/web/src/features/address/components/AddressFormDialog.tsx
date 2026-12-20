import { useEffect, useRef, type FormEvent } from 'react'
import {
  ADDRESS_RULES,
  captureSessionIdentity,
  isSameSession,
  type Address,
  type SaveAddressPayload,
} from '@campus-mall/shared'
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
import { Switch } from '@campus-mall/ui/components/switch'
import { zodResolver } from '@hookform/resolvers/zod'
import { Loader2 } from 'lucide-react'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { toast } from 'sonner'
import { useSaveAddress } from '@/features/address/queries'
import {
  addressSchema,
  type AddressFormValues,
} from '@/features/address/schemas'
import { useAuthStore } from '@/lib/runtime'

interface AddressFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  address: Address | null
  existingCount: number
}

export function AddressFormDialog({
  open,
  onOpenChange,
  address,
  existingCount,
}: AddressFormDialogProps) {
  const formSessionRef = useRef(0)
  const saveAddress = useSaveAddress()

  const isEditing = Boolean(address)
  const isFirstAddress = !isEditing && existingCount === 0
  const isOnlyAddress = isEditing && existingCount <= 1
  const lockDefaultOn = isFirstAddress || isOnlyAddress
  const addressId = address?.id ?? null

  const form = useForm<AddressFormValues>({
    resolver: zodResolver(addressSchema),
    defaultValues: {
      recipient_name: '',
      phone: '',
      building: '',
      room: '',
      is_default: false,
    },
  })

  useEffect(() => {
    formSessionRef.current += 1
    if (!open) {
      return
    }
    if (address) {
      form.reset({
        recipient_name: address.recipient_name,
        phone: address.phone,
        building: address.building,
        room: address.room,
        is_default: address.is_default,
      })
    } else {
      form.reset({
        recipient_name: '',
        phone: '',
        building: '',
        room: '',
        is_default: existingCount === 0,
      })
    }
    // 仅在弹窗开关或编辑目标变化时重置表单，避免后台刷新覆盖输入
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, addressId, form])

  const isDefaultValue = useWatch({
    control: form.control,
    name: 'is_default',
  })

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    const requestSession = formSessionRef.current
    const authSnapshot = captureSessionIdentity(useAuthStore)
    const wasEditing = isEditing

    void form.handleSubmit((values) => {
      const payload: SaveAddressPayload = {
        recipient_name: values.recipient_name,
        phone: values.phone,
        building: values.building,
        room: values.room,
        ...(form.getFieldState('is_default').isDirty && !lockDefaultOn
          ? { is_default: values.is_default }
          : {}),
      }
      saveAddress.mutate(
        {
          targetId: addressId,
          payload,
        },
        {
          onSuccess: () => {
            if (
              formSessionRef.current !== requestSession ||
              !isSameSession(useAuthStore, authSnapshot)
            ) {
              return
            }
            toast.success(wasEditing ? '收货地址已更新' : '收货地址已添加')
            onOpenChange(false)
          },
        },
      )
    })(event)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="glass-panel rounded-[1.75rem] sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {isEditing ? '编辑收货地址' : '新增收货地址'}
          </DialogTitle>
          <DialogDescription>
            用于宿舍配送下单，每个账号最多保存 {ADDRESS_RULES.maxAddresses}{' '}
            条校园地址。
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="address-recipient">收货人</Label>
              <Input
                id="address-recipient"
                placeholder="例如：张三"
                maxLength={ADDRESS_RULES.recipientNameMax}
                className="rounded-xl bg-white/85"
                {...form.register('recipient_name')}
              />
              {form.formState.errors.recipient_name && (
                <p className="text-xs text-destructive">
                  {form.formState.errors.recipient_name.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="address-phone">手机号</Label>
              <Input
                id="address-phone"
                type="tel"
                inputMode="numeric"
                placeholder="11 位手机号"
                maxLength={11}
                className="font-mono-num rounded-xl bg-white/85"
                {...form.register('phone')}
              />
              {form.formState.errors.phone && (
                <p className="text-xs text-destructive">
                  {form.formState.errors.phone.message}
                </p>
              )}
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="address-building">宿舍楼栋 / 区域</Label>
            <Input
              id="address-building"
              placeholder="例如：北苑 3 栋"
              maxLength={ADDRESS_RULES.buildingMax}
              className="rounded-xl bg-white/85"
              {...form.register('building')}
            />
            {form.formState.errors.building && (
              <p className="text-xs text-destructive">
                {form.formState.errors.building.message}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="address-room">宿舍门牌号</Label>
            <Input
              id="address-room"
              placeholder="例如：405"
              maxLength={ADDRESS_RULES.roomMax}
              className="rounded-xl bg-white/85"
              {...form.register('room')}
            />
            {form.formState.errors.room && (
              <p className="text-xs text-destructive">
                {form.formState.errors.room.message}
              </p>
            )}
          </div>

          <div className="flex items-center justify-between gap-3 rounded-2xl border border-border/70 bg-white/60 px-3.5 py-3">
            <div className="space-y-0.5">
              <Label
                htmlFor="address-default"
                className="text-sm font-medium text-foreground"
              >
                设为默认地址
              </Label>
              <p className="text-xs text-muted-foreground">
                {isFirstAddress
                  ? '首条地址将自动设为默认'
                  : isOnlyAddress
                    ? '仅有一条地址时保持默认'
                    : isEditing && address?.is_default && !isDefaultValue
                      ? '保存后将自动顺延最新一条地址为默认'
                      : '下单时默认优先选用此地址'}
              </p>
            </div>

            <Controller
              control={form.control}
              name="is_default"
              render={({ field }) => (
                <Switch
                  id="address-default"
                  checked={lockDefaultOn ? true : field.value}
                  disabled={lockDefaultOn}
                  onCheckedChange={field.onChange}
                />
              )}
            />
          </div>

          <DialogFooter className="gap-2 pt-1">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              className="rounded-full bg-white"
            >
              取消
            </Button>
            <Button
              type="submit"
              disabled={saveAddress.isPending}
              className="prism-primary-btn prism-glint rounded-full border-0 px-5"
            >
              {saveAddress.isPending && (
                <Loader2 className="size-4 animate-spin" />
              )}
              {isEditing ? '保存修改' : '确认添加'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
