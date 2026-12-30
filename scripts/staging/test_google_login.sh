#!/usr/bin/env bash
# Google-Login (Supabase GoTrue OAuth) — Staging-Abnahme ohne Live-Zugriff.
# Prüft: Login-Seite, i18n-Keys, auth.js (Node-Stub), Login-Gate-Route.
set -euo pipefail

REPO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
STAGE_DIR="${TBT_STAGING_DIR:-/opt/tbtfight/staging-local}"
PHP_BASE="${TBT_STAGING_PHP_URL:-http://127.0.0.1:18080}"
GW_BASE="${TBT_STAGING_GW_URL:-http://127.0.0.1:18088}"
AUTH_JS="${TBT_AUTH_JS_PATH:-$REPO_DIR/assets/auth.js}"

echo "== 1/3 auth.js (Node-Stub) =="
TBT_AUTH_JS_PATH="$AUTH_JS" node - "$AUTH_JS" <<'NODE'
const fs = require('fs');
const path = process.argv[2];
const src = fs.readFileSync(path, 'utf8');

const store = new Map();
const localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
};

const calls = [];
let logLoginStatus = 200;
let logLoginBody = { ok: true };

async function fetch(url, opts = {}) {
  calls.push({ url, method: opts.method || 'GET', headers: opts.headers || {}, body: opts.body || null });
  if (url.endsWith('/api/config')) {
    return { ok: true, status: 200, json: async () => ({
      supabaseUrl: 'https://proj.supabase.co',
      anonKey: 'anon-key-stub',
      siteUrl: 'https://tbtfight.apps.dadakaev.tech',
    }) };
  }
  if (url.endsWith('/api/auth/log-login')) {
    return { ok: logLoginStatus < 400, status: logLoginStatus, json: async () => logLoginBody };
  }
  return { ok: true, status: 200, json: async () => ({}) };
}

const location = { origin: 'https://tbtfight.apps.dadakaev.tech', pathname: '/login', search: '', hash: '', href: '' };
const historyCalls = [];
const history = { replaceState: (...args) => { historyCalls.push(args); } };

const sandbox = { window: {}, localStorage, fetch, location, history, URLSearchParams, Date, Intl, console };
sandbox.window = sandbox;
sandbox.document = { getElementById: () => null };
const vm = require('vm');
vm.createContext(sandbox);
// auth.js schreibt window.TBTAuth; window === sandbox, damit TBTAuth erreichbar ist.
vm.runInContext(src, sandbox, { filename: path });
const TBTAuth = sandbox.TBTAuth;

let pass = 0;
let fail = 0;
function check(name, ok, detail = '') {
  if (ok) { pass++; console.log(`[PASS] ${name}`); }
  else { fail++; console.log(`[FAIL] ${name}${detail ? ` — ${detail}` : ''}`); }
}

async function main() {
  check('TBTAuth exports signInWithGoogle', typeof TBTAuth?.signInWithGoogle === 'function');
  check('TBTAuth exports completeOAuthFromHash', typeof TBTAuth?.completeOAuthFromHash === 'function');
  if (typeof TBTAuth?.signInWithGoogle !== 'function' || typeof TBTAuth?.completeOAuthFromHash !== 'function') {
    console.log(`\nSUMMARY: ${pass} passed, ${fail} failed`);
    process.exit(1);
  }

  // 1. Google-Start-URL
  await TBTAuth.signInWithGoogle();
  const expected = 'https://proj.supabase.co/auth/v1/authorize?provider=google&redirect_to=' +
    encodeURIComponent('https://tbtfight.apps.dadakaev.tech/login');
  check('signInWithGoogle navigates to GoTrue authorize', location.href === expected, location.href);

  // 2. Rückkehr mit Hash: Session speichern, Hash entfernen, Gate mit method=oauth rufen
  calls.length = 0; historyCalls.length = 0; store.clear();
  location.hash = '#access_token=ACA123&refresh_token=REF456&expires_in=3600&token_type=bearer';
  location.pathname = '/login'; location.search = '';
  const session = await TBTAuth.completeOAuthFromHash();
  const stored = JSON.parse(store.get('tbt_auth_session_v1') || 'null');
  check('hash session stored', !!stored && stored.access_token === 'ACA123' && stored.refresh_token === 'REF456');
  check('hash stripped from address bar', historyCalls.length === 1 && historyCalls[0][2] === '/login',
    JSON.stringify(historyCalls));
  const gate = calls.find((c) => c.url.endsWith('/api/auth/log-login'));
  check('log-login called with bearer token', !!gate && gate.headers.Authorization === 'Bearer ACA123');
  check('log-login body carries method=oauth', !!gate && gate.body === JSON.stringify({ method: 'oauth' }),
    gate ? gate.body : 'no call');
  check('completeOAuthFromHash returns the session', !!session && session.access_token === 'ACA123');

  // 3. 403 aus dem Trainingsfenster leert die Session und wirft
  store.clear(); calls.length = 0;
  location.hash = '#access_token=ACA999&refresh_token=R2&expires_in=3600';
  logLoginStatus = 403; logLoginBody = { ok: false, error: 'Login ist erst 15 Minuten vor Trainingsbeginn möglich.' };
  let gateErr = null;
  try { await TBTAuth.completeOAuthFromHash(); } catch (e) { gateErr = e; }
  check('403 throws a message', !!gateErr && /15 Minuten/.test(gateErr.message), gateErr ? gateErr.message : 'no throw');
  check('403 clears the stored session', !store.has('tbt_auth_session_v1'));
  logLoginStatus = 200; logLoginBody = { ok: true };

  // 4. Fehler-Hash vom Provider
  store.clear();
  location.hash = '#error=access_denied&error_description=User+denied+access';
  let hashErr = null;
  try { await TBTAuth.completeOAuthFromHash(); } catch (e) { hashErr = e; }
  check('provider error hash surfaces message', !!hashErr && hashErr.message === 'User denied access',
    hashErr ? hashErr.message : 'no throw');
  check('provider error stores no session', !store.has('tbt_auth_session_v1'));

  // 5. Ohne Hash (normaler Seitenaufruf) passiert nichts
  store.clear(); calls.length = 0;
  location.hash = '';
  const none = await TBTAuth.completeOAuthFromHash();
  check('no hash returns null', none === null);
  check('no hash calls no log-login', !calls.some((c) => c.url.endsWith('/api/auth/log-login')));

  // 6. Bestehende Session + kein Hash -> kein erneutes Einloggen
  store.clear(); calls.length = 0;
  store.set('tbt_auth_session_v1', JSON.stringify({ access_token: 'OLD', refresh_token: 'R' }));
  location.hash = '';
  const again = await TBTAuth.completeOAuthFromHash();
  check('existing session is left untouched', again === null && !calls.some((c) => c.url.endsWith('/api/auth/log-login')));

  console.log(`\nSUMMARY: ${pass} passed, ${fail} failed`);
  process.exit(fail > 0 ? 1 : 0);
}
main().catch((e) => { console.error('NODE-TEST-ERROR', e && e.message); process.exit(1); });
NODE

echo
echo "== 2/3 Login-Seite & i18n =="
python3 - "$PHP_BASE" "$REPO_DIR" <<'PY'
import sys, urllib.request, urllib.error

php_base, repo = sys.argv[1].rstrip('/'), sys.argv[2]
passed = failed = 0

def check(name, ok, detail=""):
    global passed, failed
    if ok:
        passed += 1; print(f"[PASS] {name}")
    else:
        failed += 1; print(f"[FAIL] {name}" + (f" — {detail}" if detail else ""))

def get(url):
    try:
        with urllib.request.urlopen(url, timeout=15) as r:
            return r.status, r.read().decode()
    except urllib.error.HTTPError as e:
        return e.code, e.read().decode()

status, html = get(f"{php_base}/login")
check("/login antwortet 200", status == 200, f"status={status}")
check("/login enthält Google-Button", 'id="google-login-btn"' in html)
check("/login enthält i18n-Key login.google", 'data-i18n="login.google"' in html)
check("/login enthält i18n-Key login.googleHint", 'data-i18n="login.googleHint"' in html)
check("/login ruft completeOAuthFromHash", 'completeOAuthFromHash' in html)
check("/login ruft signInWithGoogle", 'signInWithGoogle' in html)

status, i18n = get(f"{php_base}/assets/i18n.js")
check("i18n.js antwortet 200", status == 200, f"status={status}")
check("i18n DE: login.google", "'login.google': 'Mit Google anmelden'" in i18n)
check("i18n DE: login.googleHint", "'login.googleHint'" in i18n)
check("i18n RU: login.google", "'login.google': 'Войти через Google'" in i18n)
check("i18n RU: login.googleHint", "Вход через аккаунт Google" in i18n)

status, authjs = get(f"{php_base}/assets/auth.js")
check("auth.js antwortet 200", status == 200, f"status={status}")
check("auth.js enthält provider=google", "provider=google" in authjs)

print(f"\nSUMMARY: {passed} passed, {failed} failed")
sys.exit(1 if failed else 0)
PY

echo
echo "== 3/3 Login-Gate-Route =="
python3 - "$STAGE_DIR" "$GW_BASE" "$PHP_BASE" <<'PY'
import json, os, sys, urllib.error, urllib.request

stage_dir, gw, php = sys.argv[1], sys.argv[2].rstrip('/'), sys.argv[3].rstrip('/')
env, accts = {}, {}
for fn, target in ((".env", env), ("test-accounts.env", accts)):
    with open(os.path.join(stage_dir, fn)) as f:
        for line in f:
            if "=" in line and not line.startswith("#"):
                k, v = line.strip().split("=", 1)
                target[k] = v
anon = env["ANON_KEY"]

passed = failed = 0

def check(name, ok, detail=""):
    global passed, failed
    if ok:
        passed += 1; print(f"[PASS] {name}")
    else:
        failed += 1; print(f"[FAIL] {name}" + (f" — {detail}" if detail else ""))

def req(url, method="GET", headers=None, body=None):
    data = json.dumps(body).encode() if body is not None else None
    r = urllib.request.Request(url, data=data, headers=headers or {}, method=method)
    try:
        with urllib.request.urlopen(r, timeout=15) as resp:
            raw = resp.read().decode()
            try: return resp.status, json.loads(raw)
            except Exception: return resp.status, raw
    except urllib.error.HTTPError as e:
        raw = e.read().decode()
        try: return e.code, json.loads(raw)
        except Exception: return e.code, raw

st, data = req(f"{gw}/auth/v1/token?grant_type=password", "POST",
               {"apikey": anon, "Content-Type": "application/json"},
               {"email": "owner@tbt-staging.invalid", "password": accts["STG_OWNER_PASSWORD"]})
token = data.get("access_token") if isinstance(data, dict) else None
check("Owner-Token für die Route erhalten", bool(token), f"status={st}")
if not token:
    print(f"\nSUMMARY: {passed} passed, {failed} failed"); sys.exit(1)

hdr = {"Authorization": f"Bearer {token}", "Content-Type": "application/json"}

st, data = req(f"{php}/api/auth/log-login", "POST", hdr, {"method": "oauth"})
check("log-login mit method=oauth -> 200", st == 200 and isinstance(data, dict) and data.get("ok") is True, f"status={st} {data}")

st, data = req(f"{php}/api/auth/log-login", "POST", hdr)
check("log-login ohne Body -> 200 (Kompatibilität)", st == 200 and isinstance(data, dict) and data.get("ok") is True, f"status={st} {data}")

st, data = req(f"{php}/api/auth/log-login", "POST", hdr, {"method": "unbekannt"})
check("log-login mit unbekannter Methode -> 200 (Fallback)", st == 200 and isinstance(data, dict) and data.get("ok") is True, f"status={st} {data}")

st, data = req(f"{php}/api/auth/log-login", "POST", {"Content-Type": "application/json"}, {"method": "oauth"})
check("log-login ohne Token -> 401", st == 401, f"status={st}")

st, data = req(f"{php}/api/config")
check("/api/config liefert supabaseUrl + anonKey", st == 200 and isinstance(data, dict) and data.get("supabaseUrl") and data.get("anonKey"), f"status={st}")

print(f"\nSUMMARY: {passed} passed, {failed} failed")
sys.exit(1 if failed else 0)
PY
