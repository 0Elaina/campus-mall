/** 公共图片上传规则（头像与商品封面共用；格式对齐后端魔数校验，大小上限以服务端 upload.max_size_mb 为准） */
export const IMAGE_UPLOAD_RULES = {
  acceptTypes: ['image/jpeg', 'image/png', 'image/webp', 'image/gif'] as const,
  acceptAttr: 'image/jpeg,image/png,image/webp,image/gif',
  defaultMaxSizeMB: 10,
} as const

export interface ValidateImageOptions {
  /** 可选前端大小上限（MB）；未传时不硬拦，交由服务端 upload.max_size_mb 判定 */
  maxSizeMB?: number
}

/** 校验待上传图片格式、非空及可选大小限制 */
export function validateImageFile(
  file: File,
  options?: ValidateImageOptions,
): string | null {
  const allowed: readonly string[] = IMAGE_UPLOAD_RULES.acceptTypes
  if (!allowed.includes(file.type)) {
    return '仅支持 JPG、PNG、WEBP 或 GIF 格式的图片'
  }
  if (file.size <= 0) {
    return '所选图片为空文件'
  }
  const maxSizeMB = options?.maxSizeMB
  if (typeof maxSizeMB === 'number' && maxSizeMB > 0) {
    const maxBytes = maxSizeMB * 1024 * 1024
    if (file.size > maxBytes) {
      return `图片大小不能超过 ${maxSizeMB}MB`
    }
  }
  return null
}
