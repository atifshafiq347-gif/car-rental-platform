#!/usr/bin/env bash
# Start the DriveEasy host (and optionally the Cloudflare tunnel).
# Usage: ./start-server.sh [--tunnel] [--build]
set -euo pipefail
cd "$(dirname "$0")"
exec node backend/scripts/server-manager.mjs start "$@"
