import {
  AUTH_METHOD_LABELS,
  type OAuthProvider,
} from '@campus-mall/shared'
import { Button } from '@campus-mall/ui/components/button'
import { OAuthProviderIcon } from '@campus-mall/ui/components/oauth-provider-icon'
import { useMutation } from '@tanstack/react-query'
import { Loader2 } from 'lucide-react'
import { authApi } from '@/lib/runtime'
import {
  rememberOAuthState,
  useOAuthProviders,
} from '@/features/auth/oauth'

interface OAuthButtonsProps {
  purpose: 'login' | 'register'
  returnTo: string
}

export function OAuthButtons({ purpose, returnTo }: OAuthButtonsProps) {
  const providersQuery = useOAuthProviders()
  const startMutation = useMutation({
    mutationFn: (provider: OAuthProvider) =>
      authApi.startOAuthLogin(provider, { return_to: returnTo }),
    onSuccess: (result, provider) => {
      rememberOAuthState('login', provider, result.state)
      window.location.assign(result.authorize_url)
    },
  })

  const providers = providersQuery.data ?? []
  if (providers.length === 0) {
    return null
  }

  return (
    <div className="space-y-3">
      <div className="space-y-2">
        {providers.map((provider) => {
          const pending =
            startMutation.isPending && startMutation.variables === provider
          return (
            <Button
              key={provider}
              type="button"
              variant="outline"
              disabled={startMutation.isPending}
              onClick={() => startMutation.mutate(provider)}
              className="h-11 w-full rounded-full border-white/90 bg-white/85 text-sm font-semibold text-foreground shadow-xs hover:bg-white"
            >
              {pending ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <OAuthProviderIcon provider={provider} />
              )}
              使用 {AUTH_METHOD_LABELS[provider]}{' '}
              {purpose === 'login' ? '登录' : '注册'}
            </Button>
          )
        })}
      </div>
      <p className="text-center text-xs leading-relaxed text-muted-foreground">
        首次使用第三方账号将自动创建 Campus Mall 账号；已有账号请先登录后在账号安全中绑定
      </p>
      <div className="flex items-center gap-3 py-1 text-[11px] text-muted-foreground">
        <span className="h-px flex-1 bg-border/80" />
        或使用用户名密码{purpose === 'login' ? '登录' : '注册'}
        <span className="h-px flex-1 bg-border/80" />
      </div>
    </div>
  )
}
