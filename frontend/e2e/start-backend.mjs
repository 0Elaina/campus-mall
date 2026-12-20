import { spawn, spawnSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const backendDir = path.resolve(__dirname, '../../backend')
const backendPort = Number(process.env.E2E_BACKEND_PORT || 18080)
const webPort = Number(process.env.E2E_WEB_PORT || 15173)
const adminPort = Number(process.env.E2E_ADMIN_PORT || 15174)

const tempDir = mkdtempSync(path.join(os.tmpdir(), 'campus-mall-e2e-'))
const dbPath = path.join(tempDir, 'e2e.db').replaceAll('\\', '/')
const uploadDir = path.join(tempDir, 'uploads').replaceAll('\\', '/')
const logPath = path.join(tempDir, 'app.log').replaceAll('\\', '/')
const configPath = path.join(tempDir, 'config.yaml')
const authSecret = randomBytes(32).toString('hex')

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
    // 忽略 Windows 下退出瞬间 SQLite 句柄短暂占用
  }
}

console.log(`[e2e] 使用隔离临时目录: ${tempDir}`)
console.log('[e2e] 正在灌入隔离演示数据...')

const seedResult = spawnSync('go', ['run', './cmd/seed', '-config', configPath], {
  cwd: backendDir,
  stdio: 'inherit',
  shell: false,
})

if (seedResult.status !== 0) {
  removeTempDir()
  process.exit(seedResult.status ?? 1)
}

console.log(`[e2e] 正在启动隔离后端 (http://127.0.0.1:${backendPort})...`)

const isWindows = process.platform === 'win32'
const server = spawn('go', ['run', './cmd/server', '-config', configPath], {
  cwd: backendDir,
  stdio: 'inherit',
  detached: !isWindows,
  shell: false,
})

let cleaned = false
function cleanup(exitCode = 0) {
  if (cleaned) return
  cleaned = true

  if (server.pid && server.exitCode === null) {
    if (isWindows) {
      spawnSync('taskkill', ['/PID', String(server.pid), '/T', '/F'], {
        stdio: 'ignore',
      })
    } else {
      try {
        process.kill(-server.pid, 'SIGTERM')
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
