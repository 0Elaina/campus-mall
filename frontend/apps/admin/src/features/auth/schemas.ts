import { z } from 'zod'

export const loginSchema = z.object({
  username: z.string().trim().min(1, '请输入管理员用户名'),
  password: z.string().min(1, '请输入登录密码'),
})

export type LoginFormValues = z.infer<typeof loginSchema>
