#!/usr/bin/env bash
# REAL End-to-End Integration, Auth, Role & RLS Test Suite against isolated local Supabase + PHP.
# Prints ZERO secret values or JWTs!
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

def check(name, ok, detail=""):
    global passed, failed
    if ok:
        passed += 1
        print(f"[PASS] {name}" + (f" ({detail})" if detail else ""))
    else:
        failed += 1
        print(f"[FAIL] {name}" + (f" ({detail})" if detail else ""))

def http_req(url, method="GET", headers=None, body=None):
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
    code, resp = http_req(f"{gw}/auth/v1/token?grant_type=password", "POST", {"apikey": anon, "Content-Type": "application/json"}, {"email": email, "password": pw})
    if code != 200 or "access_token" not in resp:
        raise RuntimeError(f"Login failed for {email}: HTTP {code}")
    return resp["access_token"], resp["user"]["id"]

# 1. PHP Health
code, _ = http_req(f"{php}/api/health")
check("PHP /api/health returns 200", code == 200, f"HTTP {code}")

# 2. Real GoTrue logins for all 5 synthetic roles
tok_owner, uid_owner = login("owner@tbt-staging.invalid", accts["STG_OWNER_PASSWORD"])
tok_dev, uid_dev = login("dev@tbt-staging.invalid", accts["STG_DEV_PASSWORD"])
tok_trainer, uid_trainer = login("trainer@tbt-staging.invalid", accts["STG_TRAINER_PASSWORD"])
tok_a, uid_a = login("member-a@tbt-staging.invalid", accts["STG_MEMBER_A_PASSWORD"])
tok_b, uid_b = login("member-b@tbt-staging.invalid", accts["STG_MEMBER_B_PASSWORD"])
check("All 5 synthetic roles log in via real GoTrue", True, "owner, dev, trainer, member-a, member-b")

# 3. Real PHP Authorization Tests
c_ow, d_ow = http_req(f"{php}/api/admin/overview", headers={"Authorization": f"Bearer {tok_owner}"})
check("Owner /api/admin/overview allowed (isOwner=true)", c_ow == 200 and d_ow.get("isOwner") is True, f"HTTP {c_ow}")

c_tr, d_tr = http_req(f"{php}/api/admin/overview", headers={"Authorization": f"Bearer {tok_trainer}"})
check("Trainer /api/admin/overview allowed (isOwner=false)", c_tr == 200 and d_tr.get("isOwner") is False, f"HTTP {c_tr}")

c_ma, _ = http_req(f"{php}/api/admin/overview", headers={"Authorization": f"Bearer {tok_a}"})
check("Member A /api/admin/overview denied (403)", c_ma == 403, f"HTTP {c_ma}")

c_po, d_po = http_req(f"{php}/api/admin/payments?year=2026", headers={"Authorization": f"Bearer {tok_owner}"})
check("Owner /api/admin/payments allowed & available=true", c_po == 200 and d_po.get("available") is True, f"HTTP {c_po}, awaiting={d_po.get('stats',{}).get('awaitingCount')}")

c_pt, _ = http_req(f"{php}/api/admin/payments?year=2026", headers={"Authorization": f"Bearer {tok_trainer}"})
check("Trainer /api/admin/payments denied (403)", c_pt == 403, f"HTTP {c_pt}")

c_pm, _ = http_req(f"{php}/api/admin/payments?year=2026", headers={"Authorization": f"Bearer {tok_a}"})
check("Member A /api/admin/payments denied (403)", c_pm == 403, f"HTTP {c_pm}")

# 4. REAL PostgreSQL RLS Test via PostgREST using Member A JWT (NOT service role!)
c_rls_p, d_rls_p = http_req(f"{gw}/rest/v1/profiles?select=id,role", headers={"apikey": anon, "Authorization": f"Bearer {tok_a}"})
check("RLS: Member A reads ONLY own profile via PostgREST", c_rls_p == 200 and isinstance(d_rls_p, list) and len(d_rls_p) == 1 and d_rls_p[0]["id"] == uid_a, f"rows={len(d_rls_p) if isinstance(d_rls_p, list) else 'err'}")

c_rls_pay, d_rls_pay = http_req(f"{gw}/rest/v1/member_payments?select=profile_id,expected_amount", headers={"apikey": anon, "Authorization": f"Bearer {tok_a}"})
own_only = isinstance(d_rls_pay, list) and len(d_rls_pay) == 2 and all(x["profile_id"] == uid_a for x in d_rls_pay)
check("RLS: Member A reads ONLY own payments (2 rows, never Member B)", c_rls_pay == 200 and own_only, f"rows={len(d_rls_pay) if isinstance(d_rls_pay, list) else 'err'}")

# 5. Deterministic session UTC storage check via real PHP overview
sess_list = d_ow.get("sessions", []) if isinstance(d_ow, dict) else []
s_hit = [s for s in sess_list if s.get("id") == "cccccccc-0000-4000-8000-000000000001"]
check("Session 2026-12-29 17:00 UTC roundtrips through real Postgres + PHP", len(s_hit) == 1 and "2026-12-29T17:00" in str(s_hit[0].get("starts_at", "")), str(s_hit[0].get("starts_at")) if s_hit else "missing")

print(f"\nSTAGING E2E SUMMARY: {passed} passed, {failed} failed")
sys.exit(0 if failed == 0 else 1)
PY
