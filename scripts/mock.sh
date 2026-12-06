#!/usr/bin/env bash
# Switch between mock data and the real API.
#   bash scripts/mock.sh on       -> USE_MOCK=true
#   bash scripts/mock.sh off      -> USE_MOCK=false
#   bash scripts/mock.sh status
# Restart `npm run dev` afterwards: the value is read when the server starts.
set -euo pipefail
cd "$(dirname "$0")/.."

FILE=.env.local
if [ ! -f "$FILE" ]; then
  cp .env.example "$FILE"
  echo "Created $FILE from .env.example"
fi

set_flag() {
  if grep -q '^USE_MOCK=' "$FILE"; then
    sed -i.bak "s/^USE_MOCK=.*/USE_MOCK=$1/" "$FILE" && rm -f "$FILE.bak"
  else
    printf '\nUSE_MOCK=%s\n' "$1" >> "$FILE"
  fi
}

case "${1:-status}" in
  on)  set_flag true;  echo "USE_MOCK=true: mock data. Restart npm run dev." ;;
  off) set_flag false; echo "USE_MOCK=false: real API. Restart npm run dev." ;;
  status) grep '^USE_MOCK=' "$FILE" || echo "USE_MOCK is not set (real API)" ;;
  *) echo "Usage: bash scripts/mock.sh on|off|status"; exit 1 ;;
esac
