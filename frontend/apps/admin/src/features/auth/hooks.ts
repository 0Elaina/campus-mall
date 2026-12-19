import { useEffect } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { useNavigate } from 'react-router'
import { toast } from 'sonner'
import { authApi, clearLocalSession, useAuthStore } from '@/lib/runtime'

export const authKeys = {
  me: ['private', 'auth', 'me'] as const,
}

export function useSyncCurrentAccount() {
  const accountId = useAuthStore((state) => state.session?.account.id)
  const updateAccount = useAuthStore((state) => state.updateAccount)

  const query = useQuery({
    queryKey: [...authKeys.me, accountId],
    queryFn: () => authApi.getMe(),
    enabled: Boolean(accountId),
    staleTime: 60_000,
    meta: { silentError: true },
  })

  useEffect(() => {
    if (query.data) {
      updateAccount(query.data)
    }
  }, [query.data, updateAccount])

  return query
}

export function useLogout(redirectTo = '/login') {
  const navigate = useNavigate()

  return useMutation({
    mutationFn: async () => {
      const refreshToken = useAuthStore.getState().session?.refresh_token
      if (!refreshToken) {
        return { refreshToken: undefined, serverRevoked: true }
      }
      try {
        await authApi.logout(refreshToken)
        return { refreshToken, serverRevoked: true }
      } catch {
        return { refreshToken, serverRevoked: false }
      }
    },
    meta: { silentError: true },
    onSuccess: ({ refreshToken, serverRevoked }) => {
      const currentRefreshToken = useAuthStore.getState().session?.refresh_token
      if (refreshToken && currentRefreshToken !== refreshToken) {
        return
      }
      clearLocalSession()
      if (serverRevoked) {
        toast.success('已退出管理后台')
      } else {
        toast.warning('已在本地退出，服务端会话注销未确认')
      }
      void navigate(redirectTo, { replace: true })
    },
  })
}
