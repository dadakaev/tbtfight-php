#!/usr/bin/env bash
# Shop switch: gym_settings.data->shop_enabled closes /shop and removes every
# public entry point, while the catalogue data and the admin panel stay intact.
# Runs against the isolated staging stack and always restores the settings row.
set -uo pipefail

BASE="http://127.0.0.1:18080"
DB="tbt-stg-db"
STAGE_DIR="${TBT_STAGING_DIR:-/opt/tbtfight/staging-local}"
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

echo "== Turniere aus"
turnier_links() {
  curl -s "$BASE$1" | grep -qE "href=['\"]/(turnier|events)" && echo 1 || echo 0
}
pgh <<'SQL'
UPDATE gym_settings SET data = jsonb_set(COALESCE(data, '{}'::jsonb), '{tournaments_enabled}', 'false'::jsonb, true) WHERE id = 'default';
SQL
for path in /turnier /events /turnier/anmeldung; do
  check "aus: $path leitet um" "$(status_of "$path")" "302"
done
for path in / /training /mitgliedschaft /kontakt /blog; do
  check "aus: kein Turnier-Link in $path" "$(turnier_links "$path")" "0"
done
check "aus: Shop bleibt unberührt" "$(status_of /shop)" "200"
check "aus: Admin-Panel bleibt erreichbar" "$(status_of /admin)" "200"
pgh <<'SQL'
UPDATE gym_settings SET data = jsonb_set(COALESCE(data, '{}'::jsonb), '{tournaments_enabled}', 'true'::jsonb, true) WHERE id = 'default';
SQL
check "wieder an: /turnier erreichbar" "$(status_of /turnier)" "200"
check "wieder an: Turnier-Link zurück" "$(turnier_links /)" "1"

echo "== Schalter im Admin-Panel (Einstellungen → Module)"
python3 - "$STAGE_DIR" <<'PY'
import json, os, sys, urllib.error, urllib.request

stage_dir = sys.argv[1]
env, accts = {}, {}
for fn, target in ((".env", env), ("test-accounts.env", accts)):
    with open(os.path.join(stage_dir, fn)) as f:
        for line in f:
            if "=" in line and not line.startswith("#"):
                k, v = line.strip().split("=", 1)
                target[k] = v

php = "http://127.0.0.1:18080"
gw = "http://127.0.0.1:18088"
anon = env["ANON_KEY"]
fails = 0

def call(url, method="GET", headers=None, body=None):
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(url, data=data, headers=headers or {}, method=method)
    try:
        with urllib.request.urlopen(req, timeout=15) as r:
            raw = r.read().decode()
            try: return r.status, json.loads(raw)
            except: return r.status, raw
    except urllib.error.HTTPError as e:
        raw = e.read().decode()
        try: return e.code, json.loads(raw)
        except: return e.code, raw

def login(email, pw):
    code, resp = call(f"{gw}/auth/v1/token?grant_type=password", "POST",
                      {"apikey": anon, "Content-Type": "application/json"},
                      {"email": email, "password": pw})
    assert code == 200, f"login {email}: HTTP {code}"
    return resp["access_token"]

owner = login("owner@tbt-staging.invalid", accts["STG_OWNER_PASSWORD"])
member = login("member-a@tbt-staging.invalid", accts["STG_MEMBER_A_PASSWORD"])
oh = {"Authorization": f"Bearer {owner}", "Content-Type": "application/json"}
mh = {"Authorization": f"Bearer {member}", "Content-Type": "application/json"}

def chk(name, ok, detail=""):
    global fails
    print(("[PASS] " if ok else "[FAIL] ") + name + (f" — {detail}" if detail else ""))
    if not ok:
        fails += 1

c, _ = call(f"{php}/api/admin/modules")
chk("ohne Anmeldung 401", c == 401, f"HTTP {c}")

c, _ = call(f"{php}/api/admin/modules", headers=mh)
chk("Mitglied ohne settings.manage 403", c == 403, f"HTTP {c}")

c, d = call(f"{php}/api/admin/modules", headers=oh)
chk("Owner liest die Schalter", c == 200 and isinstance(d, dict)
    and d.get("modules", {}).get("shop") is True
    and d.get("modules", {}).get("tournaments") is True, f"HTTP {c}")

c, d = call(f"{php}/api/admin/modules", "POST", oh, {"shop": False})
chk("Owner schaltet aus", c == 200 and d.get("modules", {}).get("shop") is False, f"HTTP {c}")

class _NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *a, **k):
        return None

_plain = urllib.request.build_opener(_NoRedirect)
try:
    _plain.open(f"{php}/shop", timeout=15)
    shop_code = 200
except urllib.error.HTTPError as e:
    shop_code = e.code
chk("aus: /shop leitet um", shop_code == 302, f"HTTP {shop_code}")
page = urllib.request.urlopen(f"{php}/", timeout=15).read().decode()
chk("aus: kein Shop-Link auf der Startseite", 'href="/shop"' not in page)

c, d = call(f"{php}/api/admin/modules", "POST", oh, {"shop": True})
chk("Owner schaltet wieder ein", c == 200 and d.get("modules", {}).get("shop") is True, f"HTTP {c}")
page = urllib.request.urlopen(f"{php}/", timeout=15).read().decode()
chk("an: Shop-Link ist zurück", 'href="/shop"' in page)

c, _ = call(f"{php}/api/admin/modules", "POST", oh, {"shop": "vielleicht"})
chk("ungültiger Wert 400", c == 400, f"HTTP {c}")

c, _ = call(f"{php}/api/admin/modules", "POST", oh, {})
chk("fehlendes Modul 400", c == 400, f"HTTP {c}")

c, d = call(f"{php}/api/admin/modules", "POST", oh, {"tournaments": False})
chk("Owner schaltet Turniere aus", c == 200 and d.get("modules", {}).get("tournaments") is False, f"HTTP {c}")
chk("Shop bleibt dabei an", d.get("modules", {}).get("shop") is True)
try:
    _plain.open(f"{php}/turnier", timeout=15)
    tcode = 200
except urllib.error.HTTPError as e:
    tcode = e.code
chk("aus: /turnier leitet um", tcode == 302, f"HTTP {tcode}")

c, d = call(f"{php}/api/admin/modules", "POST", oh, {"tournaments": True})
chk("Owner schaltet Turniere wieder ein", c == 200 and d.get("modules", {}).get("tournaments") is True, f"HTTP {c}")
page = urllib.request.urlopen(f"{php}/", timeout=15).read().decode()
chk("an: Turnier-Link ist zurück", 'href="/turnier' in page)

sys.exit(1 if fails else 0)
PY
API_RC=$?
if [ "$API_RC" -eq 0 ]; then
  PASS=$((PASS+1)); echo "[PASS] Admin-Schalter (siehe Block oben)"
else
  FAIL=$((FAIL+1)); echo "[FAIL] Admin-Schalter (siehe Block oben)"
fi

pgh <<'SQL'
UPDATE gym_settings SET data = jsonb_set(COALESCE(data, '{}'::jsonb), '{shop_enabled}', 'true'::jsonb, true) WHERE id = 'default';
SQL

echo
if [ "$FAIL" -eq 0 ]; then
  echo "SHOP TOGGLE SUMMARY: $PASS passed, 0 failed"
  exit 0
fi
echo "SHOP TOGGLE SUMMARY: $PASS passed, $FAIL failed"
exit 1
