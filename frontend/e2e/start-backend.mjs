import { spawn, spawnSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const backendDir = path.resolve(__dirname, '../../backend')
const backendPort = Number(process.env.E2E_BACKEND_PORT || 18080)
const webPort = Number(process.env.E2E_WEB_PORT || 15173)
const adminPort = Number(process.env.E2E_ADMIN_PORT || 15174)

const tempDir = process.env.E2E_RUNTIME_DIR
  ? path.resolve(process.env.E2E_RUNTIME_DIR)
  : mkdtempSync(path.join(os.tmpdir(), 'campus-mall-e2e-'))
if (process.env.E2E_RUNTIME_DIR) {
  rmSync(tempDir, { recursive: true, force: true })
  mkdirSync(tempDir, { recursive: true })
}
const dbPath = path.join(tempDir, 'e2e.db').replaceAll('\\', '/')
const uploadDir = path.join(tempDir, 'uploads').replaceAll('\\', '/')
const logPath = path.join(tempDir, 'app.log').replaceAll('\\', '/')
const configPath = path.join(tempDir, 'config.yaml')
const binaryPath = path.join(
  tempDir,
  process.platform === 'win32' ? 'server.exe' : 'server',
)
const authSecret = randomBytes(32).toString('hex')

// 大小写不敏感剥离 CAMPUS_MALL_*，防止 Windows 下小写/混合大小写变量覆盖临时配置
const isolatedEnv = Object.fromEntries(
  Object.entries(process.env).filter(
    ([key]) => !key.toUpperCase().startsWith('CAMPUS_MALL_'),
  ),
)

const yamlContent = `server:
  addr: ":${backendPort}"
  mode: "debug"
  cors_allowed_origins:
    - "http://localhost:${webPort}"
    - "http://127.0.0.1:${webPort}"
    - "http://localhost:${adminPort}"
    - "http://127.0.0.1:${adminPort}"

database:
  path: "${dbPath}"
  log_sql: false

auth:
  secret: "${authSecret}"
  issuer: "campus-mall-e2e"
  access_ttl: "30m"
  refresh_ttl: "168h"

seed:
  username: "e2e_admin"
  password: "Admin@123456"
  nickname: "测试管理员"

upload:
  dir: "${uploadDir}"
  url_prefix: "/uploads"
  max_size_mb: 10

order:
  pay_timeout: "15m"
  auto_complete_after: "24h"

ai:
  enabled: false

log:
  level: "info"
  format: "text"
  console: true
  file_enabled: false
  file_path: "${logPath}"
`

writeFileSync(configPath, yamlContent, 'utf8')

function removeTempDir() {
  try {
    rmSync(tempDir, { recursive: true, force: true })
  } catch {
    // 忽略 Windows 下退出瞬间文件句柄短暂占用
  }
}

console.log(`[e2e] 使用隔离临时目录: ${tempDir}`)
console.log('[e2e] 正在灌入隔离演示数据...')

const seedResult = spawnSync('go', ['run', './cmd/seed', '-config', configPath], {
  cwd: backendDir,
  env: isolatedEnv,
  stdio: 'inherit',
  shell: false,
})

if (seedResult.status !== 0) {
  removeTempDir()
  process.exit(seedResult.status ?? 1)
}

console.log('[e2e] 正在编译隔离后端二进制...')

const buildResult = spawnSync(
  'go',
  ['build', '-o', binaryPath, './cmd/server'],
  {
    cwd: backendDir,
    env: isolatedEnv,
    stdio: 'inherit',
    shell: false,
  },
)

if (buildResult.status !== 0) {
  removeTempDir()
  process.exit(buildResult.status ?? 1)
}

console.log(`[e2e] 正在启动隔离后端 (http://127.0.0.1:${backendPort})...`)

// 直接运行编译产物，避免 go run 产生中间孙进程导致端口残留
const server = spawn(binaryPath, ['-config', configPath], {
  cwd: backendDir,
  env: isolatedEnv,
  stdio: 'inherit',
  detached: false,
  shell: false,
})

let cleaned = false
function cleanup(exitCode = 0) {
  if (cleaned) return
  cleaned = true

  if (server.pid && server.exitCode === null) {
    if (process.platform === 'win32') {
      spawnSync('taskkill', ['/PID', String(server.pid), '/T', '/F'], {
        stdio: 'ignore',
      })
    } else {
      try {
        server.kill('SIGTERM')
      } catch {
        // 进程可能已退出
      }
    }
  }
  setTimeout(() => {
    removeTempDir()
    process.exit(exitCode)
  }, 200)
}

process.on('SIGINT', () => cleanup(0))
process.on('SIGTERM', () => cleanup(0))
server.on('exit', (code) => {
  if (!cleaned) {
    cleanup(code ?? 0)
  }
})
