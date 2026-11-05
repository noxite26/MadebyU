#!/bin/bash
# MadebyU — Start Backend Script
# Usage: ./start-backend.sh
# Kills ANY existing process on port 5001 (including stale old-version servers)
# then starts the correct backend from this project directory.

set -e

PORT=5001
BACKEND_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/backend" && pwd)"

echo "🔍 Checking port $PORT for any running process..."
PIDS=$(lsof -ti :$PORT 2>/dev/null || true)

if [ -n "$PIDS" ]; then
  echo "⚠️  Found process(es) on port $PORT: $PIDS"
  echo "   Killing..."
  echo "$PIDS" | xargs kill -9 2>/dev/null || true
  sleep 1
  echo "✅ Port $PORT cleared"
else
  echo "✅ Port $PORT is free"
fi

# Also kill any nodemon watching server.js to prevent stale restarts
pkill -f "nodemon server.js" 2>/dev/null || true
sleep 0.5

echo ""
echo "🚀 Starting MadebyU backend from: $BACKEND_DIR"
cd "$BACKEND_DIR"
node server.js
