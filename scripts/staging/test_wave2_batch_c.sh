#!/usr/bin/env bash
# Wave-2 Batch C1/C2 Verification + Simultaneous confirm-vs-reject Race Test
# Uses ONLY isolated local staging (127.0.0.1:18080 / 127.0.0.1:18088). Cleans up all test rows. Zero secrets printed.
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

sess_id = "cccccccc-0000-4000-8000-000000000001"
def sess_count():
    return len(req(f"{gw}/rest/v1/class_sessions?select=id", headers={"apikey": svc, "Authorization": f"Bearer {svc}"})[1])

# 1. C1 AuthZ negative checks (Member A=403, Anon=401, DB unchanged)
before = sess_count()
c_m1, _ = req(f"{php}/api/admin/sessions", "POST", {"Authorization": f"Bearer {tok_a}", "Content-Type": "application/json"}, {"name": "NO"})
c_a1, _ = req(f"{php}/api/admin/sessions", "POST", {"Content-Type": "application/json"}, {"name": "NO"})
c_m2, _ = req(f"{php}/api/admin/sessions/{sess_id}", "PATCH", {"Authorization": f"Bearer {tok_a}", "Content-Type": "application/json"}, {"mat": "HACK"})
c_m3, _ = req(f"{php}/api/admin/sessions/{sess_id}/checkin", "POST", {"Authorization": f"Bearer {tok_a}", "Content-Type": "application/json"}, {"profile_id": "none"})
after = sess_count()
check("C1-AUTHZ", "Member A (403) & Anon (401) blocked on C1 write routes, DB unchanged",
      c_m1 == 403 and c_a1 == 401 and c_m2 == 403 and c_m3 == 403 and before == after,
      f"codes={[c_m1, c_a1, c_m2, c_m3]}, rows={before}->{after}")

# 2. C2 AuthZ negative checks (Member A=403, Anon=401, DB unchanged)
c_d1, _ = req(f"{php}/api/admin/sessions/{sess_id}/cancel", "POST", {"Authorization": f"Bearer {tok_a}", "Content-Type": "application/json"})
c_d2, _ = req(f"{php}/api/admin/sessions/{sess_id}", "DELETE", {"Authorization": f"Bearer {tok_a}"})
c_d3, _ = req(f"{php}/api/admin/sessions/{sess_id}/confirm-all", "POST", {"Authorization": f"Bearer {tok_a}"})
c_d4, _ = req(f"{php}/api/admin/sessions/{sess_id}", "DELETE")
check("C2-AUTHZ", "Member A (403) & Anon (401) blocked on C2 cancel/delete/bulk routes",
      c_d1 == 403 and c_d2 == 403 and c_d3 == 403 and c_d4 == 401 and before == sess_count(),
      f"codes={[c_d1, c_d2, c_d3, c_d4]}")

# 3. C1+C2 Trainer roundtrip (create -> mat update -> cancel -> delete via real PHP API)
c_cr, d_cr = req(f"{php}/api/admin/sessions", "POST", {"Authorization": f"Bearer {tok_t}", "Content-Type": "application/json"},
                 {"class_type_id": "bbbbbbbb-0000-4000-8000-000000000001", "starts_at": "2027-02-01T17:00:00Z", "ends_at": "2027-02-01T18:00:00Z", "mat": "Hauptmatte", "capacity": 20})
new_id = None
if isinstance(d_cr, dict):
    new_id = (d_cr.get("session") or {}).get("id") or d_cr.get("id")
if new_id:
    c_cn, _ = req(f"{php}/api/admin/sessions/{new_id}/cancel", "POST", {"Authorization": f"Bearer {tok_t}", "Content-Type": "application/json"})
    c_dl, _ = req(f"{php}/api/admin/sessions/{new_id}", "DELETE", {"Authorization": f"Bearer {tok_t}"})
    check("C12-RT", "Trainer create -> cancel -> delete isolated session roundtrip", c_cr in (200,201) and c_cn == 200 and c_dl == 200,
          f"create={c_cr}, cancel={c_cn}, delete={c_dl}")
else:
    check("C12-RT", "Trainer create session returned id", False, f"HTTP {c_cr}")

# 4. Simultaneous confirm (Owner) vs reject (Dev) race test on same payment
pid = "dddddddd-0000-4000-8000-000000000003"
def reset_pid():
    req(f"{gw}/rest/v1/member_payments?id=eq.{pid}", "PATCH",
        {"apikey": svc, "Authorization": f"Bearer {svc}", "Content-Type": "application/json"},
        {"status": "awaiting_confirmation", "amount": 0, "paid_at": None, "confirmed_by": None, "confirmed_at": None})

try:
    reset_pid()
    bar = threading.Barrier(2)
    out = {}
    def run_cfm():
        bar.wait()
        out["cfm"] = req(f"{php}/api/admin/payments/{pid}/confirm", "POST", {"Authorization": f"Bearer {tok_o}", "Content-Type": "application/json"})
    def run_rej():
        bar.wait()
        out["rej"] = req(f"{php}/api/admin/payments/{pid}/reject", "POST", {"Authorization": f"Bearer {tok_d}", "Content-Type": "application/json"}, {"reason": "race"})
    t1, t2 = threading.Thread(target=run_cfm), threading.Thread(target=run_rej)
    t1.start(); t2.start(); t1.join(); t2.join()
    row = req(f"{gw}/rest/v1/member_payments?id=eq.{pid}&select=status,confirmed_by", headers={"apikey": svc, "Authorization": f"Bearer {svc}"})[1][0]
    cc, cr = out["cfm"][0], out["rej"][0]
    # Valid outcomes: either confirm won (rej=409, status=paid) OR reject happened before confirm (rej=200, cfm=200, status=paid)
    ok_race = (cc == 200 and cr in (200, 409) and row["status"] == "paid" and row["confirmed_by"] is not None)
    check("RACE-CFM-REJ", "Simultaneous confirm vs reject never wipes paid status", ok_race,
          f"confirm={cc}, reject={cr}, final_status={row['status']}")
finally:
    reset_pid()

print(f"\nWAVE-2 BATCH-C SUMMARY: {passed} passed, {failed} failed")
sys.exit(0 if failed == 0 else 1)
PY
