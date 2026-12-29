#!/usr/bin/env bash
set -euo pipefail
STAGE_DIR="${TBT_STAGING_DIR:-/opt/tbtfight/staging-local}"
REPO_DIR="/opt/tbtfight/php"

if [[ ! -f "$STAGE_DIR/docker-compose.yml" ]]; then
  echo "Run scripts/staging/setup.sh first." >&2
  exit 1
fi

docker compose -f "$STAGE_DIR/docker-compose.yml" --env-file "$STAGE_DIR/.env" up -d

echo "Waiting for PostgreSQL..."
for i in $(seq 1 30); do
  if docker exec tbt-stg-db pg_isready -U postgres >/dev/null 2>&1; then break; fi
  sleep 1
done

echo "Applying provisional staging schema (idempotent)..."
docker exec -i tbt-stg-db psql -U postgres -d postgres -v ON_ERROR_STOP=1 < "$REPO_DIR/scripts/staging/schema.sql" >/dev/null
docker exec tbt-stg-db psql -U postgres -d postgres -c "NOTIFY pgrst, 'reload schema';" >/dev/null 2>&1 || true

echo "Waiting for PHP staging (http://127.0.0.1:18080/api/health)..."
for i in $(seq 1 20); do
  if curl -fsS http://127.0.0.1:18080/api/health >/dev/null 2>&1; then break; fi
  sleep 1
done
echo "[OK] Staging stack started on http://127.0.0.1:18080 (gateway: http://127.0.0.1:18088)."
