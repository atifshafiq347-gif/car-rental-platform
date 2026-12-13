#!/usr/bin/env bash
# Stop only the Cloudflare tunnel started by the DriveEasy manager.
set -euo pipefail
cd "$(dirname "$0")"
exec node backend/scripts/server-manager.mjs tunnel-stop "$@"
