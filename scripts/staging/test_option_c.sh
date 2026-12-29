#!/usr/bin/env bash
# Option C Repeatable Regression Suite (TRAIN-001 9-page 851-session integrity, check-in idempotency, FIN-002 double-confirm idempotency)
# Uses ONLY isolated local staging (127.0.0.1:18080 / 127.0.0.1:18088). Cleans up all temporary test rows. Zero secrets printed.
set -euo pipefail
STAGE_DIR="${TBT_STAGING_DIR:-/opt/tbtfight/staging-local}"

python3 - "$STAGE_DIR" <<'PY'
import json, os, subprocess, sys, urllib.error, urllib.request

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
    assert c == 200 and "access_token" in d, f"login failed {email} HTTP {c}"
    return d["access_token"], d["user"]["id"]

tok_o, _ = login("owner@tbt-staging.invalid", accts["STG_OWNER_PASSWORD"])
tok_d, _ = login("dev@tbt-staging.invalid", accts["STG_DEV_PASSWORD"])
tok_t, _ = login("trainer@tbt-staging.invalid", accts["STG_TRAINER_PASSWORD"])
_, uid_a = login("member-a@tbt-staging.invalid", accts["STG_MEMBER_A_PASSWORD"])

# 1. TRAIN-001: Full 9-page integrity check over 851 sessions (deterministic starts_at.asc,id.asc)
stress_sql = """
INSERT INTO public.class_sessions (id, gym_id, class_type_id, name, starts_at, ends_at, mat)
SELECT gen_random_uuid(),
       'aaaaaaaa-0000-4000-8000-000000000001',
       'bbbbbbbb-0000-4000-8000-000000000001',
       'OPTC-850-' || g,
       ('2025-01-01T17:00:00Z'::timestamptz + (g || ' days')::interval),
       ('2025-01-01T18:00:00Z'::timestamptz + (g || ' days')::interval),
       'Hauptmatte'
FROM generate_series(1, 850) AS g;
"""
try:
    subprocess.run(["docker","exec","-i","tbt-stg-db","psql","-U","postgres","-d","postgres","-v","ON_ERROR_STOP=1"], input=stress_sql, text=True, check=True, stdout=subprocess.DEVNULL)
    # Exact DB set
    c_all, d_all = req(f"{gw}/rest/v1/class_sessions?starts_at=gte.2025-01-01T00:00:00Z&starts_at=lte.2028-01-01T00:00:00Z&select=id", headers={"apikey": svc, "Authorization": f"Bearer {svc}"})
    expected_ids = {r["id"] for r in d_all}
    seen_list = []
    page_sizes = []
    for p in range(9):
        c, d = req(f"{php}/api/admin/sessions?from=2025-01-01&to=2028-01-01&limit=100&offset={p*100}", headers={"Authorization": f"Bearer {tok_o}"})
        rows = d.get("sessions", []) if isinstance(d, dict) else []
        page_sizes.append(len(rows))
        seen_list.extend(r["id"] for r in rows)
    seen_set = set(seen_list)
    missing = len(expected_ids - seen_set)
    unexpected = len(seen_set - expected_ids)
    dupes = len(seen_list) - len(seen_set)
    check("TRAIN-001a", "9-page union over 851 sessions exact (8x100 + 51)",
          page_sizes == [100]*8 + [51] and missing == 0 and unexpected == 0 and dupes == 0,
          f"pages={page_sizes}, missing={missing}, dupes={dupes}, unexpected={unexpected}")
finally:
    subprocess.run(["docker","exec","tbt-stg-db","psql","-U","postgres","-d","postgres","-c","DELETE FROM public.class_sessions WHERE name LIKE 'OPTC-850-%';"], check=True, stdout=subprocess.DEVNULL)

# 2. TRAIN-001b: Duplicate check-in constraint (1 row per session+member)
sess_id = "cccccccc-0000-4000-8000-000000000001"
req(f"{gw}/rest/v1/attendances?session_id=eq.{sess_id}&profile_id=eq.{uid_a}", "DELETE", {"apikey": svc, "Authorization": f"Bearer {svc}"})
c1, _ = req(f"{gw}/rest/v1/attendances", "POST", {"apikey": svc, "Authorization": f"Bearer {svc}", "Content-Type": "application/json"},
            {"gym_id": "aaaaaaaa-0000-4000-8000-000000000001", "session_id": sess_id, "profile_id": uid_a, "status": "confirmed"})
c2, _ = req(f"{gw}/rest/v1/attendances", "POST", {"apikey": svc, "Authorization": f"Bearer {svc}", "Content-Type": "application/json"},
            {"gym_id": "aaaaaaaa-0000-4000-8000-000000000001", "session_id": sess_id, "profile_id": uid_a, "status": "confirmed"})
_, att_rows = req(f"{gw}/rest/v1/attendances?session_id=eq.{sess_id}&profile_id=eq.{uid_a}&select=id", headers={"apikey": svc, "Authorization": f"Bearer {svc}"})
req(f"{gw}/rest/v1/attendances?session_id=eq.{sess_id}&profile_id=eq.{uid_a}", "DELETE", {"apikey": svc, "Authorization": f"Bearer {svc}"})
check("TRAIN-001b", "Duplicate check-in blocked by UNIQUE constraint (1 row only)",
      c1 in (200,201) and c2 == 409 and len(att_rows) == 1, f"c1={c1}, c2={c2}, rows={len(att_rows)}")

# 3. FIN-002a: Two separate authorized confirms on SAME synthetic payment => 1 effective booking
pay_id = "dddddddd-0000-4000-8000-000000000003"
before_cnt = len(req(f"{gw}/rest/v1/member_payments?select=id", headers={"apikey": svc, "Authorization": f"Bearer {svc}"})[1])
c_cf1, _ = req(f"{php}/api/admin/payments/{pay_id}/confirm", "POST", {"Authorization": f"Bearer {tok_o}", "Content-Type": "application/json"})
c_cf2, _ = req(f"{php}/api/admin/payments/{pay_id}/confirm", "POST", {"Authorization": f"Bearer {tok_d}", "Content-Type": "application/json"})
_, after_rows = req(f"{gw}/rest/v1/member_payments?select=id,status", headers={"apikey": svc, "Authorization": f"Bearer {svc}"})
pay_after = [r for r in after_rows if r["id"] == pay_id][0]
# Restore seed state!
req(f"{gw}/rest/v1/member_payments?id=eq.{pay_id}", "PATCH", {"apikey": svc, "Authorization": f"Bearer {svc}", "Content-Type": "application/json"}, {"status": "awaiting_confirmation", "amount": 0, "paid_at": None})
check("FIN-002a", "Double confirm (owner + dev) leaves 1 row, status=paid",
      c_cf1 == 200 and len(after_rows) == before_cnt and pay_after["status"] == "paid",
      f"c1={c_cf1}, c2={c_cf2}, rows={before_cnt}->{len(after_rows)}, status={pay_after['status']}")

# 4. FIN-002b: Trainer confirm rejected (403) and status unchanged
c_tr, _ = req(f"{php}/api/admin/payments/{pay_id}/confirm", "POST", {"Authorization": f"Bearer {tok_t}", "Content-Type": "application/json"})
_, row_chk = req(f"{gw}/rest/v1/member_payments?id=eq.{pay_id}&select=status", headers={"apikey": svc, "Authorization": f"Bearer {svc}"})
check("FIN-002b", "Trainer confirm rejected (403), status stays awaiting_confirmation",
      c_tr == 403 and row_chk[0]["status"] == "awaiting_confirmation", f"HTTP {c_tr}, status={row_chk[0]['status']}")

print(f"\nOPTION C REGRESSION SUMMARY: {passed} passed, {failed} failed")
sys.exit(0 if failed == 0 else 1)
PY
