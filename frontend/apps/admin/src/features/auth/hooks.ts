import { useEffect } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { useNavigate } from 'react-router'
import { toast } from 'sonner'
import { authApi, clearLocalSession, http, useAuthStore } from '@/lib/runtime'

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
      const initialState = useAuthStore.getState()
      const startedAccountId = initialState.session?.account.id
      const startedSessionKey = initialState.sessionKey
      if (!startedAccountId) {
        return { skipped: true as const, serverRevoked: true }
      }

      await http.waitForPendingRefresh()

      const afterRefresh = useAuthStore.getState()
      if (
        afterRefresh.session?.account.id !== startedAccountId ||
        afterRefresh.sessionKey !== startedSessionKey
      ) {
        return { skipped: true as const, serverRevoked: true }
      }

      const refreshToken = afterRefresh.session.refresh_token
      let serverRevoked = true
      if (refreshToken) {
        try {
          await authApi.logout(refreshToken)
        } catch {
          serverRevoked = false
        }
      }

      return {
        skipped: false as const,
        startedAccountId,
        startedSessionKey,
        serverRevoked,
      }
    },
    meta: { silentError: true },
    onSuccess: (result) => {
      if (result.skipped) {
        return
      }
      const current = useAuthStore.getState()
      if (
        current.session?.account.id !== result.startedAccountId ||
        current.sessionKey !== result.startedSessionKey
      ) {
        return
      }
      clearLocalSession()
      if (result.serverRevoked) {
        toast.success('已退出管理后台')
      } else {
        toast.warning('已在本地退出，服务端会话注销未确认')
      }
      void navigate(redirectTo, { replace: true })
    },
  })
}
