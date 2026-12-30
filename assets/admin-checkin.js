/* TBT Fight Club — Admin Check-In, QR, Sessions, Mats & Attendees Module */
/* Extracted from admin.html — shares global state with main admin script. */

    let qrLightboxMode = null;

    function openQrLightbox(mode, title, src, timerText = '') {
      if (!src) return;
      qrLightboxMode = mode;
      const modal = document.getElementById('qr-lightbox-modal');
      const titleEl = document.getElementById('qr-lightbox-title');
      const imgEl = document.getElementById('qr-lightbox-img');
      const timerEl = document.getElementById('qr-lightbox-timer');
      if (!modal || !imgEl) return;
      const hiResSrc = String(src).replace(/size=\d+x\d+/, 'size=420x420');
      if (titleEl) titleEl.textContent = title || 'QR-Code';
      imgEl.src = hiResSrc;
      if (timerEl) timerEl.textContent = timerText;
      modal.classList.add('is-open');
    }

    function closeQrLightbox() {
      qrLightboxMode = null;
      const modal = document.getElementById('qr-lightbox-modal');
      if (modal) modal.classList.remove('is-open');
    }

    document.getElementById('qr-zoom-btn').addEventListener('click', () => {
      const img = document.getElementById('qr-img');
      if (!img || img.style.display === 'none' || !img.src) return;
      openQrLightbox('checkin', selectedSessionLabel || 'Check-In QR-Code', img.src, document.getElementById('qr-timer')?.textContent || '');
    });
    document.getElementById('nm-qr').addEventListener('click', () => {
      const img = document.getElementById('nm-qr');
      if (img && img.src) openQrLightbox('static', `Einladung: ${document.getElementById('nm-res-name')?.textContent || ''}`, img.src, 'Zum Scannen mit der Kamera');
    });
    document.getElementById('tourn-reg-qr-img').addEventListener('click', () => {
      const img = document.getElementById('tourn-reg-qr-img');
      if (img && img.src) openQrLightbox('static', 'Turnier-Anmeldung', img.src, 'Scannen zum Anmelden');
    });
    document.getElementById('tourn-qr-img').addEventListener('click', () => {
      const img = document.getElementById('tourn-qr-img');
      if (img && img.src) openQrLightbox('static', 'Live-Turnier Ranking', img.src, 'Scannen für Live-Ergebnisse');
    });
    document.getElementById('qr-lightbox-close').addEventListener('click', closeQrLightbox);
    document.getElementById('qr-lightbox-modal').addEventListener('click', (e) => {
      if (e.target.id === 'qr-lightbox-modal') closeQrLightbox();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && qrLightboxMode) closeQrLightbox();
    });

    async function refreshQR() {
      if (!selectedSessionId) return;
      const zoomBtn = document.getElementById('qr-zoom-btn');
      const zoomHint = document.getElementById('qr-zoom-hint');
      if (selectedSessionData && selectedSessionData.cancelled) {
        const img = document.getElementById('qr-img');
        const ph = document.getElementById('qr-placeholder');
        const link = document.getElementById('qr-direct-link');
        if (img) img.style.display = 'none';
        if (ph) {
          ph.textContent = 'Training abgesagt (Ausnahme)';
          ph.style.display = 'block';
        }
        if (zoomBtn) zoomBtn.disabled = true;
        if (zoomHint) zoomHint.style.display = 'none';
        if (link) link.style.display = 'none';
        document.getElementById('qr-bar').style.width = '0%';
        document.getElementById('qr-timer').textContent = 'Dieses Training fällt aus — Check-In ist deaktiviert.';
        if (qrLightboxMode === 'checkin') closeQrLightbox();
        return;
      }
      if (selectedSessionData && isSessionEnded(selectedSessionData)) {
        const img = document.getElementById('qr-img');
        const ph = document.getElementById('qr-placeholder');
        const link = document.getElementById('qr-direct-link');
        if (img) img.style.display = 'none';
        if (ph) {
          ph.textContent = 'Training beendet · Check-In geschlossen';
          ph.style.display = 'block';
        }
        if (zoomBtn) zoomBtn.disabled = true;
        if (zoomHint) zoomHint.style.display = 'none';
        if (link) link.style.display = 'none';
        document.getElementById('qr-bar').style.width = '0%';
        document.getElementById('qr-timer').textContent = 'Training beendet — automatischer Check-Out erfolgt.';
        if (qrLightboxMode === 'checkin') closeQrLightbox();
        return;
      }
      const r = await window.TBTAuth.apiFetch(`/api/qr?sessionId=${encodeURIComponent(selectedSessionId)}`);
      if (!r.ok) return;
      const data = await r.json();
      secondsLeft = data.secondsLeft || 120;
      windowSeconds = data.windowSeconds || 120;

      const img = document.getElementById('qr-img');
      const ph = document.getElementById('qr-placeholder');
      const link = document.getElementById('qr-direct-link');
      img.src = `https://api.qrserver.com/v1/create-qr-code/?size=240x240&data=${encodeURIComponent(data.url)}`;
      img.style.display = 'block';
      ph.style.display = 'none';
      if (zoomBtn) zoomBtn.disabled = false;
      if (zoomHint) zoomHint.style.display = 'inline';
      if (qrLightboxMode === 'checkin') {
        const lbImg = document.getElementById('qr-lightbox-img');
        const lbTitle = document.getElementById('qr-lightbox-title');
        if (lbImg) lbImg.src = `https://api.qrserver.com/v1/create-qr-code/?size=420x420&data=${encodeURIComponent(data.url)}`;
        if (lbTitle) lbTitle.textContent = selectedSessionLabel || 'Check-In QR-Code';
      }
      link.href = data.url;
      link.style.display = 'inline-flex';
      updateTimerUI();
    }

    function updateTimerUI() {
      const timerEl = document.getElementById('qr-timer');
      const lbTimerEl = document.getElementById('qr-lightbox-timer');
      if (selectedSessionData && selectedSessionData.cancelled) {
        document.getElementById('qr-bar').style.width = '0%';
        timerEl.textContent = 'Dieses Training fällt aus — Check-In ist deaktiviert.';
        if (qrLightboxMode === 'checkin' && lbTimerEl) lbTimerEl.textContent = timerEl.textContent;
        return;
      }
      if (selectedSessionData && isSessionEnded(selectedSessionData)) {
        document.getElementById('qr-bar').style.width = '0%';
        timerEl.textContent = 'Training beendet — automatischer Check-Out erfolgt.';
        if (qrLightboxMode === 'checkin' && lbTimerEl) lbTimerEl.textContent = timerEl.textContent;
        return;
      }
      const pct = Math.max(0, Math.min(100, (secondsLeft / windowSeconds) * 100));
      document.getElementById('qr-bar').style.width = `${pct}%`;
      timerEl.textContent = `Neuer QR-Code in ${secondsLeft} Sek.`;
      if (qrLightboxMode === 'checkin' && lbTimerEl) lbTimerEl.textContent = timerEl.textContent;
    }

    function startTicker() {
      if (ticker) clearInterval(ticker);
      ticker = setInterval(() => {
        if (!selectedSessionId) return;
        if (selectedSessionData && selectedSessionData.cancelled) {
          updateTimerUI();
          return;
        }
        if (selectedSessionData && isSessionEnded(selectedSessionData, Date.now())) {
          updateTimerUI();
          if (endTransitionTriggeredFor !== selectedSessionData.id) {
            endTransitionTriggeredFor = selectedSessionData.id;
            refreshQR();
            loadSessionAttendees().then(() => loadOverview(true));
            showStatus('Training beendet — alle Teilnehmer wurden automatisch ausgecheckt.');
          }
          return;
        }
        if (selectedSessionData && isSessionLive(selectedSessionData, Date.now()) && liveTransitionTriggeredFor !== selectedSessionData.id) {
          liveTransitionTriggeredFor = selectedSessionData.id;
          renderSessionsSchedule();
          renderMembersTable();
        }
        secondsLeft -= 1;
        if (secondsLeft <= 0) {
          refreshQR();
        } else {
          updateTimerUI();
        }
      }, 1000);
    }

    function isSessionEnded(s, nowMs = Date.now()) {
      if (!s) return false;
      const endMs = new Date(s.ends_at || s.starts_at).getTime();
      return Number.isFinite(endMs) && nowMs >= endMs;
    }

    function isSessionLive(s, nowMs = Date.now()) {
      if (!s || s.cancelled) return false;
      const startMs = new Date(s.starts_at).getTime();
      const endMs = new Date(s.ends_at || s.starts_at).getTime();
      if (!Number.isFinite(startMs) || !Number.isFinite(endMs)) return false;
      return nowMs >= (startMs - 15 * 60 * 1000) && nowMs < endMs;
    }

    function viennaDateKey(isoOrDate) {
      try {
        const d = isoOrDate instanceof Date ? isoOrDate : new Date(isoOrDate);
        const parts = new Intl.DateTimeFormat('en-CA', {
          timeZone: 'Europe/Vienna',
          year: 'numeric',
          month: '2-digit',
          day: '2-digit',
        }).formatToParts(d);
        const y = parts.find((p) => p.type === 'year')?.value || '2026';
        const m = parts.find((p) => p.type === 'month')?.value || '01';
        const day = parts.find((p) => p.type === 'day')?.value || '01';
        return `${y}-${m}-${day}`;
      } catch {
        return new Date().toISOString().slice(0, 10);
      }
    }

    function addDaysYmd(ymd, days) {
      const [y, m, d] = ymd.split('-').map(Number);
      const dt = new Date(Date.UTC(y, m - 1, d + days, 12, 0, 0));
      return dt.toISOString().slice(0, 10);
    }

    function getMondayOfWeekYmd(ymd) {
      const [y, m, d] = ymd.split('-').map(Number);
      const dt = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
      const dow = dt.getUTCDay(); // 0=Sun..6=Sat
      const diff = dow === 0 ? -6 : 1 - dow;
      return addDaysYmd(ymd, diff);
    }

    function T(key, fallback) {
      const core = window.TBTAdminCore;
      if (core && typeof core.t === 'function') {
        const v = core.t(key);
        if (v && v !== key) return v;
      }
      return fallback;
    }

    function fmtDateTimeFullVienna(iso) {
      if (!iso) return 'k. A.';
      try {
        return new Intl.DateTimeFormat('de-AT', {
          timeZone: 'Europe/Vienna',
          day: '2-digit',
          month: '2-digit',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        }).format(new Date(iso));
      } catch {
        return String(iso);
      }
    }

    // A timestamp is only "off-day" when its Vienna calendar day lies outside the
    // session's Vienna day span (start day .. end day), so overnight sessions keep
    // a legitimate check-out on the following day.
    function isOtherDayThanSession(session, iso) {
      if (!session || !iso) return false;
      const startDay = viennaDateKey(session.starts_at);
      const endDay = viennaDateKey(session.ends_at || session.starts_at);
      const tsDay = viennaDateKey(iso);
      if (!startDay || !endDay || !tsDay) return false;
      return tsDay < startDay || tsDay > endDay;
    }

    function fmtTimeOnlyVienna(iso) {
      if (!iso) return '–';
      try {
        return new Intl.DateTimeFormat('de-AT', {
          timeZone: 'Europe/Vienna',
          hour: '2-digit',
          minute: '2-digit',
        }).format(new Date(iso));
      } catch {
        return '–';
      }
    }

    function initSessionDateDefaults() {
      const todayYmd = viennaDateKey(new Date());
      const sd = document.getElementById('ns-rec-start-date');
      const ed = document.getElementById('ns-rec-end-date');
      const st = document.getElementById('ns-start');
      if (sd && !sd.value) sd.value = todayYmd;
      if (ed && !ed.value) ed.value = addDaysYmd(sd ? sd.value : todayYmd, 55);
      if (st && !st.value) st.value = `${todayYmd}T18:00`;
    }

    function applySessionFormModeUI() {
      const isRec = sessionFormMode === 'recurring';
      document.getElementById('ns-mode-recurring').classList.toggle('is-active', isRec);
      document.getElementById('ns-mode-recurring').setAttribute('aria-pressed', isRec ? 'true' : 'false');
      document.getElementById('ns-mode-single').classList.toggle('is-active', !isRec);
      document.getElementById('ns-mode-single').setAttribute('aria-pressed', !isRec ? 'true' : 'false');
      document.getElementById('ns-presets-wrap').style.display = isRec ? 'flex' : 'none';

      document.getElementById('ns-single-start-wrap').style.display = isRec ? 'none' : 'block';
      document.getElementById('ns-single-dur-wrap').style.display = isRec ? 'none' : 'block';
      document.getElementById('ns-start').required = !isRec;

      ['ns-rec-days-wrap', 'ns-rec-stime-wrap', 'ns-rec-etime-wrap', 'ns-rec-sdate-wrap', 'ns-rec-edate-wrap'].forEach((id) => {
        const el = document.getElementById(id);
        if (el) el.style.display = isRec ? 'block' : 'none';
      });
      document.getElementById('ns-submit-btn').textContent = isRec ? 'Serie anlegen' : 'Session hinzufügen';
    }

    function renderWeekdayPillsUI() {
      document.querySelectorAll('#ns-weekdays-pills [data-weekday]').forEach((btn) => {
        const w = Number(btn.dataset.weekday);
        btn.classList.toggle('is-active', selectedWeekdays.has(w));
      });
    }

    function selectClassTypeByKeywords(keywords) {
      const sel = document.getElementById('ns-type');
      if (!sel || !classTypesCache.length) return;
      const match = classTypesCache.find((c) => {
        const name = String(c.name || '').toLowerCase();
        return keywords.some((kw) => name.includes(kw));
      });
      if (match) sel.value = match.id;
    }

    function fmtPoints(pts) {
      const n = Number(pts || 0);
      if (n > 0) return `+${n}`;
      if (n < 0) return `−${Math.abs(n)}`;
      return '0';
    }

    function fmtSessionRange(startsAt, endsAt) {
      if (!startsAt) return '–';
      let start = window.TBTAuth.fmtDateTime(startsAt);
      try {
        const dFmt = new Intl.DateTimeFormat('de-AT', { timeZone: 'Europe/Vienna', day: '2-digit', month: '2-digit', year: 'numeric' }).format(new Date(startsAt));
        const tFmt = new Intl.DateTimeFormat('de-AT', { timeZone: 'Europe/Vienna', hour: '2-digit', minute: '2-digit' }).format(new Date(startsAt));
        start = `${dFmt}, ${tFmt}`;
      } catch {}
      if (!endsAt) return start;
      try {
        const endTime = new Intl.DateTimeFormat('de-AT', { timeZone: 'Europe/Vienna', hour: '2-digit', minute: '2-digit' }).format(new Date(endsAt));
        return `${start}–${endTime}`;
      } catch {
        return start;
      }
    }

    function renderMatsOptions() {
      const hasConfigured = configuredMats.length > 0;
      const nsWrap = document.getElementById('ns-mat-wrap');
      if (nsWrap) {
        nsWrap.style.display = hasConfigured ? 'block' : 'none';
      }
      const dl = document.getElementById('ns-mat-list');
      if (dl) {
        dl.innerHTML = configuredMats.map((m) => `<option value="${esc(m)}"></option>`).join('');
      }
      const sel = document.getElementById('att-mat-select');
      if (sel) {
        const curMat = selectedSessionData && selectedSessionData.mat ? String(selectedSessionData.mat) : '';
        const list = [...configuredMats];
        if (curMat && !list.includes(curMat)) list.push(curMat);
        sel.innerHTML = `<option value="">Keine Matte</option>` + list.map((m) => `<option value="${esc(m)}">${esc(m)}</option>`).join('');
        sel.value = curMat;
        sel.style.display = (selectedSessionId && list.length > 0) ? 'inline-block' : 'none';
      }
      const toggle = document.getElementById('mats-enabled-toggle');
      if (toggle) {
        toggle.checked = hasConfigured || matsEditorOpen;
      }
    }

    function renderMatsEditor() {
      const box = document.getElementById('mats-editor-box');
      const listEl = document.getElementById('mats-editor-list');
      const toggle = document.getElementById('mats-enabled-toggle');
      if (!box || !listEl) return;
      const showBox = matsEditorOpen || configuredMats.length > 0;
      box.style.display = showBox ? 'flex' : 'none';
      if (toggle) toggle.checked = showBox;
      if (!showBox) return;

      if (!draftMats.length) {
        listEl.innerHTML = '<p class="small muted">Noch kein Bereich eingetragen. Füge unten mindestens einen Bereich hinzu und speichere.</p>';
      } else {
        listEl.innerHTML = draftMats.map((m, idx) => `
          <div class="mats-editor-row">
            <input type="text" maxlength="60" value="${esc(m)}" data-mat-idx="${idx}" aria-label="Matte ${idx + 1} bearbeiten" />
            <button type="button" class="att-status-btn is-reject" data-mat-del="${idx}" aria-label="${esc(m)} entfernen">✕</button>
          </div>
        `).join('');
        listEl.querySelectorAll('[data-mat-idx]').forEach((inp) => {
          inp.addEventListener('input', () => {
            draftMats[Number(inp.dataset.matIdx)] = inp.value;
          });
        });
        listEl.querySelectorAll('[data-mat-del]').forEach((btn) => {
          btn.addEventListener('click', () => {
            draftMats.splice(Number(btn.dataset.matDel), 1);
            renderMatsEditor();
          });
        });
      }
    }

    function updateSessionMetaDisplay(s) {
      if (!s) return;
      const range = fmtSessionRange(s.starts_at, s.ends_at);
      const matSuffix = s.mat ? ` · ${s.mat}` : '';
      const cancelSuffix = s.cancelled ? ' · ABGESAGT' : '';
      selectedSessionLabel = `${s.name} · ${range}${matSuffix}${cancelSuffix}`;
      document.getElementById('qr-session-label').textContent = selectedSessionLabel;
      document.getElementById('att-session-title').textContent = selectedSessionLabel;
      const cancelBtn = document.getElementById('att-cancel-session-btn');
      const delBtn = document.getElementById('att-delete-session-btn');
      if (cancelBtn) {
        cancelBtn.style.display = 'inline-flex';
        cancelBtn.textContent = s.cancelled ? 'Training aktivieren' : 'Training absagen';
      }
      if (delBtn) {
        const attended = Number(s.checkin_count || 0);
        delBtn.style.display = attended === 0 ? 'inline-flex' : 'none';
      }
      renderMatsOptions();
    }

    function renderSessionNote() {
      const box = document.getElementById('session-note-box');
      const disp = document.getElementById('session-note-display');
      const inp = document.getElementById('session-note-plan');
      if (!box || !disp) return;
      if (!selectedSessionId) {
        box.style.display = 'none';
        return;
      }
      box.style.display = 'flex';
      const planText = currentSessionNote && currentSessionNote.plan ? String(currentSessionNote.plan).trim() : '';
      disp.textContent = planText || 'Noch kein Trainingsfokus notiert.';
      disp.className = planText ? 'att-focus-text' : 'att-focus-text muted';
      if (inp && document.getElementById('session-note-form').style.display === 'none') {
        inp.value = planText;
      }
    }

    function selectSession(s) {
      selectedSessionId = s.id;
      selectedSessionData = { ...s };
      endTransitionTriggeredFor = isSessionEnded(selectedSessionData) ? s.id : null;
      liveTransitionTriggeredFor = isSessionLive(selectedSessionData) ? s.id : null;
      updateSessionMetaDisplay(selectedSessionData);
      document.getElementById('session-note-form').style.display = 'none';
      document.getElementById('att-toolbar').style.display = 'flex';
      attSearchQuery = '';
      const searchEl = document.getElementById('att-search');
      if (searchEl) searchEl.value = '';
      currentAttendees = [];
      currentSessionNote = null;
      renderSessionNote();
      renderSessionAttendees();
      if (sessionsCache.length) renderSessionsSchedule();
      refreshQR();
      loadSessionAttendees();
    }

    function renderSessionAttendees() {
      const listEl = document.getElementById('session-attendees-list');
      const countPill = document.getElementById('att-count-pill');
      const confirmedPill = document.getElementById('att-confirmed-pill');
      const pendingPill = document.getElementById('att-pending-pill');
      const confirmAllBtn = document.getElementById('att-confirm-all-btn');
      const checkoutAllBtn = document.getElementById('att-checkout-all-btn');
      const plusPill = document.getElementById('att-plus-pill');
      const minusPill = document.getElementById('att-minus-pill');

      const sessionEnded = isSessionEnded(selectedSessionData);
      const sessionCancelled = Boolean(selectedSessionData && selectedSessionData.cancelled);
      const activeAttendees = currentAttendees.filter((a) => (a.status || 'confirmed') !== 'rejected');
      const currentlyCheckedIn = activeAttendees.filter((a) => Boolean(a.is_checked_in));
      const total = activeAttendees.length;
      const confirmedCount = activeAttendees.filter((a) => (a.status || 'confirmed') === 'confirmed').length;
      const pendingCount = activeAttendees.filter((a) => a.status === 'pending').length;
      const plusCount = activeAttendees.filter((a) => Number(a.performance_points || 0) > 0).length;
      const minusCount = activeAttendees.filter((a) => Number(a.performance_points || 0) < 0).length;

      if (sessionCancelled) {
        countPill.textContent = 'Abgesagt (Ausnahme)';
      } else if (sessionEnded) {
        countPill.textContent = `${total} teilgenommen · ausgecheckt`;
      } else {
        countPill.textContent = `${currentlyCheckedIn.length} aktuell anwesend`;
      }
      if (checkoutAllBtn) {
        checkoutAllBtn.style.display = (!sessionCancelled && !sessionEnded && currentlyCheckedIn.length > 0) ? 'inline-flex' : 'none';
      }
      if (confirmedCount > 0 && pendingCount > 0) {
        confirmedPill.textContent = `${confirmedCount} bestätigt`;
        confirmedPill.style.display = 'inline-flex';
      } else {
        confirmedPill.style.display = 'none';
      }
      if (pendingCount > 0) {
        pendingPill.textContent = `${pendingCount} offen`;
        pendingPill.style.display = 'inline-flex';
        confirmAllBtn.style.display = 'inline-flex';
      } else {
        pendingPill.style.display = 'none';
        confirmAllBtn.style.display = 'none';
      }

      if (plusCount > 0) {
        plusPill.textContent = `${plusCount} besser (+)`;
        plusPill.style.display = 'inline-flex';
      } else {
        plusPill.style.display = 'none';
      }
      if (minusCount > 0) {
        minusPill.textContent = `${minusCount} schwächer (−)`;
        minusPill.style.display = 'inline-flex';
      } else {
        minusPill.style.display = 'none';
      }

      const quickAddEl = document.getElementById('att-quick-add');
      const q = attSearchQuery.trim().toLowerCase();
      if (quickAddEl) {
        if (q.length >= 2 && selectedSessionId) {
          const checkedSet = new Set(currentlyCheckedIn.map((a) => a.profile_id));
          const candidates = allMembersCache
            .filter((m) => !checkedSet.has(m.id))
            .filter((m) => (m.full_name || '').toLowerCase().includes(q) || (m.phone || '').toLowerCase().includes(q))
            .slice(0, 5);
          if (candidates.length > 0) {
            quickAddEl.innerHTML = candidates.map((m) => `
              <button type="button" class="btn btn-ghost btn-sm" data-quick-checkin="${esc(m.id)}">+ ${esc(m.full_name)} ${sessionEnded ? 'nachtragen' : 'einchecken'}</button>
            `).join('');
            quickAddEl.style.display = 'flex';
            quickAddEl.querySelectorAll('[data-quick-checkin]').forEach((btn) => {
              btn.addEventListener('click', () => quickCheckinMember(btn.dataset.quickCheckin, btn));
            });
          } else {
            quickAddEl.style.display = 'none';
            quickAddEl.innerHTML = '';
          }
        } else {
          quickAddEl.style.display = 'none';
          quickAddEl.innerHTML = '';
        }
      }

      if (!selectedSessionId) {
        listEl.innerHTML = '<p class="small muted">Noch keine Session gewählt.</p>';
        return;
      }
      if (sessionCancelled && !currentAttendees.length) {
        listEl.innerHTML = '<p class="small muted">Dieses Training ist abgesagt (Ausnahme). Klicke oben auf <strong>Training aktivieren</strong>, falls es doch stattfindet.</p>';
        return;
      }
      if (!currentAttendees.length) {
        listEl.innerHTML = '<p class="small muted">Für diese Session hat noch niemand eingecheckt.</p>';
        return;
      }

      const filtered = q
        ? currentAttendees.filter((a) =>
            (a.full_name || '').toLowerCase().includes(q) ||
            (a.phone || '').toLowerCase().includes(q)
          )
        : currentAttendees;

      if (!filtered.length) {
        listEl.innerHTML = '<p class="small muted">Kein passender Teilnehmer gefunden.</p>';
        return;
      }

      const statusOrder = { pending: 0, confirmed: 1, rejected: 2 };
      const sorted = [...filtered].sort((a, b) => {
        const sa = statusOrder[a.status || 'confirmed'] ?? 1;
        const sb = statusOrder[b.status || 'confirmed'] ?? 1;
        if (sa !== sb) return sa - sb;
        if (attSortMode === 'points' && sa === 1) {
          return Number(b.performance_points || 0) - Number(a.performance_points || 0) || a.full_name.localeCompare(b.full_name);
        }
        return String(a.checked_in_at || '').localeCompare(String(b.checked_in_at || ''));
      });

      listEl.innerHTML = sorted.map((a) => {
        const status = a.status || 'confirmed';
        const isPending = status === 'pending';
        const isRejected = status === 'rejected';
        const isCheckedOut = Boolean(a.checked_out_at || sessionEnded);
        const isLiveCheckedIn = Boolean(a.is_checked_in);
        const pts = Number(a.performance_points || 0);
        const scoreCls = pts > 0 ? 'is-pos' : (pts < 0 ? 'is-neg' : '');
        const isNoteOpen = openNoteId === a.id;
        const rowCls = isPending ? 'att-row-pending' : (isRejected ? 'att-row-rejected' : '');
        const statusBadge = isPending
          ? `<span class="pill pill-red">${esc(T('ck.pill_pending', 'Offen'))}</span>`
          : (isRejected
            ? `<span class="pill pill-red">${esc(T('ck.pill_rejected', 'Abgelehnt'))}</span>`
            : (isCheckedOut
              ? `<span class="pill pill-gold">${esc(T('ck.pill_out', '✓ Gezählt · Ausgecheckt'))}</span>`
              : `<span class="pill pill-green">${esc(T('ck.pill_in', '✓ Eingecheckt'))}</span>`));
        const ciOffDay = isOtherDayThanSession(selectedSessionData, a.checked_in_at);
        const coIso = a.checked_out_at || (isCheckedOut ? selectedSessionData?.ends_at : null);
        const coOffDay = isOtherDayThanSession(selectedSessionData, a.checked_out_at) || (!a.checked_out_at && isOtherDayThanSession(selectedSessionData, coIso));
        const ciText = a.checked_in_at
          ? (ciOffDay ? fmtDateTimeFullVienna(a.checked_in_at) : window.TBTAuth.fmtDateTime(a.checked_in_at))
          : 'k. A.';
        const ciHint = ciOffDay ? ` <span class="att-dayhint">${esc(T('ck.other_day_in', 'Check-in an einem anderen Tag'))}</span>` : '';
        const coText = coIso
          ? (coOffDay ? fmtDateTimeFullVienna(coIso) : window.TBTAuth.fmtDateTime(coIso))
          : '';
        const coHint = coOffDay ? ` <span class="att-dayhint">${esc(T('ck.other_day_out', 'Check-Out an einem anderen Tag'))}</span>` : '';
        const checkoutMeta = (!isRejected && isCheckedOut)
          ? ` · Check-Out: ${coText} (${a.checkout_reason === 'manual' ? 'Manuell' : 'Auto'})${coHint}`
          : '';

        return `
          <div class="flat-list-row ${rowCls}" data-att-row="${esc(a.id)}">
            <div style="min-width:0;flex:1 1 210px;">
              <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                <strong>${esc(a.full_name)}</strong>
                ${statusBadge}
              </div>
              <div class="small muted" style="margin-top:2px;">
                Check-In: ${ciText}${ciHint}${checkoutMeta}
                ${a.status_reason && isPending ? ` · <span style="color:var(--red-text);font-weight:600;">${esc(a.status_reason)}</span>` : ''}
                ${a.performance_note ? ` · <span style="color:var(--text);">${esc(a.performance_note)}</span>` : ''}
              </div>
              ${isNoteOpen && !isRejected ? `
                <form class="att-note-form" data-note-form="${esc(a.id)}">
                  <input type="text" maxlength="300" placeholder="Kurze Notiz (z. B. starke Guard, unkonzentriert)" value="${esc(a.performance_note || '')}" />
                  <button type="submit" class="btn btn-gold btn-sm">${esc(T('ck.save', 'Speichern'))}</button>
                  <button type="button" class="btn btn-ghost btn-sm" data-note-cancel="${esc(a.id)}">${esc(T('ck.cancel', 'Abbrechen'))}</button>
                </form>
              ` : ''}
            </div>
            <div class="att-controls">
              ${isPending ? `
                <button type="button" class="att-status-btn is-confirm" data-status-id="${esc(a.id)}" data-status-val="confirmed" aria-label="Check-In von ${esc(a.full_name)} bestätigen">✓</button>
                <button type="button" class="att-status-btn is-reject" data-status-id="${esc(a.id)}" data-status-val="rejected" aria-label="Check-In von ${esc(a.full_name)} ablehnen">✕</button>
                ${isLiveCheckedIn ? `<button type="button" class="btn btn-ghost btn-sm" data-checkout-id="${esc(a.id)}">Check-Out</button>` : ''}
              ` : (isRejected ? `
                <button type="button" class="att-status-btn is-confirm" data-status-id="${esc(a.id)}" data-status-val="confirmed" aria-label="${esc(a.full_name)} wieder bestätigen">✓ Wiederherstellen</button>
              ` : `
                <button type="button" class="btn btn-ghost btn-sm" data-note-toggle="${esc(a.id)}" aria-label="Notiz für ${esc(a.full_name)}">${a.performance_note ? `${esc(T('ck.note', 'Notiz'))} ✎` : esc(T('ck.note_add', '+ Notiz'))}</button>
                <button type="button" class="att-pts-btn is-minus" data-pts-id="${esc(a.id)}" data-pts-delta="-1" aria-label="Minus Punkt für ${esc(a.full_name)}">−1</button>
                <span class="att-score ${scoreCls}" data-score-for="${esc(a.id)}">${fmtPoints(pts)}</span>
                <button type="button" class="att-pts-btn is-plus" data-pts-id="${esc(a.id)}" data-pts-delta="1" aria-label="Plus Punkt für ${esc(a.full_name)}">+1</button>
                ${isLiveCheckedIn ? `<button type="button" class="btn btn-ghost btn-sm" data-checkout-id="${esc(a.id)}">${esc(T('ck.checkout', 'Check-Out'))}</button>` : ''}
                ${(!sessionEnded && a.checked_out_at) ? `<button type="button" class="btn btn-ghost btn-sm" data-recheckin-pid="${esc(a.profile_id)}" data-recheckin-name="${esc(a.full_name)}">${esc(T('ck.recheckin', 'Wieder einchecken'))}</button>` : ''}
                <button type="button" class="att-status-btn is-reject" data-status-id="${esc(a.id)}" data-status-val="rejected" aria-label="Check-In von ${esc(a.full_name)} ablehnen">✕</button>
              `)}
            </div>
          </div>
        `;
      }).join('');

      listEl.querySelectorAll('[data-status-id]').forEach((btn) => {
        btn.addEventListener('click', () => setAttendanceStatus(btn.dataset.statusId, btn.dataset.statusVal));
      });
      listEl.querySelectorAll('[data-checkout-id]').forEach((btn) => {
        btn.addEventListener('click', () => checkoutAttendance(btn.dataset.checkoutId, btn));
      });
      listEl.querySelectorAll('[data-recheckin-pid]').forEach((btn) => {
        btn.addEventListener('click', () => quickCheckInMember(btn.dataset.recheckinPid, btn.dataset.recheckinName, btn));
      });
      listEl.querySelectorAll('[data-pts-id]').forEach((btn) => {
        btn.addEventListener('click', () => adjustPoints(btn.dataset.ptsId, Number(btn.dataset.ptsDelta)));
      });
      listEl.querySelectorAll('[data-note-toggle]').forEach((btn) => {
        btn.addEventListener('click', () => {
          openNoteId = openNoteId === btn.dataset.noteToggle ? null : btn.dataset.noteToggle;
          renderSessionAttendees();
        });
      });
      listEl.querySelectorAll('[data-note-cancel]').forEach((btn) => {
        btn.addEventListener('click', () => {
          openNoteId = null;
          renderSessionAttendees();
        });
      });
      listEl.querySelectorAll('[data-note-form]').forEach((form) => {
        form.addEventListener('submit', async (e) => {
          e.preventDefault();
          const attId = form.dataset.noteForm;
          const noteVal = form.querySelector('input').value.trim();
          await adjustPoints(attId, 0, noteVal);
          openNoteId = null;
          renderSessionAttendees();
        });
      });
    }

    let attendeesReqSeq = 0;

    async function loadSessionAttendees() {
      if (!selectedSessionId) return;
      const reqSessionId = selectedSessionId;
      const reqSeq = ++attendeesReqSeq;
      const r = await window.TBTAuth.apiFetch(`/api/admin/sessions/${encodeURIComponent(reqSessionId)}/attendees`);
      if (reqSeq !== attendeesReqSeq || reqSessionId !== selectedSessionId) return;
      if (!r.ok) {
        currentAttendees = [];
        renderSessionAttendees();
        return;
      }
      const d = await r.json();
      if (reqSeq !== attendeesReqSeq || reqSessionId !== selectedSessionId) return;
      if (d.session) {
        selectedSessionData = { ...selectedSessionData, ...d.session };
        updateSessionMetaDisplay(selectedSessionData);
      }
      currentSessionNote = d.sessionNote || null;
      renderSessionNote();
      currentAttendees = d.attendees || [];
      renderSessionAttendees();

      const activeList = currentAttendees.filter((a) => Boolean(a.is_checked_in));
      const attendedList = currentAttendees.filter((a) => (a.status || 'confirmed') !== 'rejected');
      const pendingLen = attendedList.filter((a) => a.status === 'pending').length;
      const badge = document.querySelector(`[data-session-btn="${selectedSessionId}"] .time-badge`);
      if (badge) {
        if (selectedSessionData && selectedSessionData.cancelled) {
          badge.className = 'time-badge red';
          badge.textContent = 'Abgesagt';
        } else if (isSessionEnded(selectedSessionData)) {
          badge.className = 'time-badge muted';
          badge.textContent = `Beendet · ${attendedList.length} teilg.`;
        } else {
          badge.className = `time-badge ${pendingLen > 0 ? 'red' : 'gold'}`;
          badge.textContent = pendingLen > 0 ? `${activeList.length} da · ${pendingLen} offen` : `${activeList.length} da`;
        }
      }

      checkedInProfileIds = new Set(activeList.map((a) => a.profile_id));
      checkedInAttByProfile = new Map(activeList.map((a) => [a.profile_id, a.id]));
      const notChecked = allMembersCache.filter((m) => !checkedInProfileIds.has(m.id));
      const manualForm = document.getElementById('att-manual-form');
      const manualSelect = document.getElementById('att-manual-member');
      if (manualForm && manualSelect) {
        if (notChecked.length > 0) {
          manualSelect.innerHTML = notChecked.map((m) => `<option value="${esc(m.id)}">${esc(m.full_name)}</option>`).join('');
          manualForm.style.display = walkinOpen ? 'grid' : 'none';
        } else {
          manualForm.style.display = 'none';
        }
      }
      if (!editingMemberId && allMembersCache.length) {
        renderMembersTable();
      }
    }

    async function checkoutAttendance(attendanceId, btnEl) {
      if (!attendanceId) return;
      if (btnEl) btnEl.disabled = true;
      const r = await window.TBTAuth.apiFetch(`/api/admin/attendances/${encodeURIComponent(attendanceId)}/checkout`, {
        method: 'POST',
      });
      if (btnEl) btnEl.disabled = false;
      if (!r.ok) {
        const d = await r.json().catch(() => ({}));
        showStatus(d.error || 'Check-Out fehlgeschlagen.', 'error');
        return;
      }
      showStatus('Teilnehmer ausgecheckt (Training bleibt gezählt).');
      memberHistoryCache.clear();
      await loadSessionAttendees();
      await loadOverview(true);
    }

    async function toggleSessionCancelled(sessionId, nextCancelled, btnEl) {
      if (!sessionId) return;
      if (btnEl) btnEl.disabled = true;
      const r = await window.TBTAuth.apiFetch(`/api/admin/sessions/${encodeURIComponent(sessionId)}/cancel`, {
        method: 'POST',
        body: JSON.stringify({ cancelled: nextCancelled }),
      });
      if (btnEl) btnEl.disabled = false;
      if (!r.ok) {
        const d = await r.json().catch(() => ({}));
        showStatus(d.error || 'Status konnte nicht geändert werden.', 'error');
        return;
      }
      showStatus(nextCancelled ? 'Training abgesagt (Ausnahme gespeichert).' : 'Training wieder aktiviert.');
      await loadOverview(true);
      if (selectedSessionId === sessionId) {
        await loadSessionAttendees();
        refreshQR();
      }
    }

    async function deleteSessionById(sessionId, scope = 'single') {
      if (!sessionId) return;
      const msg = scope === 'series'
        ? 'Alle zukünftigen ungenutzten Termine dieser Serie löschen?'
        : 'Diesen Trainingstermin endgültig löschen?';
      if (!window.confirm(msg)) return;
      const r = await window.TBTAuth.apiFetch(`/api/admin/sessions/${encodeURIComponent(sessionId)}?scope=${encodeURIComponent(scope)}`, {
        method: 'DELETE',
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) {
        showStatus(d.error || 'Session konnte nicht gelöscht werden.', 'error');
        return;
      }
      if (selectedSessionId === sessionId) {
        selectedSessionId = null;
        selectedSessionData = null;
      }
      showStatus(scope === 'series' ? `${d.deletedCount || 0} Termine gelöscht.` : 'Session gelöscht.');
      await loadOverview();
    }

    async function checkoutAllSession(btnEl) {
      if (!selectedSessionId) return;
      if (btnEl) btnEl.disabled = true;
      const r = await window.TBTAuth.apiFetch(`/api/admin/sessions/${encodeURIComponent(selectedSessionId)}/checkout-all`, {
        method: 'POST',
      });
      if (btnEl) btnEl.disabled = false;
      if (!r.ok) {
        const d = await r.json().catch(() => ({}));
        showStatus(d.error || 'Check-Out fehlgeschlagen.', 'error');
        return;
      }
      const d = await r.json().catch(() => ({}));
      showStatus(`${d.checkedOutCount || 0} Teilnehmer ausgecheckt.`);
      memberHistoryCache.clear();
      await loadSessionAttendees();
      await loadOverview(true);
    }

    async function quickCheckinMember(profileId, btnEl) {
      if (!selectedSessionId || !profileId) return;
      if (btnEl) btnEl.disabled = true;
      const r = await window.TBTAuth.apiFetch(`/api/admin/sessions/${encodeURIComponent(selectedSessionId)}/checkin`, {
        method: 'POST',
        body: JSON.stringify({ profile_id: profileId }),
      });
      if (btnEl) btnEl.disabled = false;
      if (!r.ok) {
        const d = await r.json().catch(() => ({}));
        showStatus(d.error || 'Check-In fehlgeschlagen.', 'error');
        return;
      }
      attSearchQuery = '';
      const searchEl = document.getElementById('att-search');
      if (searchEl) searchEl.value = '';
      showStatus('Teilnehmer eingecheckt.');
      memberHistoryCache.delete(profileId);
      await loadSessionAttendees();
      await loadOverview(true);
    }

    async function setAttendanceStatus(attendanceId, newStatus) {
      const rowButtons = document.querySelectorAll(`[data-att-row="${attendanceId}"] button`);
      rowButtons.forEach((b) => { b.disabled = true; });
      const r = await window.TBTAuth.apiFetch(`/api/admin/attendances/${encodeURIComponent(attendanceId)}/status`, {
        method: 'POST',
        body: JSON.stringify({ status: newStatus }),
      });
      const d = await r.json().catch(() => ({}));
      rowButtons.forEach((b) => { b.disabled = false; });
      if (!r.ok) {
        showStatus(d.error || 'Status konnte nicht aktualisiert werden.', 'error');
        return;
      }
      const updated = d.attendance;
      currentAttendees = currentAttendees.map((a) =>
        a.id === attendanceId
          ? {
              ...a,
              status: updated?.status || newStatus,
              status_reason: updated?.status_reason ?? null,
              confirmed_at: updated?.confirmed_at ?? a.confirmed_at,
            }
          : a
      );
      renderSessionAttendees();
      const target = currentAttendees.find((a) => a.id === attendanceId);
      const label = newStatus === 'confirmed' ? 'bestätigt' : (newStatus === 'rejected' ? 'abgelehnt' : 'auf offen gesetzt');
      if (target) showStatus(`${target.full_name}: ${label}.`);
      if (target && target.profile_id) memberHistoryCache.delete(target.profile_id);
      loadOverview(true);
    }

    async function adjustPoints(attendanceId, delta, noteValue = undefined) {
      const rowButtons = document.querySelectorAll(`[data-att-row="${attendanceId}"] [data-pts-id]`);
      rowButtons.forEach((b) => { b.disabled = true; });
      const payload = { delta };
      if (noteValue !== undefined) payload.note = noteValue;

      const r = await window.TBTAuth.apiFetch(`/api/admin/attendances/${encodeURIComponent(attendanceId)}/points`, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      const d = await r.json().catch(() => ({}));
      rowButtons.forEach((b) => { b.disabled = false; });

      if (!r.ok) {
        showStatus(d.error || 'Punkte konnten nicht gespeichert werden.', 'error');
        return;
      }
      const updated = d.attendance;
      currentAttendees = currentAttendees.map((a) =>
        a.id === attendanceId
          ? {
              ...a,
              performance_points: Number(updated.performance_points ?? a.performance_points),
              performance_note: updated.performance_note ?? null,
              evaluated_at: updated.evaluated_at ?? a.evaluated_at,
            }
          : a
      );
      renderSessionAttendees();
      const target = currentAttendees.find((a) => a.id === attendanceId);
      if (target) {
        if (target.profile_id) memberHistoryCache.delete(target.profile_id);
        showStatus(`${target.full_name}: ${fmtPoints(target.performance_points)} Punkte`);
      }
      loadOverview(true);
    }

    document.getElementById('att-sort-btn').addEventListener('click', () => {
      attSortMode = attSortMode === 'time' ? 'points' : 'time';
      document.getElementById('att-sort-btn').textContent = attSortMode === 'points' ? 'Sortierung: Punkte' : 'Sortierung: Zeit';
      renderSessionAttendees();
    });

    document.getElementById('att-refresh-btn').addEventListener('click', () => loadSessionAttendees());

    document.getElementById('att-search').addEventListener('input', (e) => {
      attSearchQuery = e.target.value || '';
      renderSessionAttendees();
    });

    document.getElementById('att-walkin-toggle').addEventListener('click', () => {
      walkinOpen = !walkinOpen;
      const btn = document.getElementById('att-walkin-toggle');
      btn.setAttribute('aria-expanded', walkinOpen ? 'true' : 'false');
      const manualForm = document.getElementById('att-manual-form');
      const manualSelect = document.getElementById('att-manual-member');
      if (manualForm && manualSelect) {
        manualForm.style.display = (walkinOpen && manualSelect.options.length > 0) ? 'grid' : 'none';
      }
    });

    document.getElementById('att-confirm-all-btn').addEventListener('click', async () => {
      if (!selectedSessionId) return;
      const btn = document.getElementById('att-confirm-all-btn');
      btn.disabled = true;
      const r = await window.TBTAuth.apiFetch(`/api/admin/sessions/${encodeURIComponent(selectedSessionId)}/confirm-all`, {
        method: 'POST',
      });
      btn.disabled = false;
      if (!r.ok) {
        showStatus('Konnte offene Check-Ins nicht bestätigen.', 'error');
        return;
      }
      const d = await r.json().catch(() => ({}));
      showStatus(`${d.confirmedCount || 0} offene Check-Ins bestätigt.`);
      await loadSessionAttendees();
      await loadOverview(true);
    });

    document.getElementById('att-checkout-all-btn').addEventListener('click', () => {
      checkoutAllSession(document.getElementById('att-checkout-all-btn'));
    });

    document.getElementById('att-cancel-session-btn').addEventListener('click', () => {
      if (!selectedSessionId || !selectedSessionData) return;
      toggleSessionCancelled(selectedSessionId, !selectedSessionData.cancelled, document.getElementById('att-cancel-session-btn'));
    });

    document.getElementById('att-delete-session-btn').addEventListener('click', () => {
      if (!selectedSessionId) return;
      deleteSessionById(selectedSessionId, 'single');
    });

    document.getElementById('att-mat-select').addEventListener('change', async (e) => {
      if (!selectedSessionId) return;
      const mat = e.target.value;
      const r = await window.TBTAuth.apiFetch(`/api/admin/sessions/${encodeURIComponent(selectedSessionId)}/mat`, {
        method: 'POST',
        body: JSON.stringify({ mat }),
      });
      if (!r.ok) {
        showStatus('Matte konnte nicht gespeichert werden.', 'error');
        return;
      }
      if (selectedSessionData) {
        selectedSessionData.mat = mat || null;
        updateSessionMetaDisplay(selectedSessionData);
      }
      showStatus(mat ? `Matte gespeichert: ${mat}` : 'Matte entfernt.');
      loadOverview(true);
    });

    async function saveMatsList(listToSave) {
      const saveBtn = document.getElementById('mats-save-btn');
      if (saveBtn) saveBtn.disabled = true;
      const r = await window.TBTAuth.apiFetch('/api/admin/mats', {
        method: 'POST',
        body: JSON.stringify({ mats: listToSave }),
      });
      if (saveBtn) saveBtn.disabled = false;
      const st = document.getElementById('mats-status');
      if (!r.ok) {
        const d = await r.json().catch(() => ({}));
        const msg = d.error || 'Matten konnten nicht gespeichert werden.';
        if (st) { st.className = 'inline-status is-error'; st.textContent = msg; st.style.display = 'block'; }
        showStatus(msg, 'error');
        return false;
      }
      const d = await r.json().catch(() => ({}));
      configuredMats = Array.isArray(d.mats) ? d.mats : listToSave;
      draftMats = [...configuredMats];
      matsEditorOpen = configuredMats.length > 0;
      renderMatsEditor();
      renderMatsOptions();
      const okMsg = configuredMats.length ? `Matten gespeichert (${configuredMats.length}).` : 'Matten-Auswahl deaktiviert.';
      if (st) { st.className = 'inline-status is-ok'; st.textContent = okMsg; st.style.display = 'block'; }
      showStatus(okMsg);
      return true;
    }

    document.getElementById('mats-enabled-toggle').addEventListener('change', async (e) => {
      if (e.target.checked) {
        matsEditorOpen = true;
        draftMats = configuredMats.length ? [...configuredMats] : ['Hauptmatte'];
        renderMatsEditor();
      } else {
        matsEditorOpen = false;
        await saveMatsList([]);
      }
    });

    document.getElementById('mats-add-btn').addEventListener('click', () => {
      const inp = document.getElementById('mats-new-input');
      const val = inp.value.trim();
      if (!val) return;
      if (!draftMats.includes(val)) draftMats.push(val);
      inp.value = '';
      renderMatsEditor();
    });

    document.getElementById('mats-new-input').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        document.getElementById('mats-add-btn').click();
      }
    });

    document.getElementById('mats-save-btn').addEventListener('click', async () => {
      const pendingNew = document.getElementById('mats-new-input').value.trim();
      const rawList = [...draftMats, ...(pendingNew ? [pendingNew] : [])]
        .map((s) => String(s || '').trim())
        .filter(Boolean);
      const uniqueMats = [...new Set(rawList)].slice(0, 20);
      document.getElementById('mats-new-input').value = '';
      await saveMatsList(uniqueMats);
    });

    document.getElementById('session-note-toggle').addEventListener('click', () => {
      const form = document.getElementById('session-note-form');
      const isOpen = form.style.display !== 'none';
      form.style.display = isOpen ? 'none' : 'flex';
      if (!isOpen) {
        const inp = document.getElementById('session-note-plan');
        inp.value = currentSessionNote && currentSessionNote.plan ? currentSessionNote.plan : '';
        inp.focus();
      }
    });

    document.getElementById('session-note-cancel').addEventListener('click', () => {
      document.getElementById('session-note-form').style.display = 'none';
    });

    document.getElementById('session-note-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!selectedSessionId) return;
      const plan = document.getElementById('session-note-plan').value.trim();
      const saveBtn = document.getElementById('session-note-save');
      saveBtn.disabled = true;
      const r = await window.TBTAuth.apiFetch(`/api/admin/sessions/${encodeURIComponent(selectedSessionId)}/note`, {
        method: 'POST',
        body: JSON.stringify({ plan }),
      });
      saveBtn.disabled = false;
      if (!r.ok) {
        const d = await r.json().catch(() => ({}));
        showStatus(d.error || 'Trainingsfokus konnte nicht gespeichert werden.', 'error');
        return;
      }
      const d = await r.json().catch(() => ({}));
      currentSessionNote = d.sessionNote || { plan };
      document.getElementById('session-note-form').style.display = 'none';
      renderSessionNote();
      showStatus(plan ? 'Trainingsfokus gespeichert.' : 'Trainingsfokus geleert.');
    });

    document.getElementById('att-manual-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!selectedSessionId) return;
      const profileId = document.getElementById('att-manual-member').value;
      if (!profileId) return;
      const btn = document.getElementById('att-manual-submit');
      btn.disabled = true;
      btn.textContent = 'Checke ein…';
      const r = await window.TBTAuth.apiFetch(`/api/admin/sessions/${encodeURIComponent(selectedSessionId)}/checkin`, {
        method: 'POST',
        body: JSON.stringify({ profile_id: profileId }),
      });
      btn.disabled = false;
      btn.textContent = '+ Einchecken';
      if (!r.ok) {
        const d = await r.json().catch(() => ({}));
        showStatus(d.error || 'Check-In fehlgeschlagen.', 'error');
        return;
      }
      showStatus('Teilnehmer eingecheckt.');
      memberHistoryCache.delete(profileId);
      await loadSessionAttendees();
      await loadOverview(true);
    });


    document.getElementById('new-session-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const class_type_id = document.getElementById('ns-type').value;
      const mat = document.getElementById('ns-mat').value.trim();
      const btn = document.getElementById('ns-submit-btn');

      let payload;
      if (sessionFormMode === 'recurring') {
        const weekdays = [...selectedWeekdays].sort((a, b) => a - b);
        const start_time = document.getElementById('ns-rec-start-time').value;
        const end_time = document.getElementById('ns-rec-end-time').value;
        const start_date = document.getElementById('ns-rec-start-date').value;
        const end_date = document.getElementById('ns-rec-end-date').value;
        if (!weekdays.length) {
          showStatus('Bitte mindestens einen Wochentag wählen.', 'error');
          return;
        }
        if (!start_time || !end_time || end_time <= start_time) {
          showStatus('Endzeit muss nach der Startzeit liegen.', 'error');
          return;
        }
        payload = { mode: 'recurring', class_type_id, weekdays, start_time, end_time, start_date, end_date, mat };
      } else {
        const startsRaw = document.getElementById('ns-start').value;
        const duration_min = Number(document.getElementById('ns-duration').value) || 60;
        if (!startsRaw) return;
        payload = { mode: 'single', class_type_id, starts_at: new Date(startsRaw).toISOString(), duration_min, mat };
      }

      if (btn) btn.disabled = true;
      const r = await window.TBTAuth.apiFetch('/api/admin/sessions', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      if (btn) btn.disabled = false;
      const d = await r.json().catch(() => ({}));
      if (r.ok) {
        document.getElementById('ns-mat').value = '';
        setNewSessionOpen(false);
        if (sessionFormMode === 'recurring') {
          const skipTxt = d.skippedCount > 0 ? ` (${d.skippedCount} bereits vorhanden)` : '';
          showStatus(`${d.createdCount || 0} Trainingseinheiten angelegt${skipTxt}.`);
        } else {
          showStatus('Trainingseinheit erstellt.');
        }
        await loadOverview();
      } else {
        showStatus(d.error || 'Fehler beim Erstellen', 'error');
      }
    });

    function renderSessionsSchedule() {
      const calWrap = document.getElementById('sessions-calendar-wrap');
      const listEl = document.getElementById('sessions-list');
      const calNav = document.getElementById('cal-nav-wrap');
      const rangeLabel = document.getElementById('cal-range-label');
      const btnCal = document.getElementById('sessions-view-cal');
      const btnList = document.getElementById('sessions-view-list');
      const showCancelled = Boolean(document.getElementById('show-cancelled-sessions')?.checked);

      const isCal = sessionsViewMode === 'calendar';
      if (btnCal) {
        btnCal.classList.toggle('is-active', isCal);
        btnCal.setAttribute('aria-pressed', isCal ? 'true' : 'false');
      }
      if (btnList) {
        btnList.classList.toggle('is-active', !isCal);
        btnList.setAttribute('aria-pressed', !isCal ? 'true' : 'false');
      }
      if (calWrap) calWrap.style.display = isCal ? 'grid' : 'none';
      if (calNav) calNav.style.display = isCal ? 'inline-flex' : 'none';
      if (listEl) listEl.style.display = isCal ? 'none' : 'grid';

      const visibleSessions = sessionsCache.filter((s) => showCancelled || !s.cancelled);
      const nowMs = Date.now();
      const todayYmd = viennaDateKey(new Date());

      if (isCal) {
        const baseMonday = getMondayOfWeekYmd(todayYmd);
        const weekMonday = addDaysYmd(baseMonday, calWeekOffset * 7);
        const days = Array.from({ length: 7 }, (_, i) => addDaysYmd(weekMonday, i));
        const fmtShort = (ymd) => {
          const [y, m, d] = ymd.split('-');
          return `${d}.${m}.`;
        };
        if (rangeLabel) {
          rangeLabel.textContent = `${fmtShort(days[0])} – ${fmtShort(days[6])}${days[6].slice(0, 4)}`;
        }
        const dayNames = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
        const byDay = new Map(days.map((d) => [d, []]));
        for (const s of visibleSessions) {
          const k = viennaDateKey(s.starts_at);
          if (byDay.has(k)) byDay.get(k).push(s);
        }

        calWrap.innerHTML = days.map((ymd, idx) => {
          const daySessions = (byDay.get(ymd) || []).sort((a, b) => String(a.starts_at).localeCompare(String(b.starts_at)));
          const isToday = ymd === todayYmd;
          const slotsHtml = daySessions.length === 0
            ? '<span class="small muted" style="font-size:0.74rem;padding:4px 0;">Frei</span>'
            : daySessions.map((s) => {
                const ended = isSessionEnded(s, nowMs);
                const live = isSessionLive(s, nowMs);
                const cancelled = Boolean(s.cancelled);
                const cls = [
                  'cal-slot',
                  s.id === selectedSessionId ? 'is-selected' : '',
                  live ? 'is-live' : '',
                  cancelled ? 'is-cancelled' : '',
                ].filter(Boolean).join(' ');
                const activeCount = Number(s.active_checkin_count ?? s.checkin_count ?? 0);
                const totalCount = Number(s.checkin_count ?? 0);
                let statusBadge = `<span class="time-badge gold" style="font-size:0.68rem;padding:2px 6px;">${activeCount} da</span>`;
                if (cancelled) {
                  statusBadge = '<span class="time-badge red" style="font-size:0.68rem;padding:2px 6px;">Aus</span>';
                } else if (ended) {
                  statusBadge = `<span class="time-badge muted" style="font-size:0.68rem;padding:2px 6px;">${totalCount} teilg.</span>`;
                } else if (live) {
                  statusBadge = `<span class="time-badge green" style="font-size:0.68rem;padding:2px 6px;">● ${activeCount} da</span>`;
                }
                const excBtn = !ended
                  ? (cancelled
                    ? `<button type="button" class="cal-exc-btn is-on" data-cancel-session="${esc(s.id)}" data-cancel-next="0" title="Training wieder aktivieren">Ein</button>`
                    : `<button type="button" class="cal-exc-btn is-off" data-cancel-session="${esc(s.id)}" data-cancel-next="1" title="Training für diesen Tag ausfallen lassen">Aus</button>`)
                  : '';
                return `
                  <div class="${cls}">
                    <button type="button" class="cal-slot-select" data-session-btn="${esc(s.id)}">
                      <span class="cal-slot-time">${fmtTimeOnlyVienna(s.starts_at)}–${fmtTimeOnlyVienna(s.ends_at)}</span>
                      <span class="cal-slot-title">${esc(s.name)}</span>
                    </button>
                    <div class="cal-slot-foot">
                      ${statusBadge}
                      ${excBtn}
                    </div>
                  </div>
                `;
              }).join('');
          return `
            <div class="cal-day-col ${isToday ? 'is-today' : ''}">
              <div class="cal-day-head">
                <strong>${dayNames[idx]}</strong>
                <span class="muted">${fmtShort(ymd)}</span>
              </div>
              ${slotsHtml}
            </div>
          `;
        }).join('');

        calWrap.querySelectorAll('[data-session-btn]').forEach((btn) => {
          const s = sessionsCache.find((x) => x.id === btn.dataset.sessionBtn);
          if (s) btn.addEventListener('click', () => selectSession(s));
        });
        calWrap.querySelectorAll('[data-cancel-session]').forEach((btn) => {
          btn.addEventListener('click', (e) => {
            e.stopPropagation();
            toggleSessionCancelled(btn.dataset.cancelSession, btn.dataset.cancelNext === '1', btn);
          });
        });
        return;
      }

      if (!visibleSessions.length) {
        listEl.innerHTML = '<p class="muted small">Keine Sessions gefunden. Klicke auf <strong>+ Session / Serie</strong>.</p>';
        return;
      }

      const upcomingOrLive = visibleSessions.filter((s) => !isSessionEnded(s, nowMs));
      const past = visibleSessions.filter((s) => isSessionEnded(s, nowMs)).reverse();
      const ordered = [...upcomingOrLive, ...past];

      listEl.innerHTML = ordered.map((s) => {
        const ended = isSessionEnded(s, nowMs);
        const live = isSessionLive(s, nowMs);
        const cancelled = Boolean(s.cancelled);
        const activeCount = Number(s.active_checkin_count ?? s.checkin_count ?? 0);
        const totalCount = Number(s.checkin_count ?? 0);
        let badgeCls = 'gold';
        let badgeText = `Anstehend · ${activeCount} da`;
        if (cancelled) {
          badgeCls = 'red';
          badgeText = 'Abgesagt';
        } else if (ended) {
          badgeCls = 'muted';
          badgeText = `Beendet · ${totalCount} teilg.`;
        } else if (s.pending_count > 0) {
          badgeCls = 'red';
          badgeText = `${activeCount} da · ${s.pending_count} offen`;
        } else if (live) {
          badgeCls = 'green';
          badgeText = `● Läuft · ${activeCount} da`;
        }
        const excBtn = !ended
          ? (cancelled
            ? `<button type="button" class="cal-exc-btn is-on" data-cancel-session="${esc(s.id)}" data-cancel-next="0">Ein</button>`
            : `<button type="button" class="cal-exc-btn is-off" data-cancel-session="${esc(s.id)}" data-cancel-next="1">Aus</button>`)
          : '';
        return `
          <div style="display:flex;align-items:center;gap:8px;width:100%;padding:10px 12px;border-radius:12px;border:1px solid ${s.id === selectedSessionId ? 'var(--gold)' : 'var(--border)'};background:var(--bg);${cancelled ? 'opacity:0.65;' : ''}">
            <button type="button" data-session-btn="${esc(s.id)}" style="text-align:left;flex:1;min-width:0;border:none;background:none;padding:0;color:var(--text);cursor:pointer;display:flex;justify-content:space-between;align-items:center;gap:12px;">
              <div>
                <strong style="${cancelled ? 'text-decoration:line-through;' : ''}">${esc(s.name)}</strong>
                <div class="small muted">${fmtSessionRange(s.starts_at, s.ends_at)}${s.mat ? ` · ${esc(s.mat)}` : ''}</div>
              </div>
              <span class="time-badge ${badgeCls}">${badgeText}</span>
            </button>
            ${excBtn}
          </div>
        `;
      }).join('');

      listEl.querySelectorAll('[data-session-btn]').forEach((btn) => {
        const s = sessionsCache.find((x) => x.id === btn.dataset.sessionBtn);
        if (s) btn.addEventListener('click', () => selectSession(s));
      });
      listEl.querySelectorAll('[data-cancel-session]').forEach((btn) => {
        btn.addEventListener('click', () => {
          toggleSessionCancelled(btn.dataset.cancelSession, btn.dataset.cancelNext === '1', btn);
        });
      });
    }

    document.getElementById('sessions-view-cal').addEventListener('click', () => {
      sessionsViewMode = 'calendar';
      try { localStorage.setItem('tbt_sessions_view_mode', 'calendar'); } catch {}
      renderSessionsSchedule();
    });
    document.getElementById('sessions-view-list').addEventListener('click', () => {
      sessionsViewMode = 'list';
      try { localStorage.setItem('tbt_sessions_view_mode', 'list'); } catch {}
      renderSessionsSchedule();
    });
    document.getElementById('cal-prev-week').addEventListener('click', async () => {
      calWeekOffset -= 1;
      const baseMonday = getMondayOfWeekYmd(viennaDateKey(new Date()));
      const weekMonday = addDaysYmd(baseMonday, calWeekOffset * 7);
      await ensureSessionsRangeLoaded(addDaysYmd(weekMonday, -28), addDaysYmd(weekMonday, 14));
      renderSessionsSchedule();
    });
    document.getElementById('cal-today-week').addEventListener('click', () => { calWeekOffset = 0; renderSessionsSchedule(); });
    document.getElementById('cal-next-week').addEventListener('click', () => { calWeekOffset += 1; renderSessionsSchedule(); });
    document.getElementById('show-cancelled-sessions').addEventListener('change', () => renderSessionsSchedule());


    let editingSession = null;

    function isoToViennaLocalInput(iso) {
      if (!iso) return '';
      try {
        const d = new Date(iso);
        const parts = new Intl.DateTimeFormat('en-CA', {
          timeZone: 'Europe/Vienna',
          year: 'numeric', month: '2-digit', day: '2-digit',
          hour: '2-digit', minute: '2-digit', hour12: false,
        }).formatToParts(d);
        const get = (t) => parts.find((p) => p.type === t)?.value || '00';
        const hh = get('hour') === '24' ? '00' : get('hour');
        return `${get('year')}-${get('month')}-${get('day')}T${hh}:${get('minute')}`;
      } catch {
        return '';
      }
    }

    function applyEditScopeUI() {
      const scope = document.getElementById('es-scope').value;
      const isMulti = scope === 'future' || scope === 'series';
      document.getElementById('es-datetime-wrap').style.display = isMulti ? 'none' : 'block';
      document.getElementById('es-time-wrap').style.display = isMulti ? 'block' : 'none';
      const btnCancel = document.getElementById('es-toggle-cancel-btn');
      if (btnCancel && editingSession) {
        const label = editingSession.cancelled ? 'Wiederherstellen' : 'Absagen';
        btnCancel.textContent = scope === 'series' ? `Ganze Serie ${label.toLowerCase()}` : scope === 'future' ? `Zukünftige ${label.toLowerCase()}` : `Als ${editingSession.cancelled ? 'aktiv' : 'ausgefallen'} markieren`;
      }
      const btnDel = document.getElementById('es-delete-btn');
      if (btnDel) {
        btnDel.textContent = scope === 'series' ? 'Ganze Serie löschen' : scope === 'future' ? 'Zukünftige löschen' : 'Löschen';
      }
    }

    function openEditSession(s) {
      editingSession = s;
      const card = document.getElementById('edit-session-card');
      const isSeries = Boolean(s.recurring_group_id);
      document.getElementById('es-title').textContent = isSeries ? 'Termin oder Serie bearbeiten' : 'Trainingseinheit bearbeiten';
      document.getElementById('es-scope-wrap').style.display = isSeries ? 'block' : 'none';
      document.getElementById('es-scope').value = 'single';
      if (s.class_type_id) document.getElementById('es-type').value = s.class_type_id;
      const localDt = isoToViennaLocalInput(s.starts_at);
      document.getElementById('es-start').value = localDt;
      document.getElementById('es-start-time').value = localDt ? localDt.slice(11, 16) : '18:00';
      const startMs = new Date(s.starts_at).getTime();
      const endMs = new Date(s.ends_at || s.starts_at).getTime();
      const dur = Number.isFinite(startMs) && Number.isFinite(endMs) && endMs > startMs ? Math.round((endMs - startMs) / 60000) : 60;
      document.getElementById('es-duration').value = String(dur);
      document.getElementById('es-mat').value = s.mat || '';
      applyEditScopeUI();
      card.style.display = 'flex';
      card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }

    async function toggleCancelSession(s, scope = 'single') {
      const nextCancelled = !s.cancelled;
      const r = await window.TBTAuth.apiFetch(`/api/admin/sessions/${encodeURIComponent(s.id)}/cancel`, {
        method: 'POST',
        body: JSON.stringify({ cancelled: nextCancelled, scope }),
      });
      const d = await r.json().catch(() => ({}));
      if (r.ok) {
        const count = d.updatedCount || 1;
        showStatus(nextCancelled ? `${count} Termin(e) als ausgefallen markiert.` : `${count} Termin(e) wiederhergestellt.`);
        document.getElementById('edit-session-card').style.display = 'none';
        await loadOverview(true);
      } else {
        showStatus(d.error || 'Status konnte nicht geändert werden.', 'error');
      }
    }

    async function deleteSession(s, scope = 'single') {
      const msg = scope === 'series'
        ? 'Ganze Serie wirklich löschen? (Termine mit Anwesenheiten werden übersprungen.)'
        : scope === 'future'
          ? 'Diesen und alle zukünftigen Termine der Serie löschen?'
          : 'Diese Trainingseinheit wirklich löschen?';
      if (!confirm(msg)) return;
      const r = await window.TBTAuth.apiFetch(`/api/admin/sessions/${encodeURIComponent(s.id)}?scope=${encodeURIComponent(scope)}`, {
        method: 'DELETE',
      });
      const d = await r.json().catch(() => ({}));
      if (r.ok) {
        if (selectedSessionId === s.id) selectedSessionId = null;
        const skipTxt = d.skippedAttended > 0 ? ` (${d.skippedAttended} mit Anwesenheit übersprungen)` : '';
        showStatus(`${d.deletedCount || 0} Termin(e) gelöscht${skipTxt}.`);
        document.getElementById('edit-session-card').style.display = 'none';
        await loadOverview(false);
      } else {
        showStatus(d.error || 'Session konnte nicht gelöscht werden.', 'error');
      }
    }

    document.getElementById('close-edit-session-btn').addEventListener('click', () => {
      document.getElementById('edit-session-card').style.display = 'none';
    });
    document.getElementById('es-scope').addEventListener('change', applyEditScopeUI);
    document.getElementById('es-toggle-cancel-btn').addEventListener('click', () => {
      if (editingSession) toggleCancelSession(editingSession, document.getElementById('es-scope').value);
    });
    document.getElementById('es-delete-btn').addEventListener('click', () => {
      if (editingSession) deleteSession(editingSession, document.getElementById('es-scope').value);
    });
    document.getElementById('edit-session-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!editingSession) return;
      const scope = document.getElementById('es-scope').value;
      const class_type_id = document.getElementById('es-type').value;
      const duration_min = Number(document.getElementById('es-duration').value) || 60;
      const mat = document.getElementById('es-mat').value.trim();
      const payload = { scope, class_type_id, duration_min, mat };
      if (scope === 'future' || scope === 'series') {
        payload.start_time = document.getElementById('es-start-time').value;
      } else {
        const startsRaw = document.getElementById('es-start').value;
        if (!startsRaw) return;
        payload.starts_at = new Date(startsRaw).toISOString();
      }
      const btn = document.getElementById('es-save-btn');
      if (btn) btn.disabled = true;
      const r = await window.TBTAuth.apiFetch(`/api/admin/sessions/${encodeURIComponent(editingSession.id)}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });
      if (btn) btn.disabled = false;
      const d = await r.json().catch(() => ({}));
      if (r.ok) {
        showStatus(`${d.updatedCount || 1} Termin(e) aktualisiert.`);
        document.getElementById('edit-session-card').style.display = 'none';
        await loadOverview(true);
      } else {
        showStatus(d.error || 'Änderungen konnten nicht gespeichert werden.', 'error');
      }
    });

    document.getElementById('ns-mode-recurring').addEventListener('click', () => { sessionFormMode = 'recurring'; applySessionFormModeUI(); initSessionDateDefaults(); });
    document.getElementById('ns-mode-single').addEventListener('click', () => { sessionFormMode = 'single'; applySessionFormModeUI(); initSessionDateDefaults(); });
    document.querySelectorAll('#ns-weekdays-pills [data-weekday]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const w = Number(btn.dataset.weekday);
        if (selectedWeekdays.has(w)) selectedWeekdays.delete(w);
        else selectedWeekdays.add(w);
        renderWeekdayPillsUI();
      });
    });
    document.getElementById('ns-days-weekdays').addEventListener('click', () => {
      selectedWeekdays = new Set([1, 2, 3, 4, 5]);
      renderWeekdayPillsUI();
    });
    document.getElementById('ns-days-all').addEventListener('click', () => {
      selectedWeekdays = new Set([0, 1, 2, 3, 4, 5, 6]);
      renderWeekdayPillsUI();
    });
    document.querySelectorAll('[data-range-weeks]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const weeks = Number(btn.dataset.rangeWeeks) || 8;
        const sd = document.getElementById('ns-rec-start-date').value || viennaDateKey(new Date());
        document.getElementById('ns-rec-end-date').value = addDaysYmd(sd, weeks * 7 - 1);
      });
    });
    document.getElementById('ns-preset-kids').addEventListener('click', () => {
      sessionFormMode = 'recurring';
      applySessionFormModeUI();
      selectedWeekdays = new Set([1, 2, 3, 4, 5]);
      renderWeekdayPillsUI();
      selectClassTypeByKeywords(['kids', 'kinder']);
      document.getElementById('ns-rec-start-time').value = '18:00';
      document.getElementById('ns-rec-end-time').value = '19:00';
      initSessionDateDefaults();
    });
    document.getElementById('ns-preset-adults').addEventListener('click', () => {
      sessionFormMode = 'recurring';
      applySessionFormModeUI();
      selectedWeekdays = new Set([1, 2, 3, 4, 5]);
      renderWeekdayPillsUI();
      selectClassTypeByKeywords(['erwachsene', 'adults', 'all levels']);
      document.getElementById('ns-rec-start-time').value = '19:00';
      document.getElementById('ns-rec-end-time').value = '20:00';
      initSessionDateDefaults();
    });
    initSessionDateDefaults();
    applySessionFormModeUI();
    renderWeekdayPillsUI();

// Trigger initial QR ticker & overview load once Check-In/QR/Session handlers are registered.
if (typeof startTicker === 'function') {
  startTicker();
}
if (typeof loadOverview === 'function') {
  loadOverview();
}

// Re-render translated attendance strings after a language switch (keeps the selected session).
window.addEventListener('tbt:langchange', () => {
  if (selectedSessionId && typeof renderSessionAttendees === 'function') renderSessionAttendees();
});
