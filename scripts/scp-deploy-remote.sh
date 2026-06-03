#!/usr/bin/env bash
# Runs ON the server after deploy.tar.gz is uploaded to /opt/insaf
set -euo pipefail

APP_DIR="${APP_DIR:-/opt/insaf}"
PUBLIC_URL="${PUBLIC_URL:-https://84.247.147.198:8443}"
API_URL="${API_URL:-${PUBLIC_URL}/api}"
DB_CONTAINER="${DB_CONTAINER:-insaf_db}"
DB_USER="${DB_USER:-insafuser}"
DB_NAME="${DB_NAME:-insafdb}"
PGPASSWORD="${PGPASSWORD:-insafpass}"

cd "$APP_DIR"

if [[ -f deploy.tar.gz ]]; then
  echo "==> Extract deploy.tar.gz"
  tar -xzf deploy.tar.gz
  rm -f deploy.tar.gz
fi

echo "==> Backup database"
BACKUP_FILE="backup-$(date +%Y%m%d-%H%M%S).dump"
docker exec "$DB_CONTAINER" env PGPASSWORD="$PGPASSWORD" \
  pg_dump -U "$DB_USER" -d "$DB_NAME" -Fc > "$BACKUP_FILE" || true
echo "    Backup: $APP_DIR/$BACKUP_FILE"

echo "==> Rebuild and restart (API_URL=$API_URL)"
export VITE_API_URL="$API_URL"
docker compose build --no-cache
docker compose up -d

echo "==> Wait for health"
for i in $(seq 1 30); do
  if curl -sk "${PUBLIC_URL}/health" 2>/dev/null | grep -q '"status"'; then
    echo "    Health OK"
    break
  fi
  sleep 2
  if [[ "$i" -eq 30 ]]; then
    echo "    Health check failed — run: docker compose logs --tail 80"
    exit 1
  fi
done

echo "==> Migration 030"
docker exec "$DB_CONTAINER" env PGPASSWORD="$PGPASSWORD" psql -U "$DB_USER" -d "$DB_NAME" -c \
  "SELECT filename, executed_at FROM schema_migrations WHERE filename LIKE '%030%' LIMIT 1;" || true

echo "==> Remote deploy done"
