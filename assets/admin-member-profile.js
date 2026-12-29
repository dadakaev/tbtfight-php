/* TBT Fight Club — Zentrale Digitale Mitgliederakte (MEM-001) */
(function () {
  const escHtml = (s) => (typeof esc === 'function'
    ? esc(s)
    : String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])));

  const isOwner = () => typeof isOwnerState !== 'undefined' && Boolean(isOwnerState);

  const fmtDate = (iso) => {
    if (!iso) return '–';
    try { return new Date(iso).toLocaleDateString('de-AT'); } catch { return String(iso).slice(0, 10); }
  };

  const fmtEurLocal = (v) => {
    const n = Number(v || 0);
    return Number.isFinite(n) ? `${n.toFixed(2).replace('.', ',')} €` : '0,00 €';
  };

  const TABS = [
    { id: 'overview', label: 'Übersicht' },
    { id: 'membership', label: 'Mitgliedschaft' },
    { id: 'training', label: 'Training' },
    { id: 'progress', label: 'Entwicklung' },
    { id: 'finance', label: 'Finanzen', ownerOnly: true },
    { id: 'tournaments', label: 'Wettkämpfe' },
    { id: 'docs', label: 'Dokumente' },
    { id: 'notes', label: 'Notizen' },
  ];

  let currentMember = null;
  let currentTab = 'overview';
  let currentHistory = null;
  let historyLoading = false;
  let historyError = '';

  function ensureModal() {
    let el = document.getElementById('member-profile-modal');
    if (el) return el;
    el = document.createElement('div');
    el.id = 'member-profile-modal';
    el.className = 'mp-backdrop';
    el.style.display = 'none';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'true');
    el.setAttribute('aria-label', 'Digitale Mitgliederakte');
    el.innerHTML = `
      <div class="mp-dialog">
        <div class="mp-header">
          <div class="mp-avatar" id="mp-avatar">?</div>
          <div class="mp-head-copy">
            <h3 id="mp-name">–</h3>
            <div class="mp-meta" id="mp-meta"></div>
          </div>
          <button type="button" class="btn btn-ghost btn-sm" id="mp-close" aria-label="Schließen">×</button>
        </div>
        <div class="mp-quick" id="mp-quick"></div>
        <div class="mp-tabs" id="mp-tabs" role="tablist"></div>
        <div class="mp-body" id="mp-body"></div>
      </div>
    `;
    document.body.appendChild(el);
    el.addEventListener('click', (e) => { if (e.target === el) close(); });
    document.getElementById('mp-close').addEventListener('click', close);
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && el.style.display !== 'none') close();
    });
    return el;
  }

  function close() {
    const el = document.getElementById('member-profile-modal');
    if (el) el.style.display = 'none';
  }

  function initials(name) {
    return String(name || '?').trim().split(/\s+/).slice(0, 2).map((p) => p[0] || '').join('').toUpperCase() || '?';
  }

  function renderTabs() {
    const tabsEl = document.getElementById('mp-tabs');
    if (!tabsEl) return;
    const owner = isOwner();
    tabsEl.innerHTML = TABS
      .filter((t) => !t.ownerOnly || owner)
      .map((t) => `<button type="button" class="mp-tab ${currentTab === t.id ? 'is-active' : ''}" role="tab" data-mp-tab="${t.id}">${escHtml(t.label)}</button>`)
      .join('');
    tabsEl.querySelectorAll('[data-mp-tab]').forEach((b) => {
      b.addEventListener('click', () => {
        currentTab = b.dataset.mpTab;
        renderTabs();
        renderBody();
      });
    });
  }

  function renderBody() {
    const body = document.getElementById('mp-body');
    if (!body || !currentMember) return;
    const m = currentMember;
    const owner = isOwner();
    const sub = m.subscription || null;

    if (currentTab === 'overview') {
      body.innerHTML = `
        <div class="mp-grid">
          <div class="mp-field"><span class="small muted">Name</span><strong>${escHtml(m.full_name || '–')}</strong></div>
          <div class="mp-field"><span class="small muted">Rolle</span><strong>${escHtml(m.role || 'member')}</strong></div>
          <div class="mp-field"><span class="small muted">Telefon</span><strong>${escHtml(m.phone || '–')}</strong></div>
          <div class="mp-field"><span class="small muted">E-Mail</span><strong>${escHtml(m.email || '–')}</strong></div>
          <div class="mp-field"><span class="small muted">Registriert am</span><strong>${escHtml(fmtDate(m.created_at))}</strong></div>
          <div class="mp-field"><span class="small muted">Mitglieds-ID</span><code>${escHtml(String(m.id || '').slice(0, 8))}</code></div>
          ${owner && m.invite_code ? `<div class="mp-field"><span class="small muted">Offener Einladungscode</span><code>${escHtml(m.invite_code)}</code></div>` : ''}
        </div>
      `;
      return;
    }

    if (currentTab === 'membership') {
      if (!sub && !m.subscription_status) {
        body.innerHTML = '<p class="small muted">Kein aktiver Tarif hinterlegt.</p>';
        return;
      }
      body.innerHTML = `
        <div class="mp-grid">
          <div class="mp-field"><span class="small muted">Status</span><strong>${escHtml(sub?.status || m.subscription_status || '–')}</strong></div>
          <div class="mp-field"><span class="small muted">Kategorie</span><strong>${escHtml(sub?.category || '–')}</strong></div>
          <div class="mp-field"><span class="small muted">Preis / Monat</span><strong>${sub?.price_per_month != null ? escHtml(fmtEurLocal(sub.price_per_month)) : '–'}</strong></div>
          <div class="mp-field"><span class="small muted">Zahlungsart</span><strong>${escHtml(sub?.payment_method || '–')}</strong></div>
        </div>
      `;
      return;
    }

    if (currentTab === 'training') {
      if (historyLoading) { body.innerHTML = '<p class="small muted">Lade Trainingshistorie…</p>'; return; }
      if (historyError) { body.innerHTML = `<p class="small" style="color:var(--red-text);">${escHtml(historyError)}</p>`; return; }
      const rows = Array.isArray(currentHistory) ? currentHistory : [];
      if (!rows.length) { body.innerHTML = '<p class="small muted">Noch keine Check-Ins erfasst.</p>'; return; }
      body.innerHTML = rows.slice(0, 25).map((r) => `
        <div class="flat-list-row" style="gap:8px;">
          <div>
            <strong>${escHtml(r.class_name || r.session_name || 'Training')}</strong>
            <div class="small muted">${escHtml(fmtDate(r.checked_in_at || r.starts_at))}${r.mat ? ` · ${escHtml(r.mat)}` : ''}</div>
          </div>
          <span class="pill pill-gold">${escHtml(r.status || 'ok')}</span>
        </div>
      `).join('');
      return;
    }

    if (currentTab === 'progress') {
      const rows = Array.isArray(currentHistory) ? currentHistory : [];
      const totalPts = rows.reduce((sum, r) => sum + Number(r.performance_points || 0), 0);
      body.innerHTML = `
        <div class="mp-grid">
          <div class="mp-field"><span class="small muted">Check-Ins (Historie)</span><strong>${historyLoading ? '…' : rows.length}</strong></div>
          <div class="mp-field"><span class="small muted">Punkte (Summe)</span><strong>${historyLoading ? '…' : totalPts}</strong></div>
        </div>
        <p class="small muted" style="margin-top:12px;">Gürtelgrade &amp; Graduierungshistorie folgen im Modul <code>GRAD-001</code> (keine Platzhalterwerte).</p>
      `;
      return;
    }

    if (currentTab === 'finance') {
      if (!owner) { body.innerHTML = '<p class="small muted">Kein Zugriff.</p>'; return; }
      const openAmt = Number(m.open_amount || 0);
      body.innerHTML = `
        <div class="mp-grid">
          <div class="mp-field"><span class="small muted">Offene Beiträge</span><strong>${escHtml(fmtEurLocal(openAmt))}</strong></div>
          <div class="mp-field"><span class="small muted">Letzte Zahlung</span><strong>${escHtml(fmtDate(m.last_paid_at))}</strong></div>
        </div>
        ${typeof openCashPanel === 'function' ? `<div style="margin-top:12px;display:flex;gap:8px;flex-wrap:wrap;"><button type="button" class="btn btn-red btn-sm" id="mp-cash-btn">Barzahlung erfassen</button>${typeof openTariffPanel === 'function' ? '<button type="button" class="btn btn-gold btn-sm" id="mp-tariff-btn">Tarif bearbeiten</button>' : ''}</div>` : ''}
      `;
      document.getElementById('mp-cash-btn')?.addEventListener('click', () => { close(); openCashPanel(m.id, m.full_name || 'Mitglied'); });
      document.getElementById('mp-tariff-btn')?.addEventListener('click', () => { close(); openTariffPanel(m); });
      return;
    }

    if (currentTab === 'tournaments') {
      body.innerHTML = '<p class="small muted">Wettkampfhistorie-Verknüpfung folgt in <code>TOUR-001</code> (Turnierdaten bleiben im Turnier-Modul erhalten).</p>';
      return;
    }

    if (currentTab === 'docs') {
      body.innerHTML = '<p class="small muted">Dokumenten-Ablage (Verträge, Einwilligungen) erfordert eine additive Migration in Phase 3.</p>';
      return;
    }

    if (currentTab === 'notes') {
      if (historyLoading) { body.innerHTML = '<p class="small muted">Lade Notizen…</p>'; return; }
      const rows = (Array.isArray(currentHistory) ? currentHistory : []).filter((r) => (r.performance_note || '').trim() !== '');
      if (!rows.length) { body.innerHTML = '<p class="small muted">Keine internen Trainernotizen vorhanden.</p>'; return; }
      body.innerHTML = rows.map((r) => `
        <div class="flat-list-row" style="gap:8px;flex-direction:column;align-items:flex-start;">
          <div class="small muted">${escHtml(fmtDate(r.checked_in_at || r.starts_at))} · ${escHtml(r.class_name || r.session_name || 'Training')}</div>
          <div>${escHtml(r.performance_note)}</div>
        </div>
      `).join('');
    }
  }

  async function loadHistory(profileId) {
    historyLoading = true;
    historyError = '';
    currentHistory = null;
    try {
      const res = await window.TBTAuth.apiFetch(`/api/admin/members/${encodeURIComponent(profileId)}/history`);
      if (!res.ok) {
        historyError = 'Trainingshistorie konnte nicht geladen werden.';
      } else {
        const data = await res.json().catch(() => ({}));
        currentHistory = Array.isArray(data.history) ? data.history : (Array.isArray(data.attendances) ? data.attendances : []);
      }
    } catch {
      historyError = 'Netzwerkfehler beim Laden der Historie.';
    }
    historyLoading = false;
    if (currentMember && String(currentMember.id) === String(profileId)) {
      renderBody();
    }
  }

  function openMemberProfile(profileId, initialTab = 'overview') {
    const members = Array.isArray(typeof allMembersCache !== 'undefined' ? allMembersCache : null) ? allMembersCache : [];
    const m = members.find((x) => String(x.id) === String(profileId));
    if (!m) {
      if (typeof showStatus === 'function') showStatus('Mitglied nicht im Cache gefunden.', 'error');
      return;
    }
    const modal = ensureModal();
    currentMember = m;
    currentTab = (initialTab === 'finance' && !isOwner()) ? 'overview' : initialTab;

    document.getElementById('mp-avatar').textContent = initials(m.full_name);
    document.getElementById('mp-name').textContent = m.full_name || 'Ohne Namen';
    document.getElementById('mp-meta').innerHTML = [
      `<span class="pill pill-gold">${escHtml(m.role || 'member')}</span>`,
      m.subscription_status ? `<span class="pill">${escHtml(m.subscription_status)}</span>` : '',
      `<span class="small muted">#${escHtml(String(m.id || '').slice(0, 8))}</span>`,
    ].filter(Boolean).join(' ');

    const quick = document.getElementById('mp-quick');
    quick.innerHTML = [
      typeof openCashPanel === 'function' ? '<button type="button" class="btn btn-red btn-sm" id="mp-q-cash">Barzahlung</button>' : '',
      isOwner() && typeof openTariffPanel === 'function' ? '<button type="button" class="btn btn-gold btn-sm" id="mp-q-tariff">Tarif</button>' : '',
      '<button type="button" class="btn btn-ghost btn-sm" id="mp-q-checkin">Check-In öffnen</button>',
    ].filter(Boolean).join('');
    document.getElementById('mp-q-cash')?.addEventListener('click', () => { close(); openCashPanel(m.id, m.full_name || 'Mitglied'); });
    document.getElementById('mp-q-tariff')?.addEventListener('click', () => { close(); openTariffPanel(m); });
    document.getElementById('mp-q-checkin')?.addEventListener('click', () => { close(); if (typeof setAdminTab === 'function') setAdminTab('checkin'); });

    modal.style.display = 'flex';
    renderTabs();
    renderBody();
    loadHistory(m.id);
  }

  window.openMemberProfile = openMemberProfile;
})();
