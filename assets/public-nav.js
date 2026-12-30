// Public site shell: menu panel, mobile dock and role-aware account entry.
// Deliberately independent from the admin dock (assets/admin-dock.js, .kab-dock).
(function () {
  var STAFF_ROLES = ['owner', 'coach', 'trainer', 'developer'];
  var menu = document.getElementById('pub-menu');
  if (!menu) return;
  var openers = Array.prototype.slice.call(document.querySelectorAll('[data-pub-menu-toggle]'));
  var closer = menu.querySelector('[data-pub-menu-close]');
  var lastTrigger = null;

  // offsetParent is null for position:fixed panels, so visibility is decided by rendered boxes.
  function isVisible(el) {
    if (!el || el.disabled) return false;
    var style = window.getComputedStyle(el);
    if (style.visibility === 'hidden' || style.display === 'none') return false;
    return el.getClientRects().length > 0;
  }

  function focusables() {
    return Array.prototype.slice.call(
      menu.querySelectorAll('a[href], button:not([disabled]), input, select, textarea, [tabindex]:not([tabindex="-1"])')
    ).filter(isVisible);
  }

  function openMenu(trigger) {
    lastTrigger = trigger || null;
    menu.hidden = false;
    document.body.classList.add('pub-menu-open');
    openers.forEach(function (o) { o.setAttribute('aria-expanded', 'true'); });
    // Focus immediately (works without timers) and retry after layout for engines that need a frame.
    focusPanel();
    window.requestAnimationFrame(focusPanel);
    window.setTimeout(focusPanel, 60);
  }

  function focusPanel() {
    if (menu.hidden) return;
    var list = focusables();
    var target = list.length ? list[0] : menu.querySelector('.pub-menu__panel');
    if (target && typeof target.focus === 'function' && document.activeElement !== target) {
      target.focus();
    }
  }

  function closeMenu() {
    if (menu.hidden) return;
    menu.hidden = true;
    document.body.classList.remove('pub-menu-open');
    openers.forEach(function (o) { o.setAttribute('aria-expanded', 'false'); });
    if (lastTrigger && typeof lastTrigger.focus === 'function') lastTrigger.focus();
  }

  openers.forEach(function (btn) {
    btn.addEventListener('click', function () {
      if (menu.hidden) { openMenu(btn); } else { closeMenu(); }
    });
  });
  if (closer) closer.addEventListener('click', closeMenu);
  menu.addEventListener('click', function (e) {
    if (e.target === menu) closeMenu();
  });
  document.addEventListener('keydown', function (e) {
    if (menu.hidden) return;
    if (e.key === 'Escape') { e.preventDefault(); closeMenu(); return; }
    if (e.key === 'Tab') {
      var list = focusables();
      if (!list.length) return;
      var first = list[0];
      var last = list[list.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });

  // --- legacy homepage fragments from the pre-redesign layout -------------
  // Old bookmarks (/ #training, #plan, #shop, #trainer, #journal) land on the
  // section they now live in; existing anchors stay untouched.
  var LEGACY_FRAGMENTS = {
    '#training': '/training',
    '#plan': '/training#plan',
    '#shop': '/shop',
    '#trainer': '/ueber-uns',
    '#journal': '/blog'
  };
  (function redirectLegacyFragment() {
    var path = window.location.pathname.replace(/\/+$/, '') || '/';
    if (path !== '/') return;
    var target = LEGACY_FRAGMENTS[(window.location.hash || '').toLowerCase()];
    if (!target) return;
    var parts = target.split('#');
    window.location.replace(parts[0] + window.location.search + (parts[1] ? '#' + parts[1] : ''));
  })();

  // Make sure deep links (initial load and same-page hash changes) land on their
  // section below the sticky header, without waiting for a smooth-scroll animation.
  function scrollToFragment() {
    var hash = window.location.hash;
    if (!hash || hash.length < 2) return;
    var target = null;
    try { target = document.querySelector(hash); } catch (e) { return; }
    if (!target || document.body.classList.contains('pub-menu-open')) return;
    target.scrollIntoView({ block: 'start', behavior: 'instant' });
  }
  scrollToFragment();
  window.requestAnimationFrame(scrollToFragment);
  window.setTimeout(scrollToFragment, 140);
  window.addEventListener('hashchange', function () {
    window.setTimeout(scrollToFragment, 0);
  });

  // --- role-aware entries -------------------------------------------------
  var ICONS = {
    trial: '<path d="M5 12h13"/><path d="m13 6 6 6-6 6"/>',
    checkin: '<path d="M4 7V5a1 1 0 0 1 1-1h2M17 4h2a1 1 0 0 1 1 1v2M20 17v2a1 1 0 0 1-1 1h-2M7 20H5a1 1 0 0 1-1-1v-2"/><path d="m8.5 12 2.5 2.5 4.5-5"/>',
    panel: '<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M3 9h18"/><path d="M9 9v11"/>'
  };

  function setMiddle(kind) {
    var el = document.querySelector('[data-pub-dock="middle"]');
    if (!el) return;
    var cfg = {
      guest: { href: '/kontakt#probetraining', label: 'dock.trial', aria: 'dock.trialAria', icon: 'trial' },
      checkin: { href: '/scan', label: 'dock.checkin', aria: 'dock.checkinAria', icon: 'checkin' },
      panel: { href: '/admin', label: 'dock.panel', aria: 'dock.panelAria', icon: 'panel' }
    }[kind] || { href: '/kontakt#probetraining', label: 'dock.trial', aria: 'dock.trialAria', icon: 'trial' };
    el.setAttribute('href', cfg.href);
    var lblEl = el.querySelector('.pub-dock__lbl');
    if (lblEl) lblEl.setAttribute('data-i18n', cfg.label);
    el.setAttribute('data-i18n-aria', cfg.aria);
    el.setAttribute('data-pub-kind', kind);
    var ico = el.querySelector('.pub-ico');
    if (ico) ico.innerHTML = ICONS[cfg.icon];
    if (window.TBTI18n) window.TBTI18n.applyDOM();
  }

  function setAccount(kind) {
    var cfg = {
      guest: { href: '/login', label: 'nav.accountGuest' },
      member: { href: '/dashboard', label: 'nav.dashboard' },
      staff: { href: '/admin', label: 'nav.admin' }
    }[kind] || { href: '/login', label: 'nav.accountGuest' };
    Array.prototype.forEach.call(document.querySelectorAll('[data-pub-account]'), function (a) {
      a.setAttribute('href', cfg.href);
      var lbl = a.querySelector('[data-pub-account-label]');
      if (lbl) lbl.setAttribute('data-i18n', cfg.label);
      // On phones the visible text is hidden, so the accessible name carries the state too.
      a.setAttribute('data-i18n-aria', cfg.label);
    });
    if (window.TBTI18n) window.TBTI18n.applyDOM();
  }

  function markActive() {
    var path = window.location.pathname.replace(/\/+$/, '') || '/';
    var items = document.querySelectorAll('.pub-dock__item[href], .pub-header__link[href], .pub-menu__link[href]');
    Array.prototype.forEach.call(items, function (el) {
      var href = el.getAttribute('href').split('#')[0].replace(/\/+$/, '') || '/';
      var match = href === path;
      el.classList.toggle('is-active', match);
      if (match) { el.setAttribute('aria-current', 'page'); } else { el.removeAttribute('aria-current'); }
    });
  }

  function markActiveMiddle(kind) {
    var el = document.querySelector('[data-pub-dock="middle"]');
    if (!el) return;
    var path = window.location.pathname.replace(/\/+$/, '') || '/';
    var target = kind === 'checkin' ? '/scan' : (kind === 'panel' ? '/admin' : '/kontakt');
    var match = path === target || (kind === 'panel' && path.indexOf('/admin') === 0);
    el.classList.toggle('is-active', match);
    if (match) { el.setAttribute('aria-current', 'page'); } else { el.removeAttribute('aria-current'); }
  }

  async function resolveRole() {
    if (!window.TBTAuth || !window.TBTAuth.getAccessToken()) return 'guest';
    try {
      if (window.TBTAuth.refreshSession) { await window.TBTAuth.refreshSession(); }
      var r = await window.TBTAuth.apiFetch('/api/me');
      if (!r.ok) return 'guest';
      var d = await r.json();
      var role = d && d.profile ? d.profile.role : null;
      if (!role) return 'guest';
      return STAFF_ROLES.indexOf(role) !== -1 ? 'staff' : 'member';
    } catch (e) {
      return 'guest';
    }
  }

  function apply(kind) {
    if (kind === 'staff') {
      setAccount('staff');
      setMiddle('panel');
    } else if (kind === 'member') {
      setAccount('member');
      setMiddle('checkin');
    } else {
      setAccount('guest');
      setMiddle('guest');
    }
    markActive();
    markActiveMiddle(kind === 'staff' ? 'panel' : (kind === 'member' ? 'checkin' : 'guest'));
  }

  // Install offer lives behind "Mehr" instead of covering the hero actions.
  Array.prototype.forEach.call(document.querySelectorAll('[data-pub-install]'), function (btn) {
    btn.addEventListener('click', function () {
      if (window.TBTPwaInstall && typeof window.TBTPwaInstall.open === 'function') {
        closeMenu();
        window.TBTPwaInstall.open();
      }
    });
  });

  apply('guest');
  resolveRole().then(apply).catch(function () { apply('guest'); });
})();
