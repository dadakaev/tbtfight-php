const CART_KEY = 'tbtFightCart_v2';
let WHATSAPP_NUMBER = '436765712825';

let PRODUCTS = [];
let CATEGORIES = [
  { slug: 'gear', name: 'Fight Gear' },
  { slug: 'apparel', name: 'Team Wear' },
  { slug: 'accessories', name: 'Zubehör' },
];
let SHIPPING_OPTIONS = [
  {
    id: 'pickup',
    label: 'Abholung im Club (Hasnerstraße 76, 1160 Wien)',
    short: 'Abholung im Club',
    shortKey: 'shop.fulfillmentPickup',
    detail: 'Hasnerstraße 76, 1160 Wien',
    priceCents: 0,
  },
  { id: 'shipping_standard', label: 'Standard-Versand (AT)', shortKey: 'shop.fulfillmentStd', priceCents: 1000 },
  { id: 'shipping_express', label: 'Express-Versand (AT)', shortKey: 'shop.fulfillmentExp', priceCents: 1000 },
];


// Russian display texts fall back to the German original when nothing (or only
// whitespace) is maintained. Canonical order data keeps the German name.
function shopLang() {
  const lang = (document.documentElement.lang || 'de').slice(0, 2).toLowerCase();
  return lang === 'ru' ? 'ru' : 'de';
}

function localized(obj, key, ruKey) {
  if (shopLang() === 'ru' && obj) {
    const v = obj[ruKey];
    if (typeof v === 'string' && v.trim() !== '') return v;
  }
  return (obj && obj[key]) || '';
}

function prodName(p) {
  return localized(p, 'name', 'nameRu');
}

let activeFilter = 'all';
let cart = [];
let appliedCoupon = null; // { code, discountCents }
let selectedFulfillment = 'pickup';
let lastOrder = null;
let shopLoaded = false;
let shopLoadError = false;
// last status message of the checkout, kept so a language switch can re-render it
let orderStatus = null;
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

// Size and availability are separate lines inside the pick button so the size
// only wraps at word boundaries and the stock never splits mid-text.
function variantPickHtml(v) {
  if (!v) return '';
  const size = v.size || tr('shop.singleSize');
  const stock = variantStockLabel(v).trim().replace(/^\((.*)\)$/, '$1');
  return `<span class="var-pick__size">${esc(size)}</span>${
    stock ? `<span class="var-pick__stock">${esc(stock)}</span>` : ''
  }`;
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
      (c) => `<button class="filter-btn${activeFilter === c.slug ? ' active' : ''}" type="button" data-filter="${esc(c.slug)}">${esc(localized(c, 'name', 'nameRu'))}</button>`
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
      const badgeText = localized(p, 'badge', 'badgeRu');
      const badgeHtml = badgeText
        ? `<span class="shop-badge${p.badgeType === 'gold' ? ' is-gold' : ' is-red'}">${esc(badgeText)}</span>`
        : '';
      const soldOutAll = !p.inStock;
      const imgUrl = p.image || (p.images && p.images[0]) || 'assets/images/product-rashguard.jpg';

      const chosenLabel = variantPickHtml(firstInStock);
      return `
    <article class="product-card${soldOutAll ? ' is-sold-out' : ''}" data-product-card="${esc(p.id)}">
      <div class="product-visual" data-quickview="${esc(p.id)}" role="button" tabindex="0" aria-label="${esc(tr('shop.detailsAria', { name: prodName(p) }))}">
        ${badgeHtml}
        ${soldOutAll ? `<span class="shop-badge shop-badge-out">${esc(tr('shop.stockOut') || 'Ausverkauft')}</span>` : ''}
        <img class="product-img" src="${esc(imgUrl)}" alt="${esc(prodName(p))}" width="400" height="400" loading="lazy" decoding="async" />
        <span class="product-img-fallback" hidden>${esc(tr('shop.imageError') || 'Bild nicht verfügbar')}</span>
      </div>
      <h3>${esc(prodName(p))}</h3>
      <p class="product-sub">${esc(localized(p, 'subtitle', 'subtitleRu'))}</p>
      <p class="product-desc">${esc(localized(p, 'desc', 'descRu'))}</p>
      <div class="product-price" data-price-for="${esc(p.id)}">${fmt(initialPrice)}</div>
      <div class="product-controls">
        ${
          variants.length
            ? `<button class="var-pick" type="button" data-var-open="${esc(p.id)}" aria-haspopup="dialog" aria-label="${esc(tr('shop.sizeAria', { name: prodName(p) }))}">
          <span class="var-pick__label" data-var-label="${esc(p.id)}">${chosenLabel}</span>
          <span class="var-pick__chev" aria-hidden="true">▾</span>
        </button>`
            : `<p class="muted small shop-no-size" role="status">${esc(tr('shop.noSize'))}</p>`
        }
        <button class="btn btn-red full" type="button" data-add="${esc(p.id)}"${soldOutAll ? ' disabled' : ''}>
          ${soldOutAll ? esc(tr('shop.stockOut') || 'Ausverkauft') : esc(tr('shop.add') || 'In den Warenkorb')}
        </button>
      </div>
    </article>`;
    })
    .join('');
  wireProductImages(root);
}

// Images load lazily: keep a stable box, fade them in, and show a neutral label if a
// picture really fails instead of leaving a white hole with a broken-image glyph.
function wireProductImages(root) {
  root.querySelectorAll('.product-img').forEach((img) => {
    const box = img.closest('.product-visual');
    const fallback = box ? box.querySelector('.product-img-fallback') : null;
    const done = () => {
      img.classList.add('is-loaded');
      if (box) box.classList.remove('is-loading');
    };
    const fail = () => {
      if (box) box.classList.remove('is-loading');
      img.hidden = true;
      if (fallback) fallback.hidden = false;
    };
    if (box) box.classList.add('is-loading');
    if (img.complete && img.naturalWidth > 0) {
      done();
      return;
    }
    img.addEventListener('load', done, { once: true });
    img.addEventListener('error', fail, { once: true });
  });
}

// --- Grössenauswahl als Schaltfläche mit Dialogliste -------------------------
let variantDialog = null;
let variantTrigger = null;

function ensureVariantDialog() {
  if (variantDialog) return variantDialog;
  const modal = document.createElement('div');
  modal.className = 'var-modal';
  modal.innerHTML = `
    <div class="var-modal__backdrop" data-var-close></div>
    <div class="var-modal__panel" role="dialog" aria-modal="true" aria-labelledby="var-modal-title">
      <div class="var-modal__head">
        <h2 id="var-modal-title"></h2>
        <button class="icon-close" type="button" data-var-close aria-label="${esc(tr('shop.close') || 'Schließen')}">×</button>
      </div>
      <div class="var-list" role="listbox" aria-labelledby="var-modal-title" data-var-list></div>
    </div>`;
  document.body.appendChild(modal);
  modal.addEventListener('click', (e) => {
    const target = e.target;
    if (!(target instanceof Element)) return;
    if (target.closest('[data-var-close]')) {
      closeVariantDialog();
      return;
    }
    const option = target.closest('[data-var-select]');
    if (option && !option.hasAttribute('disabled')) {
      applyVariantChoice(option.getAttribute('data-var-product'), option.getAttribute('data-var-select'));
      closeVariantDialog();
    }
  });
  document.addEventListener('keydown', (e) => {
    if (!modal.classList.contains('open')) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      closeVariantDialog();
      return;
    }
    if (e.key === 'Tab') {
      const focusable = modal.querySelectorAll('button:not([disabled])');
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
  });
  variantDialog = modal;
  return modal;
}

function applyVariantChoice(productId, variantId) {
  const p = findProduct(productId);
  if (!p) return;
  const v = findVariant(p, variantId);
  if (!v || !v.inStock) return;
  selectedVariants.set(p.id, v.id);
  const label = document.querySelector(`[data-var-label="${p.id}"]`);
  if (label) label.innerHTML = variantPickHtml(v);
  const priceEl = document.querySelector(`[data-price-for="${p.id}"]`);
  if (priceEl) priceEl.textContent = fmt(v.priceCents);
}

function openVariantDialog(productId, trigger) {
  const p = findProduct(productId);
  if (!p) return;
  const variants = Array.isArray(p.variants) ? p.variants : [];
  if (!variants.length) return;
  const modal = ensureVariantDialog();
  const current = selectedVariants.get(p.id) || (variants.find((v) => v.inStock) || variants[0]).id;
  modal.querySelector('#var-modal-title').textContent = `${prodName(p)} – ${tr('shop.chooseSize')}`;
  modal.querySelector('[data-var-list]').innerHTML = variants
    .map((v) => {
      const selected = v.id === current;
      const label = (v.size || tr('shop.singleSize')) + variantStockLabel(v);
      return `<button class="var-option${selected ? ' is-selected' : ''}" type="button" role="option"
        aria-selected="${selected ? 'true' : 'false'}" data-var-product="${esc(p.id)}" data-var-select="${esc(v.id)}"${v.inStock ? '' : ' disabled'}>${esc(label)}</button>`;
    })
    .join('');
  variantTrigger = trigger || null;
  modal.classList.add('open');
  const focusTarget = modal.querySelector('.var-option.is-selected:not([disabled])') || modal.querySelector('.var-option:not([disabled])') || modal.querySelector('[data-var-close]');
  if (focusTarget) focusTarget.focus();
}

function closeVariantDialog() {
  if (!variantDialog) return;
  variantDialog.classList.remove('open');
  if (variantTrigger && document.contains(variantTrigger)) variantTrigger.focus();
  variantTrigger = null;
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
      <h3 id="shop-qv-title">${esc(prodName(p))}</h3>
      <button type="button" class="icon-close" data-qv-close aria-label="Schließen">×</button>
    </div>
    <div class="shop-qv-grid">
      <div>
        <img id="shop-qv-main-img" class="shop-qv-img" src="${esc(imgs[0] || '')}" alt="${esc(prodName(p))}" />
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
        ${localized(p, 'subtitle', 'subtitleRu') ? `<p class="shop-subtitle">${esc(localized(p, 'subtitle', 'subtitleRu'))}</p>` : ''}
        <p class="product-desc">${esc(localized(p, 'desc', 'descRu'))}</p>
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

// Element that opened the cart, so Escape/closing returns the focus there.
let cartReturnFocus = null;

function cartFocusables(root) {
  return Array.from(
    root.querySelectorAll(
      'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
    )
  ).filter((el) => el.getClientRects().length > 0 && el.offsetParent !== null);
}

function openCart(trigger) {
  const drawer = document.querySelector('[data-cart]');
  if (!drawer) return;
  const alreadyOpen = drawer.classList.contains('open');
  if (!alreadyOpen) {
    const active = document.activeElement;
    const origin = trigger || (active && active !== document.body ? active : null);
    cartReturnFocus = origin instanceof HTMLElement ? origin : document.querySelector('[data-cart-open]');
  }
  drawer.classList.add('open');
  document.querySelector('[data-cart-backdrop]')?.classList.add('open');
  if (alreadyOpen) return;
  // Land on a visible, meaningful control - never on a text input.
  const entry = drawer.querySelector('[data-cart-close]') || cartFocusables(drawer)[0];
  if (entry) entry.focus({ preventScroll: true });
}

function closeCart() {
  const drawer = document.querySelector('[data-cart]');
  if (!drawer) return;
  const wasOpen = drawer.classList.contains('open');
  drawer.classList.remove('open');
  document.querySelector('[data-cart-backdrop]')?.classList.remove('open');
  if (!wasOpen) return;
  const target =
    cartReturnFocus && document.contains(cartReturnFocus) && cartReturnFocus.getClientRects().length > 0
      ? cartReturnFocus
      : document.querySelector('[data-cart-open]');
  cartReturnFocus = null;
  if (target) target.focus({ preventScroll: true });
}

// Keep Tab/Shift+Tab inside the open drawer.
function trapCartFocus(e) {
  const drawer = document.querySelector('[data-cart].open');
  if (!drawer) return;
  const items = cartFocusables(drawer);
  if (!items.length) return;
  const first = items[0];
  const last = items[items.length - 1];
  const active = document.activeElement;
  if (!drawer.contains(active)) {
    e.preventDefault();
    first.focus({ preventScroll: true });
    return;
  }
  if (e.shiftKey && active === first) {
    e.preventDefault();
    last.focus({ preventScroll: true });
  } else if (!e.shiftKey && active === last) {
    e.preventDefault();
    first.focus({ preventScroll: true });
  }
}

// Re-renders replace the markup: remember which control had the focus and put
// it back, or fall back to the drawer's close button.
function captureCartFocus() {
  const a = document.activeElement;
  if (!(a instanceof HTMLElement)) return null;
  const drawer = document.querySelector('[data-cart]');
  if (!drawer || !drawer.contains(a)) return null;
  for (const attr of ['data-cart-remove', 'data-inc', 'data-dec', 'data-cart-clear', 'data-cart-close', 'id']) {
    const v = a.getAttribute(attr);
    if (v) return { attr, value: v };
  }
  return null;
}

function restoreCartFocus(saved) {
  const drawer = document.querySelector('[data-cart]');
  if (!drawer || !drawer.classList.contains('open')) return;
  let el = null;
  if (saved) {
    el = drawer.querySelector(`[${saved.attr}="${CSS.escape(saved.value)}"]`);
  }
  if (!el) el = drawer.querySelector('[data-cart-close]');
  if (el) el.focus({ preventScroll: true });
}

function addToCart(id, explicitVariantId, trigger) {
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
      showToast(`Maximal ${maxQty} Stk. für ${prodName(p)} (${v.size}) auf Lager.`);
      return;
    }
    existing.qty += 1;
  } else {
    cart.push({ key, id: p.id, productId: p.dbId, variantId: v.id, size: v.size, qty: 1 });
  }
  lastOrder = null;
  saveCart();
  showToast(tr('shop.added', { name: prodName(p), size: v.size }) || `${prodName(p)} (${v.size}) hinzugefügt`);
  openCart(trigger || select || document.querySelector('[data-cart-open]'));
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

// The select truncates long labels on small screens: show the full detail of
// the chosen option directly below it - the pickup address or the fee.
function fulfillmentNoteText(o) {
  if (!o) return '';
  if (o.detail) return String(o.detail);
  const fee = Number(o.priceCents);
  if (fee > 0 && FULFILLMENT_SHORT_KEYS[o.id]) {
    return tr('shop.fulfillmentFee', { amount: fmt(fee) }) || `Versand ${fmt(fee)}`;
  }
  return '';
}

// Short field label stays readable; the hint underneath carries the details.
function syncAddressHint() {
  const hint = document.querySelector('[data-address-hint]');
  if (!hint) return;
  hint.hidden = selectedFulfillment === 'pickup';
}

function syncFulfillmentNote() {
  const note = document.querySelector('[data-fulfillment-note]');
  if (!note) return;
  const opt = SHIPPING_OPTIONS.find((o) => o.id === selectedFulfillment);
  const text = fulfillmentNoteText(opt);
  note.textContent = text;
  note.hidden = !text;
}

// Display labels come from the dictionary; `label` stays the untouched order text.
function fulfillmentLabel(o) {
  return (o.shortKey && tr(o.shortKey)) || o.short || o.label;
}

// Known system options are recognised by their stable id, so an API payload
// without `short`/`shortKey` is still shown in the active language. Unknown or
// individually maintained options keep their original wording.
const FULFILLMENT_SHORT_KEYS = {
  pickup: 'shop.fulfillmentPickup',
  shipping_standard: 'shop.fulfillmentStd',
  shipping_express: 'shop.fulfillmentExp',
};

// The pickup address is taken from the option's own label, e.g.
// "Abholung im Club (Hasnerstraße 76, 1160 Wien)". No hard-coded second address.
function fulfillmentAddress(o) {
  if (o.detail) return String(o.detail).trim();
  const m = String(o.label || '').match(/\(([^()]+)\)\s*$/);
  return m ? m[1].trim() : '';
}

function normalizeShippingOptions(list) {
  return list.map((o) => {
    const out = Object.assign({}, o);
    const key = FULFILLMENT_SHORT_KEYS[out.id];
    if (key && !out.shortKey && !out.short) out.shortKey = key;
    if (out.id === 'pickup') {
      const addr = fulfillmentAddress(out);
      if (addr) out.detail = addr;
    }
    return out;
  });
}

function renderFulfillmentOptions() {
  const sel = document.querySelector('#shop-fulfillment');
  if (!sel) return;
  const free = tr('shop.free') || 'Gratis';
  sel.innerHTML = SHIPPING_OPTIONS.map((o) => {
    const known = !!FULFILLMENT_SHORT_KEYS[o.id];
    const fee = Number(o.priceCents);
    // Known options keep the select short: the fee is shown as a full line
    // below it. Custom options keep their own wording, fee included.
    let suffix = '';
    if (known) {
      if (fee === 0) suffix = ` (${esc(free)})`;
    } else if (fee > 0) {
      suffix = ` (+${fmt(fee)})`;
    } else if (fee === 0) {
      suffix = ` (${esc(free)})`;
    }
    return `<option value="${esc(o.id)}">${esc(fulfillmentLabel(o))}${suffix}</option>`;
  }).join('');
  sel.value = selectedFulfillment;
}

// Status text of the checkout, translated through the dictionary and re-rendered
// when the language changes.
function setOrderStatus(kind, key, fallback) {
  orderStatus = { kind, key, fallback };
  renderOrderStatus();
}

function renderOrderStatus() {
  const el = document.getElementById('shop-order-status');
  if (!el) return;
  if (!orderStatus) {
    el.style.display = 'none';
    return;
  }
  el.style.display = 'block';
  el.className = `inline-status is-${orderStatus.kind}`;
  el.textContent = tr(orderStatus.key) || orderStatus.fallback;
}

function ensureCheckoutUI() {
  const foot = document.querySelector('.cart-foot');
  if (!foot || foot.dataset.upgraded === '1') return;
  foot.dataset.upgraded = '1';
  foot.innerHTML = `
    <div id="shop-checkout-box" class="shop-checkout-box">
      <div class="shop-coupon-row">
        <input type="text" id="shop-coupon-input" placeholder="${esc(tr('shop.couponPlaceholder') || 'Rabattcode')}" data-i18n-ph="shop.couponPlaceholder" autocomplete="off" />
        <button type="button" class="btn btn-ghost btn-sm" id="shop-coupon-apply" data-i18n="shop.couponApply">${esc(tr('shop.couponApply') || 'Einlösen')}</button>
      </div>
      <div id="shop-coupon-msg" class="small" style="display:none;"></div>
      <label class="small muted" for="shop-fulfillment" data-i18n="shop.fulfillmentLabel">${esc(tr('shop.fulfillmentLabel') || 'Übergabe / Versand')}</label>
      <select id="shop-fulfillment"></select>
      <p class="shop-fulfillment-note small muted" data-fulfillment-note hidden></p>
      <input type="text" id="shop-cust-name" placeholder="${esc(tr('shop.custName') || 'Dein Name *')}" data-i18n-ph="shop.custName" autocomplete="name" />
      <input type="tel" id="shop-cust-phone" placeholder="${esc(tr('shop.custPhone') || 'Telefon / WhatsApp')}" data-i18n-ph="shop.custPhone" autocomplete="tel" />
      <input type="text" id="shop-cust-address" placeholder="${esc(tr('shop.custAddress') || 'Lieferadresse *')}" data-i18n-ph="shop.custAddress" autocomplete="street-address" style="display:none;" />
      <p class="shop-fulfillment-note small muted" data-address-hint hidden data-i18n="shop.custAddressHint">${esc(tr('shop.custAddressHint') || 'Straße, PLZ, Ort')}</p>
      <input type="text" id="shop-cust-notes" placeholder="${esc(tr('shop.custNotes') || 'Notiz (optional)')}" data-i18n-ph="shop.custNotes" />
    </div>
    <div class="shop-totals">
      <div class="shop-total-line"><span data-i18n="shop.subtotal">${esc(tr('shop.subtotal') || 'Zwischensumme')}</span><span data-cart-subtotal>€ 0,00</span></div>
      <div class="shop-total-line" id="shop-discount-line" style="display:none;"><span data-i18n="shop.discount">${esc(tr('shop.discount') || 'Rabatt')}</span><span data-cart-discount>-€ 0,00</span></div>
      <div class="shop-total-line"><span data-i18n="shop.shipping">${esc(tr('shop.shipping') || 'Versand')}</span><span data-cart-shipping>€ 0,00</span></div>
      <div class="cart-total">
        <span data-i18n="shop.total">${esc(tr('shop.total') || 'Gesamt')}</span>
        <strong data-cart-total>€ 0,00</strong>
      </div>
    </div>
    <div id="shop-order-status" class="inline-status" style="display:none;"></div>
    <div id="shop-order-success" class="shop-order-success" style="display:none;"></div>
    <button type="button" class="btn btn-red full" id="shop-submit-order" data-i18n="shop.submitOrder">${esc(tr('shop.submitOrder') || 'Bestellung reservieren & senden')}</button>
    <a class="btn btn-ghost full btn-sm" data-whatsapp target="_blank" rel="noopener" data-i18n="shop.askWhatsApp">${esc(tr('shop.askWhatsApp') || 'Direkt per WhatsApp fragen')}</a>
    <button class="btn btn-ghost full btn-sm" type="button" data-cart-clear data-i18n="shop.cartClear">${esc(tr('shop.cartClear') || 'Warenkorb leeren')}</button>
  `;
  if (window.TBTI18n && typeof window.TBTI18n.applyDOM === 'function') window.TBTI18n.applyDOM();

  const fulSel = foot.querySelector('#shop-fulfillment');
  if (fulSel) {
    renderFulfillmentOptions();
    syncFulfillmentNote();
    syncAddressHint();
    fulSel.addEventListener('change', () => {
      selectedFulfillment = fulSel.value;
      const addr = foot.querySelector('#shop-cust-address');
      if (addr) addr.style.display = selectedFulfillment === 'pickup' ? 'none' : 'block';
      syncAddressHint();
      syncFulfillmentNote();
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
          msg.textContent = data.error || tr('shop.couponInvalid') || 'Code ungültig.';
        }
      } else {
        appliedCoupon = { code: data.code, discountCents: Number(data.discountCents) || 0 };
        if (msg) {
          msg.style.display = 'block';
          msg.style.color = '#3cb371';
          msg.textContent =
            tr('shop.couponActive', { code: data.code, amount: fmt(data.discountCents) }) ||
            `Code ${data.code} aktiviert (-${fmt(data.discountCents)})`;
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
    setOrderStatus('error', 'shop.nameRequired', 'Bitte gib deinen Namen an.');
    return;
  }
  if (selectedFulfillment !== 'pickup' && !shippingAddress) {
    setOrderStatus('error', 'shop.addressRequired', 'Bitte gib eine Lieferadresse an.');
    return;
  }

  if (submitBtn) {
    submitBtn.disabled = true;
    submitBtn.textContent = tr('shop.savingOrder') || 'Speichere Bestellung...';
  }
  orderStatus = null;
  renderOrderStatus();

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
      setOrderStatus('error', 'shop.orderError', data.error || 'Bestellung konnte nicht gespeichert werden.');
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
        <strong>${esc(tr('shop.orderReserved', { number: lastOrder.orderNumber }) || `Bestellung ${lastOrder.orderNumber} reserviert!`)}</strong>
        <p class="small" style="margin:6px 0 10px;">${esc(tr('shop.orderConfirmText', { total: fmt(lastOrder.totalCents) }) || `Gesamt: ${fmt(lastOrder.totalCents)}.`)}</p>
        <a class="btn btn-red full btn-sm" href="${esc(lastOrder.whatsappUrl)}" target="_blank" rel="noopener">${esc(tr('shop.orderConfirmNow') || 'Jetzt per WhatsApp bestätigen')}</a>
      `;
    }
    showToast(tr('shop.orderSaved', { number: lastOrder.orderNumber }) || `Bestellung ${lastOrder.orderNumber} gespeichert.`);
  } catch {
    setOrderStatus('error', 'shop.orderNetworkError', 'Netzwerkfehler beim Speichern der Bestellung.');
  } finally {
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.textContent = tr('shop.submitOrder') || 'Bestellung reservieren & senden';
    }
  }
}

function renderCart() {
  const savedFocus = captureCartFocus();
  renderCartContent();
  restoreCartFocus(savedFocus);
}

function renderCartContent() {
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
    itemsEl.innerHTML = `<div class="cart-empty">
        <p class="muted">${esc(tr('shop.cartEmpty') || 'Dein Warenkorb ist noch leer.')}</p>
        <button class="btn btn-ghost btn-sm" type="button" data-cart-close>${esc(tr('shop.backToShop') || 'Zum Shop')}</button>
      </div>`;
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
      const rowImg = p.image || (p.images && p.images[0]) || 'assets/images/product-rashguard.jpg';
      return `
      <div class="cart-row" data-cart-row="${esc(row.key)}">
        <img class="cart-row__img" src="${esc(rowImg)}" alt="" width="64" height="64" loading="lazy" />
        <div class="cart-row__body">
          <div class="cart-row__top">
            <strong class="cart-row__name">${esc(prodName(p))}</strong>
            <span class="cart-row__sum">${fmt(lineCents)}</span>
          </div>
          <div class="small muted cart-row__size">${esc(tr('shop.sizeLabel') || 'Größe')} ${esc(row.size)} · ${fmt(unitPrice)}</div>
          <div class="cart-row__actions">
            <div class="cart-qty">
              <button type="button" data-dec="${esc(row.key)}" aria-label="${esc(tr('shop.qtyLess') || 'Weniger')}">−</button>
              <span aria-live="polite">${row.qty}</span>
              <button type="button" data-inc="${esc(row.key)}" aria-label="${esc(tr('shop.qtyMore') || 'Mehr')}">+</button>
            </div>
            <button class="cart-row__remove" type="button" data-cart-remove="${esc(row.key)}">${esc(tr('shop.remove') || 'Entfernen')}</button>
          </div>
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
      SHIPPING_OPTIONS = normalizeShippingOptions(data.shippingOptions);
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
    renderFulfillmentOptions();
    syncFulfillmentNote();
    syncAddressHint();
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

  const varBtn = target.closest('[data-var-open]');
  if (varBtn) {
    openVariantDialog(varBtn.getAttribute('data-var-open'), varBtn);
    return;
  }

  const addBtn = target.closest('[data-add]');
  if (addBtn) {
    addToCart(addBtn.getAttribute('data-add'), undefined, addBtn);
    return;
  }

  if (target.closest('[data-cart-open]')) {
    openCart(target.closest('[data-cart-open]'));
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

  const removeBtn = target.closest('[data-cart-remove]');
  if (removeBtn) {
    const key = removeBtn.getAttribute('data-cart-remove');
    cart = cart.filter((r) => r.key !== key);
    saveCart();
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
    renderFulfillmentOptions();
    syncFulfillmentNote();
    renderOrderStatus();
  });
}

document.addEventListener('keydown', (e) => {
  if (e.key === 'Tab' && !e.altKey && !e.ctrlKey && !e.metaKey) {
    trapCartFocus(e);
    return;
  }
  if (e.key === 'Escape') {
    closeCart();
    document.getElementById('shop-quickview-modal')?.classList.remove('open');
  }
});

renderProducts();
renderCart();
loadCatalog();
