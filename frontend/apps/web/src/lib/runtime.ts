import {
  createAccountApi,
  createAddressApi,
  createAuthApi,
  createAuthStore,
  createCartApi,
  createCatalogApi,
  createHttpClient,
  createQueryClient,
  createStoreApi,
  createUseSessionMutation,
  createWalletApi,
  idempotentIntentStore,
} from '@campus-mall/shared'

export const useAuthStore = createAuthStore('USER')
export const http = createHttpClient({ authStore: useAuthStore })
export const queryClient = createQueryClient()

export const authApi = createAuthApi(http)
export const accountApi = createAccountApi(http)
export const addressApi = createAddressApi(http)
export const cartApi = createCartApi(http)
export const storeApi = createStoreApi(http)
export const catalogApi = createCatalogApi(http)
export const walletApi = createWalletApi(http)
export const useSessionMutation = createUseSessionMutation(useAuthStore)

export function clearLocalSession(): void {
  useAuthStore.getState().clearSession()
  idempotentIntentStore.clearAll()
  queryClient.removeQueries({ queryKey: ['private'] })
}
