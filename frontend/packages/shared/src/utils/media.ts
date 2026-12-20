import { AVATAR_RULES } from '../types/auth'

/** 校验上传图片（头像 / 商品封面共用，匹配后端魔数与大小限制） */
export function validateImageFile(file: File): string | null {
  const allowed: readonly string[] = AVATAR_RULES.acceptTypes
  if (!allowed.includes(file.type)) {
    return '仅支持 JPG、PNG、WEBP 或 GIF 格式的图片'
  }
  if (file.size <= 0) {
    return '所选图片为空文件'
  }
  if (file.size > AVATAR_RULES.maxSizeBytes) {
    return `图片大小不能超过 ${AVATAR_RULES.maxSizeMB}MB`
  }
  return null
}
