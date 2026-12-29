/* TBT Fight Club — Admin Members, Contracts, Tariffs, Checklist, CSV & Payments Module */
/* Extracted from admin.html — shares global state with main admin script. */

    document.getElementById('qa-close').addEventListener('click', () => {
      document.getElementById('quick-action-card').style.display = 'none';
      qaMemberId = null;
    });

    function openCashPanel(id, name) {
      qaMemberId = id;
      qaMemberName = name;
      document.getElementById('qa-title').textContent = `Barzahlung: ${name}`;
      document.getElementById('qa-cash-form').style.display = 'grid';
      document.getElementById('qa-tariff-form').style.display = 'none';
      document.getElementById('qa-cash-amount').value = '80';
      const card = document.getElementById('quick-action-card');
      card.style.display = 'block';
      card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }

    function openTariffPanel(member) {
      qaMemberId = member.id;
      qaMemberName = member.full_name;
      const cur = member.subscription;
      document.getElementById('qa-title').textContent = `Tarif: ${member.full_name}`;
      document.getElementById('qa-cash-form').style.display = 'none';
      document.getElementById('qa-tariff-form').style.display = 'grid';
      document.getElementById('qa-tariff-cat').value = cur?.category || 'adults';
      document.getElementById('qa-tariff-price').value = String(cur?.price_per_month ?? 80);
      document.getElementById('qa-tariff-method').value = cur?.payment_method || 'bar';
      document.getElementById('qa-tariff-status').value = cur?.status || 'active';
      document.getElementById('qa-tariff-form').dataset.subId = cur?.id || '';
      document.getElementById('qa-tariff-form').dataset.duration = String(cur?.duration_months || 1);
      const card = document.getElementById('quick-action-card');
      card.style.display = 'block';
      card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }

    document.getElementById('qa-cash-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!qaMemberId) return;
      const amount = Number(document.getElementById('qa-cash-amount').value);
      if (!Number.isFinite(amount) || amount <= 0) {
        showStatus('Bitte einen gültigen Betrag größer als 0 eingeben.', 'error');
        return;
      }
      const btn = document.getElementById('qa-cash-submit');
      btn.disabled = true;
      btn.textContent = 'Speichere...';
      const now = new Date();
      const res = await window.TBTAuth.apiFetch('/api/staff/cash-payment', {
        method: 'POST',
        body: JSON.stringify({ profile_id: qaMemberId, year: now.getFullYear(), month: now.getMonth() + 1, amount }),
      });
      const d = await res.json().catch(() => ({}));
      btn.disabled = false;
      btn.textContent = 'Barzahlung speichern';
      if (!res.ok) {
        showStatus(d.error || 'Barzahlung konnte nicht gespeichert werden.', 'error');
        return;
      }
      document.getElementById('quick-action-card').style.display = 'none';
      showStatus(d.status === 'paid' ? `€${amount} Barzahlung für ${qaMemberName} bestätigt.` : `€${amount} Barzahlung für ${qaMemberName} zur Bestätigung gemeldet.`);
      await loadOverview();
    });

    document.getElementById('qa-tariff-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!qaMemberId) return;
      const form = e.target;
      const btn = document.getElementById('qa-tariff-submit');
      btn.disabled = true;
      btn.textContent = 'Speichere...';
      const res = await window.TBTAuth.apiFetch('/api/admin/subscriptions', {
        method: 'POST',
        body: JSON.stringify({
          ...(form.dataset.subId ? { id: form.dataset.subId } : {}),
          profile_id: qaMemberId,
          category: document.getElementById('qa-tariff-cat').value,
          duration_months: Number(form.dataset.duration || 1),
          price_per_month: Number(document.getElementById('qa-tariff-price').value),
          payment_method: document.getElementById('qa-tariff-method').value,
          status: document.getElementById('qa-tariff-status').value || 'active',
        }),
      });
      const d = await res.json().catch(() => ({}));
      btn.disabled = false;
      btn.textContent = 'Tarif speichern';
      if (!res.ok) {
        showStatus(d.error || 'Tarif konnte nicht gespeichert werden.', 'error');
        return;
      }
      document.getElementById('quick-action-card').style.display = 'none';
      showStatus(`Tarif für ${qaMemberName} gespeichert.`);
      await loadOverview();
    });

    async function regenerateCode(profileId, name) {
      const r = await window.TBTAuth.apiFetch(`/api/admin/members/${encodeURIComponent(profileId)}/invite`, { method: 'POST' });
      const data = await r.json().catch(() => ({}));
      if (!r.ok) {
        showStatus(data.error || 'Code konnte nicht erneuert werden.', 'error');
        return;
      }
      showInviteResult(name, data.inviteCode, data.inviteUrl);
      showStatus(`Neuer Einmal-Code für ${name} erstellt.`);
      await loadOverview();
    }

    const CAT_LABELS = { students: 'Student', adults: 'Erwachsene', kids: 'Kinder' };
    const METHOD_LABELS = { bar: 'Bar', ueberweisung: 'Überweisung / Karte', karte: 'Karte', sepa: 'SEPA' };
    const SUB_STATUS_LABELS = { active: 'Aktiv', paused: 'Pausiert', cancelled: 'Beendet', expired: 'Abgelaufen', none: 'Ohne Tarif' };
    const fmtEur = (n) => new Intl.NumberFormat('de-AT', { style: 'currency', currency: 'EUR' }).format(Number(n || 0));

    function isInternalEmail(email) {
      return /@(tbt|fbjj)\.internal$/i.test(String(email || ''));
    }

    function getMemberSubStatus(m) {
      if (isOwnerState) {
        return m.subscription ? String(m.subscription.status || 'active') : 'none';
      }
      return String(m.access_status || 'none');
    }

    function getFilteredSortedMembers() {
      const searchEl = document.getElementById('members-search');
      const roleEl = document.getElementById('members-role-filter');
      const statusEl = document.getElementById('members-status-filter');
      const openEl = document.getElementById('only-open-filter');

      const q = (searchEl ? searchEl.value : '').trim().toLowerCase();
      const qDigits = q.replace(/\s+/g, '');
      const roleVal = roleEl ? roleEl.value : 'all';
      const statusVal = statusEl ? statusEl.value : 'all';
      const onlyOpen = isOwnerState && openEl && openEl.checked;

      const filtered = allMembersCache.filter((m) => {
        if (onlyOpen && Number(m.open_total || 0) <= 0) return false;
        if (roleVal !== 'all') {
          const r = String(m.role || 'member').toLowerCase();
          if (roleVal === 'owner') {
            if (r !== 'owner' && r !== 'developer') return false;
          } else if (r !== roleVal) {
            return false;
          }
        }
        if (statusVal !== 'all' && getMemberSubStatus(m) !== statusVal) return false;
        if (q) {
          const name = String(m.full_name || '').toLowerCase();
          const phone = String(m.phone || '').replace(/\s+/g, '').toLowerCase();
          const email = isInternalEmail(m.email) ? '' : String(m.email || '').toLowerCase();
          const code = String(m.invite_code || '').toLowerCase();
          const cat = m.subscription ? String(CAT_LABELS[m.subscription.category] || m.subscription.category || '').toLowerCase() : '';
          if (
            !name.includes(q) &&
            !(qDigits && phone.includes(qDigits)) &&
            !email.includes(q) &&
            !code.includes(q) &&
            !cat.includes(q)
          ) {
            return false;
          }
        }
        return true;
      });

      const dir = memberSort.dir === 'asc' ? 1 : -1;
      const key = memberSort.key;
      return [...filtered].sort((a, b) => {
        let va;
        let vb;
        if (key === 'name') {
          va = String(a.full_name || '').toLowerCase();
          vb = String(b.full_name || '').toLowerCase();
          return va.localeCompare(vb, 'de') * dir;
        }
        if (key === 'created') {
          va = a.created_at ? new Date(a.created_at).getTime() : 0;
          vb = b.created_at ? new Date(b.created_at).getTime() : 0;
          return (va - vb) * dir;
        }
        if (key === 'tariff') {
          va = isOwnerState ? Number(a.subscription?.price_per_month ?? -1) : getMemberSubStatus(a).localeCompare(getMemberSubStatus(b));
          if (!isOwnerState) {
            return getMemberSubStatus(a).localeCompare(getMemberSubStatus(b), 'de') * dir;
          }
          vb = Number(b.subscription?.price_per_month ?? -1);
          return (va - vb) * dir;
        }
        if (key === 'open') {
          va = Number(a.open_total || 0);
          vb = Number(b.open_total || 0);
          return (va - vb) * dir;
        }
        if (key === 'role') {
          va = String(a.role || '');
          vb = String(b.role || '');
          return va.localeCompare(vb, 'de') * dir;
        }
        if (key === 'checkins') {
          va = Number(a.checkin_count || 0);
          vb = Number(b.checkin_count || 0);
          return (va - vb) * dir;
        }
        if (key === 'last_checkin') {
          va = a.last_checkin_at ? new Date(a.last_checkin_at).getTime() : 0;
          vb = b.last_checkin_at ? new Date(b.last_checkin_at).getTime() : 0;
          return (va - vb) * dir;
        }
        return 0;
      });
    }

    function applyMembersViewModeUI() {
      const wrap = document.getElementById('members-wrap');
      const checklistEl = document.getElementById('members-checklist');
      const sessionBar = document.getElementById('checklist-session-bar');
      const btnList = document.getElementById('view-mode-checklist');
      const btnExcel = document.getElementById('view-mode-excel');
      const isExcel = membersViewMode === 'excel';

      wrap.style.display = isExcel ? 'block' : 'none';
      wrap.classList.toggle('is-excel-mode', isExcel);
      if (checklistEl) checklistEl.style.display = isExcel ? 'none' : 'flex';
      if (sessionBar) sessionBar.style.display = isExcel ? 'none' : 'flex';

      btnList.classList.toggle('is-active', !isExcel);
      btnList.setAttribute('aria-pressed', isExcel ? 'false' : 'true');
      btnExcel.classList.toggle('is-active', isExcel);
      btnExcel.setAttribute('aria-pressed', isExcel ? 'true' : 'false');
    }

    function updateSortHeaderUI() {
      document.querySelectorAll('#members-table th[aria-sort]').forEach((th) => {
        const btn = th.querySelector('[data-sort-col]');
        const ind = th.querySelector('.th-sort-ind');
        if (!btn || !ind) return;
        const col = btn.dataset.sortCol;
        if (col === memberSort.key) {
          th.setAttribute('aria-sort', memberSort.dir === 'asc' ? 'ascending' : 'descending');
          ind.textContent = memberSort.dir === 'asc' ? '▲' : '▼';
        } else {
          th.setAttribute('aria-sort', 'none');
          ind.textContent = '';
        }
      });
    }

    function updateFilterControlsUI() {
      const searchEl = document.getElementById('members-search');
      const clearBtn = document.getElementById('members-search-clear');
      const roleEl = document.getElementById('members-role-filter');
      const statusEl = document.getElementById('members-status-filter');
      const openEl = document.getElementById('only-open-filter');
      const resetBtn = document.getElementById('members-filter-reset');
      const toggleBtn = document.getElementById('members-filter-toggle');

      const hasSearch = Boolean(searchEl && searchEl.value.trim());
      if (clearBtn) clearBtn.style.display = hasSearch ? 'inline-flex' : 'none';

      let activeCount = 0;
      if (roleEl && roleEl.value !== 'all') activeCount++;
      if (statusEl && statusEl.value !== 'all') activeCount++;
      if (isOwnerState && openEl && openEl.checked) activeCount++;

      if (toggleBtn) {
        toggleBtn.textContent = activeCount > 0 ? `Filter (${activeCount})` : 'Filter';
      }
      if (resetBtn) resetBtn.style.display = (hasSearch || activeCount > 0) ? 'inline-flex' : 'none';
    }

    function formatContact(m) {
      const email = String(m.email || '');
      const parts = [];
      if (m.phone) parts.push(`<strong>${esc(m.phone)}</strong>`);
      if (email && !isInternalEmail(email)) parts.push(esc(email));
      return parts.length ? parts.join('<br>') : '<span class="muted">k. A.</span>';
    }

    function formatTariff(m) {
      if (!isOwnerState) {
        const st = m.access_status || 'none';
        if (st === 'active') return '<span class="pill pill-gold">Aktiv</span>';
        if (st === 'paused') return '<span class="muted">Pausiert</span>';
        return '<span class="muted">k. A.</span>';
      }
      const sub = m.subscription;
      if (!sub) return '<span class="muted">Kein Tarif</span>';
      const pm = sub.payment_method ? ` · ${METHOD_LABELS[sub.payment_method] || sub.payment_method}` : '';
      const stLabel = sub.status && sub.status !== 'active' ? ` (${SUB_STATUS_LABELS[sub.status] || sub.status})` : '';
      return `<strong>${esc(CAT_LABELS[sub.category] || sub.category)}${esc(stLabel)}</strong><br><span class="small muted">${fmtEur(sub.price_per_month)}/Mon.${esc(pm)}</span>`;
    }

    function formatTariffShort(m) {
      if (!isOwnerState) {
        return SUB_STATUS_LABELS[getMemberSubStatus(m)] || 'k. A.';
      }
      const sub = m.subscription;
      if (!sub) return 'Kein Tarif';
      const stLabel = sub.status && sub.status !== 'active' ? ` (${SUB_STATUS_LABELS[sub.status] || sub.status})` : '';
      return `${CAT_LABELS[sub.category] || sub.category}${stLabel} · ${fmtEur(sub.price_per_month)}`;
    }

    function attachMemberActionHandlers(container) {
      container.querySelectorAll('[data-cash-id]').forEach((btn) => {
        btn.addEventListener('click', () => openCashPanel(btn.dataset.cashId, btn.dataset.cashName));
      });
      container.querySelectorAll('[data-quick-checkin]').forEach((btn) => {
        btn.addEventListener('click', () => quickCheckInMember(btn.dataset.quickCheckin, btn.dataset.quickName, btn));
      });
      container.querySelectorAll('[data-quick-checkout]').forEach((btn) => {
        btn.addEventListener('click', () => checkoutAttendance(btn.dataset.quickCheckout, btn));
      });
      container.querySelectorAll('[data-history-all]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const pid = btn.dataset.historyAll;
          if (memberHistoryShowAll.has(pid)) memberHistoryShowAll.delete(pid);
          else memberHistoryShowAll.add(pid);
          renderMembersTable();
        });
      });
      container.querySelectorAll('[data-jump-session]').forEach((btn) => {
        btn.addEventListener('click', () => jumpToSessionInSchedule(btn.dataset.jumpSession));
      });
      container.querySelectorAll('[data-excel-history]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const pid = btn.dataset.excelHistory;
          excelHistoryMemberId = excelHistoryMemberId === pid ? null : pid;
          if (excelHistoryMemberId) ensureMemberHistory(excelHistoryMemberId);
          renderMembersTable();
        });
      });

      if (isOwnerState) {
        container.querySelectorAll('[data-regen-id]').forEach((btn) => {
          btn.addEventListener('click', () => regenerateCode(btn.dataset.regenId, btn.dataset.regenName));
        });
        container.querySelectorAll('[data-tariff-id]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const m = allMembersCache.find((x) => x.id === btn.dataset.tariffId);
            if (m) openTariffPanel(m);
          });
        });
        container.querySelectorAll('[data-edit-id]').forEach((btn) => {
          btn.addEventListener('click', () => {
            editingMemberId = btn.dataset.editId;
            expandedMemberId = editingMemberId;
            renderMembersTable();
            const nameInput = document.getElementById(`edit-name-${editingMemberId}`);
            if (nameInput) nameInput.focus();
          });
        });
        container.querySelectorAll('[data-edit-cancel]').forEach((btn) => {
          btn.addEventListener('click', () => {
            editingMemberId = null;
            renderMembersTable();
          });
        });
        container.querySelectorAll('[data-edit-save]').forEach((btn) => {
          btn.addEventListener('click', () => saveInlineMemberEdit(btn.dataset.editSave, btn));
        });
        container.querySelectorAll('.member-inline-input, .member-inline-select').forEach((inp) => {
          inp.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
              e.preventDefault();
              editingMemberId = null;
              renderMembersTable();
            } else if (e.key === 'Enter' && inp.tagName === 'INPUT') {
              e.preventDefault();
              if (editingMemberId) {
                const saveBtn = container.querySelector(`[data-edit-save="${editingMemberId}"]`);
                saveInlineMemberEdit(editingMemberId, saveBtn);
              }
            }
          });
        });
      }
    }

    async function ensureMemberHistory(profileId, force = false) {
      if (!profileId) return;
      if (!force && (memberHistoryCache.has(profileId) || memberHistoryLoading.has(profileId))) return;
      memberHistoryLoading.add(profileId);
      try {
        const r = await window.TBTAuth.apiFetch(`/api/admin/members/${encodeURIComponent(profileId)}/history`);
        if (r.ok) {
          const d = await r.json();
          memberHistoryCache.set(profileId, d.history || []);
        } else {
          memberHistoryCache.set(profileId, []);
        }
      } catch {
        // leave uncached on transient network failure
      } finally {
        memberHistoryLoading.delete(profileId);
        renderMembersTable();
      }
    }

    function renderMemberHistoryBlock(profileId) {
      if (memberHistoryLoading.has(profileId) && !memberHistoryCache.has(profileId)) {
        return `<div class="mcl-history-box"><span class="small muted">Lade Trainingsverlauf &amp; Notizen…</span></div>`;
      }
      const items = memberHistoryCache.get(profileId);
      if (!items) {
        return `<div class="mcl-history-box"><span class="small muted">Lade Trainingsverlauf &amp; Notizen…</span></div>`;
      }
      if (!items.length) {
        return `<div class="mcl-history-box"><div class="mcl-history-head"><strong class="small muted" style="text-transform:uppercase;letter-spacing:0.05em;">Trainingsverlauf &amp; Notizen</strong></div><span class="small muted">Noch keine Trainings erfasst.</span></div>`;
      }
      const showAll = memberHistoryShowAll.has(profileId);
      const visible = showAll ? items : items.slice(0, 5);
      const rowsHtml = visible.map((h) => {
        const pts = Number(h.performance_points || 0);
        const ptsBadge = pts !== 0
          ? `<span class="time-badge ${pts > 0 ? 'gold' : 'red'}" style="font-size:0.72rem;padding:2px 7px;">${fmtPoints(pts)} Pkt.</span>`
          : '';
        let stPill = '<span class="pill pill-gold" style="font-size:0.7rem;">✓ Gezählt</span>';
        if (h.status === 'rejected') stPill = '<span class="pill pill-red" style="font-size:0.7rem;">Abgelehnt</span>';
        else if (h.status === 'pending') stPill = '<span class="pill pill-red" style="font-size:0.7rem;">Offen</span>';
        else if (h.is_checked_in) stPill = '<span class="pill pill-green" style="font-size:0.7rem;">● Aktiv</span>';
        const outTxt = h.checked_out_at ? ` · Out: ${fmtTimeOnlyVienna(h.checked_out_at)}` : '';
        const noteHtml = h.performance_note
          ? `<div class="mcl-history-note">Notiz: ${esc(h.performance_note)}</div>`
          : '';
        const focusHtml = h.session_focus
          ? `<div class="small muted" style="margin-top:2px;">Fokus: ${esc(h.session_focus)}</div>`
          : '';
        return `
          <div class="mcl-history-item">
            <div style="min-width:0;flex:1 1 220px;">
              <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                <strong>${esc(h.session_name)}</strong>
                ${stPill}
                ${ptsBadge}
              </div>
              <div class="small muted" style="margin-top:2px;">
                ${h.checked_in_at ? window.TBTAuth.fmtDateTime(h.checked_in_at) : 'k. A.'}${outTxt}${h.mat ? ` · ${esc(h.mat)}` : ''}
              </div>
              ${focusHtml}
              ${noteHtml}
            </div>
            ${h.session_id ? `<button type="button" class="btn btn-ghost btn-sm" data-jump-session="${esc(h.session_id)}">Session →</button>` : ''}
          </div>
        `;
      }).join('');
      const moreBtn = items.length > 5
        ? `<button type="button" class="btn btn-ghost btn-sm" data-history-all="${esc(profileId)}">${showAll ? 'Weniger zeigen' : `Alle ${items.length} anzeigen`}</button>`
        : '';
      return `
        <div class="mcl-history-box">
          <div class="mcl-history-head">
            <strong class="small muted" style="text-transform:uppercase;letter-spacing:0.05em;">Trainingsverlauf &amp; Notizen (${items.length})</strong>
            ${moreBtn}
          </div>
          <div class="mcl-history-list">${rowsHtml}</div>
        </div>
      `;
    }

    async function jumpToSessionInSchedule(sessionId) {
      if (!sessionId) return;
      setAdminTab('checkin');
      let s = sessionsCache.find((x) => x.id === sessionId);
      if (!s) {
        await ensureSessionsRangeLoaded(addDaysYmd(viennaDateKey(new Date()), -365), addDaysYmd(viennaDateKey(new Date()), 90));
        s = sessionsCache.find((x) => x.id === sessionId);
      }
      if (s) {
        const baseMonday = getMondayOfWeekYmd(viennaDateKey(new Date()));
        const targetMonday = getMondayOfWeekYmd(viennaDateKey(s.starts_at));
        const diffDays = Math.round((new Date(`${targetMonday}T12:00:00Z`).getTime() - new Date(`${baseMonday}T12:00:00Z`).getTime()) / 86400000);
        calWeekOffset = Math.round(diffDays / 7);
        selectSession(s);
        const card = document.getElementById('session-attendees-card');
        if (card) card.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }

    async function ensureSessionsRangeLoaded(fromYmd, toYmd) {
      const fromTs = new Date(`${fromYmd}T00:00:00Z`).getTime();
      if (sessionsLoadedFromMs !== null && fromTs >= sessionsLoadedFromMs) return;
      const toTsIso = `${toYmd}T23:59:59Z`;
      const fromTsIso = `${fromYmd}T00:00:00Z`;
      try {
        const r = await window.TBTAuth.apiFetch(`/api/admin/sessions?from=${encodeURIComponent(fromTsIso)}&to=${encodeURIComponent(toTsIso)}`);
        if (!r.ok) return;
        const d = await r.json();
        const incoming = d.sessions || [];
        const byId = new Map(sessionsCache.map((s) => [s.id, s]));
        for (const s of incoming) {
          byId.set(s.id, s);
        }
        sessionsCache = [...byId.values()].sort((a, b) => String(a.starts_at).localeCompare(String(b.starts_at)));
        sessionsLoadedFromMs = fromTs;
      } catch {
        // ignore transient network errors
      }
    }

    function renderChecklistView(members, totalAll) {
      const checklistEl = document.getElementById('members-checklist');
      const sessionText = document.getElementById('checklist-session-text');
      const sessionEnded = Boolean(selectedSessionData && isSessionEnded(selectedSessionData));
      const sessionCancelled = Boolean(selectedSessionData && selectedSessionData.cancelled);
      const sessionIsLiveNow = Boolean(selectedSessionId && selectedSessionData && isSessionLive(selectedSessionData));
      const sessionIsActive = sessionIsLiveNow;
      const attendedCount = currentAttendees.filter((a) => (a.status || 'confirmed') !== 'rejected').length;

      if (sessionText) {
        if (!selectedSessionId || !selectedSessionData) {
          sessionText.textContent = 'Aktuell läuft keine Trainingseinheit — alle Mitglieder sind ausgecheckt.';
        } else if (sessionCancelled) {
          sessionText.textContent = `Abgesagt: ${selectedSessionLabel} — kein Check-In aktiv.`;
        } else if (sessionEnded) {
          sessionText.textContent = `Training beendet: ${selectedSessionLabel} · Alle ausgecheckt (${attendedCount} gezählt)`;
        } else if (!sessionIsLiveNow) {
          const openAtIso = new Date(new Date(selectedSessionData.starts_at).getTime() - 15 * 60000).toISOString();
          sessionText.textContent = `Nächstes Training: ${selectedSessionLabel} · Check-In öffnet um ${fmtTimeOnlyVienna(openAtIso)} Uhr (15 Min. vorher)`;
        } else {
          sessionText.textContent = `Check-In aktiv: ${selectedSessionLabel} (${checkedInProfileIds.size} da)`;
        }
      }

      if (!members.length) {
        if (!totalAll) {
          checklistEl.innerHTML = '<div class="mcl-empty">Noch keine Mitglieder vorhanden. Tippe oben auf <strong>+ Mitglied</strong>.</div>';
        } else {
          checklistEl.innerHTML = '<div class="mcl-empty">Keine Treffer für diese Suche/Filter. <button type="button" class="btn btn-ghost btn-sm" id="cl-empty-reset-btn" style="margin-left:6px;">Filter zurücksetzen</button></div>';
          const rb = document.getElementById('cl-empty-reset-btn');
          if (rb) rb.addEventListener('click', resetMemberFilters);
        }
        return;
      }

      checklistEl.innerHTML = members.map((m, idx) => {
        const isExpanded = expandedMemberId === m.id;
        const isEditing = isOwnerState && editingMemberId === m.id;
        const isCheckedIn = Boolean(sessionIsActive && checkedInProfileIds.has(m.id));
        const activeAttId = isCheckedIn ? (checkedInAttByProfile.get(m.id) || '') : '';
        const realEmail = isInternalEmail(m.email) ? '' : String(m.email || '');
        const openAmt = Number(m.open_total || 0);
        const canEditRole = m.role !== 'developer';

        const initials = String(m.full_name || '?').trim().split(/\s+/).slice(0, 2).map((w) => w[0] || '').join('').toUpperCase() || '?';
        let checkControl = '';
        if (sessionIsActive) {
          checkControl = isCheckedIn
            ? `<button type="button" class="mcl-check-btn is-checked" disabled aria-pressed="true" aria-label="${esc(m.full_name)} bereits eingecheckt" title="Eingecheckt"><span class="mcl-legacy-mark">✓</span><span class="mcl-initials" aria-hidden="true">${esc(initials)}</span><span class="mcl-mob-dot is-on" aria-hidden="true">✓</span></button>`
            : `<button type="button" class="mcl-check-btn" data-quick-checkin="${esc(m.id)}" data-quick-name="${esc(m.full_name)}" aria-pressed="false" aria-label="${esc(m.full_name)} einchecken" title="Einchecken"><span class="mcl-legacy-mark"></span><span class="mcl-initials" aria-hidden="true">${esc(initials)}</span><span class="mcl-mob-dot" aria-hidden="true">✓</span></button>`;
        } else {
          checkControl = `<span class="mcl-check-btn is-static" aria-hidden="true"><span class="mcl-legacy-mark">${idx + 1}</span><span class="mcl-initials">${esc(initials)}</span></span>`;
        }

        const roleBadge = (m.role && m.role !== 'member')
          ? `<span class="pill ${m.role === 'owner' || m.role === 'developer' ? 'pill-gold' : 'pill-red'}">${esc(m.role)}</span>`
          : '';
        const openBadge = (isOwnerState && openAmt > 0)
          ? `<span class="mcl-open-tag">${fmtEur(openAmt)} offen</span>`
          : '';

        const subParts = [formatTariffShort(m), `${m.checkin_count || 0}×`];
        if (m.invite_code) subParts.push(`Code: ${m.invite_code}`);

        let detailsHtml = '';
        if (isExpanded) {
          if (isEditing) {
            detailsHtml = `
              <div class="mcl-details">
                <div class="mcl-edit-grid">
                  <div>
                    <label class="small muted" for="edit-name-${esc(m.id)}">Name *</label>
                    <input type="text" class="member-inline-input" id="edit-name-${esc(m.id)}" value="${esc(m.full_name || '')}" required />
                  </div>
                  <div>
                    <label class="small muted" for="edit-phone-${esc(m.id)}">Telefon</label>
                    <input type="tel" class="member-inline-input" id="edit-phone-${esc(m.id)}" placeholder="+43..." value="${esc(m.phone || '')}" />
                  </div>
                  <div>
                    <label class="small muted" for="edit-email-${esc(m.id)}">E-Mail</label>
                    <input type="email" class="member-inline-input" id="edit-email-${esc(m.id)}" placeholder="optional" value="${esc(realEmail)}" />
                  </div>
                  ${canEditRole ? `
                    <div>
                      <label class="small muted" for="edit-role-${esc(m.id)}">Rolle</label>
                      <select class="member-inline-select" id="edit-role-${esc(m.id)}">
                        <option value="member" ${m.role === 'member' ? 'selected' : ''}>member</option>
                        <option value="coach" ${m.role === 'coach' ? 'selected' : ''}>coach</option>
                        <option value="trainer" ${m.role === 'trainer' ? 'selected' : ''}>trainer</option>
                        <option value="owner" ${m.role === 'owner' ? 'selected' : ''}>owner</option>
                      </select>
                    </div>
                  ` : ''}
                </div>
                <div class="mcl-actions">
                  <button type="button" class="btn btn-red btn-sm" data-edit-save="${esc(m.id)}">Speichern</button>
                  <button type="button" class="btn btn-ghost btn-sm" data-edit-cancel="${esc(m.id)}">Abbrechen</button>
                </div>
              </div>
            `;
          } else {
            detailsHtml = `
              <div class="mcl-details">
                <div class="mcl-meta-grid">
                  <div class="mcl-meta-item"><strong>Telefon</strong>${m.phone ? `<a href="tel:${esc(m.phone)}">${esc(m.phone)}</a>` : 'k. A.'}</div>
                  <div class="mcl-meta-item"><strong>E-Mail</strong>${realEmail ? esc(realEmail) : 'k. A.'}</div>
                  <div class="mcl-meta-item"><strong>Tarif</strong>${formatTariff(m)}</div>
                  ${isOwnerState ? `<div class="mcl-meta-item"><strong>Offene Beiträge</strong>${openAmt > 0 ? `<strong style="color:var(--accent-red);display:inline;">${fmtEur(openAmt)}</strong>` : '€0'}${m.last_paid_at ? `<br><span class="small muted">Zuletzt: ${window.TBTAuth.fmtDateTime(m.last_paid_at)}</span>` : ''}</div>` : ''}
                  <div class="mcl-meta-item"><strong>Letzter Check-In</strong>${m.last_checkin_at ? window.TBTAuth.fmtDateTime(m.last_checkin_at) : 'k. A.'}${Number(m.total_points || 0) !== 0 ? ` (${fmtPoints(m.total_points)} Pkt.)` : ''}</div>
                  <div class="mcl-meta-item"><strong>Einladungscode</strong>${m.invite_code ? `<code style="color:var(--gold);font-weight:700;">${esc(m.invite_code)}</code>` : 'Eingelöst'}</div>
                </div>
                <div class="mcl-actions">
                  ${activeAttId ? `<button type="button" class="btn btn-ghost btn-sm" data-quick-checkout="${esc(activeAttId)}" data-quick-name="${esc(m.full_name)}">Auschecken</button>` : ''}
                  <button type="button" class="btn btn-ghost btn-sm" data-cash-id="${esc(m.id)}" data-cash-name="${esc(m.full_name)}">Bar €</button>
                  ${isOwnerState ? `<button type="button" class="btn btn-ghost btn-sm" data-edit-id="${esc(m.id)}">Bearbeiten</button>` : ''}
                  ${isOwnerState ? `<button type="button" class="btn btn-ghost btn-sm" data-tariff-id="${esc(m.id)}">Tarif</button>` : ''}
                  ${isOwnerState ? `<button type="button" class="btn btn-ghost btn-sm" data-regen-id="${esc(m.id)}" data-regen-name="${esc(m.full_name)}">Neuer Code</button>` : ''}
                </div>
                ${renderMemberHistoryBlock(m.id)}
              </div>
            `;
          }
        }

        return `
          <div class="mcl-row ${isExpanded ? 'is-expanded' : ''}" data-mcl-row="${esc(m.id)}">
            <div class="mcl-row-head">
              ${checkControl}
              <button type="button" class="mcl-main-btn" data-mcl-toggle="${esc(m.id)}" aria-expanded="${isExpanded ? 'true' : 'false'}">
                <span class="mcl-main-copy">
                  <span class="mcl-title-line">${esc(m.full_name)} ${roleBadge} ${openBadge}</span>
                  <span class="mcl-sub-line">${esc(subParts.join(' · '))}</span>
                </span>
                <span class="mcl-right-meta">
                  <span class="mcl-count-tag">${m.checkin_count || 0}×</span>
                  <span class="mcl-chev" aria-hidden="true">${isExpanded ? '▴' : '▾'}</span>
                </span>
              </button>
            </div>
            ${detailsHtml}
          </div>
        `;
      }).join('');

      checklistEl.querySelectorAll('[data-mcl-toggle]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const id = btn.dataset.mclToggle;
          if (expandedMemberId === id) {
            expandedMemberId = null;
            editingMemberId = null;
          } else {
            expandedMemberId = id;
            editingMemberId = null;
            ensureMemberHistory(id);
          }
          renderMembersTable();
        });
      });

      attachMemberActionHandlers(checklistEl);
    }

    function renderMembersTable() {
      applyMembersViewModeUI();
      updateSortHeaderUI();
      updateFilterControlsUI();

      const members = getFilteredSortedMembers();
      const totalAll = allMembersCache.length;
      const countText = members.length === totalAll
        ? `${members.length}`
        : `${members.length}/${totalAll}`;
      document.getElementById('member-count-pill').textContent = countText;

      if (membersViewMode === 'checklist') {
        renderChecklistView(members, totalAll);
        return;
      }

      const mBody = document.getElementById('members-body');
      const mFoot = document.getElementById('members-tfoot');
      const colSpan = isOwnerState ? 11 : 10;

      if (!members.length) {
        if (!totalAll) {
          mBody.innerHTML = `<tr><td colspan="${colSpan}" class="muted" style="text-align:center;padding:18px;">Noch keine Mitglieder vorhanden. Lege oben ein Mitglied an.</td></tr>`;
        } else {
          mBody.innerHTML = `<tr><td colspan="${colSpan}" class="muted" style="text-align:center;padding:18px;">Keine Mitglieder passend zu den aktuellen Filtern gefunden. <button type="button" class="btn btn-ghost btn-sm" id="empty-reset-filters-btn" style="margin-left:8px;">Filter zurücksetzen</button></td></tr>`;
          const rb = document.getElementById('empty-reset-filters-btn');
          if (rb) rb.addEventListener('click', resetMemberFilters);
        }
        mFoot.innerHTML = '';
        return;
      }

      const sessionIsActive = Boolean(selectedSessionId && selectedSessionData && isSessionLive(selectedSessionData));
      mBody.innerHTML = members.map((m, idx) => {
        const isEditing = isOwnerState && editingMemberId === m.id;
        const isCheckedIn = Boolean(sessionIsActive && checkedInProfileIds.has(m.id));
        const activeAttId = isCheckedIn ? (checkedInAttByProfile.get(m.id) || '') : '';
        const realEmail = isInternalEmail(m.email) ? '' : String(m.email || '');
        const canEditRole = m.role !== 'developer';

        const nameCell = isEditing
          ? `<input type="text" class="member-inline-input" id="edit-name-${esc(m.id)}" aria-label="Name" value="${esc(m.full_name || '')}" required />`
          : `<strong>${esc(m.full_name)}</strong><span class="pill mobile-only-pill ${m.role === 'owner' || m.role === 'developer' ? 'pill-gold' : 'pill-red'}">${esc(m.role)}</span>`;

        const contactCell = isEditing
          ? `<div class="member-inline-stack">
               <input type="tel" class="member-inline-input" id="edit-phone-${esc(m.id)}" aria-label="Telefon" placeholder="Telefon (+43...)" value="${esc(m.phone || '')}" />
               <input type="email" class="member-inline-input" id="edit-email-${esc(m.id)}" aria-label="E-Mail" placeholder="E-Mail (optional)" value="${esc(realEmail)}" />
             </div>`
          : formatContact(m);

        const roleCell = isEditing && canEditRole
          ? `<select class="member-inline-select" id="edit-role-${esc(m.id)}" aria-label="Rolle">
               <option value="member" ${m.role === 'member' ? 'selected' : ''}>member</option>
               <option value="coach" ${m.role === 'coach' ? 'selected' : ''}>coach</option>
               <option value="trainer" ${m.role === 'trainer' ? 'selected' : ''}>trainer</option>
               <option value="owner" ${m.role === 'owner' ? 'selected' : ''}>owner</option>
             </select>`
          : `<span class="pill ${m.role === 'owner' || m.role === 'developer' ? 'pill-gold' : 'pill-red'}">${esc(m.role)}</span>`;

        const checkinBtnHtml = sessionIsActive
          ? (isCheckedIn
              ? `<span class="pill pill-green" title="In aktiver Trainingseinheit eingecheckt">Da</span>${activeAttId ? `<button type="button" class="btn btn-ghost btn-sm" data-quick-checkout="${esc(activeAttId)}" data-quick-name="${esc(m.full_name)}">Check-Out</button>` : ''}`
              : `<button type="button" class="btn btn-ghost btn-sm" data-quick-checkin="${esc(m.id)}" data-quick-name="${esc(m.full_name)}">+ Da</button>`)
          : '';

        const actionsCell = isEditing
          ? `<div class="excel-actions-wrap" style="display:flex;gap:6px;flex-wrap:wrap;">
               <button type="button" class="btn btn-red btn-sm" data-edit-save="${esc(m.id)}">Speichern</button>
               <button type="button" class="btn btn-ghost btn-sm" data-edit-cancel="${esc(m.id)}">Abbrechen</button>
             </div>`
          : `<div class="excel-actions-wrap" style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
               ${checkinBtnHtml}
               <button type="button" class="btn btn-ghost btn-sm" data-excel-history="${esc(m.id)}">Verlauf</button>
               <button type="button" class="btn btn-ghost btn-sm" data-cash-id="${esc(m.id)}" data-cash-name="${esc(m.full_name)}">Bar €</button>
               ${isOwnerState ? `<button type="button" class="btn btn-ghost btn-sm" data-edit-id="${esc(m.id)}">Bearbeiten</button>` : ''}
               ${isOwnerState ? `<button type="button" class="btn btn-ghost btn-sm" data-tariff-id="${esc(m.id)}">Tarif</button>` : ''}
               ${isOwnerState ? `<button type="button" class="btn btn-ghost btn-sm" data-regen-id="${esc(m.id)}" data-regen-name="${esc(m.full_name)}">Code</button>` : ''}
             </div>`;

        const historySubRow = excelHistoryMemberId === m.id
          ? `<tr class="excel-history-row"><td colspan="${colSpan}">${renderMemberHistoryBlock(m.id)}</td></tr>`
          : '';

        return `
          <tr class="${isEditing ? 'is-editing-row' : ''}" data-member-row="${esc(m.id)}">
            <td class="excel-only-col excel-rownum-cell">${idx + 1}</td>
            <td data-label="Name" class="excel-sticky-name">${nameCell}</td>
            <td data-label="Kontakt" class="muted">${contactCell}</td>
            <td data-label="Registriert" class="small muted">${m.created_at ? window.TBTAuth.fmtDateTime(m.created_at) : 'k. A.'}</td>
            <td data-label="Tarif">${formatTariff(m)}</td>
            ${isOwnerState ? `<td data-label="Offen">${Number(m.open_total || 0) > 0 ? `<strong style="color:var(--red);">${fmtEur(m.open_total)}</strong>` : '<span class="muted">€0</span>'}${m.last_paid_at ? `<div class="small muted">Zuletzt: ${window.TBTAuth.fmtDateTime(m.last_paid_at)}</div>` : ''}</td>` : ''}
            <td data-label="Rolle">${roleCell}</td>
            <td data-label="Code">${m.invite_code ? `<code style="color:var(--gold);font-weight:700;">${esc(m.invite_code)}</code>` : '<span class="muted">Eingelöst</span>'}</td>
            <td data-label="Trainings"><strong>${m.checkin_count}</strong>${Number(m.total_points || 0) !== 0 ? ` <span class="time-badge ${Number(m.total_points) > 0 ? 'gold' : 'red'}">${fmtPoints(m.total_points)} Pkt.</span>` : ''}</td>
            <td data-label="Check-In" class="muted">${m.last_checkin_at ? window.TBTAuth.fmtDateTime(m.last_checkin_at) : 'k. A.'}</td>
            <td data-label="Aktion">${actionsCell}</td>
          </tr>
          ${historySubRow}
        `;
      }).join('');

      const sumCheckins = members.reduce((acc, m) => acc + Number(m.checkin_count || 0), 0);
      const sumOpen = members.reduce((acc, m) => acc + Number(m.open_total || 0), 0);
      mFoot.innerHTML = `
        <tr>
          <td class="excel-only-col">Σ</td>
          <td class="excel-sticky-name">Gesamt: ${members.length}</td>
          <td></td>
          <td></td>
          <td></td>
          ${isOwnerState ? `<td style="color:${sumOpen > 0 ? 'var(--accent-red)' : 'inherit'};">${fmtEur(sumOpen)}</td>` : ''}
          <td></td>
          <td></td>
          <td>${sumCheckins}</td>
          <td></td>
          <td></td>
        </tr>
      `;

      attachMemberActionHandlers(mBody);
    }

    async function saveInlineMemberEdit(profileId, saveBtn) {
      const nameEl = document.getElementById(`edit-name-${profileId}`);
      const phoneEl = document.getElementById(`edit-phone-${profileId}`);
      const emailEl = document.getElementById(`edit-email-${profileId}`);
      const roleEl = document.getElementById(`edit-role-${profileId}`);
      if (!nameEl) return;

      const payload = {
        full_name: nameEl.value.trim(),
        phone: phoneEl ? phoneEl.value.trim() : '',
        email: emailEl ? emailEl.value.trim() : '',
      };
      if (roleEl) payload.role = roleEl.value;
      if (!payload.full_name) {
        showStatus('Name darf nicht leer sein.', 'error');
        nameEl.focus();
        return;
      }

      if (saveBtn) {
        saveBtn.disabled = true;
        saveBtn.textContent = 'Speichere...';
      }
      const r = await window.TBTAuth.apiFetch(`/api/admin/members/${encodeURIComponent(profileId)}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });
      const d = await r.json().catch(() => ({}));
      if (saveBtn) {
        saveBtn.disabled = false;
        saveBtn.textContent = 'Speichern';
      }
      if (!r.ok) {
        showStatus(d.error || 'Änderungen konnten nicht gespeichert werden.', 'error');
        return;
      }
      editingMemberId = null;
      showStatus(`${payload.full_name} gespeichert.`);
      await loadOverview(true);
    }

    async function quickCheckInMember(profileId, name, btn) {
      if (!selectedSessionId) return;
      if (btn) {
        btn.disabled = true;
        btn.textContent = '...';
      }
      const r = await window.TBTAuth.apiFetch(`/api/admin/sessions/${encodeURIComponent(selectedSessionId)}/checkin`, {
        method: 'POST',
        body: JSON.stringify({ profile_id: profileId }),
      });
      if (!r.ok) {
        const d = await r.json().catch(() => ({}));
        if (btn) {
          btn.disabled = false;
          btn.textContent = '+ Da';
        }
        showStatus(d.error || 'Check-In fehlgeschlagen.', 'error');
        return;
      }
      showStatus(`${name} eingecheckt.`);
      memberHistoryCache.delete(profileId);
      await loadSessionAttendees();
      await loadOverview(true);
    }

    function resetMemberFilters() {
      const searchEl = document.getElementById('members-search');
      const roleEl = document.getElementById('members-role-filter');
      const statusEl = document.getElementById('members-status-filter');
      const openEl = document.getElementById('only-open-filter');
      if (searchEl) searchEl.value = '';
      if (roleEl) roleEl.value = 'all';
      if (statusEl) statusEl.value = 'all';
      if (openEl) openEl.checked = false;
      renderMembersTable();
    }

    function csvCell(val) {
      let s = String(val ?? '').replace(/\r\n|\r|\n/g, ' ');
      if (/^[=+\-@\t]/.test(s)) s = "'" + s;
      return '"' + s.replace(/"/g, '""') + '"';
    }

    function exportMembersCsv() {
      const rows = getFilteredSortedMembers();
      if (!rows.length) {
        showStatus('Keine Mitglieder zum Exportieren vorhanden.', 'error');
        return;
      }
      const headers = isOwnerState
        ? ['Nr', 'Name', 'Telefon', 'E-Mail', 'Registriert am', 'Tarif', 'Monatsbeitrag EUR', 'Zahlungsart', 'Tarif-Status', 'Offene Beiträge EUR', 'Zuletzt bezahlt', 'Rolle', 'Einladungscode', 'Trainings', 'Punkte', 'Letzter Check-In']
        : ['Nr', 'Name', 'Telefon', 'E-Mail', 'Registriert am', 'Status', 'Rolle', 'Trainings', 'Punkte', 'Letzter Check-In'];

      const lines = [headers.map(csvCell).join(';')];
      rows.forEach((m, idx) => {
        const realEmail = isInternalEmail(m.email) ? '' : String(m.email || '');
        const createdStr = m.created_at ? window.TBTAuth.fmtDateTime(m.created_at) : '';
        const lastCheckinStr = m.last_checkin_at ? window.TBTAuth.fmtDateTime(m.last_checkin_at) : '';
        if (isOwnerState) {
          const sub = m.subscription;
          const catStr = sub ? (CAT_LABELS[sub.category] || sub.category || '') : 'Kein Tarif';
          const priceStr = sub ? Number(sub.price_per_month || 0).toFixed(2).replace('.', ',') : '0,00';
          const methodStr = sub?.payment_method ? (METHOD_LABELS[sub.payment_method] || sub.payment_method) : '';
          const stStr = SUB_STATUS_LABELS[getMemberSubStatus(m)] || getMemberSubStatus(m);
          const openStr = Number(m.open_total || 0).toFixed(2).replace('.', ',');
          const lastPaidStr = m.last_paid_at ? window.TBTAuth.fmtDateTime(m.last_paid_at) : '';
          lines.push([
            idx + 1,
            m.full_name || '',
            m.phone || '',
            realEmail,
            createdStr,
            catStr,
            priceStr,
            methodStr,
            stStr,
            openStr,
            lastPaidStr,
            m.role || '',
            m.invite_code || 'Eingelöst',
            Number(m.checkin_count || 0),
            Number(m.total_points || 0),
            lastCheckinStr,
          ].map(csvCell).join(';'));
        } else {
          lines.push([
            idx + 1,
            m.full_name || '',
            m.phone || '',
            realEmail,
            createdStr,
            SUB_STATUS_LABELS[getMemberSubStatus(m)] || getMemberSubStatus(m),
            m.role || '',
            Number(m.checkin_count || 0),
            Number(m.total_points || 0),
            lastCheckinStr,
          ].map(csvCell).join(';'));
        }
      });

      const bom = '\uFEFF';
      const blob = new Blob([bom + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `tbt-mitglieder-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      showStatus(`${rows.length} Mitglieder als Excel-CSV exportiert.`);
    }

    async function loadOverview(skipAutoSelect = false) {
      if (!window.TBTAuth.getAccessToken()) {
        window.location.href = '/login?next=' + encodeURIComponent(window.location.pathname);
        return;
      }
      let r;
      try {
        r = await window.TBTAuth.apiFetch('/api/admin/overview');
      } catch {
        const mBody = document.getElementById('members-body');
        if (mBody) {
          mBody.innerHTML = '<tr><td colspan="11" class="muted" style="text-align:center;padding:18px;">Netzwerkfehler beim Laden der Mitglieder. <button type="button" class="btn btn-ghost btn-sm" id="retry-overview-btn" style="margin-left:8px;">Erneut versuchen</button></td></tr>';
          const rb = document.getElementById('retry-overview-btn');
          if (rb) rb.addEventListener('click', () => loadOverview(skipAutoSelect));
        }
        return;
      }
      if (r.status === 401) {
        window.location.href = '/login?next=' + encodeURIComponent(window.location.pathname);
        return;
      }
      if (r.status === 403) {
        window.location.href = '/dashboard';
        return;
      }
      if (!r.ok) {
        const errData = await r.json().catch(() => ({}));
        const mBody = document.getElementById('members-body');
        if (mBody) {
          mBody.innerHTML = `<tr><td colspan="11" class="muted" style="text-align:center;padding:18px;">${esc(errData.error || 'Mitglieder konnten nicht geladen werden.')} <button type="button" class="btn btn-ghost btn-sm" id="retry-overview-btn" style="margin-left:8px;">Erneut versuchen</button></td></tr>`;
          const rb = document.getElementById('retry-overview-btn');
          if (rb) rb.addEventListener('click', () => loadOverview(skipAutoSelect));
        }
        return;
      }
      const data = await r.json();
      const isOwner = Boolean(data.isOwner);
      isOwnerState = isOwner;

      document.getElementById('toggle-create-member-btn').style.display = isOwner ? 'inline-flex' : 'none';
      if (!isOwner) document.getElementById('create-member-card').style.display = 'none';
      document.getElementById('payments-card').style.display = isOwner ? 'flex' : 'none';
      document.getElementById('tab-btn-payments').style.display = isOwner ? 'inline-flex' : 'none';
      if (typeof renderAdminDock === 'function') renderAdminDock();
      document.getElementById('tab-btn-settings').style.display = 'inline-flex';
      const subSiteBtn = document.getElementById('settings-sub-btn-site');
      if (subSiteBtn) subSiteBtn.style.display = isOwner ? 'inline-flex' : 'none';
      if (!isOwner && activeSettingsSubtab === 'site') setSettingsSubtab('angebot');
      document.getElementById('kpi-tile-open').style.display = isOwner ? 'flex' : 'none';
      document.getElementById('kpi-tile-awaiting').style.display = isOwner ? 'flex' : 'none';
      document.getElementById('th-open').style.display = isOwner ? '' : 'none';
      document.getElementById('only-open-wrap').style.display = isOwner ? 'inline-flex' : 'none';
      document.getElementById('total-checkins-pill').textContent = `${data.totalCheckins || 0} Check-Ins`;

      const allMembers = data.members || [];
      allMembersCache = allMembers;

      document.getElementById('kpi-val-members').textContent = String(allMembers.length);
      document.getElementById('kpi-val-checkins').textContent = String(data.totalCheckins || 0);
      if (isOwner) {
        const sumOpenAll = allMembers.reduce((acc, m) => acc + Number(m.open_total || 0), 0);
        const awaitingNum = Number(data.awaitingPaymentsCount || 0);
        document.getElementById('kpi-val-open').textContent = fmtEur(sumOpenAll);
        document.getElementById('kpi-tile-open').classList.toggle('is-alert', sumOpenAll > 0);
        document.getElementById('kpi-val-awaiting').textContent = String(awaitingNum);
        document.getElementById('kpi-tile-awaiting').classList.toggle('is-alert', awaitingNum > 0);
        const badgeEl = document.getElementById('tab-badge-awaiting');
        if (badgeEl) {
          badgeEl.textContent = String(awaitingNum);
          badgeEl.style.display = awaitingNum > 0 ? 'inline-flex' : 'none';
        }
        window.__tbtDockBadges = window.__tbtDockBadges || { turnier: 0, payments: 0 };
        window.__tbtDockBadges.payments = awaitingNum;
        if (typeof renderAdminDock === 'function') renderAdminDock();
      }
      if (!skipAutoSelect) {
        let hasSavedTab = false;
        try { hasSavedTab = Boolean(localStorage.getItem('tbt_admin_active_tab')); } catch {}
        if (!hasSavedTab) {
          setAdminTab(isOwner ? 'members' : 'checkin');
        } else if (!isOwner && activeAdminTab === 'payments') {
          setAdminTab('checkin');
        }
      }

      if (Array.isArray(data.mats)) {
        configuredMats = data.mats;
        draftMats = [...configuredMats];
        matsEditorOpen = configuredMats.length > 0;
        renderMatsOptions();
        renderMatsEditor();
      }

      const typeSelect = document.getElementById('ns-type');
      classTypesCache = data.classTypes || [];
      typeSelect.innerHTML = classTypesCache.map((c) => `<option value="${esc(c.id)}">${esc(c.name)}</option>`).join('');

      const esTypeSelect = document.getElementById('es-type');
      if (esTypeSelect) {
        esTypeSelect.innerHTML = (data.classTypes || []).map((c) => `<option value="${esc(c.id)}">${esc(c.name)}</option>`).join('');
      }

      const listEl = document.getElementById('sessions-list');
      const sessions = data.sessions || [];
      sessionsCache = sessions;
      if (data.sessionsRangeFrom) {
        const ms = new Date(data.sessionsRangeFrom).getTime();
        if (Number.isFinite(ms) && (sessionsLoadedFromMs === null || ms > sessionsLoadedFromMs)) {
          sessionsLoadedFromMs = ms;
        }
      }
      const nowMs = Date.now();
      renderSessionsSchedule();
      if (!sessions.length) {
        selectedSessionId = null;
        selectedSessionData = null;
        currentAttendees = [];
        checkedInProfileIds = new Set();
        checkedInAttByProfile = new Map();
      } else {
        const liveSession = sessions.find((s) => isSessionLive(s, nowMs));
        const upcomingSession = sessions.find((s) => !s.cancelled && !isSessionEnded(s, nowMs));
        if (!selectedSessionId && !skipAutoSelect) {
          if (liveSession || upcomingSession) {
            selectSession(liveSession || upcomingSession);
          } else {
            selectedSessionId = null;
            selectedSessionData = null;
            currentAttendees = [];
            checkedInProfileIds = new Set();
            checkedInAttByProfile = new Map();
            document.getElementById('qr-session-label').textContent = 'Keine aktive Session';
            document.getElementById('att-session-title').textContent = 'Wähle oben eine Session aus, um die Teilnehmer zu sehen.';
            document.getElementById('qr-img').style.display = 'none';
            document.getElementById('qr-placeholder').textContent = 'Aktuell läuft keine Trainingseinheit';
            document.getElementById('qr-placeholder').style.display = 'block';
            document.getElementById('qr-direct-link').style.display = 'none';
            document.getElementById('qr-bar').style.width = '0%';
            document.getElementById('qr-timer').textContent = 'Alle beendeten Trainings automatisch ausgecheckt.';
            const cBtn = document.getElementById('att-cancel-session-btn');
            const dBtn = document.getElementById('att-delete-session-btn');
            if (cBtn) cBtn.style.display = 'none';
            if (dBtn) dBtn.style.display = 'none';
          }
        } else if (selectedSessionId) {
          const fresh = sessions.find((s) => s.id === selectedSessionId);
          if (fresh) {
            selectedSessionData = { ...fresh };
            updateSessionMetaDisplay(selectedSessionData);
            if (isSessionEnded(fresh, nowMs) || fresh.cancelled) {
              checkedInProfileIds = new Set();
              checkedInAttByProfile = new Map();
              refreshQR();
            }
          }
        }
      }

      const npMember = document.getElementById('np-member');
      if (isOwner && npMember) {
        npMember.innerHTML = allMembers.map((m) => `<option value="${esc(m.id)}">${esc(m.full_name)}</option>`).join('');
        const npMonth = document.getElementById('np-month');
        if (!npMonth.value) npMonth.value = new Date().toISOString().slice(0, 7);
      }

      renderMembersTable();

      if (isOwner) {
        await loadPayments();
        if (!themeLoadedOnce) loadAdminTheme();
      }
    }

    document.getElementById('new-member-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const errEl = document.getElementById('nm-error');
      const btn = document.getElementById('nm-submit');
      errEl.style.display = 'none';
      btn.disabled = true;
      btn.textContent = 'Erstelle…';

      const full_name = document.getElementById('nm-name').value.trim();
      const phone = document.getElementById('nm-phone').value.trim();
      const email = document.getElementById('nm-email').value.trim();

      if (!email && !phone) {
        errEl.textContent = 'Bitte mindestens eine Telefonnummer oder eine E-Mail-Adresse angeben.';
        errEl.style.display = 'block';
        btn.disabled = false;
        btn.textContent = '+ Neues Mitglied';
        return;
      }

      const r = await window.TBTAuth.apiFetch('/api/admin/members', {
        method: 'POST',
        body: JSON.stringify({ full_name, phone, email }),
      });
      const data = await r.json().catch(() => ({}));
      btn.disabled = false;
      btn.textContent = '+ Neues Mitglied';

      if (!r.ok) {
        errEl.textContent = data.error || 'Mitglied konnte nicht angelegt werden.';
        errEl.style.display = 'block';
        return;
      }

      document.getElementById('nm-name').value = '';
      document.getElementById('nm-phone').value = '';
      document.getElementById('nm-email').value = '';
      showInviteResult(data.fullName, data.inviteCode, data.inviteUrl);
      await loadOverview();
    });


    async function loadPayments() {
      const year = new Date().getFullYear();
      const r = await window.TBTAuth.apiFetch(`/api/admin/payments?year=${year}`);
      if (!r.ok) return;
      const d = await r.json();
      const warn = document.getElementById('pay-migration-warning');
      if (!d.available) {
        warn.textContent = d.error || 'member_payments Tabelle fehlt.';
        warn.style.display = 'block';
        return;
      }
      warn.style.display = 'none';
      const fmtEur = (n) => new Intl.NumberFormat('de-AT', { style: 'currency', currency: 'EUR' }).format(Number(n || 0));
      document.getElementById('pay-kpi-collected').textContent = `Bezahlt: ${fmtEur(d.stats?.collected)}`;
      document.getElementById('pay-kpi-open').textContent = `Offen: ${fmtEur(d.stats?.openTotal)}`;
      document.getElementById('pay-kpi-awaiting').textContent = `Prüfung: ${d.stats?.awaitingCount || 0}`;

      const awaiting = d.awaiting || [];
      const box = document.getElementById('pay-awaiting-box');
      const list = document.getElementById('pay-awaiting-list');
      if (!awaiting.length) {
        box.style.display = 'none';
      } else {
        box.style.display = 'block';
        list.innerHTML = awaiting.map((p) => `
          <div class="flat-list-row">
            <div class="small">
              <strong>${esc(p.member_name)}</strong> · ${fmtEur(p.amount || p.expected_amount)} · ${esc(p.payment_method || 'k. A.')}
              ${p.reference_code ? `<br><span class="muted">Ref: ${esc(p.reference_code)}</span>` : ''}
              ${p.received_by_name ? `<span class="muted"> · Kassiert: ${esc(p.received_by_name)}</span>` : ''}
            </div>
            <div style="display:flex;gap:6px;">
              <button type="button" class="btn btn-gold btn-sm" data-confirm-pay="${esc(p.id)}">Bestätigen</button>
              <button type="button" class="btn btn-ghost btn-sm" data-reject-pay="${esc(p.id)}">Ablehnen</button>
            </div>
          </div>
        `).join('');
        list.querySelectorAll('[data-confirm-pay]').forEach((b) => {
          b.addEventListener('click', async () => {
            await window.TBTAuth.apiFetch(`/api/admin/payments/${encodeURIComponent(b.dataset.confirmPay)}/confirm`, { method: 'POST' });
            showStatus('Zahlung bestätigt.');
            await loadOverview();
          });
        });
        list.querySelectorAll('[data-reject-pay]').forEach((b) => {
          b.addEventListener('click', async () => {
            await window.TBTAuth.apiFetch(`/api/admin/payments/${encodeURIComponent(b.dataset.rejectPay)}/reject`, {
              method: 'POST',
              body: JSON.stringify({ reason: '' }),
            });
            showStatus('Zahlungsmeldung abgelehnt und wieder als offen markiert.', 'error');
            await loadOverview();
          });
        });
      }
    }

    document.getElementById('members-filter-toggle').addEventListener('click', () => {
      const drawer = document.getElementById('members-filters-drawer');
      const btn = document.getElementById('members-filter-toggle');
      const isOpen = drawer.classList.toggle('is-open');
      btn.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
    });
    document.getElementById('checklist-session-jump').addEventListener('click', () => setAdminTab('checkin'));
    document.getElementById('only-open-filter').addEventListener('change', () => renderMembersTable());
    document.getElementById('members-search').addEventListener('input', () => renderMembersTable());
    document.getElementById('members-search-clear').addEventListener('click', () => {
      const el = document.getElementById('members-search');
      el.value = '';
      renderMembersTable();
      el.focus();
    });
    document.getElementById('members-role-filter').addEventListener('change', () => renderMembersTable());
    document.getElementById('members-status-filter').addEventListener('change', () => renderMembersTable());
    document.getElementById('members-filter-reset').addEventListener('click', resetMemberFilters);
    document.getElementById('members-export-btn').addEventListener('click', exportMembersCsv);

    function setMembersViewMode(mode) {
      membersViewMode = mode === 'excel' ? 'excel' : 'checklist';
      try { localStorage.setItem('tbt_members_view_mode', membersViewMode); } catch {}
      renderMembersTable();
    }
    document.getElementById('view-mode-checklist').addEventListener('click', () => setMembersViewMode('checklist'));
    document.getElementById('view-mode-excel').addEventListener('click', () => setMembersViewMode('excel'));

    document.querySelectorAll('#members-table [data-sort-col]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const col = btn.dataset.sortCol;
        if (memberSort.key === col) {
          memberSort.dir = memberSort.dir === 'asc' ? 'desc' : 'asc';
        } else {
          memberSort.key = col;
          memberSort.dir = (col === 'name' || col === 'role') ? 'asc' : 'desc';
        }
        renderMembersTable();
      });
    });
    applyMembersViewModeUI();

    document.getElementById('new-payment-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const submitBtn = document.getElementById('np-submit');
      submitBtn.disabled = true;
      submitBtn.textContent = 'Speichere...';
      const profile_id = document.getElementById('np-member').value;
      const payment_method = document.getElementById('np-method').value;
      const amount = Number(document.getElementById('np-amount').value);
      const status = document.getElementById('np-status').value;
      const monthVal = document.getElementById('np-month').value;
      let year = new Date().getFullYear();
      let month = new Date().getMonth() + 1;
      if (/^\d{4}-\d{2}$/.test(monthVal)) {
        const parts = monthVal.split('-');
        year = Number(parts[0]);
        month = Number(parts[1]);
      }
      const r = await window.TBTAuth.apiFetch('/api/admin/payments', {
        method: 'POST',
        body: JSON.stringify({ profile_id, year, month, payment_method, expected_amount: amount, amount, status }),
      });
      const d = await r.json().catch(() => ({}));
      submitBtn.disabled = false;
      submitBtn.textContent = 'Zahlung speichern';
      if (!r.ok) { showStatus(d.error || 'Zahlung konnte nicht gespeichert werden.', 'error'); return; }
      showStatus('Zahlung gespeichert.');
      await loadOverview();
    });
