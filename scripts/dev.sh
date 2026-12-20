#!/usr/bin/env bash
# Campus Mall 一键启动脚本（macOS / Linux）
# 同时启动 Go 后端（:8080）、C 端商城（:5173）与 B 端后台（:5174），Ctrl+C 或任一子服务异常退出时统一回收

set -euo pipefail
set -m

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "${SCRIPT_DIR}/.." && pwd)"
BACKEND_DIR="${REPO_ROOT}/backend"
FRONTEND_DIR="${REPO_ROOT}/frontend"
LOCAL_CONFIG="${BACKEND_DIR}/configs/config.local.yaml"

if [[ ! -f "${LOCAL_CONFIG}" && -z "${CAMPUS_MALL_AUTH_SECRET:-}" ]]; then
  echo "[提示] 未检测到 backend/configs/config.local.yaml，且未设置 CAMPUS_MALL_AUTH_SECRET，后端可能无法启动。"
fi

PIDS=()
CLEANED=0

cleanup() {
  if [[ "${CLEANED}" -eq 1 ]]; then
    return
  fi
  CLEANED=1
  echo ""
  echo "正在停止全部服务..."
  for pid in "${PIDS[@]:-}"; do
    if kill -0 "${pid}" 2>/dev/null; then
      # 结束整个进程组，确保 go run / pnpm 派生的服务进程一并退出
      kill -TERM -- "-${pid}" 2>/dev/null || kill -TERM "${pid}" 2>/dev/null || true
    fi
  done
  wait 2>/dev/null || true
}

trap cleanup EXIT INT TERM

echo "启动 Go 后端 (http://localhost:8080) ..."
(cd "${BACKEND_DIR}" && exec go run ./cmd/server) &
PIDS+=($!)

echo "启动 Web C 端 (http://localhost:5173) ..."
(cd "${FRONTEND_DIR}" && exec pnpm dev:web) &
PIDS+=($!)

echo "启动 Web B 端 (http://localhost:5174) ..."
(cd "${FRONTEND_DIR}" && exec pnpm dev:admin) &
PIDS+=($!)

echo ""
echo "服务已启动，按 Ctrl+C 停止全部进程。"

# 轮询任一子进程是否异常退出，兼容 macOS 默认 bash 3.2（无 wait -n）
while true; do
  for pid in "${PIDS[@]}"; do
    if ! kill -0 "${pid}" 2>/dev/null; then
      echo "子服务 (PID ${pid}) 已退出，正在回收其余服务..."
      exit 1
    fi
  done
  sleep 0.5
done
