import type { HttpClient } from '../http/client'
import type { PageResult } from '../types/api'
import type {
  AdjustProductStockPayload,
  AdminProductQuery,
  BatchProductStatusPayload,
  BatchProductStatusResult,
  Category,
  CategoryPayload,
  CreateProductPayload,
  Product,
  PublicProductQuery,
  UpdateProductPayload,
} from '../types/catalog'

export interface CatalogApi {
  listPublicCategories(): Promise<Category[]>
  listPublicProducts(query?: PublicProductQuery): Promise<PageResult<Product>>
  getPublicProduct(id: string): Promise<Product>
  listAdminCategories(): Promise<Category[]>
  createCategory(payload: CategoryPayload): Promise<Category>
  updateCategory(id: string, payload: CategoryPayload): Promise<Category>
  deleteCategory(id: string): Promise<void>
  listAdminProducts(query?: AdminProductQuery): Promise<PageResult<Product>>
  getAdminProduct(id: string): Promise<Product>
  createProduct(payload: CreateProductPayload): Promise<Product>
  updateProduct(id: string, payload: UpdateProductPayload): Promise<Product>
  uploadProductCover(id: string, file: File): Promise<Product>
  batchUpdateProductStatus(
    payload: BatchProductStatusPayload,
  ): Promise<BatchProductStatusResult>
  adjustProductStock(
    id: string,
    payload: AdjustProductStockPayload,
  ): Promise<Product>
}

export function createCatalogApi(http: HttpClient): CatalogApi {
  return {
    listPublicCategories: () =>
      http.get<Category[]>('/categories', { skipAuth: true }),
    listPublicProducts: (query) =>
      http.get<PageResult<Product>>('/products', {
        params: query,
        skipAuth: true,
      }),
    getPublicProduct: (id) =>
      http.get<Product>(`/products/${encodeURIComponent(id)}`, {
        skipAuth: true,
      }),
    listAdminCategories: () => http.get<Category[]>('/admin/categories'),
    createCategory: (payload) =>
      http.post<Category>('/admin/categories', payload),
    updateCategory: (id, payload) =>
      http.put<Category>(`/admin/categories/${encodeURIComponent(id)}`, payload),
    deleteCategory: (id) =>
      http.delete<void>(`/admin/categories/${encodeURIComponent(id)}`),
    listAdminProducts: (query) =>
      http.get<PageResult<Product>>('/admin/products', { params: query }),
    getAdminProduct: (id) =>
      http.get<Product>(`/admin/products/${encodeURIComponent(id)}`),
    createProduct: (payload) => http.post<Product>('/admin/products', payload),
    updateProduct: (id, payload) =>
      http.put<Product>(`/admin/products/${encodeURIComponent(id)}`, payload),
    uploadProductCover: (id, file) => {
      const formData = new FormData()
      formData.append('file', file)
      return http.post<Product>(
        `/admin/products/${encodeURIComponent(id)}/cover`,
        formData,
      )
    },
    batchUpdateProductStatus: (payload) =>
      http.patch<BatchProductStatusResult>('/admin/products/status', payload),
    adjustProductStock: (id, payload) =>
      http.patch<Product>(
        `/admin/products/${encodeURIComponent(id)}/stock`,
        payload,
      ),
  }
}
