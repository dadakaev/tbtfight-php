#!/usr/bin/env bash
# Stops ONLY the isolated staging containers, preserving tbt-staging-pgdata volume & data!
set -euo pipefail
STAGE_DIR="${TBT_STAGING_DIR:-/opt/tbtfight/staging-local}"
docker compose -f "$STAGE_DIR/docker-compose.yml" --env-file "$STAGE_DIR/.env" stop
echo "[OK] Staging stack stopped. Volume tbt-staging-pgdata preserved."
