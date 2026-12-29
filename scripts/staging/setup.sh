#!/usr/bin/env bash
# TBT Fight Club — Setup Isolated Local Staging Stack (/opt/tbtfight/staging-local)
# Generates fresh random local secrets (chmod 600). Prints ZERO secret values!
set -euo pipefail

STAGE_DIR="${TBT_STAGING_DIR:-/opt/tbtfight/staging-local}"
REPO_DIR="/opt/tbtfight/php"

mkdir -p "$STAGE_DIR"
chmod 700 "$STAGE_DIR"

if [[ -f "$STAGE_DIR/.env" ]]; then
  echo "[OK] Existing $STAGE_DIR/.env preserved (not overwritten)."
else
  python3 - "$STAGE_DIR/.env" <<'PY'
import base64, hashlib, hmac, json, os, secrets, sys, time

def b64url(b): return base64.urlsafe_b64encode(b).rstrip(b'=').decode()
def sign_jwt(secret, payload):
    hdr = b64url(json.dumps({"alg": "HS256", "typ": "JWT"}, separators=(",", ":")).encode())
    pld = b64url(json.dumps(payload, separators=(",", ":")).encode())
    sig = b64url(hmac.new(secret.encode(), f"{hdr}.{pld}".encode(), hashlib.sha256).digest())
    return f"{hdr}.{pld}.{sig}"

pg_pass = secrets.token_urlsafe(24)
jwt_secret = secrets.token_urlsafe(40)
checkin_secret = secrets.token_urlsafe(32)
now = int(time.time())
exp = now + 365 * 86400 * 5
anon_key = sign_jwt(jwt_secret, {"role": "anon", "iss": "supabase", "iat": now, "exp": exp})
service_key = sign_jwt(jwt_secret, {"role": "service_role", "iss": "supabase", "iat": now, "exp": exp})

lines = [
    f"POSTGRES_PASSWORD={pg_pass}",
    f"JWT_SECRET={jwt_secret}",
    f"ANON_KEY={anon_key}",
    f"SERVICE_ROLE_KEY={service_key}",
    f"TBT_SUPABASE_URL=http://127.0.0.1:18088",
    f"TBT_INTERNAL_SUPABASE_URL=http://tbt-stg-gateway",
    f"TBT_ANON_KEY={anon_key}",
    f"TBT_SERVICE_ROLE_KEY={service_key}",
    f"TBT_SERVICE_KEY={service_key}",
    f"TBT_CHECKIN_SECRET={checkin_secret}",
    f"TBT_SITE_URL=http://127.0.0.1:18080",
    f"TBT_INVITE_PREFIX=TBT-STG",
    f"TBT_INTERNAL_EMAIL_DOMAIN=tbt-staging.invalid",
    f"TBT_CHECKIN_WINDOW_SECONDS=120",
]
path = sys.argv[1]
fd = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
with os.fdopen(fd, "w") as f:
    f.write("\n".join(lines) + "\n")
PY
  echo "[OK] Generated fresh isolated secrets in $STAGE_DIR/.env (chmod 600, values hidden)."
fi

cat > "$STAGE_DIR/nginx.conf" <<'NGX'
events {}
http {
  server {
    listen 80;
    location /auth/v1/ {
      if ($request_method = OPTIONS) {
        add_header Access-Control-Allow-Origin "http://127.0.0.1:18080" always;
        add_header Access-Control-Allow-Methods "GET, POST, PUT, PATCH, DELETE, OPTIONS" always;
        add_header Access-Control-Allow-Headers "Authorization, Content-Type, apikey, x-client-info, x-supabase-api-version" always;
        return 204;
      }
      add_header Access-Control-Allow-Origin "http://127.0.0.1:18080" always;
      add_header Access-Control-Allow-Headers "Authorization, Content-Type, apikey, x-client-info, x-supabase-api-version" always;
      proxy_hide_header Access-Control-Allow-Origin;
      proxy_pass http://tbt-stg-auth:9999/;
      proxy_set_header Host $host;
    }
    location /rest/v1/ {
      proxy_pass http://tbt-stg-rest:3000/;
      proxy_set_header Host $host;
    }
  }
}
NGX

cat > "$STAGE_DIR/docker-compose.yml" <<YML
name: tbt-club-staging-local
services:
  tbt-stg-db:
    image: supabase/postgres:15.8.1.060
    container_name: tbt-stg-db
    environment:
      POSTGRES_PASSWORD: \${POSTGRES_PASSWORD}
      POSTGRES_DB: postgres
    volumes:
      - tbt-staging-pgdata:/var/lib/postgresql/data
    networks:
      - tbt-staging-local-net
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U postgres"]
      interval: 3s
      timeout: 3s
      retries: 20

  tbt-stg-rest:
    image: postgrest/postgrest:v12.2.0
    container_name: tbt-stg-rest
    depends_on:
      tbt-stg-db:
        condition: service_healthy
    environment:
      PGRST_DB_URI: postgres://postgres:\${POSTGRES_PASSWORD}@tbt-stg-db:5432/postgres
      PGRST_DB_SCHEMAS: public
      PGRST_DB_ANON_ROLE: anon
      PGRST_JWT_SECRET: \${JWT_SECRET}
    networks:
      - tbt-staging-local-net

  tbt-stg-auth:
    image: supabase/gotrue:v2.170.0
    container_name: tbt-stg-auth
    depends_on:
      tbt-stg-db:
        condition: service_healthy
    environment:
      GOTRUE_API_HOST: 0.0.0.0
      GOTRUE_API_PORT: 9999
      API_EXTERNAL_URL: http://127.0.0.1:18088
      GOTRUE_DB_DRIVER: postgres
      GOTRUE_DB_DATABASE_URL: postgres://postgres:\${POSTGRES_PASSWORD}@tbt-stg-db:5432/postgres?search_path=auth
      GOTRUE_SITE_URL: http://127.0.0.1:18080
      GOTRUE_URI_ALLOW_LIST: http://127.0.0.1:18080/*
      GOTRUE_DISABLE_SIGNUP: "false"
      GOTRUE_JWT_SECRET: \${JWT_SECRET}
      GOTRUE_JWT_EXP: 3600
      GOTRUE_JWT_DEFAULT_GROUP_NAME: authenticated
      GOTRUE_MAILER_AUTOCONFIRM: "true"
      GOTRUE_SMTP_HOST: ""
    networks:
      - tbt-staging-local-net

  tbt-stg-gateway:
    image: nginx:1.27-alpine
    container_name: tbt-stg-gateway
    depends_on:
      - tbt-stg-rest
      - tbt-stg-auth
    volumes:
      - $STAGE_DIR/nginx.conf:/etc/nginx/nginx.conf:ro
    ports:
      - "127.0.0.1:18088:80"
    networks:
      - tbt-staging-local-net

  tbt-stg-php:
    image: tbt-php:latest
    container_name: tbt-stg-php
    depends_on:
      - tbt-stg-gateway
    env_file:
      - $STAGE_DIR/.env
    volumes:
      - $REPO_DIR:/var/www/html:ro
      - /dev/null:/var/www/html/.env:ro
    ports:
      - "127.0.0.1:18080:80"
    mem_limit: 192m
    networks:
      - tbt-staging-local-net

networks:
  tbt-staging-local-net:
    name: tbt-staging-local-net
volumes:
  tbt-staging-pgdata:
    name: tbt-staging-pgdata
YML

echo "[OK] Staging compose & nginx gateway written to $STAGE_DIR (localhost-only bindings 127.0.0.1:18080 & 127.0.0.1:18088)."
