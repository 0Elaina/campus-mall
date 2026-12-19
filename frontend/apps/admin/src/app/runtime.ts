import {
  createAuthStore,
  createHttpClient,
  createQueryClient,
} from '@campus-mall/shared'

export const useAuthStore = createAuthStore('ADMIN')
export const http = createHttpClient({ authStore: useAuthStore })
export const queryClient = createQueryClient()
