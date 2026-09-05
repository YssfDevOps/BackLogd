#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
if ! command -v node >/dev/null 2>&1; then
  echo "Install Node.js 20+ from https://nodejs.org then run this file again."
  exit 1
fi
echo "Starting BackLogd. Leave this window open while you use the app."
exec npm start
