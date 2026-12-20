import { CATALOG_RULES, parseYuanToCents } from '@campus-mall/shared'
import { z } from 'zod'

export const categorySchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, '请输入分类名称')
    .max(
      CATALOG_RULES.categoryNameMax,
      `分类名称最多 ${CATALOG_RULES.categoryNameMax} 个字符`,
    ),
  sort_order: z
    .string()
    .trim()
    .refine((value) => value === '' || /^-?\d+$/.test(value), {
      message: '排序值须为整数',
    }),
  status: z.enum(['ACTIVE', 'DISABLED']),
})

export type CategoryFormValues = z.infer<typeof categorySchema>

export const productFormSchema = z.object({
  category_id: z.string().min(1, '请选择商品分类'),
  name: z
    .string()
    .trim()
    .min(1, '请输入商品名称')
    .max(
      CATALOG_RULES.productNameMax,
      `商品名称最多 ${CATALOG_RULES.productNameMax} 个字符`,
    ),
  description: z
    .string()
    .trim()
    .max(
      CATALOG_RULES.productDescMax,
      `商品简介最多 ${CATALOG_RULES.productDescMax} 个字符`,
    ),
  price_yuan: z
    .string()
    .trim()
    .min(1, '请输入商品价格')
    .refine((value) => parseYuanToCents(value) !== null, {
      message: '请输入有效金额（最多两位小数）',
    }),
  stock: z
    .string()
    .trim()
    .refine((value) => value === '' || /^\d+$/.test(value), {
      message: '初始库存须为非负整数',
    }),
  status: z.enum(['ON_SALE', 'OFF_SALE']),
})

export type ProductFormValues = z.infer<typeof productFormSchema>

export const stockDeltaSchema = z.object({
  delta: z
    .string()
    .trim()
    .min(1, '请输入库存变更数量')
    .refine((value) => /^-?\d+$/.test(value) && Number(value) !== 0, {
      message: '须为非零整数（正数补货，负数扣减）',
    }),
})

export type StockDeltaFormValues = z.infer<typeof stockDeltaSchema>
