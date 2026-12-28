import { useState } from 'react'
import {
  AUTH_METHOD_LABELS,
  OAUTH_PROVIDER_ORDER,
  type OAuthProvider,
} from '@campus-mall/shared'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@campus-mall/ui/components/alert-dialog'
import { Badge } from '@campus-mall/ui/components/badge'
import { Button } from '@campus-mall/ui/components/button'
import { OAuthProviderIcon } from '@campus-mall/ui/components/oauth-provider-icon'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Link2, Loader2, RefreshCw, Unlink } from 'lucide-react'
import { toast } from 'sonner'
import {
  isOAuthProvider,
  redirectToOAuth,
  useOAuthProviders,
} from '@/features/auth/oauth'
import { authApi, useAuthStore } from '@/lib/runtime'

export function OAuthBindings() {
  const account = useAuthStore((state) => state.session?.account)
  const providersQuery = useOAuthProviders()
  const queryClient = useQueryClient()
  const [unbindTarget, setUnbindTarget] = useState<OAuthProvider | null>(null)

  const bindMutation = useMutation({
    mutationFn: (provider: OAuthProvider) => authApi.startOAuthBind(provider),
    onSuccess: (result, provider) => {
      redirectToOAuth(result, 'bind', provider)
    },
  })

  const unbindMutation = useMutation({
    mutationFn: (provider: OAuthProvider) => authApi.unbindOAuth(provider),
    onSuccess: (_, provider) => {
      const state = useAuthStore.getState()
      const current = state.session?.account
      if (current) {
        state.updateAccount({
          ...current,
          auth_methods: current.auth_methods.filter(
            (method) => method !== provider,
          ),
        })
      }
      void queryClient.invalidateQueries({
        queryKey: ['private', 'auth', 'me'],
      })
      setUnbindTarget(null)
      toast.success(`${AUTH_METHOD_LABELS[provider]} 已解绑`)
    },
  })

  if (!account) {
    return null
  }

  const boundProviders = account.auth_methods.filter(isOAuthProvider)
  const providerStateKnown = providersQuery.isSuccess
  const enabledProviders = providersQuery.data ?? []
  const usableMethods = providerStateKnown
    ? account.auth_methods.filter(
        (method) =>
          method === 'password' ||
          (isOAuthProvider(method) && enabledProviders.includes(method)),
      )
    : []
  const visibleProviders = OAUTH_PROVIDER_ORDER.filter(
    (provider) =>
      boundProviders.includes(provider) ||
      (providerStateKnown && enabledProviders.includes(provider)),
  )
  if (visibleProviders.length === 0 && !providersQuery.isError) {
    return null
  }

  const busy =
    bindMutation.isPending ||
    unbindMutation.isPending ||
    providersQuery.isFetching
  const targetLabel = unbindTarget
    ? AUTH_METHOD_LABELS[unbindTarget]
    : ''

  return (
    <section className="space-y-4 rounded-2xl border border-border/70 bg-white/55 p-4 sm:p-5">
      <div className="space-y-1">
        <h3 className="flex items-center gap-2 text-sm font-semibold text-foreground">
          <Link2 className="size-4 text-primary" />
          第三方登录
        </h3>
        <p className="text-xs text-muted-foreground">
          绑定后可使用对应第三方账号登录当前 Campus Mall 账号
        </p>
      </div>

      {providersQuery.isError && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-destructive/20 bg-destructive/5 px-3.5 py-2.5 text-xs text-destructive">
          <span>第三方登录方式加载失败，暂不可变更绑定</span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={providersQuery.isFetching}
            onClick={() => void providersQuery.refetch()}
            className="h-8 rounded-full bg-white px-3 text-xs"
          >
            <RefreshCw
              className={`size-3.5 ${providersQuery.isFetching ? 'animate-spin' : ''}`}
            />
            重试
          </Button>
        </div>
      )}

      <div className="space-y-2">
        {visibleProviders.map((provider) => {
          const bound = boundProviders.includes(provider)
          const providerEnabled =
            providerStateKnown && enabledProviders.includes(provider)
          const bindingThis =
            bindMutation.isPending && bindMutation.variables === provider
          const cannotUnbind =
            bound && providerEnabled && usableMethods.length <= 1
          return (
            <div
              key={provider}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border/70 bg-white/75 px-3.5 py-3"
            >
              <div className="flex items-center gap-2.5">
                <span className="flex size-9 items-center justify-center rounded-xl bg-white text-foreground shadow-xs ring-1 ring-border/70">
                  <OAuthProviderIcon provider={provider} className="size-4.5" />
                </span>
                <div>
                  <p className="text-sm font-medium text-foreground">
                    {AUTH_METHOD_LABELS[provider]}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {bound
                      ? !providerStateKnown
                        ? providersQuery.isError
                          ? '提供方状态加载失败，暂不可解绑'
                          : '正在确认提供方状态'
                        : !providerEnabled
                          ? '提供方已停用，仅可解绑'
                          : cannotUnbind
                            ? '当前唯一可用登录方式，无法解绑'
                            : '已绑定，可用于登录'
                      : '尚未绑定'}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {bound && (
                  <Badge
                    variant="outline"
                    className="rounded-full border-emerald-500/25 bg-status-open-soft px-2.5 py-0.5 text-[11px] font-medium text-status-open"
                  >
                    已绑定
                  </Badge>
                )}
                {bound ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={busy || !providerStateKnown || cannotUnbind}
                    onClick={() => setUnbindTarget(provider)}
                    className="h-8 rounded-full bg-white px-3 text-xs"
                  >
                    <Unlink className="size-3.5" />
                    解绑
                  </Button>
                ) : (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={busy}
                    onClick={() => bindMutation.mutate(provider)}
                    className="h-8 rounded-full bg-white px-3 text-xs"
                  >
                    {bindingThis ? (
                      <Loader2 className="size-3.5 animate-spin" />
                    ) : (
                      <Link2 className="size-3.5" />
                    )}
                    绑定
                  </Button>
                )}
              </div>
            </div>
          )
        })}
      </div>

      <p className="text-xs leading-relaxed text-muted-foreground">
        解绑只影响之后的登录方式，不会退出当前设备；被解绑的第三方账号再次登录时会创建新的 Campus Mall 账号
      </p>

      <AlertDialog
        open={Boolean(unbindTarget)}
        onOpenChange={(open) => {
          if (!open && !unbindMutation.isPending) {
            setUnbindTarget(null)
          }
        }}
      >
        <AlertDialogContent className="glass-panel rounded-[1.75rem]">
          <AlertDialogHeader>
            <AlertDialogTitle>解绑 {targetLabel}</AlertDialogTitle>
            <AlertDialogDescription>
              解绑后，该 {targetLabel}{' '}
              账号再次登录将创建一个新的 Campus Mall
              账号；当前设备的登录状态不受影响。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel
              disabled={unbindMutation.isPending}
              className="rounded-full"
            >
              取消
            </AlertDialogCancel>
            <AlertDialogAction
              disabled={unbindMutation.isPending}
              onClick={(event) => {
                event.preventDefault()
                if (unbindTarget) {
                  unbindMutation.mutate(unbindTarget)
                }
              }}
              className="rounded-full bg-destructive text-white hover:bg-destructive/90"
            >
              {unbindMutation.isPending ? '解绑中...' : '确认解绑'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  )
}
