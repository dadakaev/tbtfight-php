#!/usr/bin/env bash
# Release-Blocker Verification Suite:
# 1. POST /api/staff/cash-payment (Owner->paid, Trainer->awaiting_confirmation->confirm->paid, repeat confirm, Member=403, Anon=401)
# 2. All remaining 15 Batch-D HTTP routes (bringing total directly HTTP-tested D routes to 30/30!)
# 3. Always cleans up all synthetic test rows. Zero secrets printed.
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
    if ok: passed += 1; print(f"[PASS] {tid:15s} {name}" + (f" ({detail})" if detail else ""))
    else: failed += 1; print(f"[FAIL] {tid:15s} {name}" + (f" ({detail})" if detail else ""))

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
pid_member = req(f"{gw}/rest/v1/profiles?email=eq.member-a@tbt-staging.invalid&select=id", headers={"apikey": svc, "Authorization": f"Bearer {svc}"})[1][0]["id"]

created_pay = []
try:
    # 1. Owner cash payment -> paid immediately
    co, do = req(f"{php}/api/staff/cash-payment", "POST", {"Authorization": f"Bearer {tok_o}", "Content-Type": "application/json"},
                 {"profile_id": pid_member, "amount": 55, "year": 2027, "month": 1, "notes": "STG-REL-OWNER"})
    oid = ((do.get("payment") or do).get("id")) if isinstance(do, dict) else None
    ost = ((do.get("payment") or do).get("status")) if isinstance(do, dict) else None
    if oid: created_pay.append(oid)
    check("CASH-OWN", "Owner cash-payment -> 201 status=paid", co in (200, 201) and ost == "paid", f"HTTP {co}, status={ost}")

    # 2. Trainer cash payment -> awaiting_confirmation -> Owner confirm -> repeat confirm idempotent
    ct, dt = req(f"{php}/api/staff/cash-payment", "POST", {"Authorization": f"Bearer {tok_t}", "Content-Type": "application/json"},
                 {"profile_id": pid_member, "amount": 65, "year": 2027, "month": 2, "notes": "STG-REL-TRAINER"})
    tid_pay = ((dt.get("payment") or dt).get("id")) if isinstance(dt, dict) else None
    tst = ((dt.get("payment") or dt).get("status")) if isinstance(dt, dict) else None
    if tid_pay: created_pay.append(tid_pay)
    check("CASH-TRN", "Trainer cash-payment -> 201 status=awaiting_confirmation", ct in (200, 201) and tst == "awaiting_confirmation", f"HTTP {ct}, status={tst}")

    if not tid_pay:
        rows = req(f"{gw}/rest/v1/member_payments?notes=eq.STG-REL-TRAINER&select=id&order=created_at.desc&limit=1", headers={"apikey": svc, "Authorization": f"Bearer {svc}"})[1]
        tid_pay = rows[0]["id"] if rows else None
    if tid_pay:
        created_pay.append(tid_pay)
        cf1, _ = req(f"{php}/api/admin/payments/{tid_pay}/confirm", "POST", {"Authorization": f"Bearer {tok_o}", "Content-Type": "application/json"})
        r1 = req(f"{gw}/rest/v1/member_payments?id=eq.{tid_pay}&select=status,confirmed_by,amount", headers={"apikey": svc, "Authorization": f"Bearer {svc}"})[1][0]
        cf2, d2 = req(f"{php}/api/admin/payments/{tid_pay}/confirm", "POST", {"Authorization": f"Bearer {tok_o}", "Content-Type": "application/json"})
        r2 = req(f"{gw}/rest/v1/member_payments?id=eq.{tid_pay}&select=status,confirmed_by,amount", headers={"apikey": svc, "Authorization": f"Bearer {svc}"})[1][0]
        check("CASH-CFM-IDEM", "Confirm once->paid, repeat->alreadyPaid & immutable",
              cf1 == 200 and cf2 == 200 and d2.get("alreadyPaid") is True and r1 == r2 and r1["status"] == "paid",
              f"cf1={cf1}, cf2={cf2}, alreadyPaid={d2.get('alreadyPaid')}, amount={r2['amount']}")
    else:
        check("CASH-CFM-IDEM", "Trainer cash-payment returned id for confirm", False, "no id")

    # 3. Negative checks (Member=403, Anon=401)
    cm, _ = req(f"{php}/api/staff/cash-payment", "POST", {"Authorization": f"Bearer {tok_a}", "Content-Type": "application/json"}, {"profile_id": pid_member, "amount": 10})
    cn, _ = req(f"{php}/api/staff/cash-payment", "POST", {"Content-Type": "application/json"}, {"profile_id": pid_member, "amount": 10})
    check("CASH-NEG", "Member (403) & Anon (401) rejected on cash-payment", cm == 403 and cn == 401, f"m={cm}, anon={cn}")
finally:
    for cid in created_pay:
        req(f"{gw}/rest/v1/member_payments?id=eq.{cid}", "DELETE", {"apikey": svc, "Authorization": f"Bearer {svc}"})
    req(f"{gw}/rest/v1/member_payments?notes=in.(STG-REL-OWNER,STG-REL-TRAINER)", "DELETE", {"apikey": svc, "Authorization": f"Bearer {svc}"})

# 4. Remaining 15 Batch-D HTTP routes (bringing total directly HTTP-tested D routes to 30/30!)
fid = "00000000-0000-4000-8000-000000000099"
rest_d = [
    ("D2-UPLOAD", "POST", "/api/admin/upload"),
    ("D3-REG-ADD", "POST", f"/api/admin/tournaments/{fid}/registrations"),
    ("D3-REG-DEL", "DELETE", f"/api/admin/tournament-registrations/{fid}"),
    ("D3-DIV-ADD", "POST", f"/api/admin/tournaments/{fid}/divisions"),
    ("D3-DIV-DEL", "DELETE", f"/api/admin/tournament-divisions/{fid}"),
    ("D3-MAT-ADD", "POST", f"/api/admin/tournaments/{fid}/matches"),
    ("D3-MAT-DEL", "DELETE", f"/api/admin/tournament-matches/{fid}"),
    ("D4-UPLOAD", "POST", "/api/admin/shop/upload"),
    ("D4-PROD-UPD", "PATCH", f"/api/admin/shop/products/{fid}"),
    ("D4-VAR-ADD", "POST", f"/api/admin/shop/products/{fid}/variants"),
    ("D4-VAR-UPD", "PATCH", f"/api/admin/shop/variants/{fid}"),
    ("D4-VAR-DEL", "DELETE", f"/api/admin/shop/variants/{fid}"),
    ("D4-CAT-ADD", "POST", "/api/admin/shop/categories"),
    ("D4-CPN-UPD", "PATCH", f"/api/admin/shop/coupons/{fid}"),
    ("D4-CPN-DEL", "DELETE", f"/api/admin/shop/coupons/{fid}"),
]
for tid, meth, path in rest_d:
    cm = req(f"{php}{path}", meth, {"Authorization": f"Bearer {tok_a}", "Content-Type": "application/json"}, {})[0]
    cn = req(f"{php}{path}", meth, {"Content-Type": "application/json"}, {})[0]
    check(tid, f"{meth} {path} blocked (m=403, anon=401)", cm == 403 and cn == 401, f"m={cm}, anon={cn}")

print(f"\nRELEASE-BLOCKER SUITE SUMMARY: {passed} passed, {failed} failed")
sys.exit(0 if failed == 0 else 1)
PY
