import { useEffect, useRef, type ChangeEvent } from 'react'
import {
  AVATAR_RULES,
  getAccountInitials,
  resolveMediaUrl,
  type Account,
} from '@campus-mall/shared'
import { Avatar, AvatarFallback, AvatarImage } from '@campus-mall/ui/components/avatar'
import { Button } from '@campus-mall/ui/components/button'
import { Input } from '@campus-mall/ui/components/input'
import { Label } from '@campus-mall/ui/components/label'
import { Separator } from '@campus-mall/ui/components/separator'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Camera, Loader2 } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { authKeys } from '@/features/auth/hooks'
import { accountApi, useAuthStore } from '@/lib/runtime'
import {
  profileSchema,
  validateAvatarFile,
  type ProfileFormValues,
} from '../schemas'

interface ProfileFormProps {
  account: Account
}

export function ProfileForm({ account }: ProfileFormProps) {
  const fileInputRef = useRef<HTMLInputElement>(null)
  const queryClient = useQueryClient()
  const patchAccount = useAuthStore((state) => state.patchAccount)

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isDirty },
  } = useForm<ProfileFormValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: { nickname: account.nickname },
  })

  useEffect(() => {
    if (!isDirty) {
      reset({ nickname: account.nickname })
    }
  }, [account.nickname, isDirty, reset])

  const syncAccountCache = (
    updated: Account,
    patch: Partial<Pick<Account, 'nickname' | 'avatar_path'>>,
  ) => {
    patchAccount(updated.id, patch)
    queryClient.setQueryData<Account>(
      [...authKeys.me, updated.id],
      (prev) => (prev ? { ...prev, ...patch } : { ...updated, ...patch }),
    )
  }

  const avatarMutation = useMutation({
    mutationFn: (file: File) => accountApi.uploadAvatar(file),
    onSuccess: (updated) => {
      syncAccountCache(updated, { avatar_path: updated.avatar_path })
      toast.success('头像已更新')
    },
  })

  const profileMutation = useMutation({
    mutationFn: (values: ProfileFormValues) =>
      accountApi.updateProfile({ nickname: values.nickname }),
    onSuccess: (updated) => {
      syncAccountCache(updated, { nickname: updated.nickname })
      reset({ nickname: updated.nickname })
      toast.success('昵称已保存')
    },
  })

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) {
      return
    }
    const validationError = validateAvatarFile(file)
    if (validationError) {
      toast.error(validationError)
      return
    }
    avatarMutation.mutate(file)
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4">
          <button
            type="button"
            disabled={avatarMutation.isPending}
            onClick={() => fileInputRef.current?.click()}
            aria-label="点击更换头像"
            className="pressable group relative rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          >
            <Avatar className="size-20 border-2 border-card shadow-sm">
              <AvatarImage
                src={resolveMediaUrl(account.avatar_path)}
                alt={account.nickname}
              />
              <AvatarFallback className="bg-primary-soft text-xl font-semibold text-primary">
                {getAccountInitials(account.nickname, account.username)}
              </AvatarFallback>
            </Avatar>
            <span className="absolute inset-0 flex items-center justify-center rounded-full bg-foreground/45 text-white opacity-0 transition-opacity group-hover:opacity-100">
              {avatarMutation.isPending ? (
                <Loader2 className="size-5 animate-spin" />
              ) : (
                <Camera className="size-5" />
              )}
            </span>
          </button>

          <div className="space-y-1">
            <h3 className="text-sm font-semibold text-foreground">管理员头像</h3>
            <p className="text-xs leading-relaxed text-muted-foreground">
              点击头像即可上传替换，支持 JPG / PNG / WEBP / GIF，上限{' '}
              {AVATAR_RULES.maxSizeMB}MB。
            </p>
          </div>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept={AVATAR_RULES.acceptAttr}
          className="sr-only"
          onChange={handleFileChange}
        />

        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={avatarMutation.isPending}
          onClick={() => fileInputRef.current?.click()}
          className="pressable w-fit rounded-full"
        >
          {avatarMutation.isPending && (
            <Loader2 className="mr-1.5 size-3.5 animate-spin" />
          )}
          更换头像
        </Button>
      </div>

      <Separator />

      <form
        onSubmit={handleSubmit((values) => profileMutation.mutate(values))}
        className="max-w-md space-y-4"
        noValidate
      >
        <div className="space-y-1.5">
          <Label htmlFor="admin-profile-username">管理员用户名</Label>
          <Input
            id="admin-profile-username"
            value={account.username}
            disabled
            className="h-10 rounded-xl bg-secondary/70 text-muted-foreground"
          />
          <p className="text-xs text-muted-foreground">
            登录用户名创建后不可更改。
          </p>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="admin-profile-nickname">显示昵称</Label>
          <Input
            id="admin-profile-nickname"
            placeholder="请输入 1~32 位昵称"
            className="h-10 rounded-xl bg-background/60"
            aria-invalid={Boolean(errors.nickname)}
            {...register('nickname')}
          />
          {errors.nickname && (
            <p className="text-xs text-destructive">{errors.nickname.message}</p>
          )}
        </div>

        <div className="pt-1">
          <Button
            type="submit"
            disabled={!isDirty || profileMutation.isPending}
            className="pressable rounded-full px-6"
          >
            {profileMutation.isPending && (
              <Loader2 className="mr-2 size-4 animate-spin" />
            )}
            保存昵称
          </Button>
        </div>
      </form>
    </div>
  )
}
