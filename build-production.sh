#!/usr/bin/env bash
# Build the production frontend served by the backend.
set -euo pipefail
cd "$(dirname "$0")"
exec node backend/scripts/server-manager.mjs build "$@"
