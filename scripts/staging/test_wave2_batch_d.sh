#!/usr/bin/env bash
# Wave-2 Batch D Verification Suite (D1 Blog CRUD + QR/Attendees, D2/D3/D4 AuthZ negatives, 3 Deferred Owner-only routes)
# Uses ONLY isolated local staging (127.0.0.1:18080 / 127.0.0.1:18088). Cleans up all test rows. Zero secrets printed.
set -euo pipefail
STAGE_DIR="${TBT_STAGING_DIR:-/opt/tbtfight/staging-local}"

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
passed = failed = 0

def check(tid, name, ok, detail=""):
    global passed, failed
    if ok: passed += 1; print(f"[PASS] {tid:14s} {name}" + (f" ({detail})" if detail else ""))
    else: failed += 1; print(f"[FAIL] {tid:14s} {name}" + (f" ({detail})" if detail else ""))

def req(url, method="GET", headers=None, body=None):
    data = json.dumps(body).encode() if body is not None else None
    r = urllib.request.Request(url, data=data, headers=headers or {}, method=method)
    try:
        with urllib.request.urlopen(r, timeout=15) as resp:
            raw = resp.read().decode()
            try: return resp.status, json.loads(raw)
            except: return resp.status, raw
    except urllib.error.HTTPError as e:
        raw = e.read().decode()
        try: return e.code, json.loads(raw)
        except: return e.code, raw

def login(email, pw):
    c, d = req(f"{gw}/auth/v1/token?grant_type=password", "POST", {"apikey": anon, "Content-Type": "application/json"}, {"email": email, "password": pw})
    assert c == 200 and "access_token" in d
    return d["access_token"]

tok_o = login("owner@tbt-staging.invalid", accts["STG_OWNER_PASSWORD"])
tok_t = login("trainer@tbt-staging.invalid", accts["STG_TRAINER_PASSWORD"])
tok_a = login("member-a@tbt-staging.invalid", accts["STG_MEMBER_A_PASSWORD"])

# 1. D1: Blog GET/POST/PATCH/DELETE + AuthZ (NO HTTP 500!)
cg_o, _ = req(f"{php}/api/admin/blog", headers={"Authorization": f"Bearer {tok_o}"})
cg_t, _ = req(f"{php}/api/admin/blog", headers={"Authorization": f"Bearer {tok_t}"})
cg_a, _ = req(f"{php}/api/admin/blog", headers={"Authorization": f"Bearer {tok_a}"})
cg_n, _ = req(f"{php}/api/admin/blog")
check("D1-BLOG-GET", "Admin blog GET works (owner/trainer=200, member=403, anon=401)",
      cg_o == 200 and cg_t == 200 and cg_a == 403 and cg_n == 401, f"o={cg_o}, t={cg_t}, a={cg_a}, anon={cg_n}")

cp, dp = req(f"{php}/api/admin/blog", "POST", {"Authorization": f"Bearer {tok_o}", "Content-Type": "application/json"},
             {"title": "STG Test Draft", "slug": "stg-test-draft-01", "excerpt": "Test", "body": "Body", "published": False})
pid = ((dp.get("post") or {}).get("id") or dp.get("id")) if isinstance(dp, dict) else None
if pid:
    cu, _ = req(f"{php}/api/admin/blog/{pid}", "PATCH", {"Authorization": f"Bearer {tok_o}", "Content-Type": "application/json"}, {"published": True})
    cd, _ = req(f"{php}/api/admin/blog/{pid}", "DELETE", {"Authorization": f"Bearer {tok_o}"})
    check("D1-BLOG-CRUD", "Blog draft create -> publish -> delete roundtrip", cp in (200,201) and cu == 200 and cd == 200, f"c={cp}, u={cu}, d={cd}")
else:
    check("D1-BLOG-CRUD", "Blog draft create returned id", False, f"HTTP {cp}")

# 2. D1: QR & Attendees AuthZ (never print QR tokens!)
sess_id = "cccccccc-0000-4000-8000-000000000001"
q_o = req(f"{php}/api/qr?sessionId={sess_id}", headers={"Authorization": f"Bearer {tok_o}"})[0]
q_t = req(f"{php}/api/qr?sessionId={sess_id}", headers={"Authorization": f"Bearer {tok_t}"})[0]
q_a = req(f"{php}/api/qr?sessionId={sess_id}", headers={"Authorization": f"Bearer {tok_a}"})[0]
q_n = req(f"{php}/api/qr?sessionId={sess_id}")[0]
check("D1-QR-AUTHZ", "GET /api/qr (owner/trainer=200, member=403, anon=401)",
      q_o == 200 and q_t == 200 and q_a == 403 and q_n == 401, f"o={q_o}, t={q_t}, a={q_a}, anon={q_n}")

a_o = req(f"{php}/api/admin/sessions/{sess_id}/attendees", headers={"Authorization": f"Bearer {tok_o}"})[0]
a_t = req(f"{php}/api/admin/sessions/{sess_id}/attendees", headers={"Authorization": f"Bearer {tok_t}"})[0]
a_a = req(f"{php}/api/admin/sessions/{sess_id}/attendees", headers={"Authorization": f"Bearer {tok_a}"})[0]
check("D1-ATT-AUTHZ", "GET /api/admin/sessions/{id}/attendees (o/t=200, m=403)",
      a_o == 200 and a_t == 200 and a_a == 403, f"o={a_o}, t={a_t}, a={a_a}")

# 3. D2/D3/D4 AuthZ negative sweep (Member A=403, Anon=401)
fake_id = "00000000-0000-4000-8000-000000000099"
neg_routes = [
    ("D2-PROG", "POST", "/api/admin/programs"),
    ("D2-TRAINER", "POST", "/api/admin/trainers"),
    ("D3-TOURN", "POST", "/api/admin/tournaments"),
    ("D3-WEIGH", "POST", f"/api/admin/tournament-registrations/{fake_id}/weigh-in"),
    ("D3-MOVE", "POST", f"/api/admin/tournament-matches/{fake_id}/move"),
    ("D3-RESULT", "POST", f"/api/admin/tournament-matches/{fake_id}/result"),
    ("D4-PROD", "POST", "/api/admin/shop/products"),
    ("D4-COUPON", "POST", "/api/admin/shop/coupons"),
    ("D4-ORDER", "PATCH", f"/api/admin/shop/orders/{fake_id}"),
]
for tid, meth, path in neg_routes:
    cm = req(f"{php}{path}", meth, {"Authorization": f"Bearer {tok_a}", "Content-Type": "application/json"}, {})[0]
    cn = req(f"{php}{path}", meth, {"Content-Type": "application/json"}, {})[0]
    check(tid, f"{meth} {path} blocked (m=403, anon=401)", cm == 403 and cn == 401, f"m={cm}, anon={cn}")

# 4. Verify 3 intentionally DEFERRED require_owner() routes stay owner-only (Trainer=403, Member=403)
for tid, meth, path in [
    ("DEF-SUB", "POST", "/api/admin/subscriptions"),
    ("DEF-INV", "POST", f"/api/admin/members/{fake_id}/invite"),
    ("DEF-DELPROD", "DELETE", f"/api/admin/shop/products/{fake_id}"),
]:
    ct = req(f"{php}{path}", meth, {"Authorization": f"Bearer {tok_t}", "Content-Type": "application/json"}, {})[0]
    cm = req(f"{php}{path}", meth, {"Authorization": f"Bearer {tok_a}", "Content-Type": "application/json"}, {})[0]
    check(tid, f"Owner-only {meth} {path} denies trainer & member (403/403)", ct == 403 and cm == 403, f"t={ct}, m={cm}")

print(f"\nWAVE-2 BATCH-D SUMMARY: {passed} passed, {failed} failed")
sys.exit(0 if failed == 0 else 1)
PY
