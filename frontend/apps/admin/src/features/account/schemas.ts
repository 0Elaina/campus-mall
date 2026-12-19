import { AVATAR_RULES, CREDENTIAL_RULES } from '@campus-mall/shared'
import { z } from 'zod'

export const profileSchema = z.object({
  nickname: z
    .string()
    .trim()
    .min(1, '请输入昵称')
    .max(
      CREDENTIAL_RULES.nicknameMax,
      `昵称最多 ${CREDENTIAL_RULES.nicknameMax} 个字符`,
    ),
})

export type ProfileFormValues = z.infer<typeof profileSchema>

export const changePasswordSchema = z
  .object({
    oldPassword: z.string().min(1, '请输入当前密码'),
    newPassword: z
      .string()
      .min(
        CREDENTIAL_RULES.passwordMin,
        `新密码至少 ${CREDENTIAL_RULES.passwordMin} 位`,
      )
      .max(
        CREDENTIAL_RULES.passwordMax,
        `新密码最多 ${CREDENTIAL_RULES.passwordMax} 位`,
      )
      .regex(
        CREDENTIAL_RULES.visibleAsciiRegex,
        '仅允许英文字母、数字及常见符号',
      ),
    confirmPassword: z.string().min(1, '请再次输入新密码'),
  })
  .refine((data) => data.newPassword !== data.oldPassword, {
    path: ['newPassword'],
    message: '新密码不能与当前密码相同',
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    path: ['confirmPassword'],
    message: '两次输入的新密码不一致',
  })

export type ChangePasswordFormValues = z.infer<typeof changePasswordSchema>

export function validateAvatarFile(file: File): string | null {
  const allowed: readonly string[] = AVATAR_RULES.acceptTypes
  if (!allowed.includes(file.type)) {
    return '仅支持 JPG、PNG、WEBP 或 GIF 格式的图片'
  }
  if (file.size <= 0) {
    return '所选图片为空文件'
  }
  if (file.size > AVATAR_RULES.maxSizeBytes) {
    return `图片大小不能超过 ${AVATAR_RULES.maxSizeMB}MB`
  }
  return null
}
