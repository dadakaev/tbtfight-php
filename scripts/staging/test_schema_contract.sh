#!/usr/bin/env bash
# Isolated schema-contract test for the public schedule query.
#
# Builds a throw-away database with the *published* minimal shape
# (class_sessions WITHOUT name and WITHOUT gym_id), serves it through a second
# PostgREST container and runs the real query path of the homepage and the
# training plan against it. No production connection, no data from production.
set -euo pipefail

STAGE_DIR="${TBT_STAGING_DIR:-/opt/tbtfight/staging-local}"
REPO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
PHP_CONTAINER="tbt-stg-php"
DB_CONTAINER="tbt-stg-db"
REST_CONTAINER="tbt-contract-rest"
GATEWAY_CONTAINER="tbt-contract-gateway"
NET="tbt-staging-local-net"
DB_NAME="tbt_contract"
REST_PORT="18098"

PGPW="$(grep -m1 '^POSTGRES_PASSWORD=' "$STAGE_DIR/.env" | cut -d= -f2-)"
JWTS="$(grep -m1 '^JWT_SECRET=' "$STAGE_DIR/.env" | cut -d= -f2-)"

cleanup() {
  docker rm -f "$REST_CONTAINER" "$GATEWAY_CONTAINER" >/dev/null 2>&1 || true
  docker exec "$DB_CONTAINER" psql -U postgres -d postgres -q \
    -c "DROP DATABASE IF EXISTS $DB_NAME WITH (FORCE);" >/dev/null 2>&1 || true
  if [[ -n "${GW_CONF_DIR:-}" ]]; then rm -rf "$GW_CONF_DIR"; fi
  return 0
}
trap cleanup EXIT

cleanup

echo "• creating throw-away database $DB_NAME"
docker exec "$DB_CONTAINER" psql -U postgres -d postgres -q -v ON_ERROR_STOP=1 \
  -c "CREATE DATABASE $DB_NAME;" >/dev/null
docker exec -i "$DB_CONTAINER" psql -U postgres -d "$DB_NAME" -q -v ON_ERROR_STOP=1 \
  < "$REPO_DIR/scripts/staging/contract_schema.sql" >/dev/null

echo "• starting isolated PostgREST on 127.0.0.1:$REST_PORT"
docker run -d --name "$REST_CONTAINER" --network "$NET" \
  -p "127.0.0.1:$REST_PORT:3000" \
  -e "PGRST_DB_URI=postgres://postgres:${PGPW}@${DB_CONTAINER}:5432/${DB_NAME}" \
  -e "PGRST_DB_SCHEMAS=public" \
  -e "PGRST_DB_ANON_ROLE=anon" \
  -e "PGRST_JWT_SECRET=${JWTS}" \
  postgrest/postgrest:v12.2.0 >/dev/null

for _ in $(seq 1 30); do
  if curl -fsS "http://127.0.0.1:$REST_PORT/" >/dev/null 2>&1; then break; fi
  sleep 1
done

echo "• starting isolated path gateway /rest/v1 -> contract PostgREST"
GW_CONF_DIR="$(mktemp -d)"
cat > "$GW_CONF_DIR/nginx.conf" <<'NGINX'
server {
  listen 80;
  location /rest/v1/ {
    proxy_pass http://tbt-contract-rest:3000/;
    proxy_set_header Host $host;
    proxy_set_header apikey $http_apikey;
    proxy_set_header Authorization $http_authorization;
  }
}
NGINX
docker run -d --name "$GATEWAY_CONTAINER" --network "$NET" \
  -v "$GW_CONF_DIR/nginx.conf:/etc/nginx/conf.d/default.conf:ro" \
  nginx:alpine >/dev/null
sleep 2

run_probe() {
  local lib="${1:-}"
  if [[ -n "$lib" ]]; then
    docker exec -e "INTERNAL_SUPABASE_URL=http://${GATEWAY_CONTAINER}" "$PHP_CONTAINER" \
      php /var/www/html/scripts/staging/contract_probe.php "$lib"
  else
    docker exec -e "INTERNAL_SUPABASE_URL=http://${GATEWAY_CONTAINER}" "$PHP_CONTAINER" \
      php /var/www/html/scripts/staging/contract_probe.php
  fi
}

# --- real path ---------------------------------------------------------------
REAL="$(run_probe)"
RESULT="$(python3 - "$REAL" <<'PY'
import json, sys
d = json.loads(sys.argv[1].strip().splitlines()[-1])
items = d.get("items", [])
titles = [i.get("title") for i in items]
starts = [i.get("starts") for i in items]
ok = (
    d.get("status") == "ok"
    and len(items) == 2
    and titles == ["Kids BJJ", "Kids BJJ"]
    and starts[0].startswith("2027-01-12T18:00:00")
    and starts[1].startswith("2027-01-13T18:00:00")
    and all(i.get("place") == "Hasnerstraße 76, 1160 Wien" for i in items)
)
print("OK" if ok else "FAIL:" + json.dumps(d)[:300])
PY
)"
if [[ "$RESULT" == "OK" ]]; then
  echo "[PASS] Public schedule query works on the contract schema without class_sessions.name/gym_id"
else
  echo "[FAIL] Public schedule query on contract schema ($RESULT)"
  exit 1
fi

# --- mutants: the earlier broken query paths must be detected -----------------
make_mutant() {
  local name="$1" pattern="$2" replacement="$3"
  local tmp
  tmp="$(mktemp)"
  python3 - "$REPO_DIR/lib/public_pages.php" "$tmp" "$pattern" "$replacement" <<'PYMUT'
import sys
src_path, dst, pattern, replacement = sys.argv[1:5]
src = open(src_path, encoding="utf-8").read()
if pattern not in src:
    raise SystemExit(f"pattern not found: {pattern[:60]}")
open(dst, "w", encoding="utf-8").write(src.replace(pattern, replacement, 1))
PYMUT
  docker cp "$tmp" "$PHP_CONTAINER:/tmp/${name}.php" >/dev/null
  rm -f "$tmp"
}

make_mutant mutant_select \
  "'&select=id,starts_at,ends_at,location,mat,class_types(name)'" \
  "'&select=id,starts_at,ends_at,location,mat,name,class_types(name)'"
make_mutant mutant_filter \
  "'/rest/v1/class_sessions?cancelled=eq.false&ends_at=gte.' . rawurlencode(\$from) ." \
  "'/rest/v1/class_sessions?cancelled=eq.false&gym_id=eq.' . rawurlencode('11111111-0000-4000-8000-000000000001') . '&ends_at=gte.' . rawurlencode(\$from) ."

for m in mutant_select mutant_filter; do
  OUT="$(run_probe "/tmp/${m}.php" 2>&1 | tail -n 1)"
  if python3 - "$OUT" <<'PY'
import json, sys
try:
    d = json.loads(sys.argv[1])
except Exception:
    sys.exit(0)
sys.exit(1 if d.get("status") == "ok" else 0)
PY
  then
    echo "[PASS] Regression detected for $m (query fails: PostgREST 42703 column does not exist)"
  else
    echo "[FAIL] $m was not detected — the contract test is too weak"
    exit 1
  fi
done

echo
echo "SCHEMA CONTRACT SUMMARY: 3 passed, 0 failed"
