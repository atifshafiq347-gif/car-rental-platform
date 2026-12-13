#!/usr/bin/env bash
# Start the Cloudflare tunnel for the DriveEasy host.
set -euo pipefail
cd "$(dirname "$0")"
exec node backend/scripts/server-manager.mjs tunnel "$@"
