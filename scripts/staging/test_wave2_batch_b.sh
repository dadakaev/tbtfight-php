#!/usr/bin/env bash
# Wave-2 Batch B Verification + Payment Lifecycle Edge Cases (reject/confirm state machine)
# Uses ONLY isolated local staging (127.0.0.1:18080 / 127.0.0.1:18088). Restores clean seed state. Zero secrets printed.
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
svc = env["SERVICE_ROLE_KEY"]
passed = failed = 0

def check(tid, name, ok, detail=""):
    global passed, failed
    if ok: passed += 1; print(f"[PASS] {tid:12s} {name}" + (f" ({detail})" if detail else ""))
    else: failed += 1; print(f"[FAIL] {tid:12s} {name}" + (f" ({detail})" if detail else ""))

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
tok_d = login("dev@tbt-staging.invalid", accts["STG_DEV_PASSWORD"])
tok_t = login("trainer@tbt-staging.invalid", accts["STG_TRAINER_PASSWORD"])
tok_a = login("member-a@tbt-staging.invalid", accts["STG_MEMBER_A_PASSWORD"])
tok_b = login("member-b@tbt-staging.invalid", accts["STG_MEMBER_B_PASSWORD"])

# 1. Batch-B GET routes across all 6 identities
for tid, route in [
    ("W2B-BOARD", "/api/admin/tournaments/eeeeeeee-0000-4000-8000-000000000001/board"),
    ("W2B-SHOP", "/api/admin/shop/overview"),
]:
    res = {
        "owner": req(f"{php}{route}", headers={"Authorization": f"Bearer {tok_o}"})[0],
        "dev": req(f"{php}{route}", headers={"Authorization": f"Bearer {tok_d}"})[0],
        "trainer": req(f"{php}{route}", headers={"Authorization": f"Bearer {tok_t}"})[0],
        "member-a": req(f"{php}{route}", headers={"Authorization": f"Bearer {tok_a}"})[0],
        "member-b": req(f"{php}{route}", headers={"Authorization": f"Bearer {tok_b}"})[0],
        "anon": req(f"{php}{route}")[0],
    }
    ok = (res == {"owner": 200, "dev": 200, "trainer": 200, "member-a": 403, "member-b": 403, "anon": 401})
    check(tid, f"{route.split('/')[-1]} matrix exact", ok, str(res))

# 2. Payment lifecycle edge cases (always restore seed!)
pid = "dddddddd-0000-4000-8000-000000000003"
def reset_pid():
    req(f"{gw}/rest/v1/member_payments?id=eq.{pid}", "PATCH",
        {"apikey": svc, "Authorization": f"Bearer {svc}", "Content-Type": "application/json"},
        {"status": "awaiting_confirmation", "amount": 0, "paid_at": None, "confirmed_by": None, "confirmed_at": None})

try:
    # 2a. Confirm -> Reject must return 409 and keep status=paid
    reset_pid()
    c1, _ = req(f"{php}/api/admin/payments/{pid}/confirm", "POST", {"Authorization": f"Bearer {tok_o}", "Content-Type": "application/json"})
    c2, _ = req(f"{php}/api/admin/payments/{pid}/reject", "POST", {"Authorization": f"Bearer {tok_d}", "Content-Type": "application/json"}, {"reason": "test"})
    row = req(f"{gw}/rest/v1/member_payments?id=eq.{pid}&select=status,confirmed_by", headers={"apikey": svc, "Authorization": f"Bearer {svc}"})[1][0]
    check("PAY-REJ-PAID", "Reject after confirm returns 409 & preserves paid", c1 == 200 and c2 == 409 and row["status"] == "paid" and row["confirmed_by"] is not None, f"c1={c1}, c2={c2}, status={row['status']}")

    # 2b. Reject -> Reject stays safe (no crash, status pending/overdue)
    reset_pid()
    r1, _ = req(f"{php}/api/admin/payments/{pid}/reject", "POST", {"Authorization": f"Bearer {tok_o}", "Content-Type": "application/json"}, {"reason": "first"})
    r2, _ = req(f"{php}/api/admin/payments/{pid}/reject", "POST", {"Authorization": f"Bearer {tok_d}", "Content-Type": "application/json"}, {"reason": "second"})
    row2 = req(f"{gw}/rest/v1/member_payments?id=eq.{pid}&select=status", headers={"apikey": svc, "Authorization": f"Bearer {svc}"})[1][0]
    check("PAY-REJ-2X", "Double reject keeps pending/overdue safely", r1 == 200 and r2 == 200 and row2["status"] in ("pending", "overdue"), f"r1={r1}, r2={r2}, status={row2['status']}")

    # 2c. Reject -> Confirm (allowed per existing state machine) sets paid
    cf_after, _ = req(f"{php}/api/admin/payments/{pid}/confirm", "POST", {"Authorization": f"Bearer {tok_o}", "Content-Type": "application/json"})
    row3 = req(f"{gw}/rest/v1/member_payments?id=eq.{pid}&select=status", headers={"apikey": svc, "Authorization": f"Bearer {svc}"})[1][0]
    check("PAY-REJ-CFM", "Confirm after reject transitions to paid", cf_after == 200 and row3["status"] == "paid", f"HTTP {cf_after}, status={row3['status']}")

    # 2d. Unknown payment ID returns 404 (never alreadyPaid=true!)
    cu, du = req(f"{php}/api/admin/payments/00000000-0000-4000-8000-000000000404/confirm", "POST", {"Authorization": f"Bearer {tok_o}", "Content-Type": "application/json"})
    check("PAY-404", "Unknown payment ID returns 404 (no alreadyPaid)", cu == 404 and not du.get("alreadyPaid"), f"HTTP {cu}")
finally:
    reset_pid()

print(f"\nWAVE-2 BATCH-B + LIFECYCLE SUMMARY: {passed} passed, {failed} failed")
sys.exit(0 if failed == 0 else 1)
PY
