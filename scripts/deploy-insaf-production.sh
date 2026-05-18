#!/usr/bin/env bash
# Run on production server (e.g. root@vmi2441466) from /opt/insaf
# Usage: bash scripts/deploy-insaf-production.sh
set -euo pipefail

APP_DIR="${APP_DIR:-/opt/insaf}"
PUBLIC_URL="${PUBLIC_URL:-https://84.247.147.198:8443}"
API_URL="${API_URL:-${PUBLIC_URL}/api}"
DB_CONTAINER="${DB_CONTAINER:-insaf_db}"
BACKEND_CONTAINER="${BACKEND_CONTAINER:-insaf_backend}"
DB_USER="${DB_USER:-insafuser}"
DB_NAME="${DB_NAME:-insafdb}"
PGPASSWORD="${PGPASSWORD:-insafpass}"

cd "$APP_DIR"

echo "==> Pre-deploy backup"
BACKUP_FILE="backup-$(date +%Y%m%d-%H%M%S).dump"
docker exec "$DB_CONTAINER" env PGPASSWORD="$PGPASSWORD" \
  pg_dump -U "$DB_USER" -d "$DB_NAME" -Fc > "$BACKUP_FILE"
echo "    Saved: $APP_DIR/$BACKUP_FILE"

echo "==> Pull latest code"
git fetch origin
git pull origin main

echo "==> Build images (frontend API: $API_URL)"
export VITE_API_URL="$API_URL"
docker compose build --no-cache

echo "==> Restart services"
docker compose up -d

echo "==> Wait for backend health"
for i in $(seq 1 30); do
  if curl -sk "${PUBLIC_URL}/health" | grep -q '"status"'; then
    echo "    Health OK"
    break
  fi
  sleep 2
  if [ "$i" -eq 30 ]; then
    echo "    Health check failed — inspect: docker compose logs backend --tail 80"
    exit 1
  fi
done

echo "==> Verify migration 030 (monthly payroll)"
docker exec "$DB_CONTAINER" env PGPASSWORD="$PGPASSWORD" psql -U "$DB_USER" -d "$DB_NAME" -c \
  "SELECT filename FROM schema_migrations WHERE filename LIKE '%030%' ORDER BY executed_at DESC LIMIT 1;"

echo "==> Done. Smoke test in browser:"
echo "    $PUBLIC_URL"
echo "    Payroll → Monthly Bonuses"
echo "    Attendance → All Attendance (shift column + PDF export)"
