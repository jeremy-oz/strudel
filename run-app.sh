#!/bin/bash

CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
PROJECT_DIR="$(cd "$(dirname "$0")" && pwd)"
LOG=$(mktemp)

# Start dev server, tee output so we can parse the URL
echo "Starting Strudel dev server..."
cd "$PROJECT_DIR" && pnpm run dev 2>&1 | tee "$LOG" &
DEV_PID=$!

# Wait for Astro to print its actual URL (handles port fallbacks)
echo "Waiting for server..."
URL=""
while [ -z "$URL" ]; do
  sleep 1
  URL=$(grep -oE 'Local\s+http://localhost:[0-9]+' "$LOG" | grep -oE 'http://[^ ]+' | tail -1)
done
echo "Server ready at $URL"

# Open as Chrome app
"$CHROME" --app="$URL" --window-size=1280,800 &

# Wait for dev server (Ctrl+C to stop)
trap "kill $DEV_PID 2>/dev/null; rm -f '$LOG'; echo 'Stopped.'" EXIT
wait $DEV_PID
