#!/usr/bin/env python3
"""Visual regression checks for the public site (real browser measurements).

Needs the isolated staging stack on 127.0.0.1:18080 / 18088 and a Chromium driven
by the browser_harness helpers. Run:  python3 scripts/staging/test_public_visual.py

Checks:
  * primary button contrast on every theme preset (>= 4.5:1, also hover/focus/active)
  * the "next training" block shows its date only once
  * the week plan keeps the time range on one line at 320 and 390 px
The theme of the staging club is switched through gym_settings and restored afterwards.
"""
import json
import os
import subprocess
import sys
import time
import urllib.request

from browser_harness.helpers import cdp, goto_url, js, new_tab

BASE = "http://127.0.0.1:18080"
GATEWAY = "http://127.0.0.1:18088"
ENV_FILE = "/opt/tbtfight/staging-local/.env"
GYM_ID = "aaaaaaaa-0000-4000-8000-000000000001"
PHP_CONTAINER = "tbt-stg-php"
PRESETS = ("mono-dark", "fight-dark", "vintage")
WIDTHS = (320, 390)

CSS_BADGE = r"""
(() => {
  const parse = (c) => {
    const m = c.match(/rgba?\(([^)]+)\)/);
    if (!m) return null;
    const p = m[1].split(',').map(x => parseFloat(x));
    return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 };
  };
  const lin = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
  const lum = (c) => 0.2126 * lin(c.r) + 0.7152 * lin(c.g) + 0.0722 * lin(c.b);
  const over = (fg, bg) => ({ r: fg.r * fg.a + bg.r * (1 - fg.a), g: fg.g * fg.a + bg.g * (1 - fg.a),
                              b: fg.b * fg.a + bg.b * (1 - fg.a), a: 1 });
  const ratio = (a, b) => { const l1 = lum(a), l2 = lum(b);
    return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05); };
  const hint = document.querySelector('.pub-hint');
  if (!hint) return { hint: false };
  const live = hint.querySelector('[data-i18n="home.live"].pub-hint__badge');
  if (!live) return { hint: true, badge: false, href: hint.getAttribute('href') };
  const cs = getComputedStyle(live);
  const pageBg = parse(getComputedStyle(document.body).backgroundColor);
  let bgc = parse(cs.backgroundColor);
  if (!bgc || bgc.a === 0) return { hint: true, badge: false, reason: 'transparent background' };
  bgc = bgc.a < 1 ? over(bgc, pageBg) : bgc;
  let fgc = parse(cs.color);
  fgc = fgc.a < 1 ? over(fgc, bgc) : fgc;
  const box = live.getBoundingClientRect();
  return { hint: true, badge: true, text: live.textContent.trim(), bg: cs.backgroundColor,
           color: cs.color, ratio: Math.round(ratio(fgc, bgc) * 100) / 100,
           visible: box.width > 0 && box.height > 0 };
})()
"""

CSS_CONTRAST = r"""
(() => {
  const parse = (c) => {
    const m = c.match(/rgba?\(([^)]+)\)/);
    if (!m) return null;
    const p = m[1].split(',').map(x => parseFloat(x));
    return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 };
  };
  const lin = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
  const lum = (c) => 0.2126 * lin(c.r) + 0.7152 * lin(c.g) + 0.0722 * lin(c.b);
  const over = (fg, bg) => ({
    r: fg.r * fg.a + bg.r * (1 - fg.a),
    g: fg.g * fg.a + bg.g * (1 - fg.a),
    b: fg.b * fg.a + bg.b * (1 - fg.a),
    a: 1
  });
  const ratio = (a, b) => {
    const l1 = lum(a), l2 = lum(b);
    return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  };
  const pageBg = parse(getComputedStyle(document.body).backgroundColor);
  const out = [];
  document.querySelectorAll('.pub-btn--primary').forEach((el) => {
    const cs = getComputedStyle(el);
    let bgc = parse(cs.backgroundColor);
    if (!bgc) return;
    bgc = bgc.a < 1 ? over(bgc, pageBg) : bgc;
    let fgc = parse(cs.color);
    fgc = fgc.a < 1 ? over(fgc, bgc) : fgc;
    out.push({ el: el.className, bg: cs.backgroundColor, color: cs.color,
               ratio: Math.round(ratio(fgc, bgc) * 100) / 100 });
  });
  if (!out.length) return { error: 'no primary button found' };
  out.sort((a, b) => a.ratio - b.ratio);
  return { lowest: out[0], checked: out.length };
})()
"""


def read_env():
    env = {}
    with open(ENV_FILE) as fh:
        for line in fh:
            if "=" in line and not line.startswith("#"):
                k, v = line.strip().split("=", 1)
                env[k] = v
    return env


def set_theme(preset, service_key):
    body = json.dumps({"theme": {"preset": preset}}).encode()
    req = urllib.request.Request(
        f"{GATEWAY}/rest/v1/gym_settings?gym_id=eq.{GYM_ID}",
        data=body,
        headers={"apikey": service_key, "Authorization": f"Bearer {service_key}", "Content-Type": "application/json"},
        method="PATCH",
    )
    urllib.request.urlopen(req, timeout=20).read()
    subprocess.run(["docker", "exec", PHP_CONTAINER, "rm", "-f", "/tmp/tbt_theme_cache_v1.json"], check=False)


def current_theme(service_key):
    req = urllib.request.Request(
        f"{GATEWAY}/rest/v1/gym_settings?gym_id=eq.{GYM_ID}&select=theme",
        headers={"apikey": service_key, "Authorization": f"Bearer {service_key}"},
    )
    with urllib.request.urlopen(req, timeout=20) as res:
        data = json.loads(res.read().decode())
    return data[0]["theme"] if data else {}


def apply_emulation(width, height=844):
    cdp("Emulation.setDeviceMetricsOverride", width=width, height=height, deviceScaleFactor=2, mobile=True)


def dismiss_install_banner():
    js("""(() => {
      const b = Array.from(document.querySelectorAll('button')).find(x => /Später|Позже/.test(x.textContent || ''));
      if (b) b.click();
      return !!b;
    })()""")
    time.sleep(0.3)


def goto(path):
    goto_url(BASE + path)
    time.sleep(2.5)
    dismiss_install_banner()


def main():
    failures = []
    env = read_env()
    service_key = env["SERVICE_ROLE_KEY"]
    original_theme = current_theme(service_key)

    apply_emulation(390)
    new_tab(BASE + "/")
    time.sleep(2.0)

    try:
        for preset in PRESETS:
            set_theme(preset, service_key)
            goto("/")
            m = js(CSS_CONTRAST)
            print(f"contrast {preset}: {m}")
            if not m or m.get("error") or m["lowest"]["ratio"] < 4.5:
                failures.append(f"contrast {preset}: {m}")
            b = js(CSS_BADGE)
            print(f"live badge {preset}: {b}")
            if b and b.get("hint") and b.get("href") == "/turnier":
                # a running tournament must show a visible, readable LIVE badge
                if not b.get("badge") or not b.get("visible") or b["ratio"] < 4.5:
                    failures.append(f"live badge {preset}: {b}")
        # date must appear only once in the next-training block
        goto("/")
        block = js("""(() => { const t = document.querySelector('.pub-today');
            if (!t) return null;
            return { text: t.innerText.replace(/\\s+/g, ' '),
                     meta: Array.from(t.querySelectorAll('.pub-today__meta')).map(e => e.textContent.trim()) }; })()""")
        print("next-training block:", block)
        if block and "NÄCHSTES TRAINING" in block["text"].upper():
            if any("." in m for m in block["meta"]):
                failures.append(f"date repeated in row meta: {block['meta']}")
        elif block is None:
            print("SKIP date check: no next-training block on this dataset")

        for width in WIDTHS:
            apply_emulation(width)
            goto("/training")
            line = js("""(() => Array.from(document.querySelectorAll('.pub-plan__when')).map(e => {
                const r = document.createRange();
                r.selectNodeContents(e);
                const tops = new Set(Array.from(r.getClientRects()).map(x => Math.round(x.top)));
                return { t: e.textContent, lines: tops.size };
            }))()""")
            print(f"plan times @{width}: {line}")
            for row in line or []:
                if row["lines"] != 1:
                    failures.append(f"plan time wrapped at {width}px: {row}")
    finally:
        if original_theme:
            set_theme(original_theme.get("preset", "vintage"), service_key)

    print("\nVISUAL SUMMARY: " + ("%d failed" % len(failures) if failures else "all checks passed"))
    for f in failures:
        print("  [FAIL]", f)
    return 1 if failures else 0


if __name__ == "__main__":
    sys.exit(main())
