import { WALLET_RULES, parseYuanToCents } from '@campus-mall/shared'
import { z } from 'zod'

export const adjustWalletSchema = z.object({
  direction: z.enum(['IN', 'OUT']),
  amount_yuan: z
    .string()
    .trim()
    .min(1, '请输入调账金额')
    .superRefine((raw, ctx) => {
      const cents = parseYuanToCents(raw)
      if (cents === null || cents <= 0) {
        ctx.addIssue({
          code: 'custom',
          message: '请输入大于 0 的金额，最多两位小数',
        })
      }
    }),
  remark: z
    .string()
    .trim()
    .min(1, '请填写调账原因')
    .max(WALLET_RULES.remarkMax, `调账原因最多 ${WALLET_RULES.remarkMax} 个字符`),
})

export type AdjustWalletFormValues = z.infer<typeof adjustWalletSchema>
