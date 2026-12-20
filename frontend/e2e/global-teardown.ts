import { rmSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'

export const E2E_RUNTIME_DIR = path.join(os.tmpdir(), 'campus-mall-e2e')

export default async function globalTeardown() {
  try {
    rmSync(E2E_RUNTIME_DIR, { recursive: true, force: true })
  } catch {
    // 忽略 Windows 下退出瞬间 SQLite 句柄短暂占用
  }
}
