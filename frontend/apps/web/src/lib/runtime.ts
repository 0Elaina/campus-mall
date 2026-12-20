import {
  createAccountApi,
  createAddressApi,
  createAiApi,
  createAuthApi,
  createAuthStore,
  createCartApi,
  createCatalogApi,
  createHttpClient,
  createOrderApi,
  createQueryClient,
  createStoreApi,
  createWalletApi,
} from '@campus-mall/shared'

export const useAuthStore = createAuthStore('USER')
export const http = createHttpClient({ authStore: useAuthStore })
export const queryClient = createQueryClient()

export const authApi = createAuthApi(http)
export const accountApi = createAccountApi(http)
export const addressApi = createAddressApi(http)
export const aiApi = createAiApi(http, useAuthStore)
export const cartApi = createCartApi(http)
export const storeApi = createStoreApi(http)
export const catalogApi = createCatalogApi(http)
export const orderApi = createOrderApi(http)
export const walletApi = createWalletApi(http)

export function clearLocalSession(): void {
  useAuthStore.getState().clearSession()
  queryClient.removeQueries({ queryKey: ['private'] })
}
