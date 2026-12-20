import { ADDRESS_RULES, ORDER_RULES } from '@campus-mall/shared'
import { z } from 'zod'

export const checkoutSchema = z
  .object({
    fulfillment_type: z.enum(['DELIVERY', 'PICKUP']),
    address_id: z.string(),
    recipient_name: z.string().trim(),
    recipient_phone: z.string().trim(),
    remark: z
      .string()
      .trim()
      .max(ORDER_RULES.remarkMax, `备注最多 ${ORDER_RULES.remarkMax} 个字符`),
  })
  .superRefine((values, ctx) => {
    if (values.fulfillment_type === 'DELIVERY') {
      if (!values.address_id) {
        ctx.addIssue({
          code: 'custom',
          path: ['address_id'],
          message: '请选择收货地址',
        })
      }
      return
    }
    if (!values.recipient_name) {
      ctx.addIssue({
        code: 'custom',
        path: ['recipient_name'],
        message: '请输入自提联系人姓名',
      })
    } else if (values.recipient_name.length > ADDRESS_RULES.recipientNameMax) {
      ctx.addIssue({
        code: 'custom',
        path: ['recipient_name'],
        message: `联系人姓名最多 ${ADDRESS_RULES.recipientNameMax} 个字符`,
      })
    }
    if (!ADDRESS_RULES.phonePattern.test(values.recipient_phone)) {
      ctx.addIssue({
        code: 'custom',
        path: ['recipient_phone'],
        message: '请输入有效的 11 位中国大陆手机号',
      })
    }
  })

export type CheckoutFormValues = z.infer<typeof checkoutSchema>

export const cancelOrderSchema = z.object({
  reason: z
    .string()
    .trim()
    .max(
      ORDER_RULES.cancelReasonMax,
      `取消原因最多 ${ORDER_RULES.cancelReasonMax} 个字符`,
    ),
})

export type CancelOrderFormValues = z.infer<typeof cancelOrderSchema>
