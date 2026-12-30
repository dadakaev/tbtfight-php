/* TBT Fight Club — Admin Bottom Dock & Dock Config Editor */
(function () {
  const ADMIN_DOCK_CATALOG = [
    { id: 'dashboard', label: 'Übersicht', sheetLabel: 'Übersicht', ownerOnly: false, svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/></svg>' },
    { id: 'members', label: 'Mitglieder', sheetLabel: 'Mitglieder', ownerOnly: false, svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>' },
    { id: 'checkin', label: 'Check-In', sheetLabel: 'Check-In & QR', ownerOnly: false, isPrimaryCta: true, svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3h-3z"/><path d="M20 14v7h-6"/></svg>' },
    { id: 'training', label: 'Training', sheetLabel: 'Trainingsplan', ownerOnly: false, svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>' },
    { id: 'payments', label: 'Finanzen', sheetLabel: 'Finanzen', ownerOnly: true, svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="5" width="20" height="14" rx="2"/><line x1="2" y1="10" x2="22" y2="10"/></svg>' },
    { id: 'turnier', label: 'Turniere', sheetLabel: 'Turniere', ownerOnly: false, svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55-.47.98-.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/></svg>' },
    { id: 'blog', label: 'Kommunikation', sheetLabel: 'Kommunikation & Blog', ownerOnly: false, svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>' },
    { id: 'shop', label: 'Shop', sheetLabel: 'Shop & Lager', ownerOnly: false, svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/><line x1="3" y1="6" x2="21" y2="6"/><path d="M16 10a4 4 0 0 1-8 0"/></svg>' },
    { id: 'trainers', label: 'Team', sheetLabel: 'Team & Trainer', ownerOnly: false, svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2l3 7h7l-5.5 4.2 2.1 6.8L12 16l-6.6 4 2.1-6.8L2 9h7z"/></svg>' },
    { id: 'analytics', label: 'Statistiken', sheetLabel: 'Statistiken', ownerOnly: false, svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 20V10"/><path d="M12 20V4"/><path d="M6 20v-6"/></svg>' },
  { id: 'settings', label: 'Einstellungen', sheetLabel: 'Einstellungen & Design', ownerOnly: false, svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>' },
  ];

  const DOCK_I18N = {
    dashboard: 'nav.overview',
    members: 'nav.members',
    checkin: 'nav.checkin_short',
    training: 'nav.training_short',
    payments: 'nav.finance',
    turnier: 'nav.tournaments',
    blog: 'nav.communication',
    shop: 'nav.shop',
    trainers: 'nav.team_short',
    analytics: 'nav.analytics',
    settings: 'nav.settings',
  };

  function dockLabel(meta) {
    const key = DOCK_I18N[meta.id];
    if (key && window.TBTAdminCore && typeof window.TBTAdminCore.t === 'function') {
      const v = window.TBTAdminCore.t(key);
      if (v && v !== key) return v;
    }
    return meta.label;
  }

  function dockSheetLabel(meta) {
    return dockLabel(meta);
  }

  function escAttr(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  // Full accessible name per dock entry; the visible label stays short.
  function dockAriaLabel(meta) {
    const core = window.TBTAdminCore;
    const key = meta.id === 'training' ? 'dock.training_aria' : DOCK_I18N[meta.id];
    if (core && typeof core.t === 'function' && key) {
      const v = core.t(key);
      if (v && v !== key) return v;
    }
    return meta.id === 'training' ? 'Trainingsplan' : meta.label;
  }

  function getDockBadges() {
    const base = window.__tbtDockBadges || { turnier: 0, payments: 0, shop: 0 };
    const shopBadge = document.getElementById('tab-badge-shop-open');
    const shopCnt = shopBadge && shopBadge.style.display !== 'none' ? Number(shopBadge.textContent || 0) : Number(base.shop || 0);
    return { ...base, shop: Number.isFinite(shopCnt) ? shopCnt : 0 };
  }

  function closeAdminDockSheet() {
    const sheet = document.getElementById('admin-dock-sheet');
    const backdrop = document.getElementById('admin-dock-backdrop');
    const moreBtn = document.getElementById('admin-dock-more-btn');
    if (sheet) sheet.classList.remove('is-open');
    if (backdrop) backdrop.classList.remove('is-open');
    if (moreBtn) moreBtn.setAttribute('aria-expanded', 'false');
  }

  function renderAdminDock() {
    const dockEl = document.getElementById('admin-dock');
    const sheetEl = document.getElementById('admin-dock-sheet');
    if (!dockEl || !sheetEl) return;

    const owner = typeof isOwnerState !== 'undefined' && Boolean(isOwnerState);
    const themeDraft = typeof currentThemeDraft !== 'undefined' ? currentThemeDraft : null;
    const available = ADMIN_DOCK_CATALOG.filter((it) => !it.ownerOnly || owner);
    const availIds = new Set(available.map((it) => it.id));
    const rawList = Array.isArray(themeDraft && themeDraft.adminDock)
      ? themeDraft.adminDock
      : (Array.isArray(window.__TBT_ADMIN_DOCK__) ? window.__TBT_ADMIN_DOCK__ : ['dashboard', 'members', 'checkin', 'training']);
    const directIds = rawList.filter((id) => availIds.has(id)).slice(0, 5);
    if (!directIds.length && availIds.has('dashboard')) directIds.push('dashboard');

    const directSet = new Set(directIds);
    const sheetItems = available.filter((it) => !directSet.has(it.id));
    const badges = getDockBadges();
    const activeId = typeof activeAdminTab === 'string' ? activeAdminTab : 'dashboard';

    dockEl.innerHTML = directIds.map((id) => {
      const meta = available.find((x) => x.id === id);
      if (!meta) return '';
      const bCnt = Number(badges[id] || 0);
      const cls = ['kab-dock-item'];
      if (activeId === id) cls.push('is-active');
      if (meta.isPrimaryCta) cls.push('is-center-cta');
      return `
        <button type="button" class="${cls.join(' ')}" ${activeId === id ? 'aria-current="page"' : ''} data-dock-tab="${id === 'training' ? 'checkin' : id}" aria-label="${escAttr(dockAriaLabel(meta))}">
          ${meta.svg}
          <span class="kab-dock-lbl">${dockLabel(meta)}</span>
          ${bCnt > 0 ? `<span class="kab-dock-badge">${bCnt}</span>` : ''}
        </button>
      `;
    }).join('') + `
      <button type="button" class="kab-dock-item ${!directSet.has(activeId) ? 'is-active' : ''}" id="admin-dock-more-btn" aria-expanded="false" aria-controls="admin-dock-sheet">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/></svg>
        <span class="kab-dock-lbl">${(window.TBTAdminCore && window.TBTAdminCore.t) ? window.TBTAdminCore.t('nav.more') : 'Mehr'}</span>
      </button>
    `;

    const sheetBtnsHtml = sheetItems.map((meta) => {
      const bCnt = Number(badges[meta.id] || 0);
      return `<button type="button" class="kab-dock-sheet-btn ${activeId === meta.id ? 'is-active' : ''}" data-dock-tab="${meta.id}"><span class="dock-sheet-item"><span class="dock-sheet-svg" aria-hidden="true">${meta.svg || ''}</span><span>${dockSheetLabel(meta)}</span></span>${bCnt > 0 ? ` <span class="pill pill-red" style="margin-left:auto;">${bCnt}</span>` : ''}</button>`;
    }).join('');

    sheetEl.innerHTML = sheetBtnsHtml + `
      ${sheetBtnsHtml ? '<div class="kab-dock-sheet-sep"></div>' : ''}
      ${owner ? '<button type="button" class="kab-dock-sheet-btn" id="dock-shortcut-custom">Dock-Menü anordnen</button>' : ''}
      <a class="kab-dock-sheet-btn" href="/dashboard">Mein Kabinett</a>
      <a class="kab-dock-sheet-btn" href="/turnier">Öffentliche Turnier-Tabelle</a>
      <a class="kab-dock-sheet-btn" href="/#shop">Öffentlicher Team-Shop</a>
      <a class="kab-dock-sheet-btn" href="/">Startseite</a>
    `;

    const moreBtn = document.getElementById('admin-dock-more-btn');
    if (moreBtn) {
      moreBtn.addEventListener('click', () => {
        const open = sheetEl.classList.toggle('is-open');
        const bd = document.getElementById('admin-dock-backdrop');
        if (bd) bd.classList.toggle('is-open', Boolean(open));
        moreBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
      });
    }
    dockEl.querySelectorAll('[data-dock-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        closeAdminDockSheet();
        if (typeof setAdminTab === 'function') setAdminTab(btn.dataset.dockTab);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
    });
    sheetEl.querySelectorAll('[data-dock-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        closeAdminDockSheet();
        if (typeof setAdminTab === 'function') setAdminTab(btn.dataset.dockTab);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
    });
    const sc = document.getElementById('dock-shortcut-custom');
    if (sc) {
      sc.addEventListener('click', () => {
        closeAdminDockSheet();
        if (typeof setAdminTab === 'function') setAdminTab('settings');
        if (typeof setSettingsSubtab === 'function') setSettingsSubtab('site');
        setTimeout(() => {
          document.getElementById('dock-config-card')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 80);
      });
    }
  }

  function renderDockConfigEditor() {
    const listEl = document.getElementById('dock-config-list');
    if (!listEl || typeof currentThemeDraft === 'undefined') return;
    const direct = Array.isArray(currentThemeDraft.adminDock)
      ? currentThemeDraft.adminDock.filter((id) => ADMIN_DOCK_CATALOG.some((x) => x.id === id))
      : ['members', 'checkin', 'payments', 'turnier'];
    currentThemeDraft.adminDock = direct;

    const directMetas = direct.map((id) => ADMIN_DOCK_CATALOG.find((x) => x.id === id)).filter(Boolean);
    const otherMetas = ADMIN_DOCK_CATALOG.filter((x) => !direct.includes(x.id));

    listEl.innerHTML = [
      ...directMetas.map((m, idx) => `
        <div class="flat-list-row" style="gap:8px;">
          <div>
            <strong>${idx + 1}. ${m.sheetLabel}</strong>
            <div class="small muted">Direkt im Bottom-Dock</div>
          </div>
          <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;">
            <button type="button" class="btn btn-ghost btn-sm" data-dock-up="${m.id}" ${idx === 0 ? 'disabled' : ''} aria-label="Nach oben">↑</button>
            <button type="button" class="btn btn-ghost btn-sm" data-dock-down="${m.id}" ${idx === directMetas.length - 1 ? 'disabled' : ''} aria-label="Nach unten">↓</button>
            <button type="button" class="btn btn-ghost btn-sm" data-dock-remove="${m.id}" ${directMetas.length <= 2 ? 'disabled' : ''}>In „Mehr“</button>
          </div>
        </div>
      `),
      ...otherMetas.map((m) => `
        <div class="flat-list-row" style="gap:8px;opacity:0.82;">
          <div>
            <strong>${m.sheetLabel}</strong>
            <div class="small muted">Aktuell unter „Mehr“</div>
          </div>
          <button type="button" class="btn btn-gold btn-sm" data-dock-add="${m.id}" ${directMetas.length >= 5 ? 'disabled' : ''}>+ Ins Dock</button>
        </div>
      `),
    ].join('');

    listEl.querySelectorAll('[data-dock-up]').forEach((b) => {
      b.addEventListener('click', () => {
        const i = currentThemeDraft.adminDock.indexOf(b.dataset.dockUp);
        if (i > 0) {
          const arr = [...currentThemeDraft.adminDock];
          [arr[i - 1], arr[i]] = [arr[i], arr[i - 1]];
          currentThemeDraft.adminDock = arr;
          renderDockConfigEditor();
          renderAdminDock();
        }
      });
    });
    listEl.querySelectorAll('[data-dock-down]').forEach((b) => {
      b.addEventListener('click', () => {
        const i = currentThemeDraft.adminDock.indexOf(b.dataset.dockDown);
        if (i !== -1 && i < currentThemeDraft.adminDock.length - 1) {
          const arr = [...currentThemeDraft.adminDock];
          [arr[i], arr[i + 1]] = [arr[i + 1], arr[i]];
          currentThemeDraft.adminDock = arr;
          renderDockConfigEditor();
          renderAdminDock();
        }
      });
    });
    listEl.querySelectorAll('[data-dock-remove]').forEach((b) => {
      b.addEventListener('click', () => {
        if (currentThemeDraft.adminDock.length <= 2) return;
        currentThemeDraft.adminDock = currentThemeDraft.adminDock.filter((x) => x !== b.dataset.dockRemove);
        renderDockConfigEditor();
        renderAdminDock();
      });
    });
    listEl.querySelectorAll('[data-dock-add]').forEach((b) => {
      b.addEventListener('click', () => {
        if (currentThemeDraft.adminDock.length >= 5) return;
        if (!currentThemeDraft.adminDock.includes(b.dataset.dockAdd)) {
          currentThemeDraft.adminDock = [...currentThemeDraft.adminDock, b.dataset.dockAdd];
          renderDockConfigEditor();
          renderAdminDock();
        }
      });
    });
  }

  function initQuickBar() {
    const bar = document.getElementById('club-quick-bar');
    if (!bar) return;

    const btnMember = document.getElementById('qbar-new-member');
    const btnQr = document.getElementById('qbar-qr');
    const btnPay = document.getElementById('qbar-payments');
    const btnShop = document.getElementById('qbar-shop');
    const todayPill = document.getElementById('club-today-pill');

    if (btnMember) {
      btnMember.addEventListener('click', () => {
        if (typeof setAdminTab === 'function') setAdminTab('members');
        const toggle = document.getElementById('toggle-create-member-btn');
        const card = document.getElementById('create-member-card');
        if (card && card.style.display === 'none' && toggle) {
          toggle.click();
        }
        setTimeout(() => card?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
      });
    }
    if (btnQr) {
      btnQr.addEventListener('click', () => {
        if (typeof setAdminTab === 'function') setAdminTab('checkin');
        setTimeout(() => document.getElementById('qr-card')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
      });
    }
    if (btnPay) {
      btnPay.addEventListener('click', () => {
        if (typeof setAdminTab === 'function') setAdminTab('payments');
      });
    }
    if (btnShop) {
      btnShop.addEventListener('click', () => {
        if (typeof setAdminTab === 'function') setAdminTab('shop');
      });
    }
    if (todayPill) {
      todayPill.addEventListener('click', () => {
        if (typeof setAdminTab === 'function') setAdminTab('checkin');
      });
    }

    // Keep owner-only quick actions in sync after overview loads
    const syncQuickBar = () => {
      const owner = typeof isOwnerState !== 'undefined' && Boolean(isOwnerState);
      if (btnMember) btnMember.style.display = owner ? '' : 'none';
      if (btnPay) btnPay.style.display = owner ? '' : 'none';

      const awaitingVal = document.getElementById('kpi-val-awaiting');
      const awaitingNum = awaitingVal ? parseInt(awaitingVal.textContent || '0', 10) : 0;
      const awaitingTile = document.getElementById('kpi-tile-awaiting');
      if (awaitingTile) awaitingTile.classList.toggle('is-urgent', awaitingNum > 0);
      if (btnPay) btnPay.classList.toggle('is-urgent', awaitingNum > 0);

      if (todayPill) {
        const src = document.getElementById('checklist-session-text');
        const txt = src ? (src.textContent || '').trim() : '';
        if (txt && !txt.startsWith('Lade ')) {
          todayPill.textContent = txt.length > 42 ? txt.slice(0, 41) + '…' : txt;
          todayPill.style.display = '';
        }
      }
    };

    const obsTarget = document.getElementById('kpi-val-members');
    const sessTarget = document.getElementById('checklist-session-text');
    if (typeof MutationObserver !== 'undefined') {
      const mo = new MutationObserver(syncQuickBar);
      if (obsTarget) mo.observe(obsTarget, { childList: true, characterData: true, subtree: true });
      if (sessTarget) mo.observe(sessTarget, { childList: true, characterData: true, subtree: true });
    }
    syncQuickBar();
  }

  window.ADMIN_DOCK_CATALOG = ADMIN_DOCK_CATALOG;
  window.closeAdminDockSheet = closeAdminDockSheet;
  window.renderAdminDock = renderAdminDock;
  window.renderDockConfigEditor = renderDockConfigEditor;

  const bd = document.getElementById('admin-dock-backdrop');
  if (bd) bd.addEventListener('click', closeAdminDockSheet);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeAdminDockSheet(); });

  const saveDockBtn = document.getElementById('dock-save-btn');
  if (saveDockBtn) {
    saveDockBtn.addEventListener('click', async () => {
      const st = document.getElementById('dock-config-status');
      saveDockBtn.disabled = true;
      saveDockBtn.textContent = 'Speichere...';
      const r = await window.TBTAuth.apiFetch('/api/admin/theme', {
        method: 'POST',
        body: JSON.stringify(currentThemeDraft),
      });
      const d = await r.json().catch(() => ({}));
      saveDockBtn.disabled = false;
      saveDockBtn.textContent = 'Dock speichern';
      if (st) {
        st.style.display = 'block';
        st.className = `inline-status ${r.ok ? 'is-ok' : 'is-error'}`;
        st.textContent = r.ok ? 'Dock-Menü & Reihenfolge gespeichert.' : (d.error || 'Speichern fehlgeschlagen.');
        if (r.ok) setTimeout(() => { st.style.display = 'none'; }, 3500);
      }
      if (r.ok && d.theme) {
        currentThemeDraft = { ...currentThemeDraft, ...d.theme };
        renderDockConfigEditor();
        renderAdminDock();
      }
    });
  }

  renderDockConfigEditor();
  renderAdminDock();
  initQuickBar();
})();
