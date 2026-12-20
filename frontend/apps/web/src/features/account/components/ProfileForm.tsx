import { useEffect, useRef, type ChangeEvent } from 'react'
import {
  getAccountInitials,
  IMAGE_UPLOAD_RULES,
  resolveMediaUrl,
  syncAccountProfile,
  validateImageFile,
} from '@campus-mall/shared'
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from '@campus-mall/ui/components/avatar'
import { Button } from '@campus-mall/ui/components/button'
import { Input } from '@campus-mall/ui/components/input'
import { Label } from '@campus-mall/ui/components/label'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Camera, Loader2, Save } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import {
  profileSchema,
  type ProfileFormValues,
} from '@/features/account/schemas'
import { authKeys } from '@/features/auth/hooks'
import { accountApi, useAuthStore } from '@/lib/runtime'

export function ProfileForm() {
  const fileInputRef = useRef<HTMLInputElement>(null)
  const queryClient = useQueryClient()
  const account = useAuthStore((state) => state.session?.account)
  const prevAccountIdRef = useRef<string | undefined>(account?.id)

  const form = useForm<ProfileFormValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: { nickname: account?.nickname ?? '' },
  })

  useEffect(() => {
    if (!account) {
      return
    }
    const switchedAccount = prevAccountIdRef.current !== account.id
    prevAccountIdRef.current = account.id
    if (switchedAccount || !form.formState.isDirty) {
      form.reset({ nickname: account.nickname })
    }
  }, [account, account?.id, account?.nickname, form.formState.isDirty, form])

  const nicknameMutation = useMutation({
    mutationFn: (values: ProfileFormValues) =>
      accountApi.updateProfile({ nickname: values.nickname }),
    onSuccess: (updated) => {
      syncAccountProfile(useAuthStore, queryClient, authKeys.me, updated, {
        nickname: updated.nickname,
      })
      form.reset({ nickname: updated.nickname })
      toast.success('昵称已更新')
    },
  })

  const avatarMutation = useMutation({
    mutationFn: (file: File) => accountApi.uploadAvatar(file),
    onSuccess: (updated) => {
      syncAccountProfile(useAuthStore, queryClient, authKeys.me, updated, {
        avatar_path: updated.avatar_path,
      })
      toast.success('头像已更新')
    },
  })

  if (!account) {
    return null
  }

  const avatarSrc = resolveMediaUrl(account.avatar_path)

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) {
      return
    }
    const validationError = validateImageFile(file)
    if (validationError) {
      toast.error(validationError)
      return
    }
    avatarMutation.mutate(file)
  }

  const handleSubmit = form.handleSubmit((values) => {
    nicknameMutation.mutate(values)
  })

  return (
    <div className="space-y-6">
      <div className="flex flex-col items-start gap-4 rounded-2xl border border-white/80 bg-white/60 p-4 sm:flex-row sm:items-center">
        <div className="relative">
          <Avatar className="size-18 ring-2 ring-white shadow-md">
            {avatarSrc && (
              <AvatarImage src={avatarSrc} alt={account.nickname} />
            )}
            <AvatarFallback className="bg-primary/10 text-lg font-semibold text-primary">
              {getAccountInitials(account.nickname, account.username)}
            </AvatarFallback>
          </Avatar>
          <button
            type="button"
            disabled={avatarMutation.isPending}
            onClick={() => fileInputRef.current?.click()}
            aria-label="更换头像"
            className="prism-primary-btn absolute -right-1 -bottom-1 flex size-8 items-center justify-center rounded-full border-2 border-white"
          >
            {avatarMutation.isPending ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : (
              <Camera className="size-3.5" />
            )}
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept={IMAGE_UPLOAD_RULES.acceptAttr}
            className="hidden"
            onChange={handleFileChange}
          />
        </div>

        <div className="min-w-0 flex-1 space-y-1">
          <p className="text-sm font-semibold text-foreground">个人头像</p>
          <p className="text-xs leading-relaxed text-muted-foreground">
            支持 JPG、PNG、WEBP 或 GIF 格式，默认上限 {IMAGE_UPLOAD_RULES.defaultMaxSizeMB}MB（以服务端配置为准）
          </p>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={avatarMutation.isPending}
          onClick={() => fileInputRef.current?.click()}
          className="rounded-full border-white/80 bg-white/80 px-4 hover:bg-white"
        >
          {avatarMutation.isPending ? '上传中...' : '选择图片'}
        </Button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="web-profile-username">用户名</Label>
            <Input
              id="web-profile-username"
              value={account.username}
              disabled
              className="font-mono-num h-11 rounded-xl bg-muted/60 text-muted-foreground"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="web-profile-nickname">展示昵称</Label>
            <Input
              id="web-profile-nickname"
              placeholder="输入你的昵称"
              className="h-11 rounded-xl border-input/80 bg-white/85 px-3.5 focus-visible:bg-white"
              aria-invalid={Boolean(form.formState.errors.nickname)}
              {...form.register('nickname')}
            />
            {form.formState.errors.nickname && (
              <p className="text-xs text-destructive">
                {form.formState.errors.nickname.message}
              </p>
            )}
          </div>
        </div>

        <div className="flex justify-end pt-1">
          <Button
            type="submit"
            disabled={nicknameMutation.isPending || !form.formState.isDirty}
            className="prism-primary-btn prism-glint h-10 rounded-full border-0 px-6 text-sm font-medium"
          >
            {nicknameMutation.isPending ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Save className="size-4" />
            )}
            保存资料
          </Button>
        </div>
      </form>
    </div>
  )
}
