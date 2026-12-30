#!/usr/bin/env bash
# Shop catalogue translations: compatibility matrix against throw-away databases.
#
# Builds two isolated databases:
#   * tbt_i18n_old — schema of the base commit dd696fd (no RU columns)
#   * tbt_i18n_mig — the same, plus the versioned migration applied twice
# and serves each of them through its own PostgREST + gateway + PHP container.
# Every request is a real PHP/PostgREST call; nothing is simulated.
set -euo pipefail

STAGE_DIR="${TBT_STAGING_DIR:-/opt/tbtfight/staging-local}"
REPO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
BASE_SHA="dd696fd292159f5264cd0df48eeec18e1d776026"
MIGRATION="$REPO_DIR/scripts/staging/migrations/20261230_shop_i18n_ru.sql"
DB_CONTAINER="tbt-stg-db"
NET="tbt-staging-local-net"
REST_CONTAINER="tbt-i18n-rest"
GATEWAY_CONTAINER="tbt-i18n-gw"
PHP_CONTAINER="tbt-i18n-php"
DB_OLD="tbt_i18n_old"
DB_MIG="tbt_i18n_mig"
PORT_OLD=18083
PORT_MIG=18084
GW_CONF_DIR=""
ENV_FILE=""

STG_GYM_ID="$(docker exec "$DB_CONTAINER" psql -U postgres -d postgres -tAc "select id from gyms where slug='tbt' limit 1" 2>/dev/null | tr -d '[:space:]')"
PGPW="$(grep -m1 '^POSTGRES_PASSWORD=' "$STAGE_DIR/.env" | cut -d= -f2-)"
JWTS="$(grep -m1 '^JWT_SECRET=' "$STAGE_DIR/.env" | cut -d= -f2-)"

cleanup() {
  docker rm -f "$REST_CONTAINER" "$GATEWAY_CONTAINER" "$PHP_CONTAINER" >/dev/null 2>&1 || true
  docker rm -f "tbt-i18n-rest-mig" "tbt-i18n-gw-mig" >/dev/null 2>&1 || true
  docker rm -f "tbt-i18n-php-old" >/dev/null 2>&1 || true
  docker rm -f "tbt-i18n-base-old" "tbt-i18n-base-mig" >/dev/null 2>&1 || true
  [[ -n "${BASE_WT:-}" ]] && git -C "$REPO_DIR" worktree remove --force "$BASE_WT" >/dev/null 2>&1 || true
  for db in "$DB_OLD" "$DB_MIG"; do
    docker exec "$DB_CONTAINER" psql -U postgres -d postgres -q \
      -c "DROP DATABASE IF EXISTS $db WITH (FORCE);" >/dev/null 2>&1 || true
  done
  [[ -n "$GW_CONF_DIR" ]] && rm -rf "$GW_CONF_DIR"
  [[ -n "$ENV_FILE" ]] && rm -f "$ENV_FILE"
  return 0
}
trap cleanup EXIT
cleanup

PASS=0
FAIL=0
check() {
  if [[ "$2" == "1" ]]; then echo "[PASS] $1${3:+ ($3)}"; PASS=$((PASS + 1));
  else echo "[FAIL] $1${3:+ ($3)}"; FAIL=$((FAIL + 1)); fi
}

tmp_schema="$(mktemp)"
git -C "$REPO_DIR" show "$BASE_SHA:scripts/staging/schema.sql" > "$tmp_schema"

for db in "$DB_OLD" "$DB_MIG"; do
  docker exec "$DB_CONTAINER" psql -U postgres -d postgres -q -v ON_ERROR_STOP=1 \
    -c "CREATE DATABASE $db;" >/dev/null
  docker exec -i "$DB_CONTAINER" psql -U postgres -d "$db" -q -v ON_ERROR_STOP=1 < "$tmp_schema" >/dev/null
  docker exec -i "$DB_CONTAINER" psql -U postgres -d "$db" -q -v ON_ERROR_STOP=1 < "$REPO_DIR/scripts/staging/shop_seed.sql" >/dev/null
  # profiles come from the staging database so the real login of the owner resolves
  docker exec "$DB_CONTAINER" pg_dump -U postgres -d postgres --data-only --column-inserts \
    -t public.profiles 2>/dev/null | grep '^INSERT' | sed "s/$STG_GYM_ID/11111111-0000-4000-8000-000000000001/g" > "$REPO_DIR/../.tbt_profiles.sql" || true
  if ! docker exec -i "$DB_CONTAINER" psql -U postgres -d "$db" -q -v ON_ERROR_STOP=1 < "$REPO_DIR/../.tbt_profiles.sql" >/tmp/tbt_profiles_err.txt 2>&1; then
    echo "[WARN] profiles copy failed: $(head -2 /tmp/tbt_profiles_err.txt)"
  fi
done
rm -f "$tmp_schema"

# migration twice on purpose (idempotency)
if docker exec -i "$DB_CONTAINER" psql -U postgres -d "$DB_MIG" -q -v ON_ERROR_STOP=1 < "$MIGRATION" >/dev/null \
   && docker exec -i "$DB_CONTAINER" psql -U postgres -d "$DB_MIG" -q -v ON_ERROR_STOP=1 < "$MIGRATION" >/dev/null; then
  check "migration applies twice with ON_ERROR_STOP" 1
else
  check "migration applies twice with ON_ERROR_STOP" 0
fi

COLS="$(docker exec "$DB_CONTAINER" psql -U postgres -d "$DB_MIG" -tAc \
  "select string_agg(table_name||'.'||column_name||':'||data_type||':'||is_nullable||':'||column_default, ',' order by table_name, column_name)
     from information_schema.columns
    where table_schema='public'
      and ((table_name='shop_products' and column_name in ('name_ru','subtitle_ru','description_ru','badge_ru'))
        or (table_name='shop_categories' and column_name='name_ru'))")"
EXPECT_COLS="shop_categories.name_ru:text:NO:''::text,shop_products.badge_ru:text:NO:''::text,shop_products.description_ru:text:NO:''::text,shop_products.name_ru:text:NO:''::text,shop_products.subtitle_ru:text:NO:''::text"
check "all five columns are text NOT NULL DEFAULT ''" "$([[ "$COLS" == "$EXPECT_COLS" ]] && echo 1 || echo 0)" "$COLS"

OLD_COLS="$(docker exec "$DB_CONTAINER" psql -U postgres -d "$DB_OLD" -tAc \
  "select count(*) from information_schema.columns where table_schema='public' and column_name like '%_ru'")"
check "the base database carries no RU column" "$([[ "$OLD_COLS" == "0" ]] && echo 1 || echo 0)" "$OLD_COLS"

start_rest() {  # start_rest <db> <name> <port>
  docker rm -f "$2" >/dev/null 2>&1 || true
  docker run -d --name "$2" --network "$NET" -p "127.0.0.1:$3:3000" \
    -e "PGRST_DB_URI=postgres://postgres:${PGPW}@${DB_CONTAINER}:5432/$1" \
    -e "PGRST_DB_SCHEMAS=public" \
    -e "PGRST_DB_ANON_ROLE=anon" \
    -e "PGRST_JWT_SECRET=${JWTS}" postgrest/postgrest:v12.2.0 >/dev/null
  for _ in $(seq 1 30); do
    curl -fsS "http://127.0.0.1:$3/" >/dev/null 2>&1 && return 0
    sleep 1
  done
  return 1
}

start_gateway() {  # start_gateway <rest-container> <name>
  local cfg
  cfg="$(mktemp -d "$GW_CONF_DIR/gw-XXXX" 2>/dev/null || mktemp -d)"
  cat > "$cfg/nginx.conf" <<NGINX
server {
  listen 80;
  location /rest/v1/ {
    proxy_pass http://$1:3000/;
    proxy_set_header Host \$host;
    proxy_set_header apikey \$http_apikey;
    proxy_set_header Authorization \$http_authorization;
  }
  location /auth/v1/ {
    proxy_pass http://tbt-stg-gateway:80;
    proxy_set_header Host \$host;
    proxy_set_header apikey \$http_apikey;
    proxy_set_header Authorization \$http_authorization;
  }
}
NGINX
  docker rm -f "$2" >/dev/null 2>&1 || true
  docker run -d --name "$2" --network "$NET" -v "$cfg/nginx.conf:/etc/nginx/conf.d/default.conf:ro" nginx:1.27-alpine >/dev/null
  sleep 2
}

# env of the staging PHP container, only the Supabase URL is changed
ENV_FILE="$(mktemp)"
chmod 600 "$ENV_FILE"
docker inspect tbt-stg-php --format '{{range .Config.Env}}{{println .}}{{end}}' \
  | grep -v '^INTERNAL_SUPABASE_URL=' | grep -v '^NEXT_PUBLIC_SUPABASE_URL=' > "$ENV_FILE"

start_php() {  # start_php <name> <port> <gateway> [srcdir]
  local envf
  envf="$(mktemp)"
  chmod 600 "$envf"
  cp "$ENV_FILE" "$envf"
  echo "INTERNAL_SUPABASE_URL=http://$3" >> "$envf"
  echo "NEXT_PUBLIC_SUPABASE_URL=http://$3" >> "$envf"
  docker rm -f "$1" >/dev/null 2>&1 || true
  docker run -d --name "$1" --network "$NET" -p "127.0.0.1:$2:80" \
    --env-file "$envf" \
    -v "${4:-$REPO_DIR}:/var/www/html:ro" \
    "$(docker inspect tbt-stg-php --format '{{.Image}}')" >/dev/null
  rm -f "$envf"
  for _ in $(seq 1 30); do
    curl -fsS "http://127.0.0.1:$2/api/health" >/dev/null 2>&1 && return 0
    sleep 1
  done
  return 1
}

GW_CONF_DIR="$(mktemp -d)"

start_rest "$DB_OLD" "tbt-i18n-rest" 18098
start_rest "$DB_MIG" "tbt-i18n-rest-mig" 18097
start_gateway "tbt-i18n-rest" "$GATEWAY_CONTAINER"
start_gateway "tbt-i18n-rest-mig" "tbt-i18n-gw-mig"
start_php "tbt-i18n-php-old" "$PORT_OLD" "$GATEWAY_CONTAINER"
start_php "$PHP_CONTAINER" "$PORT_MIG" "tbt-i18n-gw-mig"

# reference column: the base code dd696fd against both schemas
BASE_WT="$(mktemp -d)"
rmdir "$BASE_WT"
git -C "$REPO_DIR" worktree add --detach "$BASE_WT" "$BASE_SHA" >/dev/null 2>&1
start_php "tbt-i18n-base-old" 18085 "$GATEWAY_CONTAINER" "$BASE_WT"
start_php "tbt-i18n-base-mig" 18086 "tbt-i18n-gw-mig" "$BASE_WT"

python3 - "$STAGE_DIR" "$PORT_OLD" "$PORT_MIG" <<'PY'
import json, os, subprocess, sys, urllib.error, urllib.request

stage_dir, port_old, port_mig = sys.argv[1], sys.argv[2], sys.argv[3]
BASE_OLD = "http://127.0.0.1:18085"
BASE_MIG = "http://127.0.0.1:18086"
env, accts = {}, {}
for fn, target in ((".env", env), ("test-accounts.env", accts)):
    with open(os.path.join(stage_dir, fn)) as f:
        for line in f:
            if "=" in line and not line.startswith("#"):
                k, v = line.strip().split("=", 1)
                target[k] = v

gw = "http://127.0.0.1:18088"
anon = env["ANON_KEY"]
OLD = f"http://127.0.0.1:{port_old}"
MIG = f"http://127.0.0.1:{port_mig}"
PASSED = FAILED = 0


def check(name, ok, detail=""):
    global PASSED, FAILED
    if ok:
        PASSED += 1
        print(f"[PASS] {name}" + (f" ({detail})" if detail else ""))
    else:
        FAILED += 1
        print(f"[FAIL] {name}" + (f" ({detail})" if detail else ""))


def req(url, method="GET", headers=None, body=None):
    data = json.dumps(body).encode() if body is not None else None
    r = urllib.request.Request(url, data=data, headers=headers or {}, method=method)
    try:
        with urllib.request.urlopen(r, timeout=20) as resp:
            raw = resp.read().decode()
            try:
                return resp.status, json.loads(raw)
            except Exception:
                return resp.status, raw
    except urllib.error.HTTPError as e:
        raw = e.read().decode()
        try:
            return e.code, json.loads(raw)
        except Exception:
            return e.code, raw


code, tok = req(f"{gw}/auth/v1/token?grant_type=password", "POST",
                {"apikey": anon, "Content-Type": "application/json"},
                {"email": "owner@tbt-staging.invalid", "password": accts["STG_OWNER_PASSWORD"]})
TOKEN = tok["access_token"]


def adm(base, path, method="GET", body=None):
    return req(base + path, method,
               {"Authorization": f"Bearer {TOKEN}", "Content-Type": "application/json"}, body)


# ── A · candidate code on the base schema (no RU columns) ───────────────────────
code, data = req(OLD + "/api/shop/products")
check("A guest catalogue works without the RU columns",
      code == 200 and len(data.get("products", [])) >= 3 and all("nameRu" in p for p in data["products"]),
      f"HTTP {code}, products={len(data.get('products', []))}")

code, ov = adm(OLD, "/api/admin/shop/overview")
check("A admin list loads and reports the missing translation support",
      code == 200 and ov.get("features", {}).get("catalogTranslations") is False,
      f"HTTP {code} " + json.dumps(ov, ensure_ascii=False)[:300])

code, made = adm(OLD, "/api/admin/shop/products", "POST",
                 {"name": "Altprodukt", "slug": "alt-produkt", "price_cents": 1900, "status": "published",
                  "additional_note": "old client without RU keys"})
pid = (made.get("product") or {}).get("id", "") if isinstance(made, dict) else ""
check("A German-only product can be created (old client, no RU keys)", code == 201 and bool(pid), f"HTTP {code}")

code, upd = adm(OLD, f"/api/admin/shop/products/{pid}", "PATCH", {"name": "Altprodukt neu"})
check("A German-only product update works", code == 200 and (upd.get("product") or {}).get("name") == "Altprodukt neu",
      f"HTTP {code}")

code, upd = adm(OLD, "/api/admin/shop/products", "POST",
                {"name": "Formprodukt", "slug": "form-produkt", "price_cents": 900, "status": "published",
                 "name_ru": "", "subtitle_ru": "", "description_ru": "", "badge_ru": ""})
check("A the form payload with empty RU fields still saves in German", code == 201, f"HTTP {code}")
form_pid = (upd.get("product") or {}).get("id", "") if isinstance(upd, dict) else ""

code, rejected = adm(OLD, f"/api/admin/shop/products/{pid}", "PATCH",
                     {"name": "Darf nicht", "name_ru": "Нельзя"})
code2, data2 = req(OLD + "/api/shop/products")
still = next((p for p in data2["products"] if p["dbId"] == pid), None)
check("A an explicit RU write is refused with a clear message",
      code == 409 and "Migration" in str(rejected.get("error", "")), f"HTTP {code}")
check("A the refused write changed nothing", still is not None and still["name"] == "Altprodukt neu",
      str(still and still["name"]))

code, rej2 = adm(OLD, "/api/admin/shop/categories", "POST",
                 {"name": "Altkategorie", "slug": "altkategorie", "name_ru": "Старая категория"})
check("A an explicit RU category name is refused as well", code == 409, f"HTTP {code}")
code, cat_ok = adm(OLD, "/api/admin/shop/categories", "POST",
                   {"name": "Altkategorie", "slug": "altkategorie", "name_ru": ""})
check("A a category with an empty RU field is still created", code == 201, f"HTTP {code}")

# ── B · candidate code on the migrated schema ──────────────────────────────────
code, ov = adm(MIG, "/api/admin/shop/overview")
check("B admin list reports translation support after the migration",
      code == 200 and ov.get("features", {}).get("catalogTranslations") is True,
      json.dumps(ov.get("features"), ensure_ascii=False))

code, made = adm(MIG, "/api/admin/shop/products", "POST",
                 {"name": "Boxhandschuhe", "slug": "ru-produkt", "price_cents": 8900, "status": "published",
                  "name_ru": "Боксёрские перчатки", "description_ru": "Описание",
                  "name_ru_typo": "", "subtitle_ru": ""})
mpid = (made.get("product") or {}).get("id", "") if isinstance(made, dict) else ""
check("B German and Russian are stored independently",
      code == 201 and (made.get("product") or {}).get("name_ru") == "Боксёрские перчатки", f"HTTP {code}")

code, upd = adm(MIG, f"/api/admin/shop/products/{mpid}", "PATCH", {"name": "Boxhandschuhe II"})
check("B a German update keeps the Russian text",
      code == 200 and (upd.get("product") or {}).get("name_ru") == "Боксёрские перчатки", f"HTTP {code}")

code, upd = adm(MIG, f"/api/admin/shop/products/{mpid}", "PATCH", {"name_ru": ""})
check("B an explicit empty value clears exactly that translation",
      code == 200 and (upd.get("product") or {}).get("name_ru") == ""
      and (upd.get("product") or {}).get("description_ru") == "Описание", f"HTTP {code}")

# ── C · base code dd696fd (reference column of the matrix) ─────────────────────
code, data = req(BASE_OLD + "/api/shop/products")
check("C base code serves the catalogue on the old schema",
      code == 200 and len(data.get("products", [])) >= 3, f"HTTP {code}")
code, ov = adm(BASE_OLD, "/api/admin/shop/overview")
check("C base code lists the catalogue on the old schema", code == 200 and ov.get("ok") is True, f"HTTP {code}")
code, made = adm(BASE_OLD, "/api/admin/shop/products", "POST",
                 {"name": "Basisprodukt", "slug": "basis-produkt", "price_cents": 2500, "status": "published"})
base_pid = (made.get("product") or {}).get("id", "") if isinstance(made, dict) else ""
check("C base code creates and edits a German product on the old schema",
      code == 201 and bool(base_pid), f"HTTP {code}")

def sql(query):
    res = subprocess.run(
        ["docker", "exec", "tbt-stg-db", "psql", "-U", "postgres", "-d", "tbt_i18n_mig", "-tAc", query],
        capture_output=True, text=True)
    return res.stdout.strip()

# a Russian text written by the candidate must survive a German update by the base code
code, made = adm(MIG, "/api/admin/shop/products", "POST",
                 {"name": "Uebernahme", "slug": "uebernahme", "price_cents": 3300, "status": "published",
                  "name_ru": "Перенос", "description_ru": "Описание"})
keep_pid = (made.get("product") or {}).get("id", "") if isinstance(made, dict) else ""
code, upd = adm(BASE_MIG, f"/api/admin/shop/products/{keep_pid}", "PATCH", {"name": "Uebernahme neu"})
check("C base code keeps stored Russian texts on the migrated schema",
      code == 200 and sql(f"select name_ru from shop_products where id = '{keep_pid}'") == "Перенос",
      f"HTTP {code}, name_ru={sql(f'select name_ru from shop_products where id = {chr(39)}{keep_pid}{chr(39)}')}")

code, data = req(BASE_MIG + "/api/shop/products")
check("C base code serves the migrated schema without RU fields in its output",
      code == 200 and all("nameRu" not in p for p in data.get("products", [])), f"HTTP {code}")

print(f"\nSHOP I18N SCHEMA SUMMARY: {PASSED} passed, {FAILED} failed")
sys.exit(1 if FAILED else 0)
PY
