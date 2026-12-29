/* TBT Fight Club — Phase 1 Shell: Desktop Sidebar, URL Router, Global Search & Real-Data Dashboard */
(function () {
  const ROUTE_TO_TAB = {
    '/admin': 'dashboard',
    '/admin/dashboard': 'dashboard',
    '/admin/members': 'members',
    '/admin/mitglieder': 'members',
    '/admin/training': 'checkin',
    '/admin/checkin': 'checkin',
    '/admin/team': 'trainers',
    '/admin/finance': 'payments',
    '/admin/shop': 'shop',
    '/admin/tournaments': 'turnier',
    '/admin/communication': 'blog',
    '/admin/analytics': 'analytics',
    '/admin/settings': 'settings',
  };

  const TAB_TO_ROUTE = {
    dashboard: '/admin/dashboard',
    members: '/admin/members',
    checkin: '/admin/training',
    trainers: '/admin/team',
    payments: '/admin/finance',
    shop: '/admin/shop',
    turnier: '/admin/tournaments',
    blog: '/admin/communication',
    analytics: '/admin/analytics',
    settings: '/admin/settings',
  };

  const SIDEBAR_GROUPS = [
    {
      label: 'Übersicht',
      items: [
        { tab: 'dashboard', label: 'Dashboard', icon: 'home' },
      ],
    },
    {
      label: 'Club',
      items: [
        { tab: 'members', label: 'Mitglieder', icon: 'users' },
        { tab: 'checkin', label: 'Training & Check-In', icon: 'qr' },
        { tab: 'trainers', label: 'Team & Trainer', icon: 'star' },
      ],
    },
    {
      label: 'Verwaltung',
      items: [
        { tab: 'payments', label: 'Finanzen', icon: 'card', ownerOnly: true },
        { tab: 'shop', label: 'Shop', icon: 'bag' },
      ],
    },
    {
      label: 'Sport & Kommunikation',
      items: [
        { tab: 'turnier', label: 'Turniere', icon: 'trophy' },
        { tab: 'blog', label: 'Kommunikation', icon: 'file' },
      ],
    },
    {
      label: 'System',
      items: [
        { tab: 'analytics', label: 'Statistiken', icon: 'chart' },
        { tab: 'settings', label: 'Einstellungen', icon: 'settings' },
      ],
    },
  ];

  const ICONS = {
    home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/></svg>',
    users: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>',
    qr: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3h-3z"/><path d="M20 14v7h-6"/></svg>',
    star: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2l3 7h7l-5.5 4.2 2.1 6.8L12 16l-6.6 4 2.1-6.8L2 9h7z"/></svg>',
    card: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="5" width="20" height="14" rx="2"/><line x1="2" y1="10" x2="22" y2="10"/></svg>',
    bag: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/><line x1="3" y1="6" x2="21" y2="6"/><path d="M16 10a4 4 0 0 1-8 0"/></svg>',
    trophy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/></svg>',
    file: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>',
    chart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 20V10"/><path d="M12 20V4"/><path d="M6 20v-6"/></svg>',
    settings: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>',
  };

  function safeEsc(s) {
    return typeof esc === 'function'
      ? esc(s)
      : String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function isOwner() {
    return typeof isOwnerState !== 'undefined' && Boolean(isOwnerState);
  }

  function getTodayYmdVienna() {
    if (typeof viennaDateKey === 'function') return viennaDateKey(new Date());
    return new Date().toISOString().slice(0, 10);
  }

  function renderSidebar() {
    const nav = document.getElementById('admin-sidebar-nav');
    if (!nav) return;
    const owner = isOwner();
    const active = typeof activeAdminTab === 'string' ? activeAdminTab : 'dashboard';
    const badges = window.__tbtDockBadges || { turnier: 0, payments: 0 };
    const shopBadge = document.getElementById('tab-badge-shop-open');
    const shopCnt = shopBadge && shopBadge.style.display !== 'none' ? Number(shopBadge.textContent || 0) : 0;

    nav.innerHTML = SIDEBAR_GROUPS.map((grp) => {
      const visible = grp.items.filter((it) => !it.ownerOnly || owner);
      if (!visible.length) return '';
      return `
        <div class="sb-group">
          <div class="sb-group-lbl">${safeEsc(grp.label)}</div>
          ${visible.map((it) => {
            const cnt = it.tab === 'shop' ? shopCnt : Number(badges[it.tab] || 0);
            return `
              <button type="button" class="sb-item ${active === it.tab ? 'is-active' : ''}" data-sb-tab="${it.tab}" title="${safeEsc(it.label)}">
                ${ICONS[it.icon] || ''}
                <span class="sb-item-lbl">${safeEsc(it.label)}</span>
                ${cnt > 0 ? `<span class="sb-badge">${cnt}</span>` : ''}
              </button>
            `;
          }).join('')}
        </div>
      `;
    }).join('');

    nav.querySelectorAll('[data-sb-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (typeof setAdminTab === 'function') setAdminTab(btn.dataset.sbTab);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
    });
  }

  function renderDashboardOverview() {
    const panel = document.getElementById('tab-panel-dashboard');
    if (!panel) return;
    const members = Array.isArray(typeof allMembersCache !== 'undefined' ? allMembersCache : null) ? allMembersCache : [];
    const sessions = Array.isArray(typeof sessionsCache !== 'undefined' ? sessionsCache : null) ? sessionsCache : [];
    const todayYmd = getTodayYmdVienna();
    const todaySessions = sessions.filter((s) => {
      if (!s || !s.starts_at) return false;
      const ymd = typeof viennaDateKey === 'function' ? viennaDateKey(s.starts_at) : String(s.starts_at).slice(0, 10);
      return ymd === todayYmd;
    });

    const activeTariffCount = members.filter((m) => (m.subscription_status || m.subscription?.status) === 'active').length;
    const pausedCount = members.filter((m) => (m.subscription_status || m.subscription?.status) === 'paused').length;
    const noTariffCount = Math.max(0, members.length - activeTariffCount - pausedCount);
    const awaitingNum = parseInt(document.getElementById('kpi-val-awaiting')?.textContent || '0', 10) || 0;
    const tournBadge = document.getElementById('tab-badge-tourn-pending');
    const tournPending = tournBadge && tournBadge.style.display !== 'none' ? (parseInt(tournBadge.textContent || '0', 10) || 0) : 0;
    const shopBadge = document.getElementById('tab-badge-shop-open');
    const shopOpen = shopBadge && shopBadge.style.display !== 'none' ? (parseInt(shopBadge.textContent || '0', 10) || 0) : 0;

    const tasks = [];
    if (isOwner() && awaitingNum > 0) {
      tasks.push({ label: `${awaitingNum} Überweisung(en) zur Prüfung`, tab: 'payments', urgent: true });
    }
    if (tournPending > 0) {
      tasks.push({ label: tournPending === 1 ? '1 offene Turnieranmeldung' : `${tournPending} offene Turnieranmeldungen`, tab: 'turnier', urgent: true });
    }
    if (shopOpen > 0) {
      tasks.push({ label: `${shopOpen} offene Shop-Bestellung(en)`, tab: 'shop', urgent: false });
    }

    const todayEl = document.getElementById('dash-today-sessions');
    if (todayEl) {
      if (!sessions.length) {
        todayEl.innerHTML = '<p class="small muted">Trainingsdaten werden geladen…</p>';
      } else if (!todaySessions.length) {
        todayEl.innerHTML = '<p class="small muted">Heute sind keine Trainingseinheiten geplant.</p>';
      } else {
        todayEl.innerHTML = todaySessions.map((s) => {
          const timeStr = typeof fmtTimeOnlyVienna === 'function' ? fmtTimeOnlyVienna(s.starts_at) : '';
          const name = s.class_name || s.class_types?.name || 'Training';
          const mat = s.mat ? ` · ${safeEsc(s.mat)}` : '';
          const cancelled = Boolean(s.cancelled);
          const cnt = Number(s.attendance_count || 0);
          return `
            <div class="flat-list-row" style="gap:10px;">
              <div>
                <strong>${safeEsc(timeStr)} · ${safeEsc(name)}${cancelled ? ' (Abgesagt)' : ''}</strong>
                <div class="small muted">${cnt === 1 ? '1 Check-in' : `${cnt} Check-ins`}${mat}</div>
              </div>
              <button type="button" class="btn btn-ghost btn-sm" data-dash-session="${safeEsc(s.id)}">Öffnen</button>
            </div>
          `;
        }).join('');
        todayEl.querySelectorAll('[data-dash-session]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const target = sessions.find((x) => String(x.id) === btn.dataset.dashSession);
            if (typeof setAdminTab === 'function') setAdminTab('checkin');
            if (target && typeof selectSession === 'function') selectSession(target);
          });
        });
      }
    }

    const tasksEl = document.getElementById('dash-open-tasks');
    if (tasksEl) {
      if (!tasks.length) {
        tasksEl.innerHTML = '<p class="small muted">Aktuell keine offenen Prüfungen oder Bestellungen.</p>';
      } else {
        tasksEl.innerHTML = tasks.map((t) => `
          <div class="flat-list-row" style="gap:10px;">
            <strong>${safeEsc(t.label)}</strong>
            <button type="button" class="btn ${t.urgent ? 'btn-red' : 'btn-gold'} btn-sm" data-dash-tab="${t.tab}">Ansehen</button>
          </div>
        `).join('');
        tasksEl.querySelectorAll('[data-dash-tab]').forEach((btn) => {
          btn.addEventListener('click', () => {
            if (typeof setAdminTab === 'function') setAdminTab(btn.dataset.dashTab);
          });
        });
      }
    }

    const setTxt = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = String(val); };
    setTxt('dash-stat-total', members.length || '–');
    setTxt('dash-stat-active', members.length ? activeTariffCount : '–');
    setTxt('dash-stat-paused', members.length ? pausedCount : '–');
    setTxt('dash-stat-notariff', members.length ? noTariffCount : '–');
  }

  function initGlobalSearch() {
    const input = document.getElementById('admin-global-search');
    const results = document.getElementById('admin-global-search-results');
    if (!input || !results) return;

    let timer = null;
    let activeIdx = -1;
    let flatHits = [];
    let reqSeq = 0;

    const close = () => {
      results.style.display = 'none';
      results.innerHTML = '';
      activeIdx = -1;
      flatHits = [];
    };

    const activate = (h) => {
      close();
      if (!h) return;
      if (typeof setAdminTab === 'function') setAdminTab(h.tab);
      if (h.query) {
        const ms = document.getElementById('members-search');
        if (ms) { ms.value = h.query; ms.dispatchEvent(new Event('input')); }
      }
      if (h.tab === 'members' && h.id && typeof window.openMemberProfile === 'function') {
        setTimeout(() => window.openMemberProfile(h.id), 40);
      }
      if (h.sessionId && typeof selectSession === 'function') {
        const sessions = Array.isArray(typeof sessionsCache !== 'undefined' ? sessionsCache : null) ? sessionsCache : [];
        const target = sessions.find((x) => String(x.id) === String(h.sessionId));
        if (target) selectSession(target);
      }
    };

    const renderGroups = (groups) => {
      flatHits = [];
      activeIdx = -1;
      if (!groups.length) {
        results.innerHTML = '<div class="gsearch-empty">Keine Treffer.</div>';
        results.style.display = 'block';
        return;
      }
      let idx = 0;
      results.innerHTML = groups.map((g) => `
        <div class="gsearch-group-lbl">${safeEsc(g.label)}</div>
        ${(g.items || []).map((it) => {
          flatHits.push(it);
          const myIdx = idx++;
          return `
            <button type="button" class="gsearch-item" data-gs-idx="${myIdx}">
              <span class="gsearch-type">${safeEsc(g.label)}</span>
              <span class="gsearch-main"><strong>${safeEsc(it.title)}</strong>${it.subtitle ? ` <span class="muted small">${safeEsc(it.subtitle)}</span>` : ''}</span>
            </button>
          `;
        }).join('')}
      `).join('');
      results.querySelectorAll('[data-gs-idx]').forEach((btn) => {
        btn.addEventListener('click', () => activate(flatHits[Number(btn.dataset.gsIdx)]));
      });
      results.style.display = 'block';
    };

    const runLocalFallback = (q) => {
      const ql = q.toLowerCase();
      const groups = [];
      const members = Array.isArray(typeof allMembersCache !== 'undefined' ? allMembersCache : null) ? allMembersCache : [];
      const mh = members.filter((m) =>
        `${m.full_name || ''} ${m.email || ''} ${m.phone || ''} ${m.invite_code || ''}`.toLowerCase().includes(ql)
      ).slice(0, 5).map((m) => ({
        title: m.full_name || 'Ohne Namen', subtitle: m.phone || m.email || '', tab: 'members', query: m.full_name || '',
      }));
      if (mh.length) groups.push({ label: 'Mitglieder', items: mh });
      renderGroups(groups);
    };

    const runSearch = async () => {
      const q = (input.value || '').trim();
      if (q.length < 2) { close(); return; }
      const seq = ++reqSeq;
      results.innerHTML = '<div class="gsearch-empty">Suche…</div>';
      results.style.display = 'block';
      try {
        const res = await window.TBTAuth.apiFetch(`/api/admin/search?q=${encodeURIComponent(q)}`);
        if (seq !== reqSeq) return;
        if (!res.ok) { runLocalFallback(q); return; }
        const data = await res.json().catch(() => ({}));
        if (seq !== reqSeq) return;
        renderGroups(Array.isArray(data.groups) ? data.groups : []);
      } catch {
        if (seq === reqSeq) runLocalFallback(q);
      }
    };

    const updateFocus = () => {
      results.querySelectorAll('.gsearch-item').forEach((el, i) => {
        el.classList.toggle('is-focused', i === activeIdx);
      });
    };

    input.addEventListener('input', () => {
      clearTimeout(timer);
      timer = setTimeout(runSearch, 280);
    });
    input.addEventListener('focus', () => {
      if ((input.value || '').trim().length >= 2) runSearch();
    });
    input.addEventListener('keydown', (e) => {
      if (!flatHits.length) return;
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        activeIdx = (activeIdx + 1) % flatHits.length;
        updateFocus();
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        activeIdx = (activeIdx - 1 + flatHits.length) % flatHits.length;
        updateFocus();
      } else if (e.key === 'Enter' && activeIdx >= 0) {
        e.preventDefault();
        activate(flatHits[activeIdx]);
      } else if (e.key === 'Escape') {
        close();
      }
    });
    document.addEventListener('click', (e) => {
      if (!results.contains(e.target) && e.target !== input) close();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === '/' && !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName || '')) {
        e.preventDefault();
        input.focus();
      } else if (e.key === 'Escape') {
        close();
      }
    });
  }

  function wrapSetAdminTab() {
    if (typeof window.setAdminTab !== 'function' || window.__tbtShellWrapped) return;
    const orig = window.setAdminTab;
    window.__tbtShellWrapped = true;

    window.setAdminTab = function (tab, opts = {}) {
      if (tab === 'dashboard') {
        activeAdminTab = 'dashboard';
        try { localStorage.setItem('tbt_admin_active_tab', 'dashboard'); } catch {}
        document.querySelectorAll('.admin-tab-btn').forEach((btn) => {
          const active = btn.dataset.tab === 'dashboard';
          btn.classList.toggle('is-active', active);
          btn.setAttribute('aria-selected', active ? 'true' : 'false');
        });
        document.querySelectorAll('.admin-tab-panel').forEach((panel) => {
          panel.classList.toggle('is-active', panel.id === 'tab-panel-dashboard');
        });
        renderDashboardOverview();
        if (typeof renderAdminDock === 'function') renderAdminDock();
      } else {
        orig(tab);
      }
      renderSidebar();
      if (!opts.skipHistory && TAB_TO_ROUTE[activeAdminTab] && window.location.pathname !== TAB_TO_ROUTE[activeAdminTab]) {
        try { window.history.pushState({ tab: activeAdminTab }, '', TAB_TO_ROUTE[activeAdminTab]); } catch {}
      }
    };
  }

  function initSidebarToggle() {
    const btn = document.getElementById('admin-sidebar-toggle');
    const shell = document.getElementById('admin-shell');
    if (!btn || !shell) return;
    try {
      if (localStorage.getItem('tbt_admin_sidebar_collapsed') === '1') {
        shell.classList.add('is-sidebar-collapsed');
      }
    } catch {}
    btn.addEventListener('click', () => {
      const collapsed = shell.classList.toggle('is-sidebar-collapsed');
      try { localStorage.setItem('tbt_admin_sidebar_collapsed', collapsed ? '1' : '0'); } catch {}
    });
  }

  function init() {
    wrapSetAdminTab();
    initSidebarToggle();
    initGlobalSearch();

    // Sync initial tab from real URL path
    const normPath = window.location.pathname !== '/' ? window.location.pathname.replace(/\/+$/, '') : '/';
    const urlTab = ROUTE_TO_TAB[normPath];
    if (urlTab && typeof window.setAdminTab === 'function') {
      window.setAdminTab(urlTab, { skipHistory: true });
    } else {
      renderSidebar();
      renderDashboardOverview();
    }

    window.addEventListener('popstate', () => {
      const np = window.location.pathname !== '/' ? window.location.pathname.replace(/\/+$/, '') : '/';
      const t = ROUTE_TO_TAB[np] || 'dashboard';
      if (typeof window.setAdminTab === 'function') window.setAdminTab(t, { skipHistory: true });
    });

    // Keep sidebar & dashboard synced when live overview updates KPI DOM nodes
    const obsTarget = document.getElementById('kpi-val-members');
    if (typeof MutationObserver !== 'undefined' && obsTarget) {
      new MutationObserver(() => {
        renderSidebar();
        renderDashboardOverview();
      }).observe(obsTarget, { childList: true, characterData: true, subtree: true });
    }
  }

  window.renderAdminSidebar = renderSidebar;
  window.renderDashboardOverview = renderDashboardOverview;
  /* badge-sync-observer */
  if (typeof MutationObserver === 'function') {
    ['tab-badge-turnier-pending', 'tab-badge-shop-open'].forEach((id) => {
      const el = document.getElementById(id);
      if (!el) return;
      new MutationObserver(() => renderDashboardOverview()).observe(el, { childList: true, characterData: true, attributes: true, subtree: true });
    });
  }

  init();
})();
