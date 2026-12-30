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

# 6. Public tournament self-registration: optional experience_level must use its default, never warn
svc = env["SERVICE_ROLE_KEY"]
sr_h = {"apikey": svc, "Authorization": f"Bearer {svc}", "Content-Type": "application/json", "Prefer": "return=representation"}
sr_tid = "cccc0007-0000-4000-8000-0000000000b1"
sr_slug = "staging-selfreg-test"
http_req(f"{gw}/rest/v1/tournaments?id=eq.{sr_tid}", "DELETE", {"apikey": svc, "Authorization": f"Bearer {svc}"}, None)
http_req(f"{gw}/rest/v1/tournaments", "POST", sr_h, {"id": sr_tid, "gym_id": "aaaaaaaa-0000-4000-8000-000000000001", "name": "Selfreg Test", "slug": sr_slug, "date": "2027-08-08", "status": "live", "is_public": True})

def sr_rows():
    c, d = http_req(f"{gw}/rest/v1/tournament_registrations?tournament_id=eq.{sr_tid}&select=id,guest_name,experience_level,status", headers={"apikey": svc, "Authorization": f"Bearer {svc}"})
    return d if isinstance(d, list) else []

http_req(f"{gw}/rest/v1/tournament_registrations?tournament_id=eq.{sr_tid}", "DELETE", {"apikey": svc, "Authorization": f"Bearer {svc}"}, None)
c_a, d_a = http_req(f"{php}/api/tournaments/{sr_slug}/apply", "POST", {"Content-Type": "application/json"}, {"full_name": "Selfreg Ohne Exp", "contact": "+43 660 900001", "discipline": "grappling"})
rows_a = sr_rows()
check("Self-registration without experience_level returns 201 JSON and stores default 'beginner'",
      c_a == 201 and isinstance(d_a, dict) and d_a.get("status") == "pending" and len(rows_a) == 1
      and rows_a[0].get("experience_level") == "beginner" and rows_a[0].get("status") == "pending",
      f"HTTP {c_a}, rows={len(rows_a)}, exp={rows_a[0].get('experience_level') if rows_a else 'n/a'}")

c_b, d_b = http_req(f"{php}/api/tournaments/{sr_slug}/apply", "POST", {"Content-Type": "application/json"}, {"full_name": "Selfreg Advanced", "contact": "+43 660 900002", "discipline": "grappling", "experience_level": "advanced"})
rows_b = sr_rows()
adv = [r for r in rows_b if r.get("guest_name") == "Selfreg Advanced"]
check("Self-registration keeps an explicit experience_level='advanced'",
      c_b == 201 and isinstance(d_b, dict) and len(rows_b) == 2 and len(adv) == 1 and adv[0].get("experience_level") == "advanced",
      f"HTTP {c_b}, rows={len(rows_b)}, exp={adv[0].get('experience_level') if adv else 'n/a'}")

c_c, d_c = http_req(f"{php}/api/tournaments/{sr_slug}/apply", "POST", {"Content-Type": "application/json"}, {"contact": "+43 660 900003", "discipline": "grappling"})
rows_c = sr_rows()
check("Self-registration without the required name is rejected and stores nothing",
      c_c == 400 and isinstance(d_c, dict) and len(rows_c) == 2, f"HTTP {c_c}, rows={len(rows_c)}")

c_d, d_d = http_req(f"{php}/api/tournaments/{sr_slug}/apply", "POST", {"Content-Type": "application/json"}, {"full_name": "Selfreg Advanced", "contact": "+43 660 900002", "discipline": "grappling", "experience_level": "advanced"})
rows_d = sr_rows()
check("Self-registration duplicate returns 409 and does not add a second row",
      c_d == 409 and isinstance(d_d, dict) and len(rows_d) == 2, f"HTTP {c_d}, rows={len(rows_d)}")

http_req(f"{gw}/rest/v1/tournament_registrations?tournament_id=eq.{sr_tid}", "DELETE", {"apikey": svc, "Authorization": f"Bearer {svc}"}, None)
http_req(f"{gw}/rest/v1/tournaments?id=eq.{sr_tid}", "DELETE", {"apikey": svc, "Authorization": f"Bearer {svc}"}, None)

# 7. Public shell: navigation consistency and schedule selection ("Heute im Club")
import datetime, re
svc_h = {"apikey": svc, "Authorization": f"Bearer {svc}", "Content-Type": "application/json", "Prefer": "return=representation"}

def html_of(path):
    r = urllib.request.Request(php + path, headers={"User-Agent": "tbt-staging-test"})
    try:
        with urllib.request.urlopen(r, timeout=20) as resp:
            return resp.status, resp.read().decode("utf-8", "replace")
    except urllib.error.HTTPError as e:
        return e.code, e.read().decode("utf-8", "replace")

c_home, home = html_of("/")
dock_items = re.findall(r'data-pub-dock="([a-z]+)"', home)
check("Homepage renders the public shell exactly once", c_home == 200 and home.count('class="pub-dock"') == 1 and home.count('class="pub-header"') == 1, f"HTTP {c_home}, docks={home.count('class=\"pub-dock\"')}")
check("Public dock keeps the five entries (start, training, middle, events, more)", dock_items == ["start", "training", "middle", "events", "more"], ",".join(dock_items))

menu_hrefs = re.findall(r'class="pub-menu__link[^"]*" href="([^"]+)"', home)
primary_hrefs = re.findall(r'class="pub-header__link[^"]*" href="([^"]+)"', home)
footer_block = re.search(r'class="pub-footer__links".*?</ul>', home, re.S)
footer_hrefs = re.findall(r'href="([^"]+)"', footer_block.group(0)) if footer_block else []
expected_nav = ["/", "/training", "/mitgliedschaft", "/ueber-uns", "/turnier", "/blog", "/shop", "/kontakt"]
check("Menu, dock targets and footer share one navigation source", menu_hrefs == expected_nav and footer_hrefs == expected_nav and set(primary_hrefs) <= set(expected_nav),
      f"menu={len(menu_hrefs)}, footer={len(footer_hrefs)}, primary={primary_hrefs}")

nav_codes = [html_of(h)[0] for h in expected_nav]
check("Every public navigation target answers 200", all(c == 200 for c in nav_codes), str(nav_codes))

c_admin, admin_html = html_of("/admin")
c_login, login_html = html_of("/login")
c_tourn, _ = html_of("/turnier")
check("Admin, login and tournament views carry no public dock",
      c_admin == 200 and c_login == 200 and c_tourn == 200 and 'class="pub-dock"' not in admin_html and 'class="pub-dock"' not in login_html,
      f"admin={c_admin}, login={c_login}, turnier={c_tourn}")

# Schedule states with synthetic sessions (always cleaned up by id)
tz_vienna = datetime.timezone(datetime.timedelta(hours=1))
tz_utc = datetime.timezone.utc
now_utc = datetime.datetime.now(tz_utc)
sess_ids = ["dddd7001-0000-4000-8000-000000000001", "dddd7002-0000-4000-8000-000000000002", "dddd7003-0000-4000-8000-000000000003"]
gym_id = "aaaaaaaa-0000-4000-8000-000000000001"
ctype_id = "bbbbbbbb-0000-4000-8000-000000000001"

def iso(dt):
    return dt.astimezone(tz_utc).strftime("%Y-%m-%dT%H:%M:%SZ")

def cleanup_sessions():
    for sid in sess_ids:
        http_req(f"{gw}/rest/v1/class_sessions?id=eq.{sid}", "DELETE", {"apikey": svc, "Authorization": f"Bearer {svc}"}, None)

cleanup_sessions()
try:
    # a) running session + cancelled session today
    rows_today = [
        {"id": sess_ids[0], "gym_id": gym_id, "class_type_id": ctype_id, "name": "Shell Test Laufend",
         "starts_at": iso(now_utc - datetime.timedelta(minutes=20)), "ends_at": iso(now_utc + datetime.timedelta(minutes=40)),
         "location": "Hasnerstraße 76, 1160 Wien", "cancelled": False},
        {"id": sess_ids[1], "gym_id": gym_id, "class_type_id": ctype_id, "name": "Shell Test Abgesagt",
         "starts_at": iso(now_utc + datetime.timedelta(minutes=60)), "ends_at": iso(now_utc + datetime.timedelta(minutes=120)),
         "location": "Hasnerstraße 76, 1160 Wien", "cancelled": True},
    ]
    http_req(f"{gw}/rest/v1/class_sessions", "POST", svc_h, rows_today)
    _, home_today = html_of("/")
    check("Homepage shows a running session under 'Heute im Club'", "Heute im Club" in home_today and "Kinder Grappling" in home_today and "Shell Test Abgesagt" not in home_today,
          "cancelled session hidden")

    # b) no session left today -> next training with weekday and date
    cleanup_sessions()
    tomorrow = (now_utc + datetime.timedelta(days=1)).replace(hour=16, minute=30, second=0, microsecond=0)
    http_req(f"{gw}/rest/v1/class_sessions", "POST", svc_h, [
        {"id": sess_ids[2], "gym_id": gym_id, "class_type_id": ctype_id, "name": "Shell Test Morgen",
         "starts_at": iso(tomorrow), "ends_at": iso(tomorrow + datetime.timedelta(hours=1)),
         "location": "Hasnerstraße 76, 1160 Wien", "cancelled": False},
    ])
    _, home_next = html_of("/")
    local_day = tomorrow.astimezone(tz_vienna)
    check("Homepage falls back to 'Nächstes Training' with weekday and date",
          "Nächstes Training" in home_next and "Heute im Club" not in home_next and local_day.strftime("%d.%m") in home_next,
          local_day.strftime("%a %d.%m.%Y"))

    # c) no sessions at all -> understandable empty state with plan link
    cleanup_sessions()
    _, home_empty = html_of("/")
    check("Without sessions the homepage shows the empty state and the plan link",
          "Derzeit sind keine Termine veröffentlicht" in home_empty and "/training#plan" in home_empty, "empty state")
finally:
    cleanup_sessions()

# 8. Image priority and the two schedule states (empty result vs failed request)
hero_preload = bool(re.search(r'<link rel="preload" as="image"[^>]*imagesrcset="[^"]*hero-gym-960\.webp', home))
hero_eager = bool(re.search(r'<img src="/assets/images/hero-gym\.jpg"[^>]*loading="eager"', home))
tile_loading = re.findall(r'<a class="pub-tile"[^>]*><picture>.*?<img src="[^"]+" alt="[^"]*"[^>]*loading="([a-z]+)"', home, re.S)
check("Hero photo is preloaded and loaded eagerly; the first tile row does not wait for a scroll",
      hero_preload and hero_eager and tile_loading[:2] == ["eager", "eager"],
      f"preload={hero_preload}, eager={hero_eager}, tiles={tile_loading}")
webp_sources = len(re.findall(r'<source type="image/webp" srcset="[^"]+\.webp', home))
check("Homepage liefert WebP-Varianten per <picture> (Hero, Kacheln, Trainer)",
      webp_sources >= 3, f"sources={webp_sources}")
check("Homepage nutzt self-hosted Fonts statt fonts.googleapis.com",
      "fonts.googleapis.com" not in home and "/assets/fonts.css" in home,
      f"google={'fonts.googleapis.com' in home}")
check("Homepage bildet die Programmkacheln als <picture> mit srcset ab",
      bool(re.search(r'<source type="image/webp" srcset="[^"]*program-[^"]*400w', home)))

import subprocess
php_probe = (
    'require "/var/www/html/lib/public_pages.php";'
    '$now = new DateTimeImmutable("2026-03-29 12:00", new DateTimeZone("Europe/Vienna"));'
    '$empty = tbt_public_today_html($now, ["status" => "ok", "items" => []]);'
    '$failed = tbt_public_today_html($now, ["status" => "error", "items" => []]);'
    'echo (str_contains($empty, "home.todayEmpty") && !str_contains($empty, "home.todayError")) ? "empty-ok " : "empty-FAIL ";'
    'echo (str_contains($failed, "home.todayError") && str_contains($failed, "/training#plan")'
    ' && !str_contains($failed, "home.todayEmpty")) ? "error-ok" : "error-FAIL";'
)
probe = subprocess.run(["docker", "exec", "tbt-stg-php", "php", "-r", php_probe],
                       capture_output=True, text=True, timeout=60)
check("Empty schedule and failed schedule render different states with a working plan link",
      probe.returncode == 0 and probe.stdout.strip() == "empty-ok error-ok", probe.stdout.strip() or probe.stderr.strip()[:80])

# 9. Schedule rows: shared location once, per-row location when they differ
place_probe = (
    'require "/var/www/html/lib/public_pages.php";'
    '$tz = new DateTimeZone("Europe/Vienna");'
    '$now = new DateTimeImmutable("2026-03-29 12:00", $tz);'
    '$mk = function (string $id, string $title, string $place, int $h) use ($tz) {'
    '  return ["id" => $id, "title" => $title, "place" => $place,'
    '          "starts" => new DateTimeImmutable("2026-03-29 " . $h . ":00", $tz),'
    '          "ends" => new DateTimeImmutable("2026-03-29 " . ($h + 1) . ":00", $tz)];'
    '};'
    '$same = tbt_public_today_html($now, ["status" => "ok", "items" => ['
    '  $mk("a", "Kinder Grappling (4-13)", "Hasnerstrasse 76", 18),'
    '  $mk("b", "Erwachsene Grappling", "Hasnerstrasse 76", 19)]]);'
    '$diff = tbt_public_today_html($now, ["status" => "ok", "items" => ['
    '  $mk("a", "Kinder Grappling (4-13)", "Hasnerstrasse 76", 18),'
    '  $mk("b", "Erwachsene Grappling", "Matte 2", 19)]]);'
    '$tomorrow = tbt_public_today_html($now, ["status" => "ok", "items" => ['
    '  ["id" => "c", "title" => "Kids BJJ", "place" => "Hasnerstrasse 76",'
    '   "starts" => new DateTimeImmutable("2026-03-30 18:00", $tz),'
    '   "ends" => new DateTimeImmutable("2026-03-30 19:00", $tz)]]]);'
    'echo (substr_count($same, "pub-today__place") === 1 && substr_count($same, "Hasnerstrasse 76") === 1'
    '      && substr_count($same, "pub-nowrap") === 1) ? "same-ok " : "same-FAIL ";'
    'echo (substr_count($diff, "pub-today__place") === 0 && substr_count($diff, "Hasnerstrasse 76") === 1'
    '      && substr_count($diff, "Matte 2") === 1) ? "diff-ok " : "diff-FAIL ";'
    'echo (str_contains($tomorrow, \'data-i18n="weekday.\') && !str_contains($tomorrow, \'&lt;span\'))'
    '      ? "meta-ok" : "meta-FAIL";'
)
p2 = subprocess.run(["docker", "exec", "tbt-stg-php", "php", "-r", place_probe],
                    capture_output=True, text=True, timeout=60)
check("Schedule rows share one location, keep per-row places and never escape the weekday markup",
      p2.returncode == 0 and p2.stdout.strip() == "same-ok diff-ok meta-ok", p2.stdout.strip() or p2.stderr.strip()[:80])

# 10. Tournament hint: only the fixed prefix comes from the dictionary, the name stays verbatim
hint_php = r'''<?php
require "/var/www/html/lib/tournament.php";
require "/var/www/html/lib/public_pages.php";
$live = tbt_public_render_tournament_line_html(["name" => "Test Cup <b>", "status" => "live", "date" => "2026-12-29"]);
$soon = tbt_public_render_tournament_line_html(["name" => "Test Cup", "status" => "approved", "date" => "2027-01-13"]);
$none = tbt_public_render_tournament_line_html(["name" => "", "status" => "draft", "date" => null]);
echo str_contains($live, 'data-i18n="home.tournamentLive"') ? "live-key-ok " : "live-key-FAIL ";
echo (str_contains($live, "Test Cup &lt;b&gt;") && !str_contains($live, "<b>")) ? "escape-ok " : "escape-FAIL ";
echo (str_contains($live, "home.live") && str_contains($live, 'href="/turnier"')) ? "live-row-ok " : "live-row-FAIL ";
echo (str_contains($soon, 'data-i18n="home.tournamentUpcoming"') && str_contains($soon, 'href="/turnier/anmeldung"')) ? "soon-ok " : "soon-FAIL ";
echo ($none === "") ? "none-ok" : "none-FAIL";
'''
p3 = subprocess.run(["docker", "exec", "-i", "tbt-stg-php", "php"], input=hint_php,
                    capture_output=True, text=True, timeout=60)
check("Tournament hint translates the fixed prefix only and keeps name, badge and link",
      p3.returncode == 0 and p3.stdout.strip() == "live-key-ok escape-ok live-row-ok soon-ok none-ok",
      p3.stdout.strip() or p3.stderr.strip()[:90])

_, i18n_js = html_of("/assets/i18n.js")
check("Dictionary carries the Russian tournament hint text",
      "'home.tournamentLive': 'Идёт турнир:'" in i18n_js and "'home.tournamentUpcoming': 'Турнир'" in i18n_js,
      "home.tournamentLive / home.tournamentUpcoming")

# 11. Schedule query must not reference the non-existent class_sessions.name column (live: 42703)
col_probe = (
    '$src = file_get_contents("/var/www/html/lib/public_pages.php");'
    'echo str_contains($src, "select=id,starts_at,ends_at,location,mat,class_types(name)")'
    '  && !str_contains($src, "select=id,name,starts_at")'
    '  && !str_contains($src, "class_sessions?gym_id=eq.") ? "columns-ok" : "columns-FAIL";'
)
p4 = subprocess.run(["docker", "exec", "tbt-stg-php", "php", "-r", col_probe],
                    capture_output=True, text=True, timeout=60)
check("Public schedule query never selects class_sessions.name",
      p4.returncode == 0 and p4.stdout.strip() == "columns-ok", p4.stdout.strip() or p4.stderr.strip()[:80])

# 11b. Bilingual programs: server output carries German/Russian pairs, free text keeps
#      its original value and unknown fields survive the round trip
prog_probe = (
    'require "/var/www/html/lib/programs.php";'
    '$def = tbt_default_programs();'
    '$kids = $def[0];'
    '$ok = tbt_program_localized_pair($kids, "title")["ru"] === "Дети (4–13 лет)";'
    '$ok = $ok && tbt_program_fact_pair($kids, "schedule")["ru"] === "Пн–Пт · 18:00";'
    '$ok = $ok && tbt_program_fact_pair($kids, "price")["ru"] === "50 € в месяц";'
    '$custom = tbt_resolve_programs([['
    '  "id" => "kids", "title" => "Kinder Grappling", "description" => "Eigener Text",'
    '  "schedule" => "Nach Absprache", "price" => "40 € / Mon.", "extra_field" => "bleibt"'
    ']])[0];'
    '$ok = $ok && tbt_program_localized_pair($custom, "title")["ru"] === "Kinder Grappling";'
    '$ok = $ok && tbt_program_fact_pair($custom, "schedule")["ru"] === "Nach Absprache";'
    '$ok = $ok && ($custom["extra_field"] ?? "") === "bleibt";'
    '$full = tbt_resolve_programs([["id" => "kids", "title" => "Kinder Grappling",'
    '  "title_ru" => "Детское грэпплинг", "description" => "Eigener Text",'
    '  "description_ru" => "Свой текст"]])[0];'
    '$ok = $ok && tbt_program_localized_pair($full, "title")["ru"] === "Детское грэпплинг";'
    'echo $ok ? "programs-i18n-ok" : "programs-i18n-FAIL";'
)
p6 = subprocess.run(["docker", "exec", "tbt-stg-php", "php", "-r", prog_probe],
                    capture_output=True, text=True, timeout=60)
check("Programs carry German/Russian pairs with the documented fallback order",
      p6.returncode == 0 and p6.stdout.strip() == "programs-i18n-ok",
      p6.stdout.strip() or p6.stderr.strip()[:80])

pub_probe = (
    'require "/var/www/html/lib/programs.php";'
    '$rows = tbt_resolve_programs([["id"=>"kids","title"=>"X","description"=>"Y",'
    '"schedule"=>"Mo–Fr · 18:00 Uhr","price"=>"50 € / Mon.","note"=>"intern"]]);'
    '$pub = tbt_programs_public($rows);'
    'echo (isset($pub[0]["note"]) ? "LEAK" : "clean") . "/" . (isset($rows[0]["note"]) ? "stored" : "lost");'
)
p7 = subprocess.run(["docker", "exec", "tbt-stg-php", "php", "-r", pub_probe],
                    capture_output=True, text=True, timeout=60)
check("Public programme endpoint hides extra fields, storage keeps them",
      p7.returncode == 0 and p7.stdout.strip() == "clean/stored",
      p7.stdout.strip() or p7.stderr.strip()[:80])

_, tr_html = html_of("/training")
check("Training page renders the bilingual program cards",
      'data-ru="Дети (4–13 лет)"' in tr_html and 'data-ru="Пн–Пт · 18:00"' in tr_html
      and 'data-ru="50 € в месяц"' in tr_html,
      "tile/detail data-ru attributes")

# 12. Isolated schema contract: the real schedule query against a database with the
#     published shape (no class_sessions.name, no class_sessions.gym_id)
import os as _os
_contract = _os.environ.get("TBT_REPO_DIR", "/opt/tbtfight/php") + "/scripts/staging/test_schema_contract.sh"
p5 = subprocess.run(["bash", _contract],
                    capture_output=True, text=True, timeout=300)
check("Public schedule query runs on the published schema (name/gym_id absent)",
      p5.returncode == 0 and "3 passed, 0 failed" in p5.stdout,
      (p5.stdout.strip().splitlines() or [""])[-1] or p5.stderr.strip()[:80])

# 13. Isolated shop contract: real catalogue path against fresh and upgraded shop tables
_shop = _os.environ.get("TBT_REPO_DIR", "/opt/tbtfight/php") + "/scripts/staging/test_shop_contract.sh"
p8 = subprocess.run(["bash", _shop],
                    capture_output=True, text=True, timeout=400)
check("Public shop path works on the staging shop contract (fresh and upgraded)",
      p8.returncode == 0 and "8 passed, 0 failed" in p8.stdout,
      (p8.stdout.strip().splitlines() or [""])[-1] or p8.stderr.strip()[:80])

# 14. Admin global search: shop products are found by name and carry their status
svc = {"apikey": env["SERVICE_ROLE_KEY"], "Authorization": "Bearer " + env["SERVICE_ROLE_KEY"],
       "Content-Type": "application/json", "Prefer": "return=representation"}
_, gym_rows = http_req(f"{gw}/rest/v1/gyms?slug=eq.tbt&select=id&limit=1", "GET", svc)
gym_id = gym_rows[0]["id"]
_, other_gym_row = http_req(f"{gw}/rest/v1/gyms", "POST", svc,
                            {"name": "Suchtest Fremder Club", "slug": "suchtest-other-club"})
other_gym = (other_gym_row[0]["id"] if isinstance(other_gym_row, list) and other_gym_row else gym_id)
created_ids = []
_, prod_pub = http_req(f"{gw}/rest/v1/shop_products", "POST", svc, {
    "gym_id": gym_id, "slug": "suchtest-pub", "name": "Suchtest Shirt Veröffentlicht",
    "price_cents": 1000, "status": "published"})
_, prod_draft = http_req(f"{gw}/rest/v1/shop_products", "POST", svc, {
    "gym_id": gym_id, "slug": "suchtest-draft", "name": "Suchtest Shirt Entwurf",
    "price_cents": 1000, "status": "draft"})
_, prod_other = http_req(f"{gw}/rest/v1/shop_products", "POST", svc, {
    "gym_id": other_gym, "slug": "suchtest-other", "name": "Suchtest Shirt Fremder Club",
    "price_cents": 1000, "status": "published"})
for row in (prod_pub, prod_draft, prod_other):
    if isinstance(row, list) and row and isinstance(row[0], dict):
        created_ids.append(row[0]["id"])
code, sres = http_req(f"{php}/api/admin/search?q=Suchtest", "GET",
                      {"Authorization": "Bearer " + tok_owner})
prod_group = next((g for g in (sres.get("groups") or []) if g.get("key") == "products"), None) if code == 200 else None
titles = [i.get("title") for i in (prod_group or {}).get("items", [])]
subs = [i.get("subtitle") for i in (prod_group or {}).get("items", [])]
check("Admin search finds shop products and shows their status",
      code == 200 and prod_group is not None
      and "Suchtest Shirt Veröffentlicht" in titles and "Suchtest Shirt Entwurf" in titles
      and "Suchtest Shirt Fremder Club" not in titles
      and "Veröffentlicht" in subs and "Entwurf" in subs,
      f"HTTP {code}, titles={titles}, subtitles={subs}")
code_guest, _ = http_req(f"{php}/api/admin/search?q=Suchtest")
check("Admin search stays closed for guests", code_guest == 401, f"HTTP {code_guest}")
# archived products stay searchable for shop admins (proposal, pending sign-off)
_, prod_arch = http_req(f"{gw}/rest/v1/shop_products", "POST", svc, {
    "gym_id": gym_id, "slug": "suchtest-archived", "name": "Suchtest Shirt Archiviert",
    "price_cents": 1000, "status": "archived"})
if isinstance(prod_arch, list) and prod_arch:
    created_ids.append(prod_arch[0]["id"])
code, sres2 = http_req(f"{php}/api/admin/search?q=Suchtest", "GET",
                       {"Authorization": "Bearer " + tok_owner})
grp2 = next((g for g in (sres2.get("groups") or []) if g.get("key") == "products"), None) if code == 200 else None
titles2 = [i.get("title") for i in (grp2 or {}).get("items", [])]
subs2 = [i.get("subtitle") for i in (grp2 or {}).get("items", [])]
check("Admin search also reaches archived products",
      code == 200 and "Suchtest Shirt Archiviert" in titles2 and "Archiviert" in subs2,
      f"HTTP {code}, titles={titles2}")
# a member without shop permissions must not see the admin search at all
code_member, _ = http_req(f"{php}/api/admin/search?q=Suchtest", "GET",
                          {"Authorization": "Bearer " + tok_a})
check("Admin search rejects members without shop permission", code_member in (401, 403), f"HTTP {code_member}")
for pid in created_ids:
    http_req(f"{gw}/rest/v1/shop_products?id=eq.{pid}", "DELETE", svc)
if other_gym != gym_id:
    http_req(f"{gw}/rest/v1/gyms?id=eq.{other_gym}", "DELETE", svc)

# 15. A failed catalogue query must answer 502 catalog_unavailable (each query separately)
import subprocess as _sp
def psql(sql):
    return _sp.run(["docker", "exec", "tbt-stg-db", "psql", "-U", "postgres", "-d", "postgres", "-q", "-c", sql],
                   capture_output=True, text=True)
# one published product with an active variant so all three queries really run
_, sp_prod = http_req(f"{gw}/rest/v1/shop_products", "POST", svc, {
    "gym_id": gym_id, "slug": "failtest-shirt", "name": "Failtest Shirt", "price_cents": 1500, "status": "published"})
fail_prod_id = sp_prod[0]["id"] if isinstance(sp_prod, list) and sp_prod else None
_, sp_var = http_req(f"{gw}/rest/v1/shop_variants", "POST", svc, {
    "product_id": fail_prod_id, "size_label": "M", "sku": "FAILTEST-M", "stock_qty": 2, "is_active": True})
fail_var_id = sp_var[0]["id"] if isinstance(sp_var, list) and sp_var else None
code_base, body_base = http_req(f"{php}/api/shop/products")
check("Catalogue API answers 200 for a healthy catalogue",
      code_base == 200 and body_base.get("ok") is True and any(p.get("slug") == "failtest-shirt" for p in body_base.get("products", [])),
      f"HTTP {code_base}")
for table, column, label in (("shop_categories", "is_active", "categories"),
                             ("shop_products", "status", "products"),
                             ("shop_variants", "is_active", "variants")):
    psql(f'ALTER TABLE public.{table} RENAME COLUMN {column} TO {column}_tmp')
    try:
        code_f, body_f = http_req(f"{php}/api/shop/products")
    finally:
        psql(f'ALTER TABLE public.{table} RENAME COLUMN {column}_tmp TO {column}')
    check(f"Failed {label} query answers 502 catalog_unavailable",
          code_f == 502 and isinstance(body_f, dict) and body_f.get("error") == "catalog_unavailable"
          and "message" not in body_f and "details" not in body_f,
          f"HTTP {code_f}, body={body_f}")
code_rec, body_rec = http_req(f"{php}/api/shop/products")
check("Catalogue recovers after the failed query is fixed",
      code_rec == 200 and body_rec.get("ok") is True, f"HTTP {code_rec}")

# 16. The order path must answer 503 and write nothing when the catalogue query fails
_, before_orders = http_req(f"{gw}/rest/v1/shop_orders?select=id", "GET", svc)
before_count = len(before_orders) if isinstance(before_orders, list) else -1
def stock_of(vid):
    _, rows = http_req(f"{gw}/rest/v1/shop_variants?id=eq.{vid}&select=stock_qty,reserved_qty", "GET", svc)
    return (rows[0]["stock_qty"], rows[0]["reserved_qty"]) if isinstance(rows, list) and rows else None
stock_before = stock_of(fail_var_id)
cart_payload = {
    "customerName": "Failtest Kunde", "customerPhone": "+436760000000", "customerEmail": "failtest@example.invalid",
    "fulfillmentMethod": "pickup", "paymentMethod": "cash",
    "items": [{"id": "failtest-shirt", "qty": 1, "variantId": fail_var_id}],
}
psql("ALTER TABLE public.shop_products RENAME COLUMN status TO status_tmp")
try:
    code_o, body_o = http_req(f"{php}/api/shop/orders", "POST",
                              {"Content-Type": "application/json"}, cart_payload)
finally:
    psql("ALTER TABLE public.shop_products RENAME COLUMN status_tmp TO status")
_, after_orders = http_req(f"{gw}/rest/v1/shop_orders?select=id", "GET", svc)
after_count = len(after_orders) if isinstance(after_orders, list) else -1
stock_after = stock_of(fail_var_id)
check("Order path answers 503 when the catalogue fails",
      code_o == 503, f"HTTP {code_o}, body={body_o}")
check("Failed order writes no order and leaves stock untouched",
      before_count == after_count and stock_before == stock_after,
      f"orders {before_count}->{after_count}, stock {stock_before}->{stock_after}")
if fail_var_id:
    http_req(f"{gw}/rest/v1/shop_variants?id=eq.{fail_var_id}", "DELETE", svc)
if fail_prod_id:
    http_req(f"{gw}/rest/v1/shop_products?id=eq.{fail_prod_id}", "DELETE", svc)

# 17. Shop-Oberfläche: kompakter Einstieg, Variantendialog, Bildersatz, Warenkorbzeilen
_, shop_html = http_req(f"{php}/shop")
_, shop_js_raw = http_req(f"{php}/assets/shop.js")
shop_js_text = shop_js_raw if isinstance(shop_js_raw, str) else str(shop_js_raw)
html_text = shop_html if isinstance(shop_html, str) else ""
check("Shop page ships the compact cart entry in the header",
      "shop-cart-btn" in html_text and "shop-head" in html_text and "Warenkorb (" not in html_text)
missing = [needle for needle in ('class="product-card', "data-var-open", "product-img-fallback", "cart-row__img", "var-modal")
           if needle not in shop_js_text]
check("Shop script renders cards, size dialog, image fallback and cart rows", not missing, f"missing={missing}")

print(f"\nSTAGING E2E SUMMARY: {passed} passed, {failed} failed")
sys.exit(0 if failed == 0 else 1)
PY
