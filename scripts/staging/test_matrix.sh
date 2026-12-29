#!/usr/bin/env bash
# Comprehensive REAL Staging Matrix (AUTH-01, ROLE-01/02, RLS-01 A<->B, FIN-01/02, TIME-01, COUNT-01)
# Zero secrets printed. Uses ONLY local staging http://127.0.0.1:18080 and http://127.0.0.1:18088.
set -euo pipefail
STAGE_DIR="${TBT_STAGING_DIR:-/opt/tbtfight/staging-local}"

python3 - "$STAGE_DIR" <<'PY'
import json, os, sys, urllib.error, urllib.request
from datetime import datetime, timezone
from zoneinfo import ZoneInfo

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
svc = env["SERVICE_ROLE_KEY"]
passed = failed = 0

def check(tid, name, ok, detail=""):
    global passed, failed
    tag = "PASS" if ok else "FAIL"
    if ok: passed += 1
    else: failed += 1
    print(f"[{tag}] {tid:8s} {name}" + (f" ({detail})" if detail else ""))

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
    if c != 200 or "access_token" not in d: raise RuntimeError(f"Login failed: {email} HTTP {c}")
    return d["access_token"], d["user"]["id"]

def svc_count(table):
    c, d = req(f"{gw}/rest/v1/{table}?select=id", headers={"apikey": svc, "Authorization": f"Bearer {svc}"})
    return len(d) if c == 200 and isinstance(d, list) else -1

# Login all 5 synthetic users via REAL GoTrue
tok_o, uid_o = login("owner@tbt-staging.invalid", accts["STG_OWNER_PASSWORD"])
tok_d, uid_d = login("dev@tbt-staging.invalid", accts["STG_DEV_PASSWORD"])
tok_t, uid_t = login("trainer@tbt-staging.invalid", accts["STG_TRAINER_PASSWORD"])
tok_a, uid_a = login("member-a@tbt-staging.invalid", accts["STG_MEMBER_A_PASSWORD"])
tok_b, uid_b = login("member-b@tbt-staging.invalid", accts["STG_MEMBER_B_PASSWORD"])
check("AUTH-01", "All 5 roles authenticate via real GoTrue", True, "owner/dev/trainer/A/B")

# ROLE-01: Developer allowed finance, Trainer denied finance, Member A denied admin
c, d = req(f"{php}/api/admin/payments?year=2026", headers={"Authorization": f"Bearer {tok_d}"})
check("ROLE-01", "Developer allowed /api/admin/payments", c == 200 and d.get("available") is True, f"HTTP {c}")
c, _ = req(f"{php}/api/admin/payments?year=2026", headers={"Authorization": f"Bearer {tok_t}"})
check("ROLE-01", "Trainer denied /api/admin/payments (403)", c == 403, f"HTTP {c}")
c, d_to = req(f"{php}/api/admin/overview", headers={"Authorization": f"Bearer {tok_t}"})
has_fin = isinstance(d_to, dict) and (d_to.get("stats", {}).get("openTotal") is not None)
check("ROLE-01", "Trainer overview hides openTotal finance", c == 200 and not has_fin, f"isOwner={d_to.get('isOwner') if isinstance(d_to, dict) else 'err'}")

# ROLE-02: Denied write does NOT mutate DB
before_cnt = svc_count("member_payments")
c_wt, _ = req(f"{php}/api/admin/payments", "POST", {"Authorization": f"Bearer {tok_t}", "Content-Type": "application/json"},
              {"profile_id": uid_a, "year": 2026, "month": 11, "expected_amount": 99, "amount": 99, "payment_method": "bar", "status": "paid"})
c_wm, _ = req(f"{php}/api/admin/payments", "POST", {"Authorization": f"Bearer {tok_a}", "Content-Type": "application/json"},
              {"profile_id": uid_a, "year": 2026, "month": 11, "expected_amount": 99, "amount": 99, "payment_method": "bar", "status": "paid"})
after_cnt = svc_count("member_payments")
check("ROLE-02", "Trainer & Member A POST /api/admin/payments rejected (403) & DB unchanged",
      c_wt == 403 and c_wm == 403 and before_cnt == after_cnt, f"trainer={c_wt}, member={c_wm}, rows={before_cnt}->{after_cnt}")

# RLS-01: Both directions A <-> B via real PostgREST JWT (NOT service role!)
for lbl, tok, uid in (("A", tok_a, uid_a), ("B", tok_b, uid_b)):
    cp, dp = req(f"{gw}/rest/v1/profiles?select=id", headers={"apikey": anon, "Authorization": f"Bearer {tok}"})
    check("RLS-01", f"Member {lbl} reads ONLY own profile", cp == 200 and isinstance(dp, list) and [x["id"] for x in dp] == [uid], f"rows={len(dp) if isinstance(dp,list) else 'err'}")
    cm, dm = req(f"{gw}/rest/v1/member_payments?select=profile_id", headers={"apikey": anon, "Authorization": f"Bearer {tok}"})
    check("RLS-01", f"Member {lbl} reads ONLY own payments", cm == 200 and isinstance(dm, list) and len(dm) > 0 and all(x["profile_id"] == uid for x in dm), f"rows={len(dm) if isinstance(dm,list) else 'err'}")

# FIN-01: Exact reconciliation (1 cash awaiting + 1 transfer awaiting = 2 awaiting, 1 transfer)
c_f, d_f = req(f"{php}/api/admin/payments?year=2026", headers={"Authorization": f"Bearer {tok_o}"})
aw = d_f.get("awaiting", []) if isinstance(d_f, dict) else []
n_bar = sum(1 for x in aw if x.get("payment_method") == "bar")
n_tr = sum(1 for x in aw if x.get("payment_method") == "ueberweisung")
check("FIN-01", "Payments awaiting breakdown exact (1 bar + 1 transfer = 2)", c_f == 200 and len(aw) == 2 and n_bar == 1 and n_tr == 1,
      f"total={len(aw)}, bar={n_bar}, transfer={n_tr}, openTotal={d_f.get('stats',{}).get('openTotal')}")

# FIN-02: Separate DB test record (100€ open -> 60€ paid -> 40€ open, cleanup right after)
test_pay_id = "99999999-0000-4000-8000-000000000099"
req(f"{gw}/rest/v1/member_payments?id=eq.{test_pay_id}", "DELETE", {"apikey": svc, "Authorization": f"Bearer {svc}"})
c_ins, _ = req(f"{gw}/rest/v1/member_payments", "POST", {"apikey": svc, "Authorization": f"Bearer {svc}", "Content-Type": "application/json"},
               {"id": test_pay_id, "gym_id": "aaaaaaaa-0000-4000-8000-000000000001", "profile_id": uid_b, "year": 2026, "month": 10, "expected_amount": 100, "amount": 60, "payment_method": "ueberweisung", "status": "partial"})
c_rd, d_rd = req(f"{gw}/rest/v1/member_payments?id=eq.{test_pay_id}&select=expected_amount,amount", headers={"apikey": svc, "Authorization": f"Bearer {svc}"})
remaining = (float(d_rd[0]["expected_amount"]) - float(d_rd[0]["amount"])) if isinstance(d_rd, list) and d_rd else -1
req(f"{gw}/rest/v1/member_payments?id=eq.{test_pay_id}", "DELETE", {"apikey": svc, "Authorization": f"Bearer {svc}"})
check("FIN-02", "DB partial math 100€ - 60€ = 40€ open (cleaned up)", c_ins in (200,201) and remaining == 40.0, f"remaining={remaining}")

# TIME-01: Fixed 2026-12-29 17:00-18:00 UTC -> Europe/Vienna 18:00-19:00, open 17:45
c_ov, d_ov = req(f"{php}/api/admin/overview", headers={"Authorization": f"Bearer {tok_o}"})
s_hit = [s for s in d_ov.get("sessions", []) if s.get("id") == "cccccccc-0000-4000-8000-000000000001"]
if s_hit:
    dt_v = datetime.fromisoformat(s_hit[0]["starts_at"].replace("Z", "+00:00")).astimezone(ZoneInfo("Europe/Vienna"))
    dt_e = datetime.fromisoformat(s_hit[0]["ends_at"].replace("Z", "+00:00")).astimezone(ZoneInfo("Europe/Vienna"))
    ok_time = (dt_v.strftime("%H:%M") == "18:00" and dt_e.strftime("%H:%M") == "19:00")
    check("TIME-01", "2026-12-29 17:00-18:00 UTC == 18:00-19:00 Europe/Vienna", ok_time, f"{dt_v.strftime('%H:%M')}–{dt_e.strftime('%H:%M')}")
else:
    check("TIME-01", "Deterministic session present in real DB", False, "missing")

# COUNT-01: Tournament pending count in real DB == 3
c_tr, d_tr = req(f"{gw}/rest/v1/tournament_registrations?status=eq.pending&select=id", headers={"apikey": svc, "Authorization": f"Bearer {svc}"})
check("COUNT-01", "Real DB has exactly 3 pending tournament registrations", c_tr == 200 and len(d_tr) == 3, f"count={len(d_tr) if isinstance(d_tr,list) else 'err'}")

print(f"\nSTAGING MATRIX SUMMARY: {passed} passed, {failed} failed")
sys.exit(0 if failed == 0 else 1)
PY
