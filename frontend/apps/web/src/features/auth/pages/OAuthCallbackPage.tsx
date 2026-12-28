import { useEffect, useRef, useState } from 'react'
import {
  AUTH_METHOD_LABELS,
  applyAuthSessionIfSignedOut,
  isApiError,
  resolveSafeRedirect,
  type OAuthProvider,
} from '@campus-mall/shared'
import { Button } from '@campus-mall/ui/components/button'
import { useMutation } from '@tanstack/react-query'
import { Loader2 } from 'lucide-react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { toast } from 'sonner'
import { AuthSplitCard } from '@/features/auth/components/AuthSplitCard'
import {
  consumeOAuthState,
  getOAuthErrorMessage,
  isOAuthProvider,
} from '@/features/auth/oauth'
import { authApi, useAuthStore } from '@/lib/runtime'

type CallbackPhase =
  | { kind: 'working'; message: string }
  | { kind: 'error'; message: string; backTo: string; backLabel: string }

type CallbackError = Extract<CallbackPhase, { kind: 'error' }>

const DEFAULT_ERROR_MESSAGE = '第三方登录未完成，请重试'

class OAuthSourceMismatchError extends Error {}

export function OAuthCallbackPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const startedRef = useRef(false)
  const session = useAuthStore((state) => state.session)
  const [asyncError, setAsyncError] = useState<CallbackError | null>(null)

  const status = searchParams.get('status')
  const errorCode = searchParams.get('error')
  const intent = searchParams.get('intent')
  const providerParam = searchParams.get('provider')
  const provider = isOAuthProvider(providerParam) ? providerParam : null
  const stateParam = searchParams.get('state')
  const returnPath = resolveSafeRedirect(
    searchParams.get('return_to'),
    '/',
  )
  const [exchangeCode] = useState(() =>
    status === 'success'
      ? new URLSearchParams(window.location.hash.slice(1)).get('code')
      : null,
  )

  const exchangeMutation = useMutation({
    mutationFn: async (code: string) => {
      const expectedState = consumeOAuthState('login', provider)
      if (!provider || !stateParam || expectedState !== stateParam) {
        throw new OAuthSourceMismatchError('授权来源校验失败，请重新登录')
      }
      return authApi.exchangeOAuthCode(code)
    },
    meta: { silentError: true },
  })

  const bindSyncMutation = useMutation({
    mutationFn: async () => {
      const expectedState = consumeOAuthState('bind', provider)
      if (!provider || !stateParam || expectedState !== stateParam) {
        throw new OAuthSourceMismatchError('授权来源校验失败，请重新发起绑定')
      }
      return authApi.getMe()
    },
    meta: { silentError: true },
  })

  const staticError = deriveStaticCallbackError({
    status,
    hasExchangeCode: Boolean(exchangeCode),
    hasSession: Boolean(session),
    errorCode,
    intent,
    provider,
  })
  const phase: CallbackPhase = asyncError ??
    staticError ?? {
      kind: 'working',
      message:
        status === 'bound' ? '正在同步账号登录方式' : '正在建立登录会话',
    }

  useEffect(() => {
    if (startedRef.current) {
      return
    }
    startedRef.current = true

    if (status === 'success' && exchangeCode) {
      window.history.replaceState(
        null,
        '',
        `${window.location.pathname}${window.location.search}`,
      )
      exchangeMutation.mutate(exchangeCode, {
        onSuccess: (session) => {
          if (!applyAuthSessionIfSignedOut(useAuthStore, session)) {
            toast.info('当前已有登录账号，未切换登录状态')
            void navigate('/', { replace: true })
            return
          }
          toast.success(
            `欢迎，${session.account.nickname || session.account.username}`,
          )
          void navigate(returnPath, { replace: true })
        },
        onError: (error) => {
          setAsyncError({
            kind: 'error',
            message:
              isApiError(error) || error instanceof OAuthSourceMismatchError
                ? error.message
                : '登录凭证兑换失败，请重试',
            backTo: '/login',
            backLabel: '返回登录',
          })
        },
      })
      return
    }

    if (status === 'bound' && session) {
      const label = provider ? AUTH_METHOD_LABELS[provider] : '第三方账号'
      bindSyncMutation.mutate(undefined, {
        onSuccess: (account) => {
          useAuthStore.getState().updateAccount(account)
          toast.success(`${label} 已绑定`)
          void navigate('/profile?tab=security', { replace: true })
        },
        onError: (error) => {
          if (error instanceof OAuthSourceMismatchError) {
            setAsyncError({
              kind: 'error',
              message: error.message,
              backTo: '/profile?tab=security',
              backLabel: '返回账号安全',
            })
            return
          }
          const detail = isApiError(error) ? `：${error.message}` : ''
          setAsyncError({
            kind: 'error',
            message: `绑定结果已返回，但刷新账号信息失败${detail}`,
            backTo: '/profile?tab=security',
            backLabel: '返回账号安全',
          })
        },
      })
      return
    }
    if (provider) {
      consumeOAuthState(intent === 'bind' ? 'bind' : 'login', provider)
    }
  }, [
    bindSyncMutation,
    errorCode,
    exchangeCode,
    exchangeMutation,
    intent,
    navigate,
    provider,
    returnPath,
    session,
    stateParam,
    status,
  ])

  return (
    <AuthSplitCard
      title={phase.kind === 'working' ? '正在完成第三方授权' : '第三方授权未完成'}
      footer={
        phase.kind === 'error' ? (
          <Link
            to={phase.backTo}
            className="font-semibold text-primary underline-offset-4 hover:underline"
          >
            {phase.backLabel}
          </Link>
        ) : (
          <span>请保持当前页面打开</span>
        )
      }
    >
      <div className="flex flex-col items-center gap-4 py-4 text-center">
        {phase.kind === 'working' ? (
          <>
            <Loader2 className="size-7 animate-spin text-primary" />
            <p className="text-sm text-muted-foreground">{phase.message}</p>
          </>
        ) : (
          <>
            <p className="text-sm leading-relaxed text-destructive">
              {phase.message}
            </p>
            <Button asChild variant="outline" className="rounded-full bg-white">
              <Link to={phase.backTo}>{phase.backLabel}</Link>
            </Button>
          </>
        )}
      </div>
    </AuthSplitCard>
  )
}

interface StaticCallbackErrorInput {
  status: string | null
  hasExchangeCode: boolean
  hasSession: boolean
  errorCode: string | null
  intent: string | null
  provider: OAuthProvider | null
}

function deriveStaticCallbackError({
  status,
  hasExchangeCode,
  hasSession,
  errorCode,
  intent,
  provider,
}: StaticCallbackErrorInput): CallbackError | null {
  if (status === 'success') {
    return hasExchangeCode
      ? null
      : {
          kind: 'error',
          message: '缺少登录交换码，请重新登录',
          backTo: '/login',
          backLabel: '返回登录',
        }
  }
  if (status === 'bound') {
    return hasSession
      ? null
      : {
          kind: 'error',
          message: '请先登录后再管理第三方绑定',
          backTo: '/login',
          backLabel: '前往登录',
        }
  }
  const bindingFlow = intent === 'bind' && hasSession
  return {
    kind: 'error',
    message:
      status === 'error'
        ? getOAuthErrorMessage(errorCode, provider)
        : DEFAULT_ERROR_MESSAGE,
    backTo: bindingFlow ? '/profile?tab=security' : '/login',
    backLabel: bindingFlow ? '返回账号安全' : '返回登录',
  }
}
