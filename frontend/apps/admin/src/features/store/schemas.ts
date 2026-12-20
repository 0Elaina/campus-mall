import { STORE_RULES } from '@campus-mall/shared'
import { z } from 'zod'

export const storeSettingsSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, '请输入店铺名称')
    .max(STORE_RULES.nameMax, `店铺名称最多 ${STORE_RULES.nameMax} 个字符`),
  status: z.enum(['OPEN', 'CLOSED']),
  business_hours: z
    .string()
    .trim()
    .max(
      STORE_RULES.businessHoursMax,
      `营业时间最多 ${STORE_RULES.businessHoursMax} 个字符`,
    ),
  pickup_address: z
    .string()
    .trim()
    .max(
      STORE_RULES.pickupAddressMax,
      `自提点地址最多 ${STORE_RULES.pickupAddressMax} 个字符`,
    ),
  contact_phone: z
    .string()
    .trim()
    .max(
      STORE_RULES.contactPhoneMax,
      `联系电话最多 ${STORE_RULES.contactPhoneMax} 个字符`,
    ),
  notice: z
    .string()
    .trim()
    .max(STORE_RULES.noticeMax, `置顶公告最多 ${STORE_RULES.noticeMax} 个字符`),
})

export type StoreSettingsFormValues = z.infer<typeof storeSettingsSchema>
