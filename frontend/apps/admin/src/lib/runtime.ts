import {
  createAccountApi,
  createAuthApi,
  createAuthStore,
  createHttpClient,
  createQueryClient,
  createStoreApi,
} from '@campus-mall/shared'

export const useAuthStore = createAuthStore('ADMIN')
export const http = createHttpClient({ authStore: useAuthStore })
export const queryClient = createQueryClient()

export const authApi = createAuthApi(http)
export const accountApi = createAccountApi(http)
export const storeApi = createStoreApi(http)

export function clearLocalSession(): void {
  useAuthStore.getState().clearSession()
  queryClient.removeQueries({ queryKey: ['private'] })
}
