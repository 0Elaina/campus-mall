import { ADDRESS_RULES } from '@campus-mall/shared'
import { z } from 'zod'

export const addressSchema = z.object({
  recipient_name: z
    .string()
    .trim()
    .min(1, '请输入收货人姓名')
    .max(
      ADDRESS_RULES.recipientNameMax,
      `收货人姓名最多 ${ADDRESS_RULES.recipientNameMax} 个字符`,
    ),
  phone: z
    .string()
    .trim()
    .regex(ADDRESS_RULES.phonePattern, '请输入有效的 11 位中国大陆手机号'),
  building: z
    .string()
    .trim()
    .min(1, '请输入宿舍楼栋或区域')
    .max(
      ADDRESS_RULES.buildingMax,
      `宿舍楼栋最多 ${ADDRESS_RULES.buildingMax} 个字符`,
    ),
  room: z
    .string()
    .trim()
    .min(1, '请输入宿舍门牌号')
    .max(
      ADDRESS_RULES.roomMax,
      `宿舍门牌号最多 ${ADDRESS_RULES.roomMax} 个字符`,
    ),
  is_default: z.boolean(),
})

export type AddressFormValues = z.infer<typeof addressSchema>
