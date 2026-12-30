#!/usr/bin/env bash
# Shop switch: gym_settings.data->shop_enabled closes /shop and removes every
# public entry point, while the catalogue data and the admin panel stay intact.
# Runs against the isolated staging stack and always restores the settings row.
set -uo pipefail

BASE="http://127.0.0.1:18080"
DB="tbt-stg-db"
PASS=0
FAIL=0

pgh() {
  docker exec -i "$DB" psql -U postgres -d postgres -q -v ON_ERROR_STOP=1 >/dev/null
}

status_of() {  # outputs "<http code>"
  curl -s -o /dev/null -w '%{http_code}' "$BASE$1"
}

has_shop_link() {  # $1 = path -> prints 1/0
  curl -s "$BASE$1" | grep -qE "href=['\"]/shop['\"]" && echo 1 || echo 0
}

check() { # name, actual, expected
  if [ "$2" = "$3" ]; then
    PASS=$((PASS+1)); echo "[PASS] $1 — $2"
  else
    FAIL=$((FAIL+1)); echo "[FAIL] $1 — ist $2, erwartet $3"
  fi
}

pgh <<'SQL'
UPDATE gym_settings SET data = jsonb_set(COALESCE(data, '{}'::jsonb), '{shop_enabled}', 'true'::jsonb, true) WHERE id = 'default';
SQL

echo "== Shop an (Standard)"
check "/shop erreichbar" "$(status_of /shop)" "200"
check "Startseite verlinkt den Shop" "$(has_shop_link /)" "1"

echo "== Shop aus"
pgh <<'SQL'
UPDATE gym_settings SET data = jsonb_set(COALESCE(data, '{}'::jsonb), '{shop_enabled}', 'false'::jsonb, true) WHERE id = 'default';
SQL
check "/shop leitet um" "$(status_of /shop)" "302"
for path in / /training /mitgliedschaft /ueber-uns /kontakt /blog /turnier; do
  check "kein Shop-Link in $path" "$(has_shop_link "$path")" "0"
done
check "Katalog-API bleibt lesbar" "$(status_of /api/shop/products)" "200"
check "Admin-Panel bleibt erreichbar" "$(status_of /admin)" "200"

echo "== Fehlende oder kaputte Einstellung darf den Shop nicht verstecken"
pgh <<'SQL'
UPDATE gym_settings SET data = '{}'::jsonb WHERE id = 'default';
SQL
check "leere Einstellungen: /shop offen" "$(status_of /shop)" "200"
pgh <<'SQL'
UPDATE gym_settings SET data = '{"shop_enabled": null}'::jsonb WHERE id = 'default';
SQL
check "null-Wert: /shop offen" "$(status_of /shop)" "200"
pgh <<'SQL'
UPDATE gym_settings SET data = '{}'::jsonb WHERE id = 'default';
SQL

echo
if [ "$FAIL" -eq 0 ]; then
  echo "SHOP TOGGLE SUMMARY: $PASS passed, 0 failed"
  exit 0
fi
echo "SHOP TOGGLE SUMMARY: $PASS passed, $FAIL failed"
exit 1
