(function () {
  let state = {
    loaded: false,
    subtab: 'products',
    ruSupported: true,
    categories: [],
    products: [],
    orders: [],
    coupons: [],
    summary: {},
    editingProductId: null,
  };

  const fmt = (cents) =>
    new Intl.NumberFormat('de-AT', { style: 'currency', currency: 'EUR' }).format((Number(cents) || 0) / 100);

  // New controls are localised through the admin dictionary; German stays the fallback
  // because the rest of this module is still hard-coded German.
  const at = (key, fallback) => {
    try {
      const v = window.TBTAdminCore && window.TBTAdminCore.t ? window.TBTAdminCore.t(key) : '';
      return v && v !== key ? v : fallback;
    } catch (e) {
      return fallback;
    }
  };

  const esc = (s) =>
    String(s ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  function calcTargetEur(costUsd, marginPct, usdToEur, rounding) {
    const c = parseFloat(costUsd) || 0;
    const m = parseFloat(marginPct) || 0;
    const rate = parseFloat(usdToEur) || 0.92;
    if (c <= 0 || rate <= 0) return 0;
    const raw = c * rate * (1 + m / 100);
    if (raw <= 0) return 0;
    if (rounding === 'up_to_5_x.99') return Math.round((Math.ceil(raw / 5) * 5 - 0.01) * 100);
    if (rounding === 'x.90') return Math.round((Math.floor(raw) + 0.9) * 100);
    return Math.round(raw * 100);
  }

  function setStatus(msg, ok = true) {
    const el = document.getElementById('shop-admin-status');
    if (!el) return;
    el.style.display = 'block';
    el.className = `inline-status ${ok ? 'is-ok' : 'is-error'}`;
    el.textContent = msg;
    if (ok) setTimeout(() => { el.style.display = 'none'; }, 3500);
  }

  async function api(url, opts = {}) {
    const res = await window.TBTAuth.apiFetch(url, opts);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'Fehler bei Anfrage');
    return data;
  }

  async function loadOverview() {
    const root = document.getElementById('shop-admin-root');
    if (!root) return;
    try {
      const data = await api('/api/admin/shop/overview');
      state.loaded = true;
      state.categories = data.categories || [];
      state.products = data.products || [];
      state.orders = data.orders || [];
      state.coupons = data.coupons || [];
      state.ruSupported = !(data.features && data.features.catalogTranslations === false);
      state.summary = data.summary || {};
      const badge = document.getElementById('tab-badge-shop-open');
      if (badge) {
        const n = Number(state.summary.open_inquiries || 0);
        badge.textContent = String(n);
        badge.style.display = n > 0 ? 'inline-flex' : 'none';
      }
      render();
    } catch (err) {
      root.innerHTML = `<div class="inline-status is-error" style="display:block;">Shop konnte nicht geladen werden: ${esc(err.message)}<br><span class="small">Hinweis: Prüfe, ob die Migration <code>20261229_shop_module.sql</code> bereits in Supabase ausgeführt wurde.</span></div>`;
    }
  }

  function render() {
    const root = document.getElementById('shop-admin-root');
    if (!root) return;
    const s = state.summary || {};

    root.innerHTML = `
      <div class="shop-admin-kpis" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:8px;margin-bottom:12px;">
        <div class="shop-kpi-box" style="padding:10px;border-radius:10px;border:1px solid var(--border);background:var(--bg);display:grid;gap:2px;"><span class="small muted">Produkte</span><strong style="font-size:1.25rem;">${s.product_count ?? 0}</strong></div>
        <div class="shop-kpi-box" style="padding:10px;border-radius:10px;border:1px solid var(--border);background:var(--bg);display:grid;gap:2px;"><span class="small muted">Aufrufe gesamt</span><strong style="font-size:1.25rem;">${s.total_views ?? 0}</strong></div>
        <div class="shop-kpi-box" style="padding:10px;border-radius:10px;border:1px solid var(--border);background:var(--bg);display:grid;gap:2px;"><span class="small muted">Offene Anfragen</span><strong style="font-size:1.25rem;">${s.open_inquiries ?? 0}</strong></div>
        <div class="shop-kpi-box" style="padding:10px;border-radius:10px;border:1px solid var(--border);background:var(--bg);display:grid;gap:2px;"><span class="small muted">Niedriger Bestand</span><strong style="font-size:1.25rem;">${s.low_stock_count ?? 0}</strong></div>
        <div class="shop-kpi-box" style="padding:10px;border-radius:10px;border:1px solid var(--border);background:var(--bg);display:grid;gap:2px;"><span class="small muted">Umsatz (bezahlt)</span><strong style="font-size:1.25rem;">${fmt(s.paid_revenue_cents ?? 0)}</strong></div>
      </div>

      <div id="shop-admin-status" class="inline-status" style="display:none;margin-bottom:10px;"></div>

      <div class="shop-subtabs">
        <button type="button" class="btn btn-sm ${state.subtab === 'products' ? 'btn-red' : 'btn-ghost'}" data-shop-sub="products">Produkte (${state.products.length})</button>
        <button type="button" class="btn btn-sm ${state.subtab === 'inventory' ? 'btn-red' : 'btn-ghost'}" data-shop-sub="inventory">Lager &amp; Größen</button>
        <button type="button" class="btn btn-sm ${state.subtab === 'orders' ? 'btn-red' : 'btn-ghost'}" data-shop-sub="orders">Bestellungen (${state.orders.length})</button>
        <button type="button" class="btn btn-sm ${state.subtab === 'settings' ? 'btn-red' : 'btn-ghost'}" data-shop-sub="settings">Rabatte &amp; Kategorien</button>
        <button type="button" class="btn btn-sm btn-ghost" id="shop-reload-btn" style="margin-left:auto;">↻ Aktualisieren</button>
      </div>

      <div id="shop-sub-content">${renderSubContent()}</div>
    `;
    bindEvents(root);
  }

  function renderSubContent() {
    if (state.subtab === 'inventory') return renderInventory();
    if (state.subtab === 'orders') return renderOrders();
    if (state.subtab === 'settings') return renderSettings();
    return renderProducts();
  }

  function renderProducts() {
    const editing = state.editingProductId
      ? state.products.find((p) => p.id === state.editingProductId) || null
      : null;
    const catOpts = state.categories
      .map(
        (c) => `<option value="${esc(c.slug)}"${editing && editing.category_slug === c.slug ? ' selected' : ''}>${esc(c.name)}</option>`
      )
      .join('');

    const formHtml = `
      <div class="card card-accent-gold" style="margin-bottom:14px;" data-no-collapse="1">
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <h3>${editing ? 'Produkt bearbeiten: ' + esc(editing.name) : '+ Neues Produkt anlegen'}</h3>
          ${editing ? '<button type="button" class="btn btn-ghost btn-sm" id="shop-cancel-edit">Abbrechen</button>' : ''}
        </div>
        <form id="shop-product-form" class="admin-form-grid" style="margin-top:10px;">
          <div><label class="small muted">Name *</label><input id="sp-name" required value="${esc(editing?.name || '')}" style="width:100%;margin-top:4px;padding:8px 10px;border-radius:8px;border:1px solid var(--border-strong);background:var(--bg);color:var(--text);" /></div>
          <div><label class="small muted">Untertitel</label><input id="sp-subtitle" value="${esc(editing?.subtitle || '')}" style="width:100%;margin-top:4px;padding:8px 10px;border-radius:8px;border:1px solid var(--border-strong);background:var(--bg);color:var(--text);" /></div>
          <div><label class="small muted">Kategorie</label><select id="sp-cat" style="width:100%;margin-top:4px;padding:8px 10px;border-radius:8px;border:1px solid var(--border-strong);background:var(--bg);color:var(--text);">${catOpts}</select></div>
          <div><label class="small muted">SKU-Kürzel (z.B. RG)</label><input id="sp-code" value="${esc(editing?.code || '')}" style="width:100%;margin-top:4px;padding:8px 10px;border-radius:8px;border:1px solid var(--border-strong);background:var(--bg);color:var(--text);" /></div>
          <div><label class="small muted">Verkaufspreis (€) *</label><input id="sp-price" type="number" step="0.01" min="0" required value="${editing ? (editing.price_cents / 100).toFixed(2) : '49.00'}" style="width:100%;margin-top:4px;padding:8px 10px;border-radius:8px;border:1px solid var(--border-strong);background:var(--bg);color:var(--text);" /></div>
          <div><label class="small muted">Status</label><select id="sp-status" style="width:100%;margin-top:4px;padding:8px 10px;border-radius:8px;border:1px solid var(--border-strong);background:var(--bg);color:var(--text);">
            <option value="published"${!editing || editing.status === 'published' ? ' selected' : ''}>Veröffentlicht</option>
            <option value="draft"${editing?.status === 'draft' ? ' selected' : ''}>Entwurf</option>
            <option value="archived"${editing?.status === 'archived' ? ' selected' : ''}>Archiviert</option>
          </select></div>
          <div><label class="small muted">Badge (z.B. Neu, Bestseller)</label><input id="sp-badge" value="${esc(editing?.badge || '')}" style="width:100%;margin-top:4px;padding:8px 10px;border-radius:8px;border:1px solid var(--border-strong);background:var(--bg);color:var(--text);" /></div>
          <div><label class="small muted">Badge-Farbe</label><select id="sp-badge-type" style="width:100%;margin-top:4px;padding:8px 10px;border-radius:8px;border:1px solid var(--border-strong);background:var(--bg);color:var(--text);">
            <option value="red"${!editing || editing.badge_type === 'red' ? ' selected' : ''}>Rot</option>
            <option value="gold"${editing?.badge_type === 'gold' ? ' selected' : ''}>Gold</option>
          </select></div>
          <div style="grid-column:1/-1;"><label class="small muted">Beschreibung</label><textarea id="sp-desc" rows="2" style="width:100%;margin-top:4px;padding:8px 10px;border-radius:8px;border:1px solid var(--border-strong);background:var(--bg);color:var(--text);">${esc(editing?.description || '')}</textarea></div>
          ${!state.ruSupported ? `
          <div style="grid-column:1/-1;padding-top:10px;border-top:1px solid var(--border);">
            <strong class="small" style="color:var(--gold,#c9a24b);">${esc(at('shop.ru_section', 'Russische Fassung (optional)'))}</strong>
            <p class="small muted" style="margin:4px 0 0;">${esc(at('shop.ru_unavailable', 'Russische Texte sind in dieser Datenbank noch nicht verfügbar. Die deutsche Pflege funktioniert weiter.'))}</p>
          </div>` : `
          <div style="grid-column:1/-1;padding-top:10px;border-top:1px solid var(--border);">
            <strong class="small" style="color:var(--gold,#c9a24b);">${esc(at('shop.ru_section', 'Russische Fassung (optional)'))}</strong>
            <p class="small muted" style="margin:4px 0 0;">${esc(at('shop.ru_hint', 'Leer = im Shop erscheint der deutsche Text.'))}</p>
          </div>
          <div><label class="small muted" for="sp-name-ru">${esc(at('shop.ru_name', 'Name (RU)'))}</label><input id="sp-name-ru" maxlength="160" value="${esc(editing?.name_ru || '')}" style="width:100%;margin-top:4px;padding:8px 10px;border-radius:8px;border:1px solid var(--border-strong);background:var(--bg);color:var(--text);" /></div>
          <div><label class="small muted" for="sp-subtitle-ru">${esc(at('shop.ru_subtitle', 'Untertitel (RU)'))}</label><input id="sp-subtitle-ru" maxlength="200" value="${esc(editing?.subtitle_ru || '')}" style="width:100%;margin-top:4px;padding:8px 10px;border-radius:8px;border:1px solid var(--border-strong);background:var(--bg);color:var(--text);" /></div>
          <div><label class="small muted" for="sp-badge-ru">${esc(at('shop.ru_badge', 'Badge (RU)'))}</label><input id="sp-badge-ru" maxlength="40" value="${esc(editing?.badge_ru || '')}" style="width:100%;margin-top:4px;padding:8px 10px;border-radius:8px;border:1px solid var(--border-strong);background:var(--bg);color:var(--text);" /></div>
          <div style="grid-column:1/-1;"><label class="small muted" for="sp-desc-ru">${esc(at('shop.ru_desc', 'Beschreibung (RU)'))}</label><textarea id="sp-desc-ru" rows="2" maxlength="2000" style="width:100%;margin-top:4px;padding:8px 10px;border-radius:8px;border:1px solid var(--border-strong);background:var(--bg);color:var(--text);">${esc(editing?.description_ru || '')}</textarea></div>`}
          <div><label class="small muted">Bild-URL</label><input id="sp-image" value="${esc(editing?.image_url || '')}" placeholder="assets/images/..." style="width:100%;margin-top:4px;padding:8px 10px;border-radius:8px;border:1px solid var(--border-strong);background:var(--bg);color:var(--text);" /></div>
          <div><label class="small muted">oder Bild hochladen</label><input id="sp-upload" type="file" accept="image/*" style="width:100%;margin-top:4px;" /></div>
          ${!editing ? `
            <div><label class="small muted">Start-Größen (Komma-getrennt)</label><input id="sp-sizes" value="S, M, L, XL" style="width:100%;margin-top:4px;padding:8px 10px;border-radius:8px;border:1px solid var(--border-strong);background:var(--bg);color:var(--text);" /></div>
            <div><label class="small muted">Start-Bestand je Größe</label><input id="sp-stock" type="number" min="0" value="5" style="width:100%;margin-top:4px;padding:8px 10px;border-radius:8px;border:1px solid var(--border-strong);background:var(--bg);color:var(--text);" /></div>
          ` : ''}

          <div style="grid-column:1/-1;padding-top:10px;border-top:1px solid var(--border);">
            <strong class="small" style="color:var(--gold,#c9a24b);">Einkauf &amp; Marge (intern, BorzSport-Kalkulator)</strong>
          </div>
          <div><label class="small muted">Lieferant / Quelle</label><input id="sp-supplier" value="${esc(editing?.supplier_name || '')}" placeholder="z.B. Alibaba" style="width:100%;margin-top:4px;padding:8px 10px;border-radius:8px;border:1px solid var(--border-strong);background:var(--bg);color:var(--text);" /></div>
          <div><label class="small muted">Quellen-URL</label><input id="sp-source-url" value="${esc(editing?.source_url || '')}" placeholder="https://..." style="width:100%;margin-top:4px;padding:8px 10px;border-radius:8px;border:1px solid var(--border-strong);background:var(--bg);color:var(--text);" /></div>
          <div><label class="small muted">EK (USD)</label><input id="sp-cost-usd" type="number" step="0.01" min="0" value="${editing?.cost_usd ?? 0}" style="width:100%;margin-top:4px;padding:8px 10px;border-radius:8px;border:1px solid var(--border-strong);background:var(--bg);color:var(--text);" /></div>
          <div><label class="small muted">Musterkosten (USD)</label><input id="sp-sample-usd" type="number" step="0.01" min="0" value="${editing?.sample_cost_usd ?? 0}" style="width:100%;margin-top:4px;padding:8px 10px;border-radius:8px;border:1px solid var(--border-strong);background:var(--bg);color:var(--text);" /></div>
          <div><label class="small muted">Marge (%)</label><input id="sp-margin" type="number" step="1" min="0" value="${editing?.margin_percent ?? 150}" style="width:100%;margin-top:4px;padding:8px 10px;border-radius:8px;border:1px solid var(--border-strong);background:var(--bg);color:var(--text);" /></div>
          <div><label class="small muted">Kurs USD → EUR</label><input id="sp-rate" type="number" step="0.0001" min="0.01" value="${editing?.usd_to_eur ?? 0.92}" style="width:100%;margin-top:4px;padding:8px 10px;border-radius:8px;border:1px solid var(--border-strong);background:var(--bg);color:var(--text);" /></div>
          <div><label class="small muted">Rundungsregel</label><select id="sp-rounding" style="width:100%;margin-top:4px;padding:8px 10px;border-radius:8px;border:1px solid var(--border-strong);background:var(--bg);color:var(--text);">
            <option value="up_to_5_x.99"${!editing || editing.rounding_rule === 'up_to_5_x.99' ? ' selected' : ''}>Auf 5€ − 0,01 (x4.99 / x9.99)</option>
            <option value="x.90"${editing?.rounding_rule === 'x.90' ? ' selected' : ''}>x.90</option>
            <option value="none"${editing?.rounding_rule === 'none' ? ' selected' : ''}>Exakt</option>
          </select></div>
          <div style="display:flex;align-items:end;gap:8px;">
            <span class="small muted">Zielpreis: <strong id="sp-calc-preview">–</strong></span>
            <button type="button" class="btn btn-ghost btn-sm" id="sp-apply-calc">Übernehmen</button>
          </div>
          <div style="grid-column:1/-1;"><button type="submit" class="btn btn-red">${editing ? 'Änderungen speichern' : 'Produkt anlegen'}</button></div>
        </form>
      </div>
    `;

    const listHtml = state.products
      .map((p) => `
      <div class="shop-admin-row" style="display:grid;grid-template-columns:56px minmax(0,1fr);gap:10px;align-items:start;padding:10px;border:1px solid var(--border);border-radius:10px;background:var(--bg);margin-bottom:8px;overflow:hidden;">
        <img class="shop-admin-thumb" src="${esc(p.image_url || 'assets/images/product-rashguard.jpg')}" alt="" width="56" height="56" style="width:56px;height:56px;min-width:56px;max-width:56px;object-fit:cover;border-radius:8px;display:block;" />
        <div style="min-width:0;">
          <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;"><strong>${esc(p.name)}</strong> <span class="pill ${p.status === 'published' ? 'pill-gold' : ''}">${esc(p.status)}</span></div>
          <div class="small muted">${esc(p.category_slug)} · ${fmt(p.price_cents)} · Frei: <strong>${p.total_available}</strong> (Lager ${p.total_stock}, Res. ${p.total_reserved}) · Aufrufe: ${p.view_count || 0}</div>
          ${p.cost_usd > 0 ? `<div class="small muted">EK: $${Number(p.cost_usd).toFixed(2)} · Marge: ${Number(p.margin_percent)}% · Zielpreis: ${fmt(p.calculated_price_cents)}</div>` : ''}
          <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px;">
            <button type="button" class="btn btn-ghost btn-sm" data-shop-edit="${esc(p.id)}">Bearbeiten</button>
            <button type="button" class="btn btn-ghost btn-sm" data-shop-del="${esc(p.id)}">Löschen</button>
          </div>
        </div>
      </div>`)
      .join('');

    return formHtml + (listHtml || '<p class="muted small">Noch keine Produkte vorhanden.</p>');
  }

  function renderInventory() {
    if (!state.products.length) return '<p class="muted small">Keine Produkte vorhanden.</p>';
    return state.products
      .map((p) => {
        const rows = (p.variants || [])
          .map((v) => {
            const avail = Math.max(0, (v.stock_qty || 0) - (v.reserved_qty || 0));
            return `
            <div class="shop-var-grid" data-var-row="${esc(v.id)}">
              <input type="text" data-vf="size_label" value="${esc(v.size_label)}" title="Größe" />
              <input type="text" data-vf="sku" value="${esc(v.sku || '')}" placeholder="SKU" title="SKU" />
              <input type="number" min="0" data-vf="stock_qty" value="${v.stock_qty ?? 0}" title="Lagerbestand" />
              <div class="small muted">Res: ${v.reserved_qty ?? 0} · <strong>Frei: ${avail}</strong></div>
              <div style="display:flex;gap:4px;">
                <button type="button" class="btn btn-ghost btn-sm" data-var-save="${esc(v.id)}">Speichern</button>
                <button type="button" class="btn btn-ghost btn-sm" data-var-del="${esc(v.id)}">×</button>
              </div>
            </div>`;
          })
          .join('');
        return `
        <div class="card" style="margin-bottom:10px;" data-no-collapse="1">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <strong>${esc(p.name)}</strong>
            <span class="small muted">${fmt(p.price_cents)} · Frei: ${p.total_available}</span>
          </div>
          ${rows}
          <div class="shop-var-grid" style="margin-top:10px;padding-top:8px;border-top:1px dashed var(--border);">
            <input type="text" id="new-var-size-${esc(p.id)}" placeholder="Neue Größe" />
            <input type="text" id="new-var-sku-${esc(p.id)}" placeholder="SKU" />
            <input type="number" min="0" id="new-var-stock-${esc(p.id)}" value="5" placeholder="Stück" />
            <span class="small muted">Neu hinzufügen</span>
            <button type="button" class="btn btn-red btn-sm" data-var-add="${esc(p.id)}">+ Größe</button>
          </div>
        </div>`;
      })
      .join('');
  }

  function renderOrders() {
    if (!state.orders.length) return '<p class="muted small">Noch keine Bestellungen oder Anfragen.</p>';
    const statusLabels = {
      inquiry: 'Anfrage',
      draft: 'Entwurf',
      confirmed: 'Bestätigt',
      ready: 'Abholbereit',
      fulfilled: 'Erledigt',
      cancelled: 'Storniert',
    };
    return state.orders
      .map((o) => {
        const itemsTxt = (o.items || [])
          .map((i) => `${i.quantity}× ${esc(i.product_name)} (${esc(i.size_label)})`)
          .join(', ');
        return `
        <div class="card" style="margin-bottom:10px;" data-no-collapse="1">
          <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:8px;align-items:center;">
            <div>
              <strong>${esc(o.order_number)}</strong> · ${esc(o.customer_name)}
              <div class="small muted">${esc(o.customer_phone || '')} ${o.fulfillment_method !== 'pickup' ? '· Versand: ' + esc(o.shipping_address) : '· Abholung im Club'}</div>
              <div class="small" style="margin-top:4px;">${itemsTxt}</div>
              <div class="small muted">Gesamt: <strong>${fmt(o.total_cents)}</strong> ${o.discount_cents > 0 ? `(Rabatt ${esc(o.discount_code)}: -${fmt(o.discount_cents)})` : ''}</div>
            </div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
              <select data-ord-status="${esc(o.id)}" style="padding:6px 8px;border-radius:6px;border:1px solid var(--border);background:var(--bg);color:var(--text);">
                ${Object.entries(statusLabels)
                  .map(([k, lbl]) => `<option value="${k}"${o.status === k ? ' selected' : ''}>${lbl}</option>`)
                  .join('')}
              </select>
              <select data-ord-pay="${esc(o.id)}" style="padding:6px 8px;border-radius:6px;border:1px solid var(--border);background:var(--bg);color:var(--text);">
                <option value="unpaid"${o.payment_status === 'unpaid' ? ' selected' : ''}>Offen</option>
                <option value="paid"${o.payment_status === 'paid' ? ' selected' : ''}>Bezahlt</option>
                <option value="refunded"${o.payment_status === 'refunded' ? ' selected' : ''}>Erstattet</option>
              </select>
              <a class="btn btn-ghost btn-sm" href="${esc(o.whatsapp_url)}" target="_blank" rel="noopener">WhatsApp</a>
            </div>
          </div>
        </div>`;
      })
      .join('');
  }

  function renderSettings() {
    const couponsHtml = state.coupons
      .map(
        (c) => `
      <div class="shop-admin-row" style="grid-template-columns:1fr auto;">
        <div>
          <strong>${esc(c.code)}</strong> · ${c.discount_type === 'fixed' ? fmt(c.discount_value) : c.discount_value + '%'}
          <span class="small muted">· Genutzt: ${c.used_count}${c.max_uses ? '/' + c.max_uses : ''} · ${c.is_active ? 'Aktiv' : 'Inaktiv'}</span>
        </div>
        <div style="display:flex;gap:6px;">
          <button type="button" class="btn btn-ghost btn-sm" data-cp-toggle="${esc(c.id)}" data-cp-active="${c.is_active ? '0' : '1'}">${c.is_active ? 'Pausieren' : 'Aktivieren'}</button>
          <button type="button" class="btn btn-ghost btn-sm" data-cp-del="${esc(c.id)}">Löschen</button>
        </div>
      </div>`
      )
      .join('');

    const catsHtml = state.categories
      .map(
        (c) => `
      <div data-cat-row="${esc(c.id)}" style="display:grid;gap:6px;padding:8px 0;border-top:1px solid var(--border);">
        <label class="small muted" for="cat-de-${esc(c.id)}">${esc(at('shop.cat_name', 'Kategoriename *'))}</label>
        <input id="cat-de-${esc(c.id)}" data-cat-name maxlength="120" value="${esc(c.name)}" style="width:100%;padding:8px 10px;border-radius:8px;border:1px solid var(--border-strong);background:var(--bg);color:var(--text);" />
        ${state.ruSupported ? `<label class="small muted" for="cat-ru-${esc(c.id)}">${esc(at('shop.ru_name', 'Name (RU)'))}</label>
        <input id="cat-ru-${esc(c.id)}" data-cat-ru maxlength="120" value="${esc(c.name_ru || '')}" placeholder="${esc(at('shop.ru_hint', 'Leer = im Shop erscheint der deutsche Text.'))}" style="width:100%;padding:8px 10px;border-radius:8px;border:1px solid var(--border-strong);background:var(--bg);color:var(--text);" />` : ''}
        <div><button type="button" class="btn btn-ghost btn-sm" data-cat-save="${esc(c.id)}">${esc(at('shop.cat_save', 'Speichern'))}</button></div>
      </div>`)
      .join('');

    return `
      <div class="card" style="margin-bottom:12px;" data-no-collapse="1">
        <h3>Neuen Rabattcode anlegen</h3>
        <form id="shop-coupon-form" class="admin-form-grid" style="margin-top:8px;">
          <input id="cp-code" placeholder="Code z.B. TBT10" required style="padding:8px 10px;border-radius:8px;border:1px solid var(--border-strong);background:var(--bg);color:var(--text);" />
          <select id="cp-type" style="padding:8px 10px;border-radius:8px;border:1px solid var(--border-strong);background:var(--bg);color:var(--text);">
            <option value="percent">Prozent (%)</option>
            <option value="fixed">Festbetrag (€ in Cent)</option>
          </select>
          <input id="cp-value" type="number" min="1" value="10" required style="padding:8px 10px;border-radius:8px;border:1px solid var(--border-strong);background:var(--bg);color:var(--text);" />
          <button type="submit" class="btn btn-red">Code speichern</button>
        </form>
        <div style="margin-top:12px;">${couponsHtml || '<p class="muted small">Noch keine Rabattcodes.</p>'}</div>
      </div>
      <div class="card" data-no-collapse="1">
        <h3>Produktkategorien</h3>
        <form id="shop-cat-form" class="admin-form-grid" style="margin-top:8px;">
          <div><label class="small muted" for="cat-name">${esc(at('shop.cat_name', 'Kategoriename *'))}</label>
            <input id="cat-name" required placeholder="z.B. Hoodies, Shorts, Kids" style="width:100%;margin-top:4px;padding:8px 10px;border-radius:8px;border:1px solid var(--border-strong);background:var(--bg);color:var(--text);" /></div>
          ${state.ruSupported ? `<div><label class="small muted" for="cat-name-ru">${esc(at('shop.ru_name', 'Name (RU)'))}</label>
            <input id="cat-name-ru" maxlength="120" placeholder="${esc(at('shop.ru_hint', 'Leer = im Shop erscheint der deutsche Text.'))}" style="width:100%;margin-top:4px;padding:8px 10px;border-radius:8px;border:1px solid var(--border-strong);background:var(--bg);color:var(--text);" /></div>`
            : `<p class="small muted" style="grid-column:1/-1;margin:0;">${esc(at('shop.ru_unavailable', 'Russische Texte sind in dieser Datenbank noch nicht verfügbar. Die deutsche Pflege funktioniert weiter.'))}</p>`}
          <div style="grid-column:1/-1;"><button type="submit" class="btn btn-red">+ Kategorie</button></div>
        </form>
        <div style="margin-top:12px;">${catsHtml || '<p class="muted small">Noch keine Kategorien.</p>'}</div>
      </div>
    `;
  }

  function updateCalcPreview() {
    const el = document.getElementById('sp-calc-preview');
    if (!el) return;
    const cents = calcTargetEur(
      document.getElementById('sp-cost-usd')?.value,
      document.getElementById('sp-margin')?.value,
      document.getElementById('sp-rate')?.value,
      document.getElementById('sp-rounding')?.value
    );
    el.textContent = cents > 0 ? fmt(cents) : '–';
  }

  function bindEvents(root) {
    root.querySelectorAll('[data-shop-sub]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.subtab = btn.getAttribute('data-shop-sub');
        render();
      });
    });
    root.querySelector('#shop-reload-btn')?.addEventListener('click', loadOverview);
    root.querySelector('#shop-cancel-edit')?.addEventListener('click', () => {
      state.editingProductId = null;
      render();
    });

    ['sp-cost-usd', 'sp-margin', 'sp-rate', 'sp-rounding'].forEach((id) => {
      document.getElementById(id)?.addEventListener('input', updateCalcPreview);
      document.getElementById(id)?.addEventListener('change', updateCalcPreview);
    });
    updateCalcPreview();

    document.getElementById('sp-apply-calc')?.addEventListener('click', () => {
      const cents = calcTargetEur(
        document.getElementById('sp-cost-usd')?.value,
        document.getElementById('sp-margin')?.value,
        document.getElementById('sp-rate')?.value,
        document.getElementById('sp-rounding')?.value
      );
      if (cents > 0) {
        const priceEl = document.getElementById('sp-price');
        if (priceEl) priceEl.value = (cents / 100).toFixed(2);
      }
    });

    document.getElementById('sp-upload')?.addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const fd = new FormData();
      fd.append('file', file);
      try {
        const res = await window.TBTAuth.apiFetch('/api/admin/shop/upload', { method: 'POST', body: fd });
        const d = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(d.error || 'Upload fehlgeschlagen');
        const imgInp = document.getElementById('sp-image');
        if (imgInp) imgInp.value = d.url;
        setStatus('Bild hochgeladen.');
      } catch (err) {
        setStatus(err.message, false);
      }
    });

    document.getElementById('shop-product-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const payload = {
        name: document.getElementById('sp-name').value,
        subtitle: document.getElementById('sp-subtitle').value,
        category_slug: document.getElementById('sp-cat').value,
        code: document.getElementById('sp-code').value,
        price_cents: Math.round((parseFloat(document.getElementById('sp-price').value) || 0) * 100),
        status: document.getElementById('sp-status').value,
        badge: document.getElementById('sp-badge').value,
        badge_type: document.getElementById('sp-badge-type').value,
        description: document.getElementById('sp-desc').value,
        image_url: document.getElementById('sp-image').value,
        supplier_name: document.getElementById('sp-supplier').value,
        source_url: document.getElementById('sp-source-url').value,
        cost_usd: parseFloat(document.getElementById('sp-cost-usd').value) || 0,
        sample_cost_usd: parseFloat(document.getElementById('sp-sample-usd').value) || 0,
        margin_percent: parseFloat(document.getElementById('sp-margin').value) || 0,
        usd_to_eur: parseFloat(document.getElementById('sp-rate').value) || 0.92,
        rounding_rule: document.getElementById('sp-rounding').value,
      };
      if (state.ruSupported) {
        payload.name_ru = document.getElementById('sp-name-ru').value;
        payload.subtitle_ru = document.getElementById('sp-subtitle-ru').value;
        payload.badge_ru = document.getElementById('sp-badge-ru').value;
        payload.description_ru = document.getElementById('sp-desc-ru').value;
      }
      try {
        if (state.editingProductId) {
          await api(`/api/admin/shop/products/${encodeURIComponent(state.editingProductId)}`, {
            method: 'PATCH',
            body: JSON.stringify(payload),
          });
          setStatus('Produkt aktualisiert.');
          state.editingProductId = null;
        } else {
          payload.initial_sizes = document.getElementById('sp-sizes')?.value || '';
          payload.initial_stock = parseInt(document.getElementById('sp-stock')?.value || '0', 10) || 0;
          await api('/api/admin/shop/products', { method: 'POST', body: JSON.stringify(payload) });
          setStatus('Neues Produkt angelegt.');
        }
        await loadOverview();
      } catch (err) {
        setStatus(err.message, false);
      }
    });

    root.querySelectorAll('[data-shop-edit]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.editingProductId = btn.getAttribute('data-shop-edit');
        state.subtab = 'products';
        render();
      });
    });

    root.querySelectorAll('[data-shop-del]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        if (!confirm('Produkt wirklich löschen?')) return;
        try {
          await api(`/api/admin/shop/products/${encodeURIComponent(btn.getAttribute('data-shop-del'))}`, { method: 'DELETE' });
          setStatus('Produkt gelöscht.');
          await loadOverview();
        } catch (err) {
          setStatus(err.message, false);
        }
      });
    });

    root.querySelectorAll('[data-var-save]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const vid = btn.getAttribute('data-var-save');
        const row = root.querySelector(`[data-var-row="${vid}"]`);
        if (!row) return;
        const payload = {
          size_label: row.querySelector('[data-vf="size_label"]').value,
          sku: row.querySelector('[data-vf="sku"]').value,
          stock_qty: parseInt(row.querySelector('[data-vf="stock_qty"]').value || '0', 10) || 0,
        };
        try {
          await api(`/api/admin/shop/variants/${encodeURIComponent(vid)}`, {
            method: 'PATCH',
            body: JSON.stringify(payload),
          });
          setStatus('Bestand & Variante gespeichert.');
          await loadOverview();
        } catch (err) {
          setStatus(err.message, false);
        }
      });
    });

    root.querySelectorAll('[data-var-del]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        if (!confirm('Variante löschen?')) return;
        try {
          await api(`/api/admin/shop/variants/${encodeURIComponent(btn.getAttribute('data-var-del'))}`, { method: 'DELETE' });
          setStatus('Variante entfernt.');
          await loadOverview();
        } catch (err) {
          setStatus(err.message, false);
        }
      });
    });

    root.querySelectorAll('[data-var-add]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const pid = btn.getAttribute('data-var-add');
        const size = document.getElementById(`new-var-size-${pid}`)?.value?.trim();
        const sku = document.getElementById(`new-var-sku-${pid}`)?.value?.trim() || '';
        const stock = parseInt(document.getElementById(`new-var-stock-${pid}`)?.value || '0', 10) || 0;
        if (!size) return setStatus('Bitte eine Größe angeben.', false);
        try {
          await api(`/api/admin/shop/products/${encodeURIComponent(pid)}/variants`, {
            method: 'POST',
            body: JSON.stringify({ size_label: size, sku, stock_qty: stock }),
          });
          setStatus('Größe hinzugefügt.');
          await loadOverview();
        } catch (err) {
          setStatus(err.message, false);
        }
      });
    });

    root.querySelectorAll('[data-ord-status]').forEach((sel) => {
      sel.addEventListener('change', async () => {
        try {
          await api(`/api/admin/shop/orders/${encodeURIComponent(sel.getAttribute('data-ord-status'))}`, {
            method: 'PATCH',
            body: JSON.stringify({ status: sel.value }),
          });
          setStatus('Bestellstatus & Bestand aktualisiert.');
          await loadOverview();
        } catch (err) {
          setStatus(err.message, false);
        }
      });
    });

    root.querySelectorAll('[data-ord-pay]').forEach((sel) => {
      sel.addEventListener('change', async () => {
        try {
          await api(`/api/admin/shop/orders/${encodeURIComponent(sel.getAttribute('data-ord-pay'))}`, {
            method: 'PATCH',
            body: JSON.stringify({ payment_status: sel.value }),
          });
          setStatus('Zahlungsstatus gespeichert.');
          await loadOverview();
        } catch (err) {
          setStatus(err.message, false);
        }
      });
    });

    document.getElementById('shop-coupon-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        await api('/api/admin/shop/coupons', {
          method: 'POST',
          body: JSON.stringify({
            code: document.getElementById('cp-code').value,
            discount_type: document.getElementById('cp-type').value,
            discount_value: parseInt(document.getElementById('cp-value').value || '10', 10) || 10,
          }),
        });
        setStatus('Rabattcode gespeichert.');
        await loadOverview();
      } catch (err) {
        setStatus(err.message, false);
      }
    });

    root.querySelectorAll('[data-cp-toggle]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        try {
          await api(`/api/admin/shop/coupons/${encodeURIComponent(btn.getAttribute('data-cp-toggle'))}`, {
            method: 'PATCH',
            body: JSON.stringify({ is_active: btn.getAttribute('data-cp-active') === '1' }),
          });
          await loadOverview();
        } catch (err) {
          setStatus(err.message, false);
        }
      });
    });

    root.querySelectorAll('[data-cp-del]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        try {
          await api(`/api/admin/shop/coupons/${encodeURIComponent(btn.getAttribute('data-cp-del'))}`, { method: 'DELETE' });
          await loadOverview();
        } catch (err) {
          setStatus(err.message, false);
        }
      });
    });

    root.querySelectorAll('[data-cat-save]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const row = btn.closest('[data-cat-row]');
        if (!row) return;
        const id = btn.getAttribute('data-cat-save');
        try {
          await api(`/api/admin/shop/categories/${encodeURIComponent(id)}`, {
            method: 'PATCH',
            body: JSON.stringify(
              state.ruSupported
                ? { name: row.querySelector('[data-cat-name]').value, name_ru: row.querySelector('[data-cat-ru]').value }
                : { name: row.querySelector('[data-cat-name]').value }
            ),
          });
          setStatus(at('shop.cat_saved', 'Kategorie gespeichert.'));
          await loadOverview();
        } catch (err) {
          setStatus(err.message, false);
        }
      });
    });

    document.getElementById('shop-cat-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        await api('/api/admin/shop/categories', {
          method: 'POST',
          body: JSON.stringify(
            state.ruSupported
              ? { name: document.getElementById('cat-name').value, name_ru: document.getElementById('cat-name-ru').value }
              : { name: document.getElementById('cat-name').value }
          ),
        });
        setStatus(at('shop.cat_created', 'Kategorie angelegt.'));
        await loadOverview();
      } catch (err) {
        setStatus(err.message, false);
      }
    });
  }

  window.TBTShopAdmin = { loadOverview };

  document.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-tab="shop"]');
    if (btn && !state.loaded) loadOverview();
  });
})();
