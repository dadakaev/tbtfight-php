#!/usr/bin/env bash
# Wave-2 Batch A Pre-Migration Baseline + Atomic Concurrent Payment Confirm Race Test
# Uses ONLY isolated local staging (127.0.0.1:18080 / 127.0.0.1:18088). Restores seed state. Zero secrets printed.
set -euo pipefail
STAGE_DIR="${TBT_STAGING_DIR:-/opt/tbtfight/staging-local}"

python3 - "$STAGE_DIR" <<'PY'
import json, os, sys, threading, urllib.error, urllib.request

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
    if ok: passed += 1; print(f"[PASS] {tid:10s} {name}" + (f" ({detail})" if detail else ""))
    else: failed += 1; print(f"[FAIL] {tid:10s} {name}" + (f" ({detail})" if detail else ""))

def req(url, method="GET", headers=None, body=None):
    data = json.dumps(body).encode() if body is not None else None
    r = urllib.request.Request(url, data=data, headers=headers or {}, method=method)
    try:
        with urllib.request.urlopen(r, timeout=20) as resp:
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
    return d["access_token"], d["user"]["id"]

tok_o, uid_o = login("owner@tbt-staging.invalid", accts["STG_OWNER_PASSWORD"])
tok_d, uid_d = login("dev@tbt-staging.invalid", accts["STG_DEV_PASSWORD"])
tok_t, _ = login("trainer@tbt-staging.invalid", accts["STG_TRAINER_PASSWORD"])
tok_a, _ = login("member-a@tbt-staging.invalid", accts["STG_MEMBER_A_PASSWORD"])

# 1. Atomic concurrent payment confirm race test (Barrier(2))
pay_id = "dddddddd-0000-4000-8000-000000000003"
req(f"{gw}/rest/v1/member_payments?id=eq.{pay_id}", "PATCH", {"apikey": svc, "Authorization": f"Bearer {svc}", "Content-Type": "application/json"},
    {"status": "awaiting_confirmation", "amount": 0, "paid_at": None, "confirmed_by": None, "confirmed_at": None})

barrier = threading.Barrier(2)
results = {}
def worker(name, tok):
    barrier.wait()
    c, d = req(f"{php}/api/admin/payments/{pay_id}/confirm", "POST", {"Authorization": f"Bearer {tok}", "Content-Type": "application/json"})
    results[name] = (c, d)

t1 = threading.Thread(target=worker, args=("owner", tok_o))
t2 = threading.Thread(target=worker, args=("dev", tok_d))
t1.start(); t2.start(); t1.join(); t2.join()

c1, d1 = results["owner"]
c2, d2 = results["dev"]
flags = [bool(d1.get("alreadyPaid")), bool(d2.get("alreadyPaid"))]
_, db_row = req(f"{gw}/rest/v1/member_payments?id=eq.{pay_id}&select=status,confirmed_by,confirmed_at", headers={"apikey": svc, "Authorization": f"Bearer {svc}"})
winner_uid = uid_o if not flags[0] else uid_d
# Restore seed state!
req(f"{gw}/rest/v1/member_payments?id=eq.{pay_id}", "PATCH", {"apikey": svc, "Authorization": f"Bearer {svc}", "Content-Type": "application/json"},
    {"status": "awaiting_confirmation", "amount": 0, "paid_at": None, "confirmed_by": None, "confirmed_at": None})

check("RACE-001", "Simultaneous owner+dev confirm: 1 winner, 1 alreadyPaid, winner preserved",
      c1 == 200 and c2 == 200 and sorted(flags) == [False, True] and db_row[0]["status"] == "paid" and db_row[0]["confirmed_by"] == winner_uid,
      f"flags={flags}, db_confirmed_by_match={db_row[0]['confirmed_by'] == winner_uid}")

# 2. Wave-2 Batch A read-only baseline tests (before any Wave-2 migration!)
for route in ["/api/admin/overview", "/api/admin/sessions?from=2026-12-01&to=2027-01-31", "/api/admin/trainers", "/api/admin/tournaments", "/api/admin/programs"]:
    co, _ = req(f"{php}{route}", headers={"Authorization": f"Bearer {tok_o}"})
    ct, _ = req(f"{php}{route}", headers={"Authorization": f"Bearer {tok_t}"})
    ca, _ = req(f"{php}{route}", headers={"Authorization": f"Bearer {tok_a}"})
    check("W2-BASE", f"{route.split('?')[0]} (owner=200, trainer=200, member=403)",
          co == 200 and ct == 200 and ca == 403, f"owner={co}, trainer={ct}, member={ca}")

print(f"\nWAVE-2 BASELINE + RACE SUMMARY: {passed} passed, {failed} failed")
sys.exit(0 if failed == 0 else 1)
PY
