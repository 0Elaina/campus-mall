import type { Account } from '@campus-mall/shared'
import { KeyRound, ShieldCheck } from 'lucide-react'
import { OAuthBindings } from '@/features/account/components/OAuthBindings'
import { SecurityForm } from '@/features/account/components/SecurityForm'

interface AccountSecurityProps {
  account: Account
}

export function AccountSecurity({ account }: AccountSecurityProps) {
  const hasPassword = account.auth_methods.includes('password')

  return (
    <div className="space-y-6">
      {hasPassword ? (
        <section className="space-y-4">
          <div className="space-y-1">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-foreground">
              <KeyRound className="size-4 text-primary" />
              本地密码
            </h3>
            <p className="text-xs text-muted-foreground">
              用于用户名密码登录，修改后需重新登录
            </p>
          </div>
          <SecurityForm />
        </section>
      ) : (
        <div className="flex items-start gap-3 rounded-2xl border border-primary/15 bg-primary/5 px-4 py-3.5">
          <ShieldCheck className="mt-0.5 size-4.5 shrink-0 text-primary" />
          <div className="space-y-1">
            <p className="text-sm font-medium text-foreground">
              此账号通过第三方登录
            </p>
            <p className="text-xs leading-relaxed text-muted-foreground">
              当前未设置本地密码，请使用已启用的第三方登录方式；请至少保留一种可用登录方式
            </p>
          </div>
        </div>
      )}
      <OAuthBindings />
    </div>
  )
}
