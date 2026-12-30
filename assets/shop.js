const CART_KEY = 'tbtFightCart_v2';
let WHATSAPP_NUMBER = '436765712825';

let PRODUCTS = [];
let CATEGORIES = [
  { slug: 'gear', name: 'Fight Gear' },
  { slug: 'apparel', name: 'Team Wear' },
  { slug: 'accessories', name: 'Zubehör' },
];
let SHIPPING_OPTIONS = [
  { id: 'pickup', label: 'Abholung im Club (Hasnerstraße 76, 1160 Wien)', priceCents: 0 },
  { id: 'shipping_standard', label: 'Standard-Versand (AT)', priceCents: 1000 },
  { id: 'shipping_express', label: 'Express-Versand (AT)', priceCents: 1000 },
];

let activeFilter = 'all';
let cart = [];
let appliedCoupon = null; // { code, discountCents }
let selectedFulfillment = 'pickup';
let lastOrder = null;
let shopLoaded = false;
let shopLoadError = false;
// productId -> variantId, so a language switch keeps the chosen size
const selectedVariants = new Map();

try {
  cart = JSON.parse(localStorage.getItem(CART_KEY) || '[]');
  if (!Array.isArray(cart)) cart = [];
} catch {
  cart = [];
}

const fmt = (cents) =>
  new Intl.NumberFormat('de-AT', { style: 'currency', currency: 'EUR' }).format((Number(cents) || 0) / 100);

const esc = (s) =>
  String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

function saveCart() {
  localStorage.setItem(CART_KEY, JSON.stringify(cart));
  renderCart();
}

function showToast(text) {
  const el = document.querySelector('[data-toast]');
  if (!el) return;
  el.textContent = text;
  el.classList.add('show');
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => el.classList.remove('show'), 2500);
}

function tr(key, vars) {
  return window.TBTI18n ? window.TBTI18n.t(key, vars) : key;
}

function findProduct(idOrSlug) {
  return PRODUCTS.find((p) => p.id === idOrSlug || p.dbId === idOrSlug || p.slug === idOrSlug) || null;
}

function findVariant(product, sizeOrVariantId) {
  if (!product || !Array.isArray(product.variants)) return null;
  return (
    product.variants.find((v) => v.id === sizeOrVariantId || v.size === sizeOrVariantId) ||
    product.variants[0] ||
    null
  );
}

function variantStockLabel(v) {
  if (!v) return '';
  if (!v.inStock) return ` (${tr('shop.stockOut')})`;
  if (!v.manageInventory || v.available === null) return '';
  if (v.available <= 3) return ` (${tr('shop.stockLow', { n: v.available })})`;
  return ` (${tr('shop.stock', { n: v.available })})`;
}

function renderFilterBar() {
  const bar = document.querySelector('.filter-bar');
  if (!bar) return;
  const btns = [{ slug: 'all', name: tr('shop.all') || 'Alle' }, ...CATEGORIES];
  bar.innerHTML = btns
    .map(
      (c) => `<button class="filter-btn${activeFilter === c.slug ? ' active' : ''}" type="button" data-filter="${esc(c.slug)}">${esc(c.name)}</button>`
    )
    .join('');
}

function renderProducts() {
  const root = document.querySelector('[data-products]');
  if (!root) return;

  if (!shopLoaded) {
    root.innerHTML = `<p class="muted small" style="grid-column:1/-1;">Lade Team-Shop...</p>`;
    return;
  }
  if (shopLoadError) {
    const msg = (window.TBTI18n && typeof window.TBTI18n.t === 'function')
      ? window.TBTI18n.t('shop.loadError')
      : 'Der Shop konnte gerade nicht geladen werden. Bitte versuche es später erneut.';
    root.innerHTML = `<p class="muted small" style="grid-column:1/-1;">${esc(msg)}</p>`;
    return;
  }

  const list =
    activeFilter === 'all' ? PRODUCTS : PRODUCTS.filter((p) => p.category === activeFilter);

  if (!list.length) {
    root.innerHTML = `<p class="muted small" style="grid-column:1/-1;">In dieser Kategorie gibt es aktuell keine Produkte.</p>`;
    return;
  }

  root.innerHTML = list
    .map((p) => {
      const variants = Array.isArray(p.variants) ? p.variants : [];
      const remembered = selectedVariants.get(p.id);
      const rememberedVar = remembered
        ? variants.find((v) => v.id === remembered && v.inStock)
        : null;
      const firstInStock = rememberedVar || variants.find((v) => v.inStock) || variants[0] || null;
      const initialPrice = firstInStock ? firstInStock.priceCents : p.price;
      const badgeHtml = p.badge
        ? `<span class="shop-badge${p.badgeType === 'gold' ? ' is-gold' : ' is-red'}">${esc(p.badge)}</span>`
        : '';
      const soldOutAll = !p.inStock;
      const imgUrl = p.image || (p.images && p.images[0]) || 'assets/images/product-rashguard.jpg';

      return `
    <article class="product-card${soldOutAll ? ' is-sold-out' : ''}" data-product-card="${esc(p.id)}">
      <div class="product-visual" data-quickview="${esc(p.id)}" role="button" tabindex="0" aria-label="${esc(p.name)} Details ansehen">
        ${badgeHtml}
        ${soldOutAll ? `<span class="shop-badge shop-badge-out">${esc(tr('shop.stockOut') || 'Ausverkauft')}</span>` : ''}
        <img src="${esc(imgUrl)}" alt="${esc(p.name)}" width="400" height="400" loading="lazy" />
      </div>
      <div>
        <h3>${esc(p.name)}</h3>
        ${p.subtitle ? `<p class="shop-subtitle">${esc(p.subtitle)}</p>` : ''}
        <p class="product-desc">${esc(p.desc)}</p>
      </div>
      <div class="product-price" data-price-for="${esc(p.id)}">${fmt(initialPrice)}</div>
      <div class="product-controls">
        ${
          variants.length
            ? `<select data-size="${esc(p.id)}" aria-label="${esc(tr('shop.sizeAria', { name: p.name }))}" title="${esc((firstInStock ? (firstInStock.size || tr('shop.singleSize')) : '') + variantStockLabel(firstInStock))}">
          ${variants
            .map(
              (v) =>
                `<option value="${esc(v.id)}"${firstInStock && v.id === firstInStock.id ? ' selected' : ''}${!v.inStock ? ' disabled' : ''}>${esc(v.size || tr('shop.singleSize'))}${esc(variantStockLabel(v))}</option>`
            )
            .join('')}
        </select>
        <p class="shop-variant-note" data-variant-note="${esc(p.id)}">${esc(
              (firstInStock ? (firstInStock.size || tr('shop.singleSize')) : '') + variantStockLabel(firstInStock)
            )}</p>`
            : `<p class="muted small shop-no-size" role="status">${esc(tr('shop.noSize'))}</p>`
        }
        <button class="btn btn-red full" type="button" data-add="${esc(p.id)}"${soldOutAll ? ' disabled' : ''}>
          ${soldOutAll ? esc(tr('shop.stockOut') || 'Ausverkauft') : esc(tr('shop.add') || 'In den Warenkorb')}
        </button>
      </div>
    </article>`;
    })
    .join('');
}

function trackView(productIdOrSlug) {
  fetch(`/api/shop/products/${encodeURIComponent(productIdOrSlug)}/view`, {
    method: 'POST',
  }).catch(() => {});
}

function openQuickView(id) {
  const p = findProduct(id);
  if (!p) return;
  trackView(p.slug || p.id);

  let modal = document.getElementById('shop-quickview-modal');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'shop-quickview-modal';
    modal.className = 'shop-qv-backdrop';
    modal.innerHTML = `<div class="shop-qv-dialog" role="dialog" aria-modal="true" aria-labelledby="shop-qv-title"><div id="shop-qv-body"></div></div>`;
    document.body.appendChild(modal);
    modal.addEventListener('click', (e) => {
      if (e.target === modal || e.target.closest('[data-qv-close]')) {
        modal.classList.remove('open');
      }
    });
  }
  const body = modal.querySelector('#shop-qv-body');
  const imgs = Array.isArray(p.images) && p.images.length ? p.images : [p.image];
  const variants = Array.isArray(p.variants) ? p.variants : [];
  const firstInStock = variants.find((v) => v.inStock) || variants[0];

  body.innerHTML = `
    <div class="shop-qv-head">
      <h3 id="shop-qv-title">${esc(p.name)}</h3>
      <button type="button" class="icon-close" data-qv-close aria-label="Schließen">×</button>
    </div>
    <div class="shop-qv-grid">
      <div>
        <img id="shop-qv-main-img" class="shop-qv-img" src="${esc(imgs[0] || '')}" alt="${esc(p.name)}" />
        ${
          imgs.length > 1
            ? `<div class="shop-qv-thumbs">${imgs
                .map(
                  (u, i) =>
                    `<button type="button" class="shop-qv-thumb${i === 0 ? ' is-active' : ''}" data-qv-img="${esc(u)}"><img src="${esc(u)}" alt="" /></button>`
                )
                .join('')}</div>`
            : ''
        }
      </div>
      <div class="shop-qv-info">
        ${p.subtitle ? `<p class="shop-subtitle">${esc(p.subtitle)}</p>` : ''}
        <p class="product-desc">${esc(p.desc)}</p>
        <div class="product-price" id="shop-qv-price">${fmt(firstInStock ? firstInStock.priceCents : p.price)}</div>
        <div class="shop-qv-sizes">
          <div class="small muted" style="margin-bottom:6px;">Größe &amp; Lagerbestand:</div>
          <div class="shop-qv-size-list">
            ${variants
              .map(
                (v) =>
                  `<button type="button" class="shop-size-pill${firstInStock && v.id === firstInStock.id ? ' is-active' : ''}${!v.inStock ? ' is-out' : ''}" data-qv-size="${esc(v.id)}" data-qv-price="${v.priceCents}"${!v.inStock ? ' disabled' : ''}>${esc(v.size)}<span>${!v.inStock ? '0' : v.manageInventory && v.available !== null ? `${v.available}` : '✓'}</span></button>`
              )
              .join('')}
          </div>
        </div>
        <button type="button" class="btn btn-red full" id="shop-qv-add" data-qv-add="${esc(p.id)}" data-selected-variant="${esc(firstInStock ? firstInStock.id : '')}"${!p.inStock ? ' disabled' : ''}>
          ${p.inStock ? esc(tr('shop.add') || 'In den Warenkorb') : esc(tr('shop.stockOut') || 'Ausverkauft')}
        </button>
      </div>
    </div>
  `;
  modal.classList.add('open');

  body.querySelectorAll('[data-qv-img]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const main = body.querySelector('#shop-qv-main-img');
      if (main) main.src = btn.getAttribute('data-qv-img') || '';
      body.querySelectorAll('[data-qv-img]').forEach((b) => b.classList.remove('is-active'));
      btn.classList.add('is-active');
    });
  });

  body.querySelectorAll('[data-qv-size]').forEach((btn) => {
    btn.addEventListener('click', () => {
      body.querySelectorAll('[data-qv-size]').forEach((b) => b.classList.remove('is-active'));
      btn.classList.add('is-active');
      const vid = btn.getAttribute('data-qv-size') || '';
      const priceEl = body.querySelector('#shop-qv-price');
      if (priceEl) priceEl.textContent = fmt(Number(btn.getAttribute('data-qv-price') || p.price));
      const addBtn = body.querySelector('#shop-qv-add');
      if (addBtn) addBtn.setAttribute('data-selected-variant', vid);
    });
  });

  const qvAdd = body.querySelector('#shop-qv-add');
  if (qvAdd) {
    qvAdd.addEventListener('click', () => {
      addToCart(p.id, qvAdd.getAttribute('data-selected-variant') || undefined);
      modal.classList.remove('open');
    });
  }
}

function openCart() {
  document.querySelector('[data-cart]')?.classList.add('open');
  document.querySelector('[data-cart-backdrop]')?.classList.add('open');
}

function closeCart() {
  document.querySelector('[data-cart]')?.classList.remove('open');
  document.querySelector('[data-cart-backdrop]')?.classList.remove('open');
}

function addToCart(id, explicitVariantId) {
  const p = findProduct(id);
  if (!p) return;
  const select = document.querySelector(`select[data-size="${id}"]`);
  const variantId = explicitVariantId || (select ? select.value : '');
  const v = findVariant(p, variantId);
  if (!v || !v.inStock) {
    showToast('Diese Größe ist aktuell ausverkauft.');
    return;
  }

  const key = `${p.id}__${v.id}`;
  const existing = cart.find((row) => row.key === key);
  const maxQty = v.manageInventory && !v.allowBackorder && v.available !== null ? v.available : 99;

  if (existing) {
    if (existing.qty >= maxQty) {
      showToast(`Maximal ${maxQty} Stk. für ${p.name} (${v.size}) auf Lager.`);
      return;
    }
    existing.qty += 1;
  } else {
    cart.push({ key, id: p.id, productId: p.dbId, variantId: v.id, size: v.size, qty: 1 });
  }
  lastOrder = null;
  saveCart();
  showToast(tr('shop.added', { name: p.name, size: v.size }) || `${p.name} (${v.size}) hinzugefügt`);
  openCart();
}

function cartSubtotalCents() {
  let subtotal = 0;
  for (const row of cart) {
    const p = findProduct(row.productId || row.id);
    if (!p) continue;
    const v = findVariant(p, row.variantId || row.size);
    const price = v ? v.priceCents : p.price;
    subtotal += price * row.qty;
  }
  return subtotal;
}

function shippingCents() {
  const opt = SHIPPING_OPTIONS.find((o) => o.id === selectedFulfillment);
  return opt ? opt.priceCents : 0;
}

function ensureCheckoutUI() {
  const foot = document.querySelector('.cart-foot');
  if (!foot || foot.dataset.upgraded === '1') return;
  foot.dataset.upgraded = '1';
  foot.innerHTML = `
    <div id="shop-checkout-box" class="shop-checkout-box">
      <div class="shop-coupon-row">
        <input type="text" id="shop-coupon-input" placeholder="Rabattcode" autocomplete="off" />
        <button type="button" class="btn btn-ghost btn-sm" id="shop-coupon-apply">Einlösen</button>
      </div>
      <div id="shop-coupon-msg" class="small" style="display:none;"></div>
      <label class="small muted" for="shop-fulfillment">Übergabe / Versand</label>
      <select id="shop-fulfillment"></select>
      <input type="text" id="shop-cust-name" placeholder="Dein Name *" autocomplete="name" />
      <input type="tel" id="shop-cust-phone" placeholder="Telefon / WhatsApp" autocomplete="tel" />
      <input type="text" id="shop-cust-address" placeholder="Lieferadresse (Straße, PLZ, Ort) *" style="display:none;" />
      <input type="text" id="shop-cust-notes" placeholder="Notiz (optional)" />
    </div>
    <div class="shop-totals">
      <div class="shop-total-line"><span>Zwischensumme</span><span data-cart-subtotal>€ 0,00</span></div>
      <div class="shop-total-line" id="shop-discount-line" style="display:none;"><span>Rabatt</span><span data-cart-discount>-€ 0,00</span></div>
      <div class="shop-total-line"><span>Versand</span><span data-cart-shipping>€ 0,00</span></div>
      <div class="cart-total">
        <span>Gesamt</span>
        <strong data-cart-total>€ 0,00</strong>
      </div>
    </div>
    <div id="shop-order-status" class="inline-status" style="display:none;"></div>
    <div id="shop-order-success" class="shop-order-success" style="display:none;"></div>
    <button type="button" class="btn btn-red full" id="shop-submit-order">Bestellung reservieren &amp; senden</button>
    <a class="btn btn-ghost full btn-sm" data-whatsapp target="_blank" rel="noopener">Direkt per WhatsApp fragen</a>
    <button class="btn btn-ghost full btn-sm" type="button" data-cart-clear>${esc(tr('shop.cartClear') || 'Warenkorb leeren')}</button>
  `;

  const fulSel = foot.querySelector('#shop-fulfillment');
  if (fulSel) {
    fulSel.innerHTML = SHIPPING_OPTIONS.map(
      (o) => `<option value="${esc(o.id)}">${esc(o.label)}${o.priceCents > 0 ? ` (+${fmt(o.priceCents)})` : ' (Gratis)'}</option>`
    ).join('');
    fulSel.value = selectedFulfillment;
    fulSel.addEventListener('change', () => {
      selectedFulfillment = fulSel.value;
      const addr = foot.querySelector('#shop-cust-address');
      if (addr) addr.style.display = selectedFulfillment === 'pickup' ? 'none' : 'block';
      renderCart();
    });
  }

  const couponBtn = foot.querySelector('#shop-coupon-apply');
  if (couponBtn) {
    couponBtn.addEventListener('click', async () => {
      const inp = foot.querySelector('#shop-coupon-input');
      const msg = foot.querySelector('#shop-coupon-msg');
      const code = (inp?.value || '').trim().toUpperCase();
      if (!code) {
        appliedCoupon = null;
        if (msg) msg.style.display = 'none';
        renderCart();
        return;
      }
      const res = await fetch('/api/shop/coupon/check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code, subtotalCents: cartSubtotalCents() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        appliedCoupon = null;
        if (msg) {
          msg.style.display = 'block';
          msg.style.color = '#e05252';
          msg.textContent = data.error || 'Code ungültig.';
        }
      } else {
        appliedCoupon = { code: data.code, discountCents: Number(data.discountCents) || 0 };
        if (msg) {
          msg.style.display = 'block';
          msg.style.color = '#3cb371';
          msg.textContent = `Code ${data.code} aktiviert (-${fmt(data.discountCents)})`;
        }
      }
      renderCart();
    });
  }

  const submitBtn = foot.querySelector('#shop-submit-order');
  if (submitBtn) {
    submitBtn.addEventListener('click', submitOrder);
  }
}

async function submitOrder() {
  const statusEl = document.getElementById('shop-order-status');
  const successEl = document.getElementById('shop-order-success');
  const submitBtn = document.getElementById('shop-submit-order');
  if (!cart.length) return;

  const customerName = (document.getElementById('shop-cust-name')?.value || '').trim();
  const customerPhone = (document.getElementById('shop-cust-phone')?.value || '').trim();
  const shippingAddress = (document.getElementById('shop-cust-address')?.value || '').trim();
  const notes = (document.getElementById('shop-cust-notes')?.value || '').trim();

  if (!customerName) {
    if (statusEl) {
      statusEl.style.display = 'block';
      statusEl.className = 'inline-status is-error';
      statusEl.textContent = 'Bitte gib deinen Namen an.';
    }
    return;
  }
  if (selectedFulfillment !== 'pickup' && !shippingAddress) {
    if (statusEl) {
      statusEl.style.display = 'block';
      statusEl.className = 'inline-status is-error';
      statusEl.textContent = 'Bitte gib eine Lieferadresse an.';
    }
    return;
  }

  if (submitBtn) {
    submitBtn.disabled = true;
    submitBtn.textContent = 'Speichere Bestellung...';
  }
  if (statusEl) statusEl.style.display = 'none';

  try {
    const res = await fetch('/api/shop/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        customerName,
        customerPhone,
        fulfillmentMethod: selectedFulfillment,
        shippingAddress,
        notes,
        couponCode: appliedCoupon ? appliedCoupon.code : '',
        items: cart.map((r) => ({
          id: r.productId || r.id,
          variantId: r.variantId,
          size: r.size,
          qty: r.qty,
        })),
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      if (statusEl) {
        statusEl.style.display = 'block';
        statusEl.className = 'inline-status is-error';
        statusEl.textContent = data.error || 'Bestellung konnte nicht gespeichert werden.';
      }
      return;
    }

    lastOrder = data.order;
    cart = [];
    appliedCoupon = null;
    saveCart();
    await loadCatalog(); // refresh real stock immediately

    if (successEl && lastOrder) {
      successEl.style.display = 'block';
      successEl.innerHTML = `
        <strong>Bestellung ${esc(lastOrder.orderNumber)} reserviert!</strong>
        <p class="small" style="margin:6px 0 10px;">Gesamt: ${fmt(lastOrder.totalCents)}. Bitte bestätige sie kurz per WhatsApp:</p>
        <a class="btn btn-red full btn-sm" href="${esc(lastOrder.whatsappUrl)}" target="_blank" rel="noopener">Jetzt per WhatsApp bestätigen</a>
      `;
    }
    showToast(`Bestellung ${lastOrder.orderNumber} gespeichert.`);
  } catch {
    if (statusEl) {
      statusEl.style.display = 'block';
      statusEl.className = 'inline-status is-error';
      statusEl.textContent = 'Netzwerkfehler beim Speichern der Bestellung.';
    }
  } finally {
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.textContent = 'Bestellung reservieren & senden';
    }
  }
}

function renderCart() {
  ensureCheckoutUI();
  const countEl = document.querySelector('[data-cart-count]');
  const itemsEl = document.querySelector('[data-cart-items]');
  const subEl = document.querySelector('[data-cart-subtotal]');
  const discLine = document.getElementById('shop-discount-line');
  const discEl = document.querySelector('[data-cart-discount]');
  const shipEl = document.querySelector('[data-cart-shipping]');
  const totalEl = document.querySelector('[data-cart-total]');
  const waEl = document.querySelector('[data-whatsapp]');
  const checkoutBox = document.getElementById('shop-checkout-box');
  const submitBtn = document.getElementById('shop-submit-order');
  const successEl = document.getElementById('shop-order-success');

  const totalCount = cart.reduce((sum, item) => sum + item.qty, 0);
  if (countEl) countEl.textContent = String(totalCount);

  if (!itemsEl || !totalEl || !waEl) return;

  if (!cart.length) {
    itemsEl.innerHTML = `<p class="muted small">${esc(tr('shop.cartEmpty') || 'Dein Warenkorb ist noch leer.')}</p>`;
    if (subEl) subEl.textContent = fmt(0);
    if (discLine) discLine.style.display = 'none';
    if (shipEl) shipEl.textContent = fmt(0);
    totalEl.textContent = fmt(0);
    if (checkoutBox) checkoutBox.style.display = 'none';
    if (submitBtn) submitBtn.style.display = 'none';
    if (successEl && !lastOrder) successEl.style.display = 'none';
    waEl.href = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent('Hallo TBT Fight Club, ich habe eine Frage zum Team-Shop.')}`;
    return;
  }

  if (checkoutBox) checkoutBox.style.display = 'grid';
  if (submitBtn) submitBtn.style.display = 'inline-flex';
  if (successEl) successEl.style.display = 'none';

  let subtotalCents = 0;
  const lines = [];

  itemsEl.innerHTML = cart
    .map((row) => {
      const p = findProduct(row.productId || row.id);
      if (!p) return '';
      const v = findVariant(p, row.variantId || row.size);
      const unitPrice = v ? v.priceCents : p.price;
      const lineCents = unitPrice * row.qty;
      subtotalCents += lineCents;
      lines.push(`${row.qty}x ${p.name} (Größe: ${row.size}) – ${fmt(lineCents)}`);
      return `
      <div class="cart-row">
        <div>
          <strong>${esc(p.name)}</strong>
          <div class="small muted">Größe ${esc(row.size)} · ${fmt(unitPrice)} / Stk.</div>
        </div>
        <div class="cart-qty">
          <button type="button" data-dec="${esc(row.key)}" aria-label="Weniger">−</button>
          <span>${row.qty}</span>
          <button type="button" data-inc="${esc(row.key)}" aria-label="Mehr">+</button>
        </div>
      </div>`;
    })
    .join('');

  const discountCents = appliedCoupon ? Math.min(subtotalCents, appliedCoupon.discountCents) : 0;
  const shipCents = shippingCents();
  const totalCents = Math.max(0, subtotalCents - discountCents + shipCents);

  if (subEl) subEl.textContent = fmt(subtotalCents);
  if (discLine && discEl) {
    discLine.style.display = discountCents > 0 ? 'flex' : 'none';
    discEl.textContent = `-${fmt(discountCents)}`;
  }
  if (shipEl) shipEl.textContent = fmt(shipCents);
  totalEl.textContent = fmt(totalCents);

  const message = [
    'Hallo TBT Fight Club, ich habe eine Frage zu diesen Artikeln:',
    '',
    ...lines,
    '',
    `Gesamt: ${fmt(totalCents)}`,
  ].join('\n');
  waEl.href = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;
}

async function loadCatalog() {
  try {
    const res = await fetch('/api/shop/products', { cache: 'no-store' });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.ok) {
      throw new Error(data.error || 'Shop konnte nicht geladen werden.');
    }
    PRODUCTS = Array.isArray(data.products) ? data.products : [];
    if (Array.isArray(data.categories) && data.categories.length) {
      CATEGORIES = data.categories;
    }
    if (Array.isArray(data.shippingOptions) && data.shippingOptions.length) {
      SHIPPING_OPTIONS = data.shippingOptions;
    }
    if (data.whatsappNumber) WHATSAPP_NUMBER = String(data.whatsappNumber);
    shopLoadError = false;
  } catch (err) {
    shopLoadError = true;
  } finally {
    shopLoaded = true;
    renderFilterBar();
    renderProducts();
    renderCart();
  }
}

document.addEventListener('change', (e) => {
  const target = e.target;
  if (!(target instanceof HTMLSelectElement)) return;
  const prodId = target.getAttribute('data-size');
  if (!prodId) return;
  selectedVariants.set(prodId, target.value);
  const chosenOpt = target.options[target.selectedIndex];
  if (chosenOpt) {
    target.setAttribute('title', chosenOpt.textContent.trim());
    const note = document.querySelector(`[data-variant-note="${prodId}"]`);
    if (note) note.textContent = chosenOpt.textContent.trim();
  }
  const p = findProduct(prodId);
  if (!p) return;
  const v = findVariant(p, target.value);
  const priceEl = document.querySelector(`[data-price-for="${prodId}"]`);
  if (priceEl && v) priceEl.textContent = fmt(v.priceCents);
});

document.addEventListener('click', (e) => {
  const target = e.target;
  if (!(target instanceof Element)) return;

  if (target.closest('[data-menu-toggle]')) {
    document.getElementById('main-nav')?.classList.toggle('open');
    return;
  }
  if (target.closest('#main-nav a')) {
    document.getElementById('main-nav')?.classList.remove('open');
  }

  const filterBtn = target.closest('[data-filter]');
  if (filterBtn) {
    activeFilter = filterBtn.getAttribute('data-filter') || 'all';
    document.querySelectorAll('[data-filter]').forEach((b) => b.classList.remove('active'));
    filterBtn.classList.add('active');
    renderProducts();
    return;
  }

  const qvBtn = target.closest('[data-quickview]');
  if (qvBtn) {
    openQuickView(qvBtn.getAttribute('data-quickview'));
    return;
  }

  const addBtn = target.closest('[data-add]');
  if (addBtn) {
    addToCart(addBtn.getAttribute('data-add'));
    return;
  }

  if (target.closest('[data-cart-open]')) {
    openCart();
    return;
  }
  if (target.closest('[data-cart-close]') || target.closest('[data-cart-backdrop]')) {
    closeCart();
    return;
  }
  if (target.closest('[data-cart-clear]')) {
    cart = [];
    appliedCoupon = null;
    lastOrder = null;
    saveCart();
    showToast(tr('shop.cartCleared') || 'Warenkorb geleert');
    return;
  }

  const incBtn = target.closest('[data-inc]');
  if (incBtn) {
    const key = incBtn.getAttribute('data-inc');
    const row = cart.find((x) => x.key === key);
    if (row) {
      const p = findProduct(row.productId || row.id);
      const v = findVariant(p, row.variantId || row.size);
      const maxQty = v && v.manageInventory && !v.allowBackorder && v.available !== null ? v.available : 99;
      if (row.qty >= maxQty) {
        showToast(`Nur noch ${maxQty} Stk. verfügbar.`);
        return;
      }
      row.qty += 1;
      saveCart();
    }
    return;
  }

  const decBtn = target.closest('[data-dec]');
  if (decBtn) {
    const key = decBtn.getAttribute('data-dec');
    const row = cart.find((x) => x.key === key);
    if (row) row.qty -= 1;
    cart = cart.filter((x) => x.qty > 0);
    saveCart();
  }
});

if (window.TBTI18n) {
  window.TBTI18n.onChange(() => {
    renderFilterBar();
    renderProducts();
    renderCart();
  });
}

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    closeCart();
    document.getElementById('shop-quickview-modal')?.classList.remove('open');
  }
});

renderProducts();
renderCart();
loadCatalog();
