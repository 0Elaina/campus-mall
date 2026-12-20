import { WALLET_RULES, parseYuanToCents } from '@campus-mall/shared'
import { z } from 'zod'

export const rechargeSchema = z.object({
  amount_yuan: z
    .string()
    .trim()
    .min(1, '请输入充值金额')
    .superRefine((raw, ctx) => {
      const cents = parseYuanToCents(raw)
      if (cents === null || cents <= 0) {
        ctx.addIssue({
          code: 'custom',
          message: '请输入大于 0 的金额，最多两位小数',
        })
        return
      }
      if (cents > WALLET_RULES.maxRechargeCents) {
        ctx.addIssue({
          code: 'custom',
          message: `单次充值上限为 ¥${(WALLET_RULES.maxRechargeCents / 100).toFixed(2)}`,
        })
      }
    }),
  remark: z
    .string()
    .trim()
    .max(WALLET_RULES.remarkMax, `备注最多 ${WALLET_RULES.remarkMax} 个字符`),
})

export type RechargeFormValues = z.infer<typeof rechargeSchema>
