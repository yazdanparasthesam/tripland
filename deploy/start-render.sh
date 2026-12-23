#!/usr/bin/env bash
# Run both services in one experimental Render instance; AI is loopback-only.
set -euo pipefail
cd "$(dirname "$0")/.."
export AI_SERVICE_URL=http://127.0.0.1:18001
(cd ai-service && exec python -m uvicorn app.main:app --host 127.0.0.1 --port 18001) &
ai_pid=$!
(cd backend && exec python -m uvicorn config.asgi:application --host 0.0.0.0 --port "${PORT:-8002}" --no-proxy-headers) &
backend_pid=$!
cleanup() { kill "$ai_pid" "$backend_pid" 2>/dev/null || true; wait || true; }
trap cleanup EXIT INT TERM
set +e
wait -n "$ai_pid" "$backend_pid"
status=$?
set -e
exit "$status"
