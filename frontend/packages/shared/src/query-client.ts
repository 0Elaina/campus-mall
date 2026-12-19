import { MutationCache, QueryCache, QueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { isApiError } from './api-error'

export interface RequestMeta {
  silentError?: boolean
}

declare module '@tanstack/react-query' {
  interface Register {
    queryMeta: RequestMeta
    mutationMeta: RequestMeta
  }
}

function notifyError(error: unknown, meta?: RequestMeta): void {
  if (meta?.silentError) {
    return
  }
  if (isApiError(error)) {
    if (error.silent) {
      return
    }
    toast.error(error.message)
    return
  }
  if (error instanceof Error && error.message) {
    toast.error(error.message)
    return
  }
  toast.error('请求失败, 请稍后重试')
}

export function createQueryClient(): QueryClient {
  return new QueryClient({
    queryCache: new QueryCache({
      onError: (error, query) => {
        notifyError(error, query.meta)
      },
    }),
    mutationCache: new MutationCache({
      onError: (error, _variables, _context, mutation) => {
        notifyError(error, mutation.meta)
      },
    }),
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        refetchOnWindowFocus: false,
        retry: (failureCount, error) => {
          if (isApiError(error) && error.status >= 400 && error.status < 500) {
            return false
          }
          return failureCount < 1
        },
      },
      mutations: {
        retry: false,
      },
    },
  })
}
