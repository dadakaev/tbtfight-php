#!/usr/bin/env bash
# Isolated shop contract test.
#
# Builds two throw-away databases (fresh install and an upgrade from the legacy
# staging shape), serves each of them through its own PostgREST container and
# runs the real public shop path (tbt_shop_load_catalog + tbt_shop_public_product)
# against them. No production connection, no production data.
set -euo pipefail

STAGE_DIR="${TBT_STAGING_DIR:-/opt/tbtfight/staging-local}"
REPO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
PHP_CONTAINER="tbt-stg-php"
DB_CONTAINER="tbt-stg-db"
REST_CONTAINER="tbt-shop-rest"
GATEWAY_CONTAINER="tbt-shop-gateway"
NET="tbt-staging-local-net"
DB_FRESH="tbt_shop_contract"
DB_UPGRADE="tbt_shop_upgrade"
REST_PORT="18099"

PGPW="$(grep -m1 '^POSTGRES_PASSWORD=' "$STAGE_DIR/.env" | cut -d= -f2-)"
JWTS="$(grep -m1 '^JWT_SECRET=' "$STAGE_DIR/.env" | cut -d= -f2-)"

cleanup() {
  docker rm -f "$REST_CONTAINER" "$GATEWAY_CONTAINER" >/dev/null 2>&1 || true
  for db in "$DB_FRESH" "$DB_UPGRADE"; do
    docker exec "$DB_CONTAINER" psql -U postgres -d postgres -q \
      -c "DROP DATABASE IF EXISTS $db WITH (FORCE);" >/dev/null 2>&1 || true
  done
  if [[ -n "${GW_CONF_DIR:-}" ]]; then rm -rf "$GW_CONF_DIR"; fi
  return 0
}
trap cleanup EXIT
cleanup

# The staging PHP container bind-mounts this repository, so the probe file from the
# working tree is what the test executes.

PASS=0
FAIL=0
check() {
  if [[ "$2" == "1" ]]; then
    echo "[PASS] $1${3:+ ($3)}"
    PASS=$((PASS + 1))
  else
    echo "[FAIL] $1${3:+ ($3)}"
    FAIL=$((FAIL + 1))
  fi
}

psql_db() {  # psql_db <db> <file>
  docker exec -i "$DB_CONTAINER" psql -U postgres -d "$1" -q -v ON_ERROR_STOP=1 < "$2" >/dev/null
}

start_rest() {  # start_rest <db>
  docker rm -f "$REST_CONTAINER" >/dev/null 2>&1 || true
  docker run -d --name "$REST_CONTAINER" --network "$NET" \
    -p "127.0.0.1:$REST_PORT:3000" \
    -e "PGRST_DB_URI=postgres://postgres:${PGPW}@${DB_CONTAINER}:5432/${1}" \
    -e "PGRST_DB_SCHEMAS=public" \
    -e "PGRST_DB_ANON_ROLE=anon" \
    -e "PGRST_JWT_SECRET=${JWTS}" \
    postgrest/postgrest:v12.2.0 >/dev/null
  for _ in $(seq 1 30); do
    if curl -fsS "http://127.0.0.1:$REST_PORT/" >/dev/null 2>&1; then return 0; fi
    sleep 1
  done
  return 1
}

ensure_gateway() {
  # nginx resolves the upstream host at start-up, so the gateway may only be
  # created after the PostgREST container exists.
  docker rm -f "$GATEWAY_CONTAINER" >/dev/null 2>&1 || true
  GW_CONF_DIR="$(mktemp -d)"
  cat > "$GW_CONF_DIR/nginx.conf" <<'NGINX'
server {
  listen 80;
  location /rest/v1/ {
    proxy_pass http://tbt-shop-rest:3000/;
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
}

run_probe() {
  local lib="${1:-}"
  if [[ -n "$lib" ]]; then
    docker exec -e "INTERNAL_SUPABASE_URL=http://${GATEWAY_CONTAINER}" "$PHP_CONTAINER" \
      php /var/www/html/scripts/staging/shop_probe.php "$lib"
  else
    docker exec -e "INTERNAL_SUPABASE_URL=http://${GATEWAY_CONTAINER}" "$PHP_CONTAINER" \
      php /var/www/html/scripts/staging/shop_probe.php
  fi
}

EXPECT_OK='import json,sys
d=json.loads(sys.argv[1].strip().splitlines()[-1])
ids=[p["id"] for p in d.get("products",[])]
ok=(d.get("categories")==["gear"] and d.get("count")==3
    and ids==["activity-tshirt","archive-tshirt","single-size-mouthguard"]
    and [p["sizes"] for p in d["products"]]==[["M"],["S"],[]])
print("OK" if ok else "FAIL:"+json.dumps(d)[:300])'

# ── 1 · fresh install, applied twice ────────────────────────────────────────────
echo "• creating throw-away database $DB_FRESH"
docker exec "$DB_CONTAINER" psql -U postgres -d postgres -q -v ON_ERROR_STOP=1 \
  -c "CREATE DATABASE $DB_FRESH;" >/dev/null
if psql_db "$DB_FRESH" "$REPO_DIR/scripts/staging/schema.sql" \
   && psql_db "$DB_FRESH" "$REPO_DIR/scripts/staging/schema.sql"; then
  check "Fresh staging schema applies twice with ON_ERROR_STOP" 1
else
  check "Fresh staging schema applies twice with ON_ERROR_STOP" 0
fi
psql_db "$DB_FRESH" "$REPO_DIR/scripts/staging/shop_seed.sql"
start_rest "$DB_FRESH"
ensure_gateway

OUT="$(run_probe 2>&1 | tail -n 1)"
RES="$(python3 -c "$EXPECT_OK" "$OUT")"
if [[ "$RES" == "OK" ]]; then
  check "Public shop path serves only active categories, published products and active variants" 1
else
  check "Public shop path serves only active categories, published products and active variants" 0 "$RES"
fi

docker exec "$DB_CONTAINER" psql -U postgres -d "$DB_FRESH" -q \
  -c "DELETE FROM public.shop_variants; DELETE FROM public.shop_products;" >/dev/null
OUT="$(run_probe 2>&1 | tail -n 1)"
RES="$(python3 -c 'import json,sys; d=json.loads(sys.argv[1].strip().splitlines()[-1]); print("OK" if d.get("count")==0 and d.get("categories")==["gear"] and d.get("failed") is False else "FAIL:"+json.dumps(d)[:200])' "$OUT")"
if [[ "$RES" == "OK" ]]; then
  check "Empty catalogue returns an empty list and is not reported as a failed load" 1
else
  check "Empty catalogue returns an empty list and is not reported as a failed load" 0 "$RES"
fi

# ── 2 · upgrade from the legacy staging shape ───────────────────────────────────
echo "• creating throw-away database $DB_UPGRADE with the legacy shop shape"
docker exec "$DB_CONTAINER" psql -U postgres -d postgres -q -v ON_ERROR_STOP=1 \
  -c "CREATE DATABASE $DB_UPGRADE;" >/dev/null
docker exec -i "$DB_CONTAINER" psql -U postgres -d "$DB_UPGRADE" -q -v ON_ERROR_STOP=1 <<'LEGACY' >/dev/null
CREATE TABLE public.gyms (id uuid PRIMARY KEY, name text NOT NULL, slug text UNIQUE NOT NULL);
CREATE TABLE public.shop_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), name text NOT NULL, slug text UNIQUE NOT NULL, active boolean NOT NULL DEFAULT true);
CREATE TABLE public.shop_products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id uuid REFERENCES public.shop_categories(id) ON DELETE SET NULL,
  name text NOT NULL, slug text UNIQUE NOT NULL, price_cents int NOT NULL DEFAULT 0,
  active boolean NOT NULL DEFAULT true);
CREATE TABLE public.shop_variants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid REFERENCES public.shop_products(id) ON DELETE CASCADE,
  size text NOT NULL, stock int NOT NULL DEFAULT 0);
CREATE TABLE public.shop_coupons (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), code text UNIQUE NOT NULL, discount_percent int NOT NULL DEFAULT 0, active boolean NOT NULL DEFAULT true);
CREATE TABLE public.shop_orders (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), order_number text UNIQUE NOT NULL, customer_name text NOT NULL, total_cents int NOT NULL DEFAULT 0, status text NOT NULL DEFAULT 'new', created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE public.shop_order_items (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), order_id uuid REFERENCES public.shop_orders(id) ON DELETE CASCADE, product_id uuid REFERENCES public.shop_products(id) ON DELETE SET NULL, qty int NOT NULL DEFAULT 1, unit_price_cents int NOT NULL DEFAULT 0);
CREATE TABLE public.shop_product_views (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), product_id uuid REFERENCES public.shop_products(id) ON DELETE CASCADE, viewed_at timestamptz NOT NULL DEFAULT now());

INSERT INTO public.gyms VALUES ('11111111-0000-4000-8000-000000000001','TBT Fight Club','tbt');
INSERT INTO public.shop_categories (id,name,slug,active) VALUES
  ('22222222-0000-4000-8000-000000000001','Fight Gear','gear',true),
  ('22222222-0000-4000-8000-000000000002','Alte Kollektion','alte-kollektion',false);
INSERT INTO public.shop_products (id,category_id,name,slug,price_cents,active) VALUES
  ('33333333-0000-4000-8000-000000000001','22222222-0000-4000-8000-000000000001','Altes Shirt','legacy-shirt',2900,true),
  ('33333333-0000-4000-8000-000000000002','22222222-0000-4000-8000-000000000001','Alter Entwurf','legacy-draft',5900,false);
INSERT INTO public.shop_variants (product_id,size,stock) VALUES
  ('33333333-0000-4000-8000-000000000001','M',4),
  ('33333333-0000-4000-8000-000000000001','L',0);
LEGACY

if psql_db "$DB_UPGRADE" "$REPO_DIR/scripts/staging/schema.sql" \
   && psql_db "$DB_UPGRADE" "$REPO_DIR/scripts/staging/schema.sql"; then
  check "Upgrade from the legacy shop shape applies twice" 1
else
  check "Upgrade from the legacy shop shape applies twice" 0
fi

LEGACY_STATE="$(docker exec "$DB_CONTAINER" psql -U postgres -d "$DB_UPGRADE" -tAc \
  "select
     (select count(*) from information_schema.columns where table_name='shop_products' and column_name in ('active','category_id'))
   || '/' ||
     (select status from shop_products where slug='legacy-shirt')
   || '/' ||
     (select status from shop_products where slug='legacy-draft')
   || '/' ||
     (select category_slug from shop_products where slug='legacy-shirt')
   || '/' ||
     (select string_agg(size_label||':'||stock_qty, ',' order by size_label) from shop_variants)
   || '/' ||
     (select is_active::text from shop_categories where slug='alte-kollektion')")"
check "Legacy values are carried over to the new columns" "$([[ "$LEGACY_STATE" == "0/published/draft/gear/L:0,M:4/false" ]] && echo 1 || echo 0)" "$LEGACY_STATE"

start_rest "$DB_UPGRADE"
ensure_gateway
OUT="$(run_probe 2>&1 | tail -n 1)"
RES="$(python3 -c 'import json,sys; d=json.loads(sys.argv[1].strip().splitlines()[-1]); print("OK" if d.get("count")==1 and d["products"][0]["id"]=="legacy-shirt" and d["products"][0]["sizes"]==["L","M"] else "FAIL:"+json.dumps(d)[:200])' "$OUT")"
if [[ "$RES" == "OK" ]]; then
  check "Upgraded staging database serves the public shop path" 1
else
  check "Upgraded staging database serves the public shop path" 0 "$RES"
fi

# ── 3 · mutants ─────────────────────────────────────────────────────────────────
make_mutant() {
  local name="$1" pattern="$2" replacement="$3" tmp
  tmp="$(mktemp)"
  python3 - "$REPO_DIR/lib/shop.php" "$tmp" "$pattern" "$replacement" <<'PYMUT'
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

start_rest "$DB_FRESH"
ensure_gateway
docker exec "$DB_CONTAINER" psql -U postgres -d "$DB_FRESH" -q -c "TRUNCATE public.shop_variants, public.shop_products CASCADE;" >/dev/null
psql_db "$DB_FRESH" "$REPO_DIR/scripts/staging/shop_seed.sql"

make_mutant mutant_column \
  "'&status=eq.published' : '';" \
  "'&status=eq.published&legacy_flag=eq.true' : '';"
OUT="$(run_probe /tmp/mutant_column.php 2>&1 | tail -n 1)"
RES="$(python3 -c 'import json,sys; d=json.loads(sys.argv[1].strip().splitlines()[-1]); print("OK" if d.get("count")==0 and d.get("failed") is True else "FAIL:"+json.dumps(d)[:200])' "$OUT")"
if [[ "$RES" == "OK" ]]; then
  check "A query touching a column the schema lacks fails loudly instead of looking empty" 1
else
  check "A query touching a column the schema lacks is detected" 0 "$RES"
fi

make_mutant mutant_filter \
  "\$prodFilter = \$publicOnly ? '&status=eq.published' : '';" \
  "\$prodFilter = '';"
OUT="$(run_probe /tmp/mutant_filter.php 2>&1 | tail -n 1)"
RES="$(python3 -c 'import json,sys; d=json.loads(sys.argv[1].strip().splitlines()[-1]); print("OK" if d.get("count")==5 else "FAIL:"+json.dumps(d)[:200])' "$OUT")"
if [[ "$RES" == "OK" ]]; then
  check "A removed visibility filter exposes unpublished products and is detected" 1
else
  check "A removed visibility filter exposes unpublished products and is detected" 0 "$RES"
fi

echo
TOTAL=$((PASS + FAIL))
echo "SHOP CONTRACT SUMMARY: $PASS passed, $FAIL failed"
if [[ "$FAIL" -gt 0 ]]; then
  echo "• $PASS/$TOTAL checks passed"
  exit 1
fi
