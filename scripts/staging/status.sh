#!/usr/bin/env bash
set -euo pipefail
docker ps --filter "name=tbt-stg-" --format 'table {{.Names}}\t{{.Status}}\t{{.Ports}}'
echo -n "PHP /api/health: "
curl -sS -o /dev/null -w "%{http_code}\n" http://127.0.0.1:18080/api/health || echo "DOWN"
echo -n "Gateway /auth/v1/health: "
curl -sS -o /dev/null -w "%{http_code}\n" http://127.0.0.1:18088/auth/v1/health || echo "DOWN"
