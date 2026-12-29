#!/usr/bin/env bash
# TBT Fight Club — Local Isolated Staging Doctor (zero secrets printed)
set -euo pipefail

echo "=== TBT Staging Doctor ==="
echo "Host: $(uname -srm)"
free -h | awk 'NR<=2{print}'
df -h / | awk 'NR<=2{print}'
docker --version
docker compose version

echo "--- Required cached images ---"
for img in \
  "supabase/postgres:15.8.1.060" \
  "supabase/gotrue:v2.170.0" \
  "postgrest/postgrest:v12.2.0" \
  "nginx:1.27-alpine" \
  "tbt-php:latest"; do
  if docker image inspect "$img" >/dev/null 2>&1; then
    echo "  [OK] $img"
  else
    echo "  [MISSING] $img"
  fi
done

echo "--- Port check (must be free or owned by tbt-stg-*) ---"
for p in 18080 18088; do
  if ss -tln 2>/dev/null | grep -q ":${p} "; then
    echo "  [IN_USE] 127.0.0.1:${p}"
  else
    echo "  [FREE] 127.0.0.1:${p}"
  fi
done

echo "--- Staging container names ---"
docker ps -a --filter "name=tbt-stg-" --format '  {{.Names}}  {{.Status}}  {{.Ports}}' || true
echo "Doctor finished."
