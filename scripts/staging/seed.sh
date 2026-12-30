#!/usr/bin/env bash
# Idempotent synthetic staging seed (GoTrue Admin API + PostgREST).
# Creates 5 real Auth users under .invalid with random passwords stored ONLY in chmod 600 test-accounts.env.
set -euo pipefail
STAGE_DIR="${TBT_STAGING_DIR:-/opt/tbtfight/staging-local}"

python3 - "$STAGE_DIR" <<'PY'
import json, os, secrets, sys, urllib.error, urllib.request

stage_dir = sys.argv[1]
env = {}
with open(os.path.join(stage_dir, ".env")) as f:
    for line in f:
        line = line.strip()
        if "=" in line and not line.startswith("#"):
            k, v = line.split("=", 1)
            env[k] = v

gw = "http://127.0.0.1:18088"
svc = env["SERVICE_ROLE_KEY"]
acct_file = os.path.join(stage_dir, "test-accounts.env")
accts = {}
if os.path.exists(acct_file):
    with open(acct_file) as f:
        for line in f:
            if "=" in line and not line.startswith("#"):
                k, v = line.strip().split("=", 1)
                accts[k] = v

def req(method, path, body=None, prefer=None):
    headers = {"apikey": svc, "Authorization": f"Bearer {svc}", "Content-Type": "application/json"}
    if prefer: headers["Prefer"] = prefer
    data = json.dumps(body).encode() if body is not None else None
    r = urllib.request.Request(f"{gw}{path}", data=data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(r, timeout=15) as resp:
            raw = resp.read().decode()
            return resp.status, (json.loads(raw) if raw else None)
    except urllib.error.HTTPError as e:
        raw = e.read().decode()
        return e.code, raw

# 1. Gym (idempotent)
gym_id = "aaaaaaaa-0000-4000-8000-000000000001"
req("POST", "/rest/v1/gyms", {"id": gym_id, "name": "TBT Fight Club Staging", "slug": "tbt"}, prefer="resolution=ignore-duplicates")

# 2. Real GoTrue Auth users + linked profiles
roles = [
    ("OWNER", "owner@tbt-staging.invalid", "owner", "Staging Owner"),
    ("DEV", "dev@tbt-staging.invalid", "developer", "Staging Developer"),
    ("TRAINER", "trainer@tbt-staging.invalid", "trainer", "Staging Trainer"),
    ("MEMBER_A", "member-a@tbt-staging.invalid", "member", "Member Alpha"),
    ("MEMBER_B", "member-b@tbt-staging.invalid", "member", "Member Beta"),
]
uid_map = {}
# Fetch existing auth users once
_, existing = req("GET", "/auth/v1/admin/users?per_page=100")
by_email = {u["email"]: u["id"] for u in (existing.get("users", []) if isinstance(existing, dict) else [])}

for key, email, role, name in roles:
    pw_key = f"STG_{key}_PASSWORD"
    pw = accts.get(pw_key) or secrets.token_urlsafe(16)
    accts[pw_key] = pw
    if email in by_email:
        uid = by_email[email]
    else:
        code, resp = req("POST", "/auth/v1/admin/users", {"email": email, "password": pw, "email_confirm": True, "user_metadata": {"full_name": name, "role": role}})
        if code not in (200, 201) or not isinstance(resp, dict):
            raise RuntimeError(f"Failed creating {role}: HTTP {code}")
        uid = resp["id"]
    uid_map[key] = uid
    req("POST", "/rest/v1/profiles", {"id": uid, "gym_id": gym_id, "full_name": name, "email": email, "role": role, "phone": "+43 660 0000000"}, prefer="resolution=merge-duplicates")

# Persist passwords ONLY in chmod 600 file (never printed!)
fd = os.open(acct_file, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
with os.fdopen(fd, "w") as f:
    for k, v in sorted(accts.items()):
        f.write(f"{k}={v}\n")

# 3. Deterministic session (2026-12-29 17:00-18:00 UTC == 18:00-19:00 Europe/Vienna)
ct_id = "bbbbbbbb-0000-4000-8000-000000000001"
sess_id = "cccccccc-0000-4000-8000-000000000001"
req("POST", "/rest/v1/class_types", {"id": ct_id, "gym_id": gym_id, "name": "Kinder Grappling (4–13)"}, prefer="resolution=ignore-duplicates")
req("POST", "/rest/v1/class_sessions", {"id": sess_id, "gym_id": gym_id, "class_type_id": ct_id, "name": "Kinder Grappling (4–13)", "starts_at": "2026-12-29T17:00:00Z", "ends_at": "2026-12-29T18:00:00Z", "mat": "Hauptmatte"}, prefer="resolution=ignore-duplicates")

# 4. Deterministic payments (Member A: 60€ cash pending + 40€ open; Member B: 60€ transfer awaiting_confirmation)
req("POST", "/rest/v1/member_payments", {"id": "dddddddd-0000-4000-8000-000000000001", "gym_id": gym_id, "profile_id": uid_map["MEMBER_A"], "year": 2026, "month": 12, "expected_amount": 60, "amount": 0, "payment_method": "bar", "status": "awaiting_confirmation"}, prefer="resolution=ignore-duplicates")
req("POST", "/rest/v1/member_payments", {"id": "dddddddd-0000-4000-8000-000000000002", "gym_id": gym_id, "profile_id": uid_map["MEMBER_A"], "year": 2026, "month": 12, "expected_amount": 40, "amount": 0, "payment_method": "ueberweisung", "status": "pending"}, prefer="resolution=ignore-duplicates")
req("POST", "/rest/v1/member_payments", {"id": "dddddddd-0000-4000-8000-000000000003", "gym_id": gym_id, "profile_id": uid_map["MEMBER_B"], "year": 2026, "month": 12, "expected_amount": 60, "amount": 0, "payment_method": "ueberweisung", "status": "awaiting_confirmation"}, prefer="resolution=ignore-duplicates")

# 5. Tournament + 3 pending registrations
t_id = "eeeeeeee-0000-4000-8000-000000000001"
req("POST", "/rest/v1/tournaments", {"id": t_id, "gym_id": gym_id, "name": "TBT Staging Open 2026", "slug": "tbt-staging-open", "date": "2026-12-29", "status": "live"}, prefer="resolution=ignore-duplicates")
for i in (1, 2, 3):
    req("POST", "/rest/v1/tournament_registrations", {"id": f"ffffffff-0000-4000-8000-00000000000{i}", "tournament_id": t_id, "fighter_name": f"Fighter STG {i}", "guest_name": f"Fighter STG {i}", "guest_club": f"Staging Gym {i}", "discipline": "grappling", "experience_level": "beginner", "status": "pending"}, prefer="resolution=ignore-duplicates")

print("[OK] Seeded idempotent staging club: 5 real Auth users, 1 session (17:00-18:00 UTC), 3 payments, 3 tournament registrations.")
print(f"[OK] Test account credentials saved ONLY in {acct_file} (chmod 600, values hidden).")
PY
