import { CREDENTIAL_RULES } from '@campus-mall/shared'
import { z } from 'zod'

export const loginSchema = z.object({
  username: z.string().trim().min(1, '请输入用户名'),
  password: z.string().min(1, '请输入密码'),
})

export type LoginFormValues = z.infer<typeof loginSchema>

export const registerSchema = z
  .object({
    username: z
      .string()
      .min(
        CREDENTIAL_RULES.usernameMin,
        `用户名至少 ${CREDENTIAL_RULES.usernameMin} 位`,
      )
      .max(
        CREDENTIAL_RULES.usernameMax,
        `用户名最多 ${CREDENTIAL_RULES.usernameMax} 位`,
      )
      .regex(
        CREDENTIAL_RULES.visibleAsciiRegex,
        '仅允许英文字母、数字及常见符号',
      ),
    nickname: z
      .string()
      .trim()
      .max(
        CREDENTIAL_RULES.nicknameMax,
        `昵称最多 ${CREDENTIAL_RULES.nicknameMax} 个字符`,
      ),
    password: z
      .string()
      .min(
        CREDENTIAL_RULES.passwordMin,
        `密码至少 ${CREDENTIAL_RULES.passwordMin} 位`,
      )
      .max(
        CREDENTIAL_RULES.passwordMax,
        `密码最多 ${CREDENTIAL_RULES.passwordMax} 位`,
      )
      .regex(
        CREDENTIAL_RULES.visibleAsciiRegex,
        '仅允许英文字母、数字及常见符号',
      ),
    confirmPassword: z.string().min(1, '请再次输入密码'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ['confirmPassword'],
    message: '两次输入的密码不一致',
  })

export type RegisterFormValues = z.infer<typeof registerSchema>
