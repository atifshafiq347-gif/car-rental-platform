#!/usr/bin/env bash
# Stop only the processes started by the DriveEasy manager.
set -euo pipefail
cd "$(dirname "$0")"
exec node backend/scripts/server-manager.mjs stop "$@"
