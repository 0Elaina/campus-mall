export type CategoryStatus = 'ACTIVE' | 'DISABLED'

export type ProductStatus = 'ON_SALE' | 'OFF_SALE'

export type ProductSort = 'newest' | 'price_asc' | 'price_desc' | 'sales_desc'

export const CATALOG_RULES = {
  categoryNameMax: 32,
  productNameMax: 80,
  productDescMax: 500,
  batchStatusMax: 50,
  lowStockThreshold: 10,
  publicPageSize: 12,
  adminPageSize: 20,
} as const

export interface Category {
  id: string
  name: string
  sort_order: number
  status: CategoryStatus
  created_at: string
  updated_at: string
}

export interface Product {
  id: string
  category_id: string
  name: string
  description: string
  cover_path: string
  price_cents: number
  stock: number
  sales_count: number
  status: ProductStatus
  created_at: string
  updated_at: string
}

export interface PublicProductQuery {
  page?: number
  page_size?: number
  category_id?: string
  keyword?: string
  sort?: ProductSort
}

export interface AdminProductQuery extends PublicProductQuery {
  status?: ProductStatus
  max_stock?: number
}

export interface CategoryPayload {
  name: string
  sort_order?: number
  status?: CategoryStatus
}

export interface CreateProductPayload {
  category_id: string
  name: string
  description?: string
  price_cents: number
  stock?: number
  status?: ProductStatus
}

export interface UpdateProductPayload {
  category_id: string
  name: string
  description?: string
  price_cents: number
  status?: ProductStatus
}

export interface BatchProductStatusPayload {
  ids: string[]
  status: ProductStatus
}

export interface BatchProductStatusResult {
  updated_count: number
}

export interface AdjustProductStockPayload {
  delta: number
}
