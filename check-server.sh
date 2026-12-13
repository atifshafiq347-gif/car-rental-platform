#!/usr/bin/env bash
# Show server, tunnel, health and MongoDB status.
set -euo pipefail
cd "$(dirname "$0")"
exec node backend/scripts/server-manager.mjs status "$@"
