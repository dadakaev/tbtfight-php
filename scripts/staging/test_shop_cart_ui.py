#!/usr/bin/env python3
"""Cart and size-dialog checks for the mobile shop in a real browser.

Runs against the isolated staging stack on 127.0.0.1:18080 and seeds its own
synthetic catalogue, which is removed again afterwards. No order is submitted,
no WhatsApp request is made and nothing outside staging is touched.

Run:  python3 scripts/staging/test_shop_cart_ui.py
"""
import json
import subprocess
import sys
import time

from browser_harness.helpers import cdp, goto_url, js, new_tab

BASE = "http://127.0.0.1:18080"
DB_CONTAINER = "tbt-stg-db"
GYM_ID = "aaaaaaaa-0000-4000-8000-000000000001"

PRODUCT_A = "e0000000-0000-4000-8000-000000000001"
PRODUCT_B = "e0000000-0000-4000-8000-000000000002"
VARIANT_A = "f0000000-0000-4000-8000-000000000001"
VARIANT_B = "f0000000-0000-4000-8000-000000000002"
VARIANT_C = "f0000000-0000-4000-8000-000000000003"

SEED = f"""
DELETE FROM shop_variants WHERE id IN ('{VARIANT_A}','{VARIANT_B}','{VARIANT_C}');
DELETE FROM shop_products WHERE id IN ('{PRODUCT_A}','{PRODUCT_B}');
DELETE FROM shop_categories WHERE slug = 'cart-test';
INSERT INTO shop_categories (id, gym_id, name, slug, sort_order, is_active) VALUES
  ('d1000000-0000-4000-8000-000000000001', '{GYM_ID}', 'Cart Test', 'cart-test', 90, true);
INSERT INTO shop_products (id, gym_id, category_slug, slug, code, name, subtitle, description, price_cents, status, sort_order)
VALUES
  ('{PRODUCT_A}', '{GYM_ID}', 'cart-test', 'cart-test-a', 'CT-A', 'Cart Test A', 'Kurz', 'Synthetisch.', 4900, 'published', 90),
  ('{PRODUCT_B}', '{GYM_ID}', 'cart-test', 'cart-test-b', 'CT-B', 'Cart Test B', 'Kurz', 'Synthetisch.', 4500, 'published', 91);
INSERT INTO shop_variants (id, product_id, size_label, sku, stock_qty, is_active, sort_order, manage_inventory) VALUES
  ('{VARIANT_A}', '{PRODUCT_A}', 'XS', 'CT-A-XS', 9, true, 1, true),
  ('{VARIANT_B}', '{PRODUCT_A}', 'XXL Extra Long Sondergröße', 'CT-A-XXL', 4, true, 2, true),
  ('{VARIANT_C}', '{PRODUCT_B}', 'S', 'CT-B-S', 9, true, 1, true);
"""

CLEANUP = f"""
DELETE FROM shop_variants WHERE id IN ('{VARIANT_A}','{VARIANT_B}','{VARIANT_C}');
DELETE FROM shop_products WHERE id IN ('{PRODUCT_A}','{PRODUCT_B}');
DELETE FROM shop_categories WHERE slug = 'cart-test';
"""


def psql(sql):
    res = subprocess.run(
        ["docker", "exec", "-i", DB_CONTAINER, "psql", "-U", "postgres", "-d", "postgres", "-q", "-v", "ON_ERROR_STOP=1"],
        input=sql,
        capture_output=True,
        text=True,
    )
    if res.returncode != 0:
        raise RuntimeError(res.stderr.strip()[:400])


def money(text):
    return (text or "").replace("\u00a0", " ").strip()


def pump(seconds=0.5):
    time.sleep(seconds)


def open_cart():
    js("document.querySelector('[data-cart-open]').click()")
    for _ in range(20):
        time.sleep(0.2)
        if js("""(() => { const d = document.querySelector('[data-cart]');
                    return d ? d.getBoundingClientRect().left <= 0 : false; })()"""):
            return True
    return False


def goto(path, wait=2.5):
    goto_url(BASE + path)
    time.sleep(wait)


def key(name, code, vk, text=None):
    kwargs = {"key": name, "code": code, "windowsVirtualKeyCode": vk, "nativeVirtualKeyCode": vk}
    if text is not None:
        kwargs["text"] = text
    cdp("Input.dispatchKeyEvent", type="keyDown", **kwargs)
    cdp("Input.dispatchKeyEvent", type="keyUp", **kwargs)


STATE = """(() => {
  const rows = Array.from(document.querySelectorAll('.cart-row'));
  const drawer = document.querySelector('[data-cart]');
  const visible = (el) => {
    const d = drawer.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    const inside = r.top >= d.top && r.bottom <= d.bottom && r.width > 0 && r.height > 0;
    const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return inside && !!hit && (hit === el || el.contains(hit) || hit.contains(el));
  };
  return {
    rows: rows.length,
    texts: rows.map(r => r.innerText.replace(/\\s+/g, ' ').trim()),
    count: (document.querySelector('[data-cart-count]') || {}).textContent,
    subtotal: (document.querySelector('[data-cart-subtotal]') || {}).textContent,
    total: (document.querySelector('[data-cart-total]') || {}).textContent,
    removes: Array.from(document.querySelectorAll('[data-cart-remove]')).map(visible),
    note: (document.querySelector('[data-fulfillment-note]') || {}).textContent,
    overflow: document.documentElement.scrollWidth - window.innerWidth,
  };
})()"""


def main():
    failures = []

    def check(name, ok, detail=""):
        print(f"[{'PASS' if ok else 'FAIL'}] {name}" + (f" — {detail}" if detail else ""))
        if not ok:
            failures.append(f"{name} — {detail}")

    psql(SEED)
    try:
        cdp("Emulation.setDeviceMetricsOverride", width=320, height=568, deviceScaleFactor=2, mobile=True)
        # without focus emulation headless Chromium throttles CSS transitions
        cdp("Emulation.setFocusEmulationEnabled", enabled=True)
        new_tab(BASE + "/shop")
        time.sleep(2.0)
        goto("/shop")
        js("localStorage.removeItem('tbtFightCart_v2')")
        goto("/shop?v=cart")

        # build the cart through the real product buttons
        for slug, clicks in (("cart-test-a", 3), ("cart-test-b", 1)):
            for _ in range(clicks):
                js(
                    f"""(() => {{ const card = document.querySelector('[data-product-card="{slug}"]');"""
                    """ if (!card) return false; card.querySelector('[data-add]').click(); return true; })()"""
                )
                time.sleep(0.4)
        time.sleep(0.5)
        opened_cart = open_cart()
        check("cart drawer opens", opened_cart is True, str(opened_cart))

        state = js(STATE)
        check("cart holds two positions and four units",
              state["rows"] == 2 and state["count"] == "4", json.dumps(state["texts"]))
        check("subtotal equals total without discount or shipping",
              money(state["subtotal"]) == money(state["total"]) == "\u20ac 192,00",
              f"{state['subtotal']} / {state['total']}")
        # scroll each remove action into view before checking that it is tappable
        js("""(() => { document.querySelectorAll('[data-cart-remove]').forEach(b =>
                 b.scrollIntoView({ block: 'center' })); return true; })()""")
        time.sleep(0.4)
        state = js(STATE)
        check("both remove actions are reachable in the drawer", all(state["removes"]), str(state["removes"]))
        check("drawer does not overflow horizontally", state["overflow"] <= 0, str(state["overflow"]))
        check("pickup address is shown in full", state["note"] == "Hasnerstra\u00dfe 76, 1160 Wien", str(state["note"]))

        # remove the second position, e.g. the shorts
        js("Array.from(document.querySelectorAll('[data-cart-remove]'))[1].click()")
        time.sleep(0.6)
        state = js(STATE)
        check("removing a position leaves 3 units and 147,00",
              state["rows"] == 1 and state["count"] == "3" and money(state["total"]) == "\u20ac 147,00",
              f"{state['rows']} rows, {state['count']} units, {state['total']}")

        # reload and language switch must not lose the cart
        goto("/shop?v=cart2")
        state = js(STATE)
        check("cart survives a reload", state["count"] == "3" and money(state["total"]) == "\u20ac 147,00",
              f"{state['count']} / {state['total']}")
        js("""(() => { const t=document.querySelector('[data-pub-menu-toggle]');
               if (t && t.getAttribute('aria-expanded') !== 'true') t.click(); })()""")
        time.sleep(0.4)
        js("""(() => { const b = Array.from(document.querySelectorAll('[data-lang-btn="ru"]'))
                 .find(x => x.getBoundingClientRect().width > 0); if (b) b.click(); })()""")
        time.sleep(0.8)
        state = js(STATE)
        check("cart survives the language switch", state["count"] == "3" and money(state["total"]) == "\u20ac 147,00",
              f"{state['count']} / {state['total']}")
        js("""(() => { const t=document.querySelector('[data-pub-menu-toggle]');
               if (t && t.getAttribute('aria-expanded') === 'true') t.click(); })()""")
        time.sleep(0.3)

        # size dialog: keyboard opens it, Escape returns focus to the trigger
        js("document.querySelector('[data-product-card=\"cart-test-a\"] .var-pick').focus()")
        key(" ", "Space", 32, text=" ")
        pump(0.6)
        opened = js("!!document.querySelector('.var-modal.open')")
        check("size dialog opens from the keyboard", opened is True, str(opened))
        key("Escape", "Escape", 27)
        time.sleep(0.5)
        closed = js(
            """(() => ({ open: !!document.querySelector('.var-modal.open'),
                        focus: (document.activeElement || {}).className || '' }))()"""
        )
        check("Escape closes the dialog and returns focus",
              closed["open"] is False and "var-pick" in closed["focus"], json.dumps(closed))
    finally:
        psql(CLEANUP)
        try:
            js("localStorage.removeItem('tbtFightCart_v2')")
        except Exception:
            pass

    print("\nCART UI SUMMARY: " + ("%d failed" % len(failures) if failures else "all checks passed"))
    for item in failures:
        print("  [FAIL]", item)
    return 1 if failures else 0


if __name__ == "__main__":
    sys.exit(main())
