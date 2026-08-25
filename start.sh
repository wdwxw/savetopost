#!/usr/bin/env bash
#
# saveToPost 启动脚本
#   1. 占用端口的旧进程 -> 杀掉
#   2. 依赖缺失 -> 自动安装
#   3. 启动服务并等待就绪
#   4. 打开浏览器
#
# 用法:
#   ./start.sh              # 默认端口 3000
#   ./start.sh 8080         # 指定端口
#   PORT=8080 ./start.sh    # 或用环境变量
#   ./start.sh --no-open    # 不自动开浏览器

set -euo pipefail

# 服务依赖 process.cwd() 定位 public/ 和 data/,必须在项目根目录启动
cd "$(dirname "${BASH_SOURCE[0]}")"

PORT="${PORT:-3000}"
OPEN_BROWSER=1

for arg in "$@"; do
  case "$arg" in
    --no-open) OPEN_BROWSER=0 ;;
    ''|*[!0-9]*) echo "未知参数: $arg" >&2; exit 1 ;;
    *) PORT="$arg" ;;
  esac
done

URL="http://localhost:${PORT}"

# ---------- 1. 释放端口 ----------
PIDS="$(lsof -ti "tcp:${PORT}" -sTCP:LISTEN 2>/dev/null || true)"
if [ -n "$PIDS" ]; then
  echo "==> 端口 ${PORT} 被占用 (PID: ${PIDS//$'\n'/ }),正在结束..."
  # shellcheck disable=SC2086
  kill $PIDS 2>/dev/null || true

  # 最多等 5 秒优雅退出,否则强杀
  for _ in $(seq 1 10); do
    sleep 0.5
    lsof -ti "tcp:${PORT}" -sTCP:LISTEN >/dev/null 2>&1 || break
  done
  STUCK="$(lsof -ti "tcp:${PORT}" -sTCP:LISTEN 2>/dev/null || true)"
  if [ -n "$STUCK" ]; then
    echo "==> 进程未退出,强制结束"
    # shellcheck disable=SC2086
    kill -9 $STUCK 2>/dev/null || true
    sleep 0.5
  fi
fi

# ---------- 2. 依赖 ----------
if [ ! -d node_modules ]; then
  echo "==> 未找到 node_modules,正在安装依赖..."
  if command -v pnpm >/dev/null 2>&1; then
    pnpm install
  else
    npm install
  fi
fi

mkdir -p data public/uploads

# ---------- 3. 启动 ----------
echo "==> 启动 saveToPost (端口 ${PORT})..."
PORT="$PORT" node src/server.js &
SERVER_PID=$!

# Ctrl+C 时一并收掉子进程
trap 'echo; echo "==> 正在停止服务 (PID ${SERVER_PID})"; kill "$SERVER_PID" 2>/dev/null || true' INT TERM

# 等待端口真正可访问,最多 20 秒
READY=0
for _ in $(seq 1 40); do
  if ! kill -0 "$SERVER_PID" 2>/dev/null; then
    echo "==> 服务启动失败,请查看上方日志" >&2
    wait "$SERVER_PID" 2>/dev/null || true
    exit 1
  fi
  if curl -sf -o /dev/null "$URL"; then
    READY=1
    break
  fi
  sleep 0.5
done

if [ "$READY" -ne 1 ]; then
  echo "==> 等待服务就绪超时" >&2
  kill "$SERVER_PID" 2>/dev/null || true
  exit 1
fi

# ---------- 4. 打开浏览器 ----------
echo "==> 服务已就绪: ${URL}"
if [ "$OPEN_BROWSER" -eq 1 ]; then
  if command -v open >/dev/null 2>&1; then
    open "$URL"
  elif command -v xdg-open >/dev/null 2>&1; then
    xdg-open "$URL" >/dev/null 2>&1 || true
  fi
fi

echo "==> 按 Ctrl+C 停止服务"
wait "$SERVER_PID"
