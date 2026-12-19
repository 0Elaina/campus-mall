/** 仅允许安全的站内相对路径回跳，防止开放重定向。 */
export function resolveSafeRedirect(
  candidate: unknown,
  fallback = '/',
): string {
  if (typeof candidate !== 'string') {
    return fallback
  }
  const trimmed = candidate.trim()
  if (!trimmed.startsWith('/') || trimmed.startsWith('//')) {
    return fallback
  }
  return trimmed
}

/** 取账号昵称或用户名的首字符作为头像兜底占位。 */
export function getAccountInitials(
  nickname: string,
  username: string,
): string {
  const source = (nickname || username || 'CM').trim()
  if (/^[A-Za-z0-9]/.test(source)) {
    return source.slice(0, 2).toUpperCase()
  }
  return Array.from(source).slice(0, 1).join('') || 'CM'
}
