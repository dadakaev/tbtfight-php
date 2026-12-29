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
      tasks.push({ label: `${tournPending} offene Turnier-Anmeldung(en)`, tab: 'turnier', urgent: true });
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
                <div class="small muted">${cnt} Check-In(s)${mat}</div>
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

    const close = () => { results.style.display = 'none'; results.innerHTML = ''; };

    const run = () => {
      const q = (input.value || '').trim().toLowerCase();
      if (q.length < 2) { close(); return; }
      const hits = [];

      const members = Array.isArray(typeof allMembersCache !== 'undefined' ? allMembersCache : null) ? allMembersCache : [];
      members.filter((m) =>
        `${m.full_name || ''} ${m.email || ''} ${m.phone || ''} ${m.invite_code || ''}`.toLowerCase().includes(q)
      ).slice(0, 5).forEach((m) => {
        hits.push({ type: 'Mitglied', title: m.full_name || 'Ohne Namen', sub: m.phone || m.email || '', tab: 'members', memberQ: m.full_name || '' });
      });

      const sessions = Array.isArray(typeof sessionsCache !== 'undefined' ? sessionsCache : null) ? sessionsCache : [];
      sessions.filter((s) =>
        `${s.class_name || s.class_types?.name || ''} ${s.mat || ''} ${s.location || ''}`.toLowerCase().includes(q)
      ).slice(0, 3).forEach((s) => {
        hits.push({ type: 'Training', title: s.class_name || s.class_types?.name || 'Training', sub: s.mat || '', tab: 'checkin', sessionId: s.id });
      });

      const posts = Array.isArray(typeof adminBlogPosts !== 'undefined' ? adminBlogPosts : null) ? adminBlogPosts : [];
      posts.filter((p) => `${p.title || ''} ${p.slug || ''}`.toLowerCase().includes(q)).slice(0, 3).forEach((p) => {
        hits.push({ type: 'Artikel', title: p.title || 'Beitrag', sub: p.published ? 'Veröffentlicht' : 'Entwurf', tab: 'blog' });
      });

      if (!hits.length) {
        results.innerHTML = '<div class="gsearch-empty">Keine Treffer.</div>';
      } else {
        results.innerHTML = hits.map((h, i) => `
          <button type="button" class="gsearch-item" data-gs-idx="${i}">
            <span class="gsearch-type">${safeEsc(h.type)}</span>
            <span class="gsearch-main"><strong>${safeEsc(h.title)}</strong>${h.sub ? ` <span class="muted small">${safeEsc(h.sub)}</span>` : ''}</span>
          </button>
        `).join('');
        results.querySelectorAll('[data-gs-idx]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const h = hits[Number(btn.dataset.gsIdx)];
            close();
            if (!h) return;
            if (typeof setAdminTab === 'function') setAdminTab(h.tab);
            if (h.memberQ) {
              const ms = document.getElementById('members-search');
              if (ms) { ms.value = h.memberQ; ms.dispatchEvent(new Event('input')); }
            }
            if (h.sessionId && typeof selectSession === 'function') {
              const target = sessions.find((x) => String(x.id) === String(h.sessionId));
              if (target) selectSession(target);
            }
          });
        });
      }
      results.style.display = 'block';
    };

    input.addEventListener('input', run);
    input.addEventListener('focus', run);
    document.addEventListener('click', (e) => {
      if (!results.contains(e.target) && e.target !== input) close();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === '/' && document.activeElement?.tagName !== 'INPUT' && document.activeElement?.tagName !== 'TEXTAREA') {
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

  init();
})();
