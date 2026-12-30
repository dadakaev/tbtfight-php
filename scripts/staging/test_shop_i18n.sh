#!/usr/bin/env bash
# Shop catalogue translations (DE/RU): storage, fallback, permissions.
#
# Runs against the isolated staging stack (127.0.0.1:18080 / :18088) with its own
# synthetic category, product and a second synthetic gym row, all removed again
# by ID afterwards. No production access, no orders, no WhatsApp calls.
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
GYM = "aaaaaaaa-0000-4000-8000-000000000001"
GYM2 = "aaaaaaaa-0000-4000-8000-0000000000f2"
CAT_SLUG = "tbt-ru-test"
PROD_SLUG = "tbt-ru-test-product"
PASSED = FAILED = 0


def check(name, ok, detail=""):
    global PASSED, FAILED
    if ok:
        PASSED += 1
        print(f"[PASS] {name}" + (f" ({detail})" if detail else ""))
    else:
        FAILED += 1
        print(f"[FAIL] {name}" + (f" ({detail})" if detail else ""))


def http_req(url, method="GET", headers=None, body=None):
    data = json.dumps(body).encode() if body is not None else None
    r = urllib.request.Request(url, data=data, headers=headers or {}, method=method)
    try:
        with urllib.request.urlopen(r, timeout=15) as resp:
            raw = resp.read().decode()
            try:
                return resp.status, json.loads(raw)
            except Exception:
                return resp.status, raw
    except urllib.error.HTTPError as e:
        raw = e.read().decode()
        try:
            return e.code, json.loads(raw)
        except Exception:
            return e.code, raw


def login(email, pw):
    code, resp = http_req(f"{gw}/auth/v1/token?grant_type=password", "POST",
                          {"apikey": anon, "Content-Type": "application/json"},
                          {"email": email, "password": pw})
    if code != 200 or "access_token" not in resp:
        raise RuntimeError(f"Login failed for {email}: HTTP {code}")
    return resp["access_token"]


def sql(query):
    res = subprocess.run(
        ["docker", "exec", "-i", "tbt-stg-db", "psql", "-U", "postgres", "-d", "postgres", "-q", "-v", "ON_ERROR_STOP=1"],
        input=query, capture_output=True, text=True)
    if res.returncode != 0:
        raise RuntimeError(res.stderr.strip()[:400])


def admin(token, path, method="GET", body=None):
    return http_req(php + path, method,
                    {"Authorization": f"Bearer {token}", "Content-Type": "application/json"}, body)


def public_products():
    code, data = http_req(f"{php}/api/shop/products")
    return code, data


def clean():
    sql(f"""
DELETE FROM shop_variants WHERE product_id IN (SELECT id FROM shop_products WHERE slug = '{PROD_SLUG}');
DELETE FROM shop_products WHERE slug = '{PROD_SLUG}';
DELETE FROM shop_categories WHERE slug = '{CAT_SLUG}';
DELETE FROM shop_products WHERE slug = '{PROD_SLUG}-other';
DELETE FROM gyms WHERE id = '{GYM2}';
""")


clean()
try:
    tok_owner = login("owner@tbt-staging.invalid", accts["STG_OWNER_PASSWORD"])
    tok_member = login("member-a@tbt-staging.invalid", accts["STG_MEMBER_A_PASSWORD"])

    # 1. Category with a Russian name
    code, cat = admin(tok_owner, "/api/admin/shop/categories", "POST",
                      {"name": "Zubehör", "name_ru": "Аксессуары", "slug": CAT_SLUG})
    cat_row = cat.get("category", {}) if isinstance(cat, dict) else {}
    check("category is created with a Russian name", code == 201 and cat_row.get("name_ru") == "Аксессуары",
          f"HTTP {code}")

    # 2. Product with mixed German/Russian texts
    code, prod = admin(tok_owner, "/api/admin/shop/products", "POST", {
        "slug": PROD_SLUG,
        "name": "Boxhandschuhe",
        "name_ru": "Боксёрские перчатки",
        "subtitle": "Leder, 12 oz",
        "description": "Gepolstert & robust",
        "description_ru": "Мягкие <перчатки> & \"крепкие\"",
        "badge": "Neu",
        "badge_ru": "Новинка",
        "category_slug": CAT_SLUG,
        "price_cents": 8900,
        "status": "published",
        "initial_sizes": "M",
        "initial_stock": 4,
    })
    p = prod.get("product", {}) if isinstance(prod, dict) else {}
    pid = p.get("id", "")
    check("product keeps German and Russian texts separately",
          code == 201 and p.get("name") == "Boxhandschuhe" and p.get("name_ru") == "Боксёрские перчатки"
          and p.get("subtitle_ru") == "" and p.get("badge_ru") == "Новинка" and p.get("description_ru") != "",
          f"HTTP {code}")

    # 3. Public API exposes the translation next to the original
    code, data = public_products()
    item = next((x for x in data.get("products", []) if x.get("dbId") == pid), None)
    cat_pub = next((c for c in data.get("categories", []) if c.get("slug") == CAT_SLUG), None)
    check("public API returns the Russian fields", code == 200 and item is not None
          and item.get("name") == "Boxhandschuhe" and item.get("nameRu") == "Боксёрские перчатки"
          and item.get("subtitleRu") == "" and item.get("badgeRu") == "Новинка"
          and item.get("descRu") == "Мягкие <перчатки> & \"крепкие\"", f"HTTP {code}")
    check("public categories carry the Russian name", cat_pub is not None and cat_pub.get("nameRu") == "Аксессуары",
          json.dumps(cat_pub, ensure_ascii=False))

    # 4. A partial update keeps the other translations
    code, upd = admin(tok_owner, f"/api/admin/shop/products/{pid}", "PATCH", {"name_ru": "Боксёрские перчатки L"})
    row = upd.get("product", {}) if isinstance(upd, dict) else {}
    check("update without other RU fields keeps them",
          code == 200 and row.get("name_ru") == "Боксёрские перчатки L" and row.get("badge_ru") == "Новинка"
          and row.get("description_ru") != "", f"HTTP {code}")

    # 5. An explicit empty value removes only that translation
    code, upd = admin(tok_owner, f"/api/admin/shop/products/{pid}", "PATCH", {"subtitle_ru": "", "badge_ru": ""})
    row = upd.get("product", {}) if isinstance(upd, dict) else {}
    check("an empty RU field clears only that translation",
          code == 200 and row.get("badge_ru") == "" and row.get("name_ru") == "Боксёрские перчатки L"
          and row.get("description_ru") != "", f"HTTP {code}")

    # 6. Whitespace is trimmed, overlong texts are rejected without touching data
    code, upd = admin(tok_owner, f"/api/admin/shop/products/{pid}", "PATCH", {"badge_ru": "   "})
    row = upd.get("product", {}) if isinstance(upd, dict) else {}
    check("a whitespace-only RU value is stored as empty", code == 200 and row.get("badge_ru") == "", f"HTTP {code}")
    code, upd = admin(tok_owner, f"/api/admin/shop/products/{pid}", "PATCH", {"name_ru": "Я" * 161})
    code2, data2 = public_products()
    item2 = next((x for x in data2.get("products", []) if x.get("dbId") == pid), None)
    check("an overlong RU text is rejected and keeps the stored value",
          code == 400 and item2 is not None and item2.get("nameRu") == "Боксёрские перчатки L", f"HTTP {code}")
    check("the rejection is visible in the response", isinstance(upd, dict) and "zu lang" in str(upd.get("error", "")),
          str(upd.get("error")) if isinstance(upd, dict) else "")

    # 7. German editing still works without any RU field
    code, upd = admin(tok_owner, f"/api/admin/shop/products/{pid}", "PATCH", {"name": "Boxhandschuhe 12 oz"})
    row = upd.get("product", {}) if isinstance(upd, dict) else {}
    check("a German-only update works and keeps the Russian text",
          code == 200 and row.get("name") == "Boxhandschuhe 12 oz" and row.get("name_ru") == "Боксёрские перчатки L",
          f"HTTP {code}")

    # 8. Unpublished content is not public but keeps its texts
    codes = []
    for status in ("draft", "archived"):
        admin(tok_owner, f"/api/admin/shop/products/{pid}", "PATCH", {"status": status})
        _, data = public_products()
        codes.append(any(x.get("dbId") == pid for x in data.get("products", [])))
    admin(tok_owner, f"/api/admin/shop/products/{pid}", "PATCH", {"status": "published"})
    check("draft and archived products stay out of the public catalogue", codes == [False, False], str(codes))

    # 9. Permissions
    code_anon, _ = http_req(f"{php}/api/admin/shop/products/{pid}", "PATCH", {"Content-Type": "application/json"},
                            {"name_ru": "взлом"})
    code_member, _ = admin(tok_member, f"/api/admin/shop/products/{pid}", "PATCH", {"name_ru": "взлом"})
    _, data = public_products()
    item3 = next((x for x in data.get("products", []) if x.get("dbId") == pid), None)
    check("anonymous PATCH is refused", code_anon == 401, f"HTTP {code_anon}")
    check("a member without shop.manage is refused", code_member in (401, 403), f"HTTP {code_member}")
    check("refused writes change nothing", item3 is not None and item3.get("nameRu") == "Боксёрские перчатки L",
          str(item3.get("nameRu") if item3 else None))

    # 10. A second synthetic club must not be reachable
    sql(f"""
INSERT INTO gyms (id, name, slug) VALUES ('{GYM2}', 'TBT RU Testclub', 'tbt-ru-testclub')
  ON CONFLICT (id) DO NOTHING;
INSERT INTO shop_products (id, gym_id, category_slug, slug, code, name, name_ru, price_cents, status)
VALUES ('b2000000-0000-4000-8000-000000000001', '{GYM2}', 'tbt-ru-test', '{PROD_SLUG}-other', 'RU-O',
        'Fremdes Produkt', 'Чужой товар', 4900, 'published')
  ON CONFLICT (id) DO UPDATE SET name_ru = 'Чужой товар';
""")
    code, upd = admin(tok_owner, "/api/admin/shop/products/b2000000-0000-4000-8000-000000000001", "PATCH",
                      {"name_ru": "перезаписан"})
    res = subprocess.run(
        ["docker", "exec", "tbt-stg-db", "psql", "-U", "postgres", "-d", "postgres", "-tAc",
         "select name_ru from shop_products where id = 'b2000000-0000-4000-8000-000000000001'"],
        capture_output=True, text=True)
    check("the owner cannot edit a product of another club",
          code != 200 and res.stdout.strip() == "Чужой товар", f"HTTP {code}, store={res.stdout.strip()}")
    _, data = public_products()
    check("a foreign club product is not part of this club's catalogue",
          all(x.get("dbId") != "b2000000-0000-4000-8000-000000000001" for x in data.get("products", [])))

    # 10b. Product deletion keeps the owner reservation: staff with shop.manage
    #      but without the owner role must not delete, the owner may.
    tok_trainer = login("trainer@tbt-staging.invalid", accts["STG_TRAINER_PASSWORD"])
    code_tr, _ = admin(tok_trainer, "/api/admin/shop/products/b2000000-0000-4000-8000-000000000001", "DELETE")
    exists = subprocess.run(
        ["docker", "exec", "tbt-stg-db", "psql", "-U", "postgres", "-d", "postgres", "-tAc",
         "select count(*) from shop_products where id = 'b2000000-0000-4000-8000-000000000001'"],
        capture_output=True, text=True).stdout.strip()
    check("a trainer with shop.manage but no owner role cannot delete a product",
          code_tr == 403 and exists == "1", f"HTTP {code_tr}, rows={exists}")

    code_del, _ = admin(tok_owner, "/api/admin/shop/products/b2000000-0000-4000-8000-000000000001", "DELETE")
    exists = subprocess.run(
        ["docker", "exec", "tbt-stg-db", "psql", "-U", "postgres", "-d", "postgres", "-tAc",
         "select count(*) from shop_products where id = 'b2000000-0000-4000-8000-000000000001'"],
        capture_output=True, text=True).stdout.strip()
    check("the owner still cannot delete a product of another club",
          exists == "1", f"HTTP {code_del}, rows={exists}")

    # 10c. The public payload stays free of internal purchase data
    internal_keys = {"cost_usd", "sample_cost_usd", "margin_percent", "usd_to_eur", "rounding_rule",
                     "calculated_price_cents", "supplier_name", "source_url", "external_id"}
    public_blob = json.dumps(data2, ensure_ascii=False)
    check("the public catalogue exposes no internal purchase fields",
          all(('"' + k + '"') not in public_blob for k in internal_keys),
          ", ".join(k for k in internal_keys if ('"' + k + '"') in public_blob) or "none")

    # 11. Category translations can be edited and cleared
    cid = cat_row.get("id", "")
    code, upd = admin(tok_owner, f"/api/admin/shop/categories/{cid}", "PATCH", {"name_ru": "Аксессуары и экипировка"})
    row = upd.get("category", {}) if isinstance(upd, dict) else {}
    check("a category translation can be corrected", code == 200 and row.get("name_ru") == "Аксессуары и экипировка",
          f"HTTP {code}")
    code, upd = admin(tok_owner, f"/api/admin/shop/categories/{cid}", "PATCH", {"name_ru": ""})
    row = upd.get("category", {}) if isinstance(upd, dict) else {}
    check("a category translation can be cleared", code == 200 and row.get("name_ru") == "", f"HTTP {code}")
finally:
    clean()

print(f"\nSHOP I18N SUMMARY: {PASSED} passed, {FAILED} failed")
sys.exit(1 if FAILED else 0)
PY
