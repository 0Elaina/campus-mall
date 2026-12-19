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
        return
      }
      await authApi.logout(refreshToken)
    },
    meta: { silentError: true },
    onSettled: () => {
      clearLocalSession()
      toast.success('已退出管理后台')
      void navigate(redirectTo, { replace: true })
    },
  })
}
