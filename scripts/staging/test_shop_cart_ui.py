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
INSERT INTO shop_categories (id, gym_id, name, name_ru, slug, sort_order, is_active) VALUES
  ('d1000000-0000-4000-8000-000000000001', '{GYM_ID}', 'Cart Test', 'Тестовые товары', 'cart-test', 90, true);
INSERT INTO shop_products (id, gym_id, category_slug, slug, code, name, name_ru, subtitle, subtitle_ru, description, description_ru, badge, badge_ru, price_cents, status, sort_order)
VALUES
  ('{PRODUCT_A}', '{GYM_ID}', 'cart-test', 'cart-test-a', 'CT-A', 'Cart Test A', 'Тест A', 'Kurz', '', 'Synthetisch.', 'Синтетически.', 'Neu', 'Новинка', 4900, 'published', 90),
  ('{PRODUCT_B}', '{GYM_ID}', 'cart-test', 'cart-test-b', 'CT-B', 'Cart Test B', '', 'Kurz', '', 'Synthetisch.', '', '', '', 4500, 'published', 91);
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
    for _ in range(10):
        time.sleep(0.2)
        if js(OPEN_STATE):
            return True
    # headless Chromium throttles the slide transition: measure the end state
    js("""(() => { const d = document.querySelector('[data-cart]');
           if (!d) return false; d.style.transition = 'none';
           return d.classList.contains('open'); })()""")
    time.sleep(0.3)
    return js(OPEN_STATE)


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


OPEN_STATE = """(() => {
  const d = document.querySelector('[data-cart]');
  if (!d) return false;
  const r = d.getBoundingClientRect();
  return d.classList.contains('open') && r.right <= window.innerWidth + 2 && r.width > 0;
})()"""

COUPON_TEXTS = """(() => ({
  placeholder: (document.getElementById('shop-coupon-input') || {}).placeholder,
  apply: (document.getElementById('shop-coupon-apply') || {}).textContent,
  label: (document.querySelector('label[for="shop-fulfillment"]') || {}).textContent,
  subtotal: document.querySelector('[data-cart-subtotal]').parentElement.firstElementChild.textContent,
  submit: (document.getElementById('shop-submit-order') || {}).textContent,
  whatsapp: (document.querySelector('.cart-foot [data-whatsapp]') || {}).textContent,
}))()"""

ALIGNED = """(() => {
  const cards = Array.from(document.querySelectorAll('article.product-card')).slice(0, 2);
  const tops = (sel) => new Set(cards.map(c => Math.round(c.querySelector(sel).getBoundingClientRect().top)));
  return { prices: tops('.product-price').size, buttons: tops('[data-add]').size };
})()"""

IMAGE_BOX = """(() => {
  const v = document.querySelector('.product-visual');
  const f = v.querySelector('.product-img-fallback');
  const fb = f.getBoundingClientRect();
  const vb = v.getBoundingClientRect();
  const cs = getComputedStyle(f);
  return {
    text: f.textContent.trim(),
    hidden: f.hidden,
    visible: cs.display !== 'none' && cs.visibility !== 'hidden' && fb.width > 0 && fb.height > 0,
    inside: fb.top >= vb.top - 1 && fb.bottom <= vb.bottom + 1 && fb.left >= vb.left - 1 && fb.right <= vb.right + 1,
    imageShown: getComputedStyle(v.querySelector('.product-img')).display !== 'none',
  };
})()"""


OPTIONS = """(() => {
  const sel = document.getElementById('shop-fulfillment');
  const note = document.querySelector('[data-fulfillment-note]');
  return {
    ids: Array.from(sel.options).map(o => o.value),
    labels: Array.from(sel.options).map(o => o.textContent.trim()),
    value: sel.value,
    note: (note || {}).textContent || '',
    noteHidden: !!(note || {}).hidden,
    total: (document.querySelector('[data-cart-total]') || {}).textContent,
    ship: (document.querySelector('[data-cart-shipping]') || {}).textContent,
    selected: sel.options[sel.selectedIndex] ? sel.options[sel.selectedIndex].textContent.trim() : '',
  };
})()"""


def cents(text):
    return int(round(float(money(text).replace("\u20ac", "").replace(".", "").replace(",", ".").strip()) * 100))

# Intercepts only the catalog request: the payload is replaced by a synthetic
# one, the app itself still runs its normal load path.
SYNTHETIC_SHIPPING = json.dumps([
    {"id": "pickup", "label": "Abholung im Club (Testgasse 9, 1010 Teststadt)", "priceCents": 0},
    {"id": "shipping_standard", "label": "Standard-Versand (AT)", "priceCents": 1234},
    {"id": "custom_delivery", "label": "Sonderlieferung (nach Absprache)", "priceCents": 500},
])


def install_synthetic_catalog(shipping_json):
    source = """(() => {
      const orig = window.fetch;
      window.fetch = async (...args) => {
        const res = await orig(...args);
        try {
          const url = typeof args[0] === 'string' ? args[0] : (args[0] && args[0].url) || '';
          if (url.indexOf('/api/shop/products') !== -1) {
            const data = await res.clone().json();
            data.shippingOptions = %s;
            window.__syntheticShippingSeen = true;
            return new Response(JSON.stringify(data), {
              status: 200, headers: { 'Content-Type': 'application/json' }
            });
          }
        } catch (e) {}
        return res;
      };
    })()""" % shipping_json
    res = cdp("Page.addScriptToEvaluateOnNewDocument", source=source)
    return res.get("identifier")


FOCUS_STATE = """(() => {
  const a = document.activeElement;
  const drawer = document.querySelector('[data-cart]');
  return {
    tag: a ? a.tagName : '',
    id: a ? a.id || '' : '',
    cls: a ? String(a.className || '') : '',
    attr: a ? (a.getAttribute('data-cart-close') !== null ? 'close'
          : a.getAttribute('data-inc') !== null ? 'inc'
          : a.getAttribute('data-dec') !== null ? 'dec'
          : a.getAttribute('data-cart-remove') !== null ? 'remove' : '') : '',
    inDrawer: !!(drawer && a && drawer.contains(a)),
    open: !!(drawer && drawer.classList.contains('open')),
  };
})()"""


def tab(shift=False):
    kwargs = {"key": "Tab", "code": "Tab", "windowsVirtualKeyCode": 9, "modifiers": 8 if shift else 0}
    cdp("Input.dispatchKeyEvent", type="keyDown", **kwargs)
    cdp("Input.dispatchKeyEvent", type="keyUp", **kwargs)
    time.sleep(0.12)

CARD_TEXTS = """(() => {
  const out = {};
  document.querySelectorAll('article.product-card').forEach((c) => {
    out[c.getAttribute('data-product-card')] = {
      title: (c.querySelector('h3') || {}).textContent ? c.querySelector('h3').textContent.trim() : '',
      sub: (c.querySelector('.product-sub') || {}).textContent ? c.querySelector('.product-sub').textContent.trim() : '',
      desc: (c.querySelector('.product-desc') || {}).textContent ? c.querySelector('.product-desc').textContent.trim() : '',
      badge: (c.querySelector('.shop-badge') || {}).textContent ? c.querySelector('.shop-badge').textContent.trim() : '',
    };
  });
  const f = Array.from(document.querySelectorAll('.filter-btn')).find(b => b.getAttribute('data-filter') === 'cart-test');
  return {
    lang: document.documentElement.lang,
    cards: out,
    filter: f ? f.textContent.trim() : null,
    cartName: (document.querySelector('.cart-row__name') || {}).textContent || '',
    wa: (document.querySelector('[data-whatsapp]') || {}).href || '',
  };
})()"""


def switch_lang(lang):
    js("""(() => { const t = document.querySelector('[data-pub-menu-toggle]');
           if (t && t.getAttribute('aria-expanded') !== 'true') t.click(); })()""")
    time.sleep(0.4)
    js(f"""(() => {{ const b = Array.from(document.querySelectorAll('[data-lang-btn="{lang}"]'))
              .find(x => x.getBoundingClientRect().width > 0); if (b) b.click(); }})()""")
    time.sleep(0.8)
    js("""(() => { const t = document.querySelector('[data-pub-menu-toggle]');
           if (t && t.getAttribute('aria-expanded') === 'true') t.click(); })()""")
    time.sleep(0.3)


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
        # every remove action must be tappable once it is scrolled into view
        reach = []
        for i in range(2):
            js(f"""(() => {{ const b = document.querySelectorAll('[data-cart-remove]')[{i}];
                     if (b) b.scrollIntoView({{ block: 'center' }}); return !!b; }})()""")
            time.sleep(0.4)
            reach.append(js(f"""(() => {{
              const d = document.querySelector('[data-cart]').getBoundingClientRect();
              const el = document.querySelectorAll('[data-cart-remove]')[{i}];
              const r = el.getBoundingClientRect();
              const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
              return r.top >= d.top && r.bottom <= d.bottom && r.width > 0 && r.height > 0
                && !!hit && (hit === el || el.contains(hit) || hit.contains(el));
            }})()"""))
            time.sleep(0.1)
        check("both remove actions are reachable in the drawer", all(reach), str(reach))
        check("drawer does not overflow horizontally", state["overflow"] <= 0, str(state["overflow"]))
        check("pickup address is shown in full", state["note"] == "Hasnerstra\u00dfe 76, 1160 Wien", str(state["note"]))

        # fee per case, read from the same cart state
        import urllib.request
        api = json.loads(urllib.request.urlopen(BASE + "/api/shop/products", timeout=20).read())
        fees = {o["id"]: o["priceCents"] for o in api["shippingOptions"]}
        subtotal_cents = 19200
        for opt_id, label in (("pickup", "pickup"), ("shipping_standard", "standard"), ("shipping_express", "express")):
            js("""(() => { const s = document.getElementById('shop-fulfillment');
                   s.value = '%s'; s.dispatchEvent(new Event('change', { bubbles: true })); })()""" % opt_id)
            time.sleep(0.4)
            st = js(OPTIONS)
            fee = fees[opt_id]
            ok = (
                js("document.getElementById('shop-fulfillment').value") == opt_id
                and cents(st["ship"]) == fee
                and cents(st["total"]) == subtotal_cents + fee
            )
            check("fee case %s: %d cents" % (label, fee), ok,
                  json.dumps({"id": opt_id, "ship": st["ship"], "total": st["total"], "note": st["note"]}, ensure_ascii=False))
        js("""(() => { const s = document.getElementById('shop-fulfillment');
               s.value = 'pickup'; s.dispatchEvent(new Event('change', { bubbles: true })); })()""")
        time.sleep(0.4)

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

        card_ru = js(CARD_TEXTS)
        check("Russian catalogue texts replace the German ones in RU",
              card_ru["cards"].get("cart-test-a", {}).get("title") == "\u0422\u0435\u0441\u0442 A"
              and card_ru["cards"].get("cart-test-a", {}).get("desc") == "\u0421\u0438\u043d\u0442\u0435\u0442\u0438\u0447\u0435\u0441\u043a\u0438."
              and card_ru["cards"].get("cart-test-a", {}).get("badge") == "\u041d\u043e\u0432\u0438\u043d\u043a\u0430"
              and card_ru["filter"] == "\u0422\u0435\u0441\u0442\u043e\u0432\u044b\u0435 \u0442\u043e\u0432\u0430\u0440\u044b",
              json.dumps(card_ru, ensure_ascii=False))
        check("missing RU values fall back to the German original",
              card_ru["cards"].get("cart-test-b", {}).get("title") == "Cart Test B"
              and card_ru["cards"].get("cart-test-a", {}).get("sub") == "Kurz",
              json.dumps(card_ru["cards"], ensure_ascii=False))
        check("the cart row follows the language, the order text stays German",
              card_ru["cartName"].strip() == "\u0422\u0435\u0441\u0442 A" and "Cart%20Test%20A" in card_ru["wa"],
              json.dumps({"cartName": card_ru["cartName"], "wa": card_ru["wa"][:120]}, ensure_ascii=False))
        switch_lang("de")
        time.sleep(0.5)
        card_de = js(CARD_TEXTS)
        check("German shows the original texts again",
              card_de["cards"].get("cart-test-a", {}).get("title") == "Cart Test A"
              and card_de["filter"] == "Cart Test"
              and card_de["cartName"].strip() == "Cart Test A",
              json.dumps({"title": card_de["cards"].get("cart-test-a", {}).get("title"), "filter": card_de["filter"]}, ensure_ascii=False))
        switch_lang("ru")
        time.sleep(0.5)

        # the whole checkout form must follow the language switch
        opened_cart = open_cart()
        ru = js(COUPON_TEXTS)
        check("cart form is translated to Russian", opened_cart and ru["placeholder"] == "\u041f\u0440\u043e\u043c\u043e\u043a\u043e\u0434"
              and ru["apply"] == "\u041f\u0440\u0438\u043c\u0435\u043d\u0438\u0442\u044c"
              and ru["label"] == "\u0421\u043f\u043e\u0441\u043e\u0431 \u043f\u043e\u043b\u0443\u0447\u0435\u043d\u0438\u044f"
              and ru["subtotal"] == "\u041f\u043e\u0434\u044b\u0442\u043e\u0433"
              and ru["submit"] == "\u0417\u0430\u0440\u0435\u0437\u0435\u0440\u0432\u0438\u0440\u043e\u0432\u0430\u0442\u044c \u0442\u043e\u0432\u0430\u0440\u044b \u0438 \u043e\u0442\u043f\u0440\u0430\u0432\u0438\u0442\u044c \u0437\u0430\u043a\u0430\u0437"
              and ru["whatsapp"] == "\u0417\u0430\u0434\u0430\u0442\u044c \u0432\u043e\u043f\u0440\u043e\u0441 \u0432 WhatsApp",
              json.dumps(ru, ensure_ascii=False))

        # typed values, sizes and the chosen fulfilment survive a language switch
        js("""(() => {
          const n = document.getElementById('shop-cust-name');
          n.value = 'Testkunde'; n.dispatchEvent(new Event('input', { bubbles: true }));
          const s = document.getElementById('shop-fulfillment');
          s.value = 'shipping_express'; s.dispatchEvent(new Event('change', { bubbles: true }));
          return true;
        })()""")
        time.sleep(0.5)
        switch_lang("de")
        time.sleep(0.5)
        de_form = js(COUPON_TEXTS)
        check("cart form returns to German", de_form["placeholder"] == "Rabattcode" and de_form["subtotal"] == "Zwischensumme",
              json.dumps(de_form, ensure_ascii=False))
        switch_lang("ru")
        time.sleep(0.5)
        kept = js("""(() => ({ name: document.getElementById('shop-cust-name').value,
                     fulfilment: document.getElementById('shop-fulfillment').value,
                     units: (document.querySelector('[data-cart-count]') || {}).textContent }))()""")
        check("entered values and fulfilment survive the language switch",
              kept["name"] == "Testkunde" and kept["fulfilment"] == "shipping_express" and kept["units"] == "3",
              json.dumps(kept, ensure_ascii=False))

        # price and buy button stay aligned when the left card shows a long size
        js("""(() => {
          const card = document.querySelector('[data-product-card="cart-test-a"]');
          card.querySelector('.var-pick').click(); return true;
        })()""")
        time.sleep(0.7)
        js("""(() => {
          const o = Array.from(document.querySelectorAll('.var-option'))
            .find(x => x.textContent.includes('Sondergr') && !x.disabled);
          if (o) o.click(); return !!o;
        })()""")
        time.sleep(0.7)
        aligned = js(ALIGNED)
        # the shipping select must follow the API payload, not only the built-in defaults
        opts = js(OPTIONS)
        check("API shipping options are localized in Russian",
              opts["labels"][0].startswith("\u0421\u0430\u043c\u043e\u0432\u044b\u0432\u043e\u0437 \u0438\u0437 \u043a\u043b\u0443\u0431\u0430")
              and opts["labels"][1].startswith("\u0421\u0442\u0430\u043d\u0434\u0430\u0440\u0442\u043d\u0430\u044f \u0434\u043e\u0441\u0442\u0430\u0432\u043a\u0430")
              and opts["labels"][2].startswith("\u042d\u043a\u0441\u043f\u0440\u0435\u0441\u0441-\u0434\u043e\u0441\u0442\u0430\u0432\u043a\u0430"),
              json.dumps(opts["labels"], ensure_ascii=False))
        js("""(() => { const s = document.getElementById('shop-fulfillment');
               s.value = 'pickup'; s.dispatchEvent(new Event('change', { bubbles: true })); })()""")
        time.sleep(0.4)
        opts = js(OPTIONS)
        check("pickup address is readable below the select",
              opts["note"] == "Hasnerstra\u00dfe 76, 1160 Wien" and not opts["noteHidden"], str(opts["note"]))

        # a production-like payload without short/shortKey, with a different address,
        # an unknown option and a fee on the standard option
        ident = install_synthetic_catalog(SYNTHETIC_SHIPPING)
        goto("/shop?v=ship_api", wait=3.0)
        seen = js("window.__syntheticShippingSeen === true")
        opts = js(OPTIONS)
        check("synthetic catalog answer reaches the normal load path", seen is True, str(seen))
        check("synthetic pickup label is localized with its own address",
              opts["labels"][0].startswith("\u0421\u0430\u043c\u043e\u0432\u044b\u0432\u043e\u0437 \u0438\u0437 \u043a\u043b\u0443\u0431\u0430")
              and opts["note"] == "Testgasse 9, 1010 Teststadt" and not opts["noteHidden"],
              json.dumps(opts, ensure_ascii=False))
        check("unknown option keeps its original wording and shows its own fee",
              money(opts["labels"][2]) == "Sonderlieferung (nach Absprache) (+\u20ac 5,00)",
              json.dumps(opts["labels"], ensure_ascii=False))
        js("""(() => { const s = document.getElementById('shop-fulfillment');
               s.value = 'shipping_standard'; s.dispatchEvent(new Event('change', { bubbles: true })); })()""")
        time.sleep(0.5)
        opts = js(OPTIONS)
        check("shipping option replaces the address with its fee",
              money(opts["note"]) == "\u0414\u043e\u0441\u0442\u0430\u0432\u043a\u0430 \u20ac 12,34"
              and money(opts["total"]) == "\u20ac 159,34",
              json.dumps({"note": opts["note"], "total": opts["total"]}, ensure_ascii=False))
        # the amount follows the selected API option, also across a language switch
        switch_lang("de")
        time.sleep(0.5)
        opts = js(OPTIONS)
        check("fee line survives the language switch",
              money(opts["note"]) == "Versand \u20ac 12,34" and money(opts["total"]) == "\u20ac 159,34"
              and money(opts["selected"]) == "Standard-Versand (AT)",
              json.dumps({"note": opts["note"], "total": opts["total"], "selected": opts["selected"]}, ensure_ascii=False))
        js("""(() => { const s = document.getElementById('shop-fulfillment');
               s.value = 'custom_delivery'; s.dispatchEvent(new Event('change', { bubbles: true })); })()""")
        time.sleep(0.5)
        opts = js(OPTIONS)
        check("changed option shows its own fee",
              money(opts["total"]) == "\u20ac 152,00" and opts["noteHidden"]
              and money(opts["selected"]) == "Sonderlieferung (nach Absprache) (+\u20ac 5,00)",
              json.dumps({"note": opts["note"], "total": opts["total"]}, ensure_ascii=False))
        switch_lang("ru")
        time.sleep(0.5)
        js("""(() => { const s = document.getElementById('shop-fulfillment');
               s.value = 'pickup'; s.dispatchEvent(new Event('change', { bubbles: true })); })()""")
        time.sleep(0.4)
        cdp("Page.removeScriptToEvaluateOnNewDocument", identifier=ident)

        # without any API options the built-in defaults stay usable
        ident = install_synthetic_catalog("[]")
        goto("/shop?v=ship_none", wait=3.0)
        opts = js(OPTIONS)
        check("local default options still work without API options",
              len(opts["ids"]) == 3 and opts["ids"][0] == "pickup"
              and opts["labels"][1].startswith("\u0421\u0442\u0430\u043d\u0434\u0430\u0440\u0442\u043d\u0430\u044f \u0434\u043e\u0441\u0442\u0430\u0432\u043a\u0430")
              and opts["note"] == "Hasnerstra\u00dfe 76, 1160 Wien",
              json.dumps(opts, ensure_ascii=False))
        cdp("Page.removeScriptToEvaluateOnNewDocument", identifier=ident)
        goto("/shop?v=focus", wait=3.0)
        time.sleep(0.4)

        # focus handling of the cart drawer
        js("document.querySelector('[data-cart-open]').focus()")
        open_cart()
        time.sleep(0.5)
        f = js(FOCUS_STATE)
        check("focus lands on the close button when the cart opens",
              f["open"] and f["inDrawer"] and f["attr"] == "close", json.dumps(f))
        for _ in range(30):
            tab()
        f = js(FOCUS_STATE)
        check("Tab stays inside the open cart", f["inDrawer"] and f["open"], json.dumps(f))
        for _ in range(3):
            tab(shift=True)
        f = js(FOCUS_STATE)
        check("Shift+Tab stays inside the open cart", f["inDrawer"] and f["open"], json.dumps(f))
        key("Escape", "Escape", 27)
        time.sleep(0.5)
        f = js(FOCUS_STATE)
        check("Escape closes the cart and returns focus to the trigger",
              not f["open"] and f["cls"].find("shop-cart-btn") >= 0, json.dumps(f))
        # focus survives a quantity change and a removed position
        js("document.querySelector('[data-cart-open]').click()")
        time.sleep(0.6)
        js("""(() => { const b = document.querySelector('[data-inc]'); b.focus(); b.click(); })()""")
        time.sleep(0.5)
        f = js(FOCUS_STATE)
        check("focus stays in the cart after a quantity change",
              f["inDrawer"] and f["attr"] == "inc", json.dumps(f))
        js("""(() => { const b = document.querySelector('[data-cart-remove]');
               if (b) { b.focus(); b.click(); } })()""")
        time.sleep(0.6)
        f = js(FOCUS_STATE)
        check("focus stays in the cart after removing a position",
              f["inDrawer"], json.dumps(f))
        js("document.querySelector('[data-cart-close]').click()")
        time.sleep(0.4)

        check("price and add button align across a row with a long size",
              aligned["prices"] == 1 and aligned["buttons"] == 1, json.dumps(aligned))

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
        # broken image shows its notice inside the frame
        js("document.querySelector('[data-cart-close]').click()")
        time.sleep(0.3)
        cdp("Network.enable")
        # the profile keeps images in cache across runs; without this the blocked
        # request is served from memory and the failure case never occurs
        cdp("Network.clearBrowserCache")
        cdp("Network.setBlockedURLs", urls=["*product-rashguard.jpg*"])
        goto("/shop?v=imgfail", wait=3.5)
        box = js(IMAGE_BOX)
        check("broken image shows a visible notice inside the frame",
              box["visible"] and box["inside"] and box["text"] == "\u0418\u0437\u043e\u0431\u0440\u0430\u0436\u0435\u043d\u0438\u0435 \u043d\u0435\u0434\u043e\u0441\u0442\u0443\u043f\u043d\u043e"
              and not box["imageShown"], json.dumps(box, ensure_ascii=False))
        cdp("Network.setBlockedURLs", urls=[])
        goto("/shop?v=imgok", wait=3.5)
        box = js(IMAGE_BOX)
        check("image returns and the notice stays hidden",
              box["hidden"] and not box["visible"] and box["imageShown"], json.dumps(box, ensure_ascii=False))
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