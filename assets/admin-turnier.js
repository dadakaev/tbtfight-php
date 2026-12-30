/* TBT Fight Club — Admin Tournament (Turnier) Module */
/* Extracted from admin.html — shares global state with main admin script. */

    // ── Turnier Admin Module ────────────────────────────────────────────────
    let adminTournamentsList = [];
    let selectedTournamentId = null;
    let tournBoard = null;
    let activeTournSub = 'matches';
    let tournLiveDraft = { matchId: null, winnerId: '', resultType: 'points', redScore: 0, blueScore: 0 };
    let tournTimerInterval = null;

    function setTournSubtab(sub) {
      const next = ['matches', 'entries', 'divisions'].includes(sub) ? sub : 'matches';
      activeTournSub = next;
      document.querySelectorAll('[data-tourn-sub]').forEach((b) => {
        const on = b.dataset.tournSub === next;
        b.classList.toggle('is-active', on);
        b.setAttribute('aria-selected', on ? 'true' : 'false');
      });
      document.getElementById('tourn-subpanel-matches').style.display = next === 'matches' ? 'grid' : 'none';
      document.getElementById('tourn-subpanel-entries').style.display = next === 'entries' ? 'grid' : 'none';
      document.getElementById('tourn-subpanel-divisions').style.display = next === 'divisions' ? 'grid' : 'none';
    }
    document.querySelectorAll('[data-tourn-sub]').forEach((b) => {
      b.addEventListener('click', () => setTournSubtab(b.dataset.tournSub));
    });

    function fmtTournDuration(sec) {
      const s = Math.max(0, Number(sec || 0));
      const m = Math.floor(s / 60);
      const r = s % 60;
      return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
    }

    function fmtDiscLabel(d) {
      return d === 'mma_sparring' ? 'MMA-Sparring (Jugend)' : 'Grappling';
    }

    function fmtResultSummary(m) {
      if (m.status !== 'completed') return '';
      if (m.result_type === 'draw' || !m.winner_registration_id) return `Unentschieden (${m.red_score}:${m.blue_score})`;
      const winName = m.winner_registration_id === m.red_registration_id ? m.red_name : m.blue_name;
      const map = { submission: 'Submission', points: 'Punkte', tko: 'Safety-TKO', decision: 'Decision', walkover: 'Walkover', dq: 'DQ' };
      const dur = m.duration_sec ? ` · ${fmtTournDuration(m.duration_sec)}` : '';
      return `Sieger: ${winName} (${map[m.result_type] || m.result_type}${m.red_score || m.blue_score ? ` ${m.red_score}:${m.blue_score}` : ''}${dur})`;
    }

    // The API flags entries whose name is the server-side guest fallback, so the
    // label can be translated without touching real names.
    function entryName(e) {
      return e && e.name_fallback ? TT('form.guest_fallback', 'Gast') : (e && e.name) || '';
    }

    // Calendar dates are stored as date-only (YYYY-MM-DD); never run them through Date()
    // to avoid a timezone shift of one day.
    function fmtDateOnlyDE(iso) {
      const m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
      return m ? `${m[3]}.${m[2]}.${m[1]}` : String(iso || '');
    }

    function TT(key, fallback) {
      const core = window.TBTAdminCore;
      if (core && typeof core.t === 'function') {
        const v = core.t(key);
        if (v && v !== key) return v;
      }
      return fallback;
    }

    function TP(base, n) {
      const core = window.TBTAdminCore;
      if (core && typeof core.tPlural === 'function') return core.tPlural(base, n);
      return `${n}`;
    }

    // Mirrors the native select value into a wrapping line so long titles stay readable.
    function updateSelectedTournamentText() {
      const el = document.getElementById('tourn-selected-full');
      const sel = document.getElementById('tourn-select');
      if (!el || !sel) return;
      const opt = sel.options[sel.selectedIndex];
      const txt = opt && opt.value ? opt.textContent.trim() : '';
      el.textContent = txt;
      el.style.display = txt ? 'block' : 'none';
    }

    function setTournNotice(kind) {
      const el = document.getElementById('tourn-state-notice');
      if (!el) return;
      const map = {
        loading: TT('tourn.state.loading', 'Turnier-Board wird geladen …'),
        empty: TT('tourn.state.empty', 'Kein Turnier vorhanden'),
        forbidden: TT('tourn.state.forbidden', 'Keine Berechtigung für Turniere.'),
        error: TT('tourn.state.error', 'Turnier konnte nicht geladen werden.'),
      };
      if (!kind || !map[kind]) {
        el.style.display = 'none';
        el.innerHTML = '';
        return;
      }
      const retry = (kind === 'error' || kind === 'forbidden')
        ? ` <button type="button" class="btn btn-ghost btn-sm" id="tourn-state-retry">${esc(TT('tourn.state.retry', 'Erneut versuchen'))}</button>`
        : '';
      el.className = `tourn-state-notice is-${kind}`;
      el.style.display = 'block';
      el.innerHTML = `<span>${esc(map[kind])}</span>${retry}`;
      const btn = document.getElementById('tourn-state-retry');
      if (btn) btn.addEventListener('click', () => { loadTournamentsAdmin(); });
    }

    // Clears every panel that depends on a loaded tournament board.
    function clearTournamentBoardView() {
      tournBoard = null;
      adminTournamentsList = [];
      selectedTournamentId = null;
      const kp = [
        ['tourn-kpi-entries', '–'],
        ['tourn-kpi-weighed', '–'],
        ['tourn-kpi-matches', '–'],
      ];
      kp.forEach(([id, val]) => { const el = document.getElementById(id); if (el) el.textContent = val; });
      const pend = document.getElementById('tourn-kpi-pending');
      if (pend) { pend.textContent = ''; pend.style.display = 'none'; }
      ['tourn-entries-list', 'tourn-queue-list', 'tourn-divisions-rankings', 'tourn-pending-list', 'tourn-live-card']
        .forEach((id) => { const el = document.getElementById(id); if (el) el.innerHTML = ''; });
      window.__tbtDockBadges = window.__tbtDockBadges || { turnier: 0, payments: 0 };
      window.__tbtDockBadges.turnier = 0;
      const tabBadge = document.getElementById('tab-badge-tourn-pending');
      const subBadge = document.getElementById('tourn-sub-badge-pending');
      if (tabBadge) { tabBadge.textContent = '0'; tabBadge.style.display = 'none'; }
      if (subBadge) { subBadge.textContent = '0'; subBadge.style.display = 'none'; }
      if (typeof renderAdminDock === 'function') renderAdminDock();
    }

    async function loadTournamentsAdmin() {
      setTournNotice('loading');
      let r;
      try {
        r = await window.TBTAuth.apiFetch('/api/admin/tournaments');
      } catch {
        setTournNotice('error');
        clearTournamentBoardView();
        return;
      }
      if (r.status === 401 || r.status === 403) {
        clearTournamentBoardView();
        setTournNotice('forbidden');
        return;
      }
      if (!r.ok) {
        clearTournamentBoardView();
        setTournNotice('error');
        return;
      }
      const d = await r.json().catch(() => null);
      if (!d) {
        clearTournamentBoardView();
        setTournNotice('error');
        return;
      }
      adminTournamentsList = d.tournaments || [];
      const sel = document.getElementById('tourn-select');
      if (!adminTournamentsList.length) {
        sel.innerHTML = `<option value="">${esc(TT('tourn.state.empty', 'Kein Turnier vorhanden'))}</option>`;
        clearTournamentBoardView();
        setTournNotice('empty');
        return;
      }
      setTournNotice(null);
      if (!selectedTournamentId || !adminTournamentsList.some((t) => t.id === selectedTournamentId)) {
        const preferred = adminTournamentsList.find((t) => t.status === 'live') || adminTournamentsList[0];
        selectedTournamentId = preferred.id;
      }
      sel.innerHTML = adminTournamentsList.map((t) => `<option value="${esc(t.id)}">${esc(t.name)} (${esc(fmtDateOnlyDE(t.date || t.event_date || ''))})</option>`).join('');
      sel.value = selectedTournamentId;
      updateSelectedTournamentText();
      await loadTournamentBoard();
    }

    async function loadTournamentBoard() {
      if (!selectedTournamentId) return;
      const r = await window.TBTAuth.apiFetch(`/api/admin/tournaments/${encodeURIComponent(selectedTournamentId)}/board`);
      if (r.status === 401 || r.status === 403) { setTournNotice('forbidden'); return; }
      if (!r.ok) { setTournNotice('error'); return; }
      setTournNotice(null);
      tournBoard = await r.json().catch(() => null);
      if (!tournBoard) return;

      const t = tournBoard.tournament || {};
      const stSel = document.getElementById('tourn-status-select');
      if (stSel && t.status) stSel.value = t.status;
      const sum = tournBoard.summary || {};
      const pendCnt = Number(sum.pendingCount || 0);
      const tabBadge = document.getElementById('tab-badge-tourn-pending');
      const subBadge = document.getElementById('tourn-sub-badge-pending');
      const kpiPend = document.getElementById('tourn-kpi-pending');
      if (tabBadge) { tabBadge.textContent = String(pendCnt); tabBadge.style.display = pendCnt > 0 ? 'inline-flex' : 'none'; }
      window.__tbtDockBadges = window.__tbtDockBadges || { turnier: 0, payments: 0 };
      window.__tbtDockBadges.turnier = pendCnt;
      if (typeof renderAdminDock === 'function') renderAdminDock();
      if (subBadge) { subBadge.textContent = String(pendCnt); subBadge.style.display = pendCnt > 0 ? 'inline-flex' : 'none'; }
      if (kpiPend) { kpiPend.textContent = TP('tourn.kpi_new', pendCnt); kpiPend.style.display = pendCnt > 0 ? 'inline-flex' : 'none'; }
      document.getElementById('tourn-kpi-entries').textContent = TP('tourn.kpi_starters', Number(sum.entriesCount || 0));
      document.getElementById('tourn-kpi-weighed').textContent = TP('tourn.kpi_weighed', Number(sum.checkedInCount || 0));
      document.getElementById('tourn-kpi-matches').textContent = String(TT('tourn.kpi_matches', '{a} / {b} Kämpfe'))
        .replace('{a}', String(Number(sum.matchesCompleted || 0)))
        .replace('{b}', String(Number(sum.matchesTotal || 0)));
      const badgeAria = TP('tourn.badge_pending', pendCnt);
      if (subBadge) subBadge.setAttribute('aria-label', badgeAria);
      if (tabBadge) tabBadge.setAttribute('aria-label', badgeAria);

      renderTournamentSelectors();
      renderTournamentLiveCard();
      renderTournamentQueue();
      renderTournamentPending();
      renderTournamentEntries();
      renderTournamentDivisionsAndRankings();
    }

    function renderTournamentSelectors() {
      if (!tournBoard) return;
      const divs = tournBoard.divisions || [];
      const entries = (tournBoard.entries || []).filter((e) => !['pending', 'denied', 'no_show'].includes(e.status));

      const teMember = document.getElementById('te-member');
      if (teMember) {
        const cur = teMember.value;
        teMember.innerHTML = `<option value="">${esc(TT('form.member_opt', '— Gast ohne App-Konto —'))}</option>` +
          (allMembersCache || []).map((m) => `<option value="${esc(m.id)}">${esc(m.full_name)}</option>`).join('');
        if (cur) teMember.value = cur;
      }
      const divOpts = `<option value="">${esc(TT('tourn.no_class_opt', '— Ohne Klasse —'))}</option>` +
        divs.map((d) => `<option value="${esc(d.id)}">${esc(d.name)}</option>`).join('');
      const teDiv = document.getElementById('te-div');
      if (teDiv) {
        const curDiv = teDiv.value;
        teDiv.innerHTML = divOpts;
        if (curDiv) teDiv.value = curDiv;
      }

      const tmDiv = document.getElementById('tm-div');
      if (tmDiv) {
        tmDiv.innerHTML = divs.length
          ? divs.map((d) => `<option value="${esc(d.id)}">${esc(d.name)}</option>`).join('')
          : '<option value="">Erst Klasse anlegen</option>';
      }
      const entryOpts = entries.map((e) => `<option value="${esc(e.id)}">${esc(entryName(e))} (${esc(e.club)}${e.actual_weight_kg ? `, ${e.actual_weight_kg} kg` : ''})</option>`).join('');
      const tmRed = document.getElementById('tm-red');
      const tmBlue = document.getElementById('tm-blue');
      if (tmRed) tmRed.innerHTML = entryOpts;
      if (tmBlue) {
        tmBlue.innerHTML = entryOpts;
        if (entries.length > 1 && tmBlue.selectedIndex === 0) tmBlue.selectedIndex = 1;
      }
    }

    function renderTournamentLiveCard() {
      const card = document.getElementById('tourn-live-card');
      if (!card || !tournBoard) return;
      if (tournTimerInterval) { clearInterval(tournTimerInterval); tournTimerInterval = null; }

      const live = tournBoard.liveMatch;
      const next = (tournBoard.nextMatches || [])[0] || null;
      const lastDone = (tournBoard.completedMatches || [])[0] || null;

      if (!live && !next) {
        card.innerHTML = `
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;">
            <div>
              <h3>Aktive Matte</h3>
              <p class="small muted">Noch keine offenen Kämpfe in der Queue. Lege Klassen an und generiere Paarungen oder füge einen Einzelkampf hinzu.</p>
            </div>
            ${lastDone ? `<button type="button" class="btn btn-ghost btn-sm" id="tourn-undo-last-btn">↶ Letzten Kampf rückgängig (${esc(lastDone.red_name)} vs ${esc(lastDone.blue_name)})</button>` : ''}
          </div>
        `;
        const undoBtn = document.getElementById('tourn-undo-last-btn');
        if (undoBtn && lastDone) undoBtn.addEventListener('click', () => updateMatchResult(lastDone.id, { action: 'undo' }));
        return;
      }

      const activeMatch = live || next;
      if (!live && next) {
        card.innerHTML = `
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;">
            <div>
              <span class="pill pill-gold">Bereit · Kampf #${next.match_order}</span>
              <h3 style="margin-top:6px;">${esc(next.division_name)} · ${esc(fmtDiscLabel(next.discipline))}</h3>
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <button type="button" class="btn btn-red" id="tourn-start-live-btn">▶ Kampf auf Matte starten</button>
              ${lastDone ? `<button type="button" class="btn btn-ghost btn-sm" id="tourn-undo-last-btn">↶ Letzten rückgängig</button>` : ''}
            </div>
          </div>
          <div class="tourn-versus">
            <div class="tourn-corner-box is-red">
              <span class="tourn-corner-tag is-red">Rot</span>
              <strong>${esc(next.red_name)}</strong>
              <span class="small muted">${esc(next.red_club)}${next.red_weight_kg ? ` · ${next.red_weight_kg} kg` : ''}</span>
            </div>
            <span class="tourn-vs-badge">VS</span>
            <div class="tourn-corner-box is-blue">
              <span class="tourn-corner-tag is-blue">Blau</span>
              <strong>${esc(next.blue_name)}</strong>
              <span class="small muted">${esc(next.blue_club)}${next.blue_weight_kg ? ` · ${next.blue_weight_kg} kg` : ''}</span>
            </div>
          </div>
        `;
        document.getElementById('tourn-start-live-btn').addEventListener('click', () => updateMatchResult(next.id, { action: 'start' }));
        const undoBtn = document.getElementById('tourn-undo-last-btn');
        if (undoBtn && lastDone) undoBtn.addEventListener('click', () => updateMatchResult(lastDone.id, { action: 'undo' }));
        return;
      }

      // Live scoring UI
      if (tournLiveDraft.matchId !== activeMatch.id) {
        tournLiveDraft = {
          matchId: activeMatch.id,
          winnerId: '',
          resultType: activeMatch.discipline === 'mma_sparring' ? 'points' : 'submission',
          redScore: Number(activeMatch.red_score || 0),
          blueScore: Number(activeMatch.blue_score || 0),
        };
      }

      const startedMs = activeMatch.started_at ? new Date(activeMatch.started_at).getTime() : Date.now();
      card.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;">
          <div>
            <span class="pill pill-red">● JETZT LIVE · Kampf #${activeMatch.match_order}</span>
            <h3 style="margin-top:6px;">${esc(activeMatch.division_name)} · ${esc(fmtDiscLabel(activeMatch.discipline))}</h3>
          </div>
          <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
            <strong id="tourn-live-clock" style="font-variant-numeric:tabular-nums;font-size:1.2rem;">00:00</strong>
            <button type="button" class="btn btn-ghost btn-sm" id="tourn-pause-back-btn">Zurück in Queue</button>
          </div>
        </div>

        <div class="tourn-versus">
          <div class="tourn-corner-box is-red">
            <span class="tourn-corner-tag is-red">Rot</span>
            <strong>${esc(activeMatch.red_name)}</strong>
            <span class="small muted">${esc(activeMatch.red_club)}${activeMatch.red_weight_kg ? ` · ${activeMatch.red_weight_kg} kg` : ''}</span>
            <div style="display:flex;align-items:center;gap:8px;margin-top:6px;">
              <button type="button" class="att-pts-btn is-minus" data-score-adj="red:-1" aria-label="Rot Minus 1">−1</button>
              <span class="att-score" id="tourn-score-red">${tournLiveDraft.redScore}</span>
              <button type="button" class="att-pts-btn is-plus" data-score-adj="red:1" aria-label="Rot Plus 1">+1</button>
            </div>
          </div>
          <span class="tourn-vs-badge">VS</span>
          <div class="tourn-corner-box is-blue">
            <span class="tourn-corner-tag is-blue">Blau</span>
            <strong>${esc(activeMatch.blue_name)}</strong>
            <span class="small muted">${esc(activeMatch.blue_club)}${activeMatch.blue_weight_kg ? ` · ${activeMatch.blue_weight_kg} kg` : ''}</span>
            <div style="display:flex;align-items:center;gap:8px;margin-top:6px;">
              <button type="button" class="att-pts-btn is-minus" data-score-adj="blue:-1" aria-label="Blau Minus 1">−1</button>
              <span class="att-score" id="tourn-score-blue">${tournLiveDraft.blueScore}</span>
              <button type="button" class="att-pts-btn is-plus" data-score-adj="blue:1" aria-label="Blau Plus 1">+1</button>
            </div>
          </div>
        </div>

        <div style="margin-top:12px;">
          <span class="small muted" style="font-weight:700;text-transform:uppercase;">1. Sieger wählen</span>
          <div class="tourn-pick-grid">
            <button type="button" class="tourn-pick-btn ${tournLiveDraft.winnerId === activeMatch.red_registration_id ? 'is-selected' : ''}" data-pick-win="${esc(activeMatch.red_registration_id)}">🏆 Rot: ${esc(activeMatch.red_name)}</button>
            <button type="button" class="tourn-pick-btn ${tournLiveDraft.winnerId === 'draw' ? 'is-selected-gold' : ''}" data-pick-win="draw">🤝 Unentschieden (1 Pkt)</button>
            <button type="button" class="tourn-pick-btn ${tournLiveDraft.winnerId === activeMatch.blue_registration_id ? 'is-selected-blue' : ''}" data-pick-win="${esc(activeMatch.blue_registration_id)}">🏆 Blau: ${esc(activeMatch.blue_name)}</button>
          </div>
        </div>

        <div style="margin-top:12px;">
          <span class="small muted" style="font-weight:700;text-transform:uppercase;">2. Wie gewonnen?</span>
          <div class="tourn-pick-grid">
            <button type="button" class="tourn-pick-btn ${tournLiveDraft.resultType === 'submission' ? 'is-selected-gold' : ''}" data-pick-type="submission">Submission (4 Pkt)</button>
            <button type="button" class="tourn-pick-btn ${tournLiveDraft.resultType === 'points' ? 'is-selected-gold' : ''}" data-pick-type="points">Punkte / Ref (3 Pkt)</button>
            <button type="button" class="tourn-pick-btn ${tournLiveDraft.resultType === 'tko' ? 'is-selected-gold' : ''}" data-pick-type="tko">Safety-TKO (3 Pkt)</button>
            <button type="button" class="tourn-pick-btn ${tournLiveDraft.resultType === 'dq' ? 'is-selected-gold' : ''}" data-pick-type="dq">DQ (3 Pkt)</button>
          </div>
        </div>

        <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:14px;">
          <button type="button" class="btn btn-red" id="tourn-save-result-btn">✓ Ergebnis speichern &amp; Kampf beenden</button>
        </div>
      `;

      const updateClock = () => {
        const el = document.getElementById('tourn-live-clock');
        if (el) el.textContent = fmtTournDuration(Math.floor((Date.now() - startedMs) / 1000));
      };
      updateClock();
      tournTimerInterval = setInterval(updateClock, 1000);

      card.querySelectorAll('[data-score-adj]').forEach((b) => {
        b.addEventListener('click', () => {
          const [side, deltaStr] = b.dataset.scoreAdj.split(':');
          const d = Number(deltaStr);
          if (side === 'red') {
            tournLiveDraft.redScore = Math.max(0, tournLiveDraft.redScore + d);
            document.getElementById('tourn-score-red').textContent = String(tournLiveDraft.redScore);
          } else {
            tournLiveDraft.blueScore = Math.max(0, tournLiveDraft.blueScore + d);
            document.getElementById('tourn-score-blue').textContent = String(tournLiveDraft.blueScore);
          }
        });
      });

      card.querySelectorAll('[data-pick-win]').forEach((b) => {
        b.addEventListener('click', () => {
          tournLiveDraft.winnerId = b.dataset.pickWin;
          if (tournLiveDraft.winnerId === 'draw') tournLiveDraft.resultType = 'draw';
          else if (tournLiveDraft.resultType === 'draw') tournLiveDraft.resultType = 'points';
          renderTournamentLiveCard();
        });
      });

      card.querySelectorAll('[data-pick-type]').forEach((b) => {
        b.addEventListener('click', () => {
          tournLiveDraft.resultType = b.dataset.pickType;
          if (tournLiveDraft.winnerId === 'draw') tournLiveDraft.winnerId = '';
          renderTournamentLiveCard();
        });
      });

      document.getElementById('tourn-pause-back-btn').addEventListener('click', () => updateMatchResult(activeMatch.id, { action: 'undo' }));
      document.getElementById('tourn-save-result-btn').addEventListener('click', async () => {
        if (!tournLiveDraft.winnerId) {
          showStatus(TT('tourn.msg_no_winner', 'Bitte erst Sieger (Rot/Blau) oder Unentschieden antippen.'), 'error');
          return;
        }
        const isDraw = tournLiveDraft.winnerId === 'draw';
        const dur = Math.max(1, Math.floor((Date.now() - startedMs) / 1000));
        await updateMatchResult(activeMatch.id, {
          action: 'completed',
          winner_registration_id: isDraw ? null : tournLiveDraft.winnerId,
          result_type: isDraw ? 'draw' : tournLiveDraft.resultType,
          red_score: tournLiveDraft.redScore,
          blue_score: tournLiveDraft.blueScore,
          duration_sec: dur,
        });
      });
    }

    function renderTournamentQueue() {
      const qEl = document.getElementById('tourn-queue-list');
      const doneWrap = document.getElementById('tourn-done-wrap');
      const doneEl = document.getElementById('tourn-done-list');
      if (!qEl || !tournBoard) return;

      const scheduled = (tournBoard.matches || []).filter((m) => m.status === 'scheduled');
      if (!scheduled.length) {
        qEl.innerHTML = '<p class="small muted">Keine wartenden Kämpfe in der Queue.</p>';
      } else {
        qEl.innerHTML = scheduled.map((m, idx) => `
          <div class="flat-list-row">
            <div style="min-width:0;flex:1 1 220px;">
              <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
                <span class="pill pill-gold">#${m.match_order}</span>
                <strong>${esc(m.red_name)} vs. ${esc(m.blue_name)}</strong>
              </div>
              <div class="small muted">${esc(m.division_name)} · ${esc(m.round_label || '')} · ${esc(fmtDiscLabel(m.discipline))}</div>
            </div>
            <div class="att-controls">
              ${idx > 0 ? `<button type="button" class="att-pts-btn" data-tm-move="${esc(m.id)}:up" aria-label="Kampf nach oben">↑</button>` : ''}
              ${idx < scheduled.length - 1 ? `<button type="button" class="att-pts-btn" data-tm-move="${esc(m.id)}:down" aria-label="Kampf nach unten">↓</button>` : ''}
              <button type="button" class="btn btn-red btn-sm" data-tm-start="${esc(m.id)}">▶ Start</button>
              <button type="button" class="att-status-btn is-reject" data-tm-del="${esc(m.id)}" aria-label="Kampf löschen">✕</button>
            </div>
          </div>
        `).join('');
        qEl.querySelectorAll('[data-tm-move]').forEach((b) => {
          const [id, dir] = b.dataset.tmMove.split(':');
          b.addEventListener('click', () => moveTournamentMatch(id, dir));
        });
        qEl.querySelectorAll('[data-tm-start]').forEach((b) => {
          b.addEventListener('click', () => updateMatchResult(b.dataset.tmStart, { action: 'start' }));
        });
        qEl.querySelectorAll('[data-tm-del]').forEach((b) => {
          b.addEventListener('click', () => deleteTournamentMatch(b.dataset.tmDel));
        });
      }

      const done = tournBoard.completedMatches || [];
      if (!done.length) {
        doneWrap.style.display = 'none';
      } else {
        doneWrap.style.display = 'block';
        doneEl.innerHTML = done.map((m) => `
          <div class="flat-list-row">
            <div style="min-width:0;flex:1 1 220px;">
              <strong>#${m.match_order} · ${esc(m.red_name)} vs. ${esc(m.blue_name)}</strong>
              <div class="small muted">${esc(m.division_name)} · ${esc(fmtResultSummary(m))}</div>
            </div>
            <button type="button" class="btn btn-ghost btn-sm" data-tm-undo="${esc(m.id)}">↶ Rückgängig</button>
          </div>
        `).join('');
        doneEl.querySelectorAll('[data-tm-undo]').forEach((b) => {
          b.addEventListener('click', () => updateMatchResult(b.dataset.tmUndo, { action: 'undo' }));
        });
      }
    }

    function renderTournamentPending() {
      const card = document.getElementById('tourn-pending-card');
      const listEl = document.getElementById('tourn-pending-list');
      const cntEl = document.getElementById('tourn-pending-title-count');
      if (!card || !listEl || !tournBoard) return;

      const pending = (tournBoard.entries || []).filter((e) => e.status === 'pending');
      if (!pending.length) {
        card.style.display = 'none';
        listEl.innerHTML = '';
        return;
      }
      card.style.display = 'flex';
      if (cntEl) cntEl.textContent = String(pending.length);

      listEl.innerHTML = pending.map((e) => {
        const isMma = e.discipline === 'mma_sparring';
        return `
          <div class="flat-list-row att-row-pending">
            <div style="min-width:0;flex:1 1 240px;">
              <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
                <strong>${esc(entryName(e))}</strong>
                <span class="pill pill-red">${esc(TT('tourn.pill_new_request', 'Neue Anfrage'))}</span>
                <span class="pill pill-gold">${esc(fmtDiscLabel(e.discipline))}</span>
              </div>
              <div class="small muted" style="margin-top:2px;">
                ${esc(e.club)}${e.age_group ? ` · ${esc(e.age_group)}` : ''}${e.weight_category ? ` · ${esc(e.weight_category)}` : ''} · ${e.experience_level === 'advanced' ? esc(TT('tourn.exp_advanced', 'Fortgeschritten')) : esc(TT('tourn.exp_beginner', 'Anfänger'))}
                ${e.guest_contact ? ` · ${esc(TT('tourn.contact', 'Kontakt'))}: <strong>${esc(e.guest_contact)}</strong>` : ''}
                ${isMma ? ` · ${esc(TT('tourn.headgear', 'Kopfschutz'))}: ${e.has_headgear ? esc(TT('tourn.yes', 'Ja')) : esc(TT('tourn.no', 'Nein'))}, ${esc(TT('tourn.shinguards', 'Schienbein'))}: ${e.has_shinguards ? esc(TT('tourn.yes', 'Ja')) : esc(TT('tourn.no', 'Nein'))}` : ''}
                ${e.notes ? ` · ${esc(TT('tourn.notes', 'Notiz'))}: ${esc(e.notes)}` : ''}
              </div>
            </div>
            <div class="att-controls">
              <button type="button" class="btn btn-gold btn-sm" data-tp-approve="${esc(e.id)}" aria-label="${esc(entryName(e))} ${esc(TT('tourn.approve', '✓ Annehmen'))}">${esc(TT('tourn.approve', '✓ Annehmen'))}</button>
              <button type="button" class="att-status-btn is-reject" data-tp-deny="${esc(e.id)}" aria-label="${esc(entryName(e))} ${esc(TT('tourn.deny', '✕ Ablehnen'))}">${esc(TT('tourn.deny', '✕ Ablehnen'))}</button>
            </div>
          </div>
        `;
      }).join('');

      listEl.querySelectorAll('[data-tp-approve]').forEach((b) => {
        b.addEventListener('click', () => patchTournamentEntry(b.dataset.tpApprove, { status: 'approved' }));
      });
      listEl.querySelectorAll('[data-tp-deny]').forEach((b) => {
        b.addEventListener('click', () => patchTournamentEntry(b.dataset.tpDeny, { status: 'denied' }));
      });
    }

    function renderTournamentEntries() {
      const listEl = document.getElementById('tourn-entries-list');
      if (!listEl || !tournBoard) return;
      const q = (document.getElementById('tourn-entry-search')?.value || '').trim().toLowerCase();
      const discF = document.getElementById('tourn-entry-disc-filter')?.value || 'all';
      const divs = tournBoard.divisions || [];

      const rows = (tournBoard.entries || []).filter((e) => {
        if (e.status === 'pending' || e.status === 'denied') return false;
        if (discF !== 'all' && e.discipline !== discF) return false;
        if (q && !(e.name || '').toLowerCase().includes(q) && !(e.club || '').toLowerCase().includes(q)) return false;
        return true;
      });
      if (!rows.length) {
        listEl.innerHTML = `<p class="small muted">${esc(TT('tourn.empty_entries', 'Keine Teilnehmer passend gefunden.'))}</p>`;
        return;
      }

      listEl.innerHTML = rows.map((e) => {
        const isMma = e.discipline === 'mma_sparring';
        const gearMissing = isMma && (!e.has_headgear || !e.has_shinguards);
        const TT = (key, fallback) => {
          const core = window.TBTAdminCore;
          if (core && typeof core.t === 'function') {
            const v = core.t(key);
            if (v && v !== key) return v;
          }
          return fallback;
        };
        const stPill = e.status === 'checked_in'
          ? `<span class="pill pill-green">${esc(TT('tourn.status_checked_in', 'Eingecheckt'))}</span>`
          : (e.status === 'no_show'
            ? `<span class="pill pill-red">${esc(TT('tourn.status_no_show', 'No-Show'))}</span>`
            : `<span class="pill pill-gold">${esc(TT('tourn.status_approved', 'Gemeldet'))}</span>`);
        const isWeighed = Boolean(e.weighed_in) || (e.actual_weight_kg !== null && e.actual_weight_kg !== undefined && e.actual_weight_kg !== '');
        const weighLabel = isWeighed
          ? `${TT('tourn.weighed_in', 'Eingewogen')}${e.actual_weight_kg ? ` · ${String(e.actual_weight_kg).replace('.', ',')} ${TT('unit.kg', 'kg')}` : ''}`
          : TT('tourn.not_weighed', 'Nicht eingewogen');
        const divMeta = divs.find((d) => d.id === e.division_id) || null;
        const classLabel = divMeta ? divMeta.name : TT('tourn.no_class', 'Ohne Klasse');
        const divOptions = `<option value="">${esc(TT('tourn.no_class_opt', '— Ohne Klasse —'))}</option>` + divs
          .filter((d) => d.discipline === e.discipline)
          .map((d) => `<option value="${esc(d.id)}" ${e.division_id === d.id ? 'selected' : ''}>${esc(d.name)}</option>`)
          .join('');

        return `
          <div class="flat-list-row" data-te-row="${esc(e.id)}">
            <div style="min-width:0;flex:1 1 240px;">
              <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
                <strong>${esc(entryName(e))}</strong>
                ${stPill}
                <span class="pill pill-gold">${esc(fmtDiscLabel(e.discipline))}</span>
                <span class="pill ${isWeighed ? 'pill-green' : ''} tourn-weigh-pill">${esc(weighLabel)}</span>
                <span class="pill ${divMeta ? '' : 'pill-red'} tourn-weigh-pill tourn-class-pill">${esc(classLabel)}</span>
              </div>
              <div class="small muted" style="margin-top:2px;">
                ${esc(e.club)}${e.age_group ? ` · ${esc(e.age_group)}` : ''} · ${e.experience_level === 'advanced' ? esc(TT('tourn.exp_advanced', 'Fortgeschritten')) : esc(TT('tourn.exp_beginner', 'Anfänger'))}
                ${e.guest_contact ? ` · Kontakt: ${esc(e.guest_contact)}` : ''}
                ${gearMissing ? ` · <span style="color:var(--red-text);font-weight:700;">Schutz unvollständig!</span>` : ''}
              </div>
            </div>
            <div class="att-controls" style="flex-wrap:wrap;">
              <input type="number" step="0.1" min="15" max="200" inputmode="decimal" placeholder="kg" value="${e.actual_weight_kg !== null ? esc(e.actual_weight_kg) : ''}" data-te-weight="${esc(e.id)}" aria-label="${esc(TT('tourn.weight_kg_aria', 'Gewicht in kg'))} · ${esc(entryName(e))}" style="width:82px;min-height:44px;padding:6px 8px;border-radius:8px;border:1px solid var(--border-strong);background:var(--bg);color:var(--text);font-size:16px;" />
              <select data-te-div-assign="${esc(e.id)}" aria-label="${esc(entryName(e))} ${esc(TT('tourn.class_for', 'Klasse wählen'))}" style="min-height:44px;padding:6px 10px;border-radius:8px;border:1px solid var(--border-strong);background:var(--bg);color:var(--text);font-size:16px;max-width:190px;">${divOptions}</select>
              ${isMma ? `
                <button type="button" class="tourn-gear-btn ${e.has_headgear ? 'is-ok' : 'is-warn'}" data-te-gear="${esc(e.id)}:headgear:${e.has_headgear ? '0' : '1'}">${e.has_headgear ? '✓' : '!'} Kopfschutz</button>
                <button type="button" class="tourn-gear-btn ${e.has_shinguards ? 'is-ok' : 'is-warn'}" data-te-gear="${esc(e.id)}:shinguards:${e.has_shinguards ? '0' : '1'}">${e.has_shinguards ? '✓' : '!'} Schienbein</button>
              ` : ''}
              <button type="button" class="att-status-btn is-confirm ${e.status === 'checked_in' ? 'is-active' : ''}" data-te-status="${esc(e.id)}:checked_in" aria-label="${esc(entryName(e))} ${esc(TT('tourn.weigh_in', 'einwiegen'))}">✓</button>
              <button type="button" class="att-status-btn is-reject ${e.status === 'no_show' ? 'is-active' : ''}" data-te-status="${esc(e.id)}:no_show" aria-label="${esc(entryName(e))} ${esc(TT('tourn.action_no_show', 'No-Show'))}">${esc(TT('tourn.action_no_show', 'No-Show'))}</button>
              <button type="button" class="att-status-btn is-reject" data-te-del="${esc(e.id)}" aria-label="${esc(entryName(e))} ${esc(TT('tourn.delete_entry', 'löschen'))}">✕</button>
            </div>
          </div>
        `;
      }).join('');

      listEl.querySelectorAll('[data-te-weight]').forEach((inp) => {
        inp.addEventListener('change', () => {
          const val = inp.value.trim();
          patchTournamentEntry(inp.dataset.teWeight, { actual_weight_kg: val === '' ? null : Number(val), weighed_in: val !== '' });
        });
      });
      listEl.querySelectorAll('[data-te-div-assign]').forEach((sel) => {
        sel.addEventListener('change', () => patchTournamentEntry(sel.dataset.teDivAssign, { division_id: sel.value || null }));
      });
      listEl.querySelectorAll('[data-te-gear]').forEach((b) => {
        b.addEventListener('click', () => {
          const [id, gear, val] = b.dataset.teGear.split(':');
          patchTournamentEntry(id, gear === 'headgear' ? { has_headgear: val === '1' } : { has_shinguards: val === '1' });
        });
      });
      listEl.querySelectorAll('[data-te-status]').forEach((b) => {
        b.addEventListener('click', () => {
          const [id, st] = b.dataset.teStatus.split(':');
          patchTournamentEntry(id, { status: st });
        });
      });
      listEl.querySelectorAll('[data-te-del]').forEach((b) => {
        b.addEventListener('click', () => deleteTournamentEntry(b.dataset.teDel));
      });
    }

    function renderRankTableHtml(rows, showPlacement = false) {
      if (!rows || !rows.length) return '<p class="small muted">Noch keine Kämpfer in dieser Wertung.</p>';
      return `
        <table class="tourn-rank-table">
          <thead>
            <tr>
              <th>#</th>
              <th>Kämpfer</th>
              <th class="num">K</th>
              <th class="num">S-U-N</th>
              <th class="num">Sub</th>
              <th class="num">Pkt</th>
              ${showPlacement ? '<th>Podium</th>' : ''}
            </tr>
          </thead>
          <tbody>
            ${rows.map((r) => `
              <tr>
                <td><strong>${r.rank}.</strong></td>
                <td>
                  <strong>${esc(r.name)}</strong>
                  <div class="small muted">${esc(r.club)}${r.actual_weight_kg ? ` · ${r.actual_weight_kg} kg` : ''}</div>
                </td>
                <td class="num">${r.fights}</td>
                <td class="num">${r.wins}-${r.draws}-${r.losses}</td>
                <td class="num">${r.subs}</td>
                <td class="num"><strong>${r.points}</strong></td>
                ${showPlacement ? `
                  <td>
                    <select data-te-place="${esc(r.id)}" aria-label="Podium für ${esc(r.name)}" style="min-height:36px;padding:4px 8px;border-radius:8px;border:1px solid var(--border-strong);background:var(--bg);color:var(--text);">
                      <option value="">–</option>
                      <option value="1" ${r.final_placement === 1 ? 'selected' : ''}>🥇 1.</option>
                      <option value="2" ${r.final_placement === 2 ? 'selected' : ''}>🥈 2.</option>
                      <option value="3" ${r.final_placement === 3 ? 'selected' : ''}>🥉 3.</option>
                    </select>
                  </td>
                ` : ''}
              </tr>
            `).join('')}
          </tbody>
        </table>
      `;
    }

    function renderTournamentDivisionsAndRankings() {
      const wrap = document.getElementById('tourn-divisions-rankings');
      const overallEl = document.getElementById('tourn-overall-table');
      if (!wrap || !tournBoard) return;

      const divRankings = tournBoard.divisionRankings || [];
      if (!divRankings.length) {
        wrap.innerHTML = '<div class="card"><p class="small muted">Noch keine Klassen angelegt.</p></div>';
      } else {
        wrap.innerHTML = divRankings.map((dr) => {
          const d = dr.division;
          return `
            <div class="card" data-no-collapse="1">
              <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;">
                <div>
                  <h3>${esc(d.name)}</h3>
                  <p class="small muted">${esc(fmtDiscLabel(d.discipline))}${d.weight_label ? ` · ${esc(d.weight_label)}` : ''} · ${dr.rows.length} Starter</p>
                </div>
                <div style="display:flex;gap:8px;flex-wrap:wrap;">
                  <button type="button" class="btn btn-gold btn-sm" data-div-gen="${esc(d.id)}">⚡ Pool generieren</button>
                  <button type="button" class="btn btn-ghost btn-sm" data-div-del="${esc(d.id)}">Klasse löschen</button>
                </div>
              </div>
              <div style="overflow-x:auto;margin-top:8px;">${renderRankTableHtml(dr.rows, true)}</div>
            </div>
          `;
        }).join('');
        wrap.querySelectorAll('[data-div-gen]').forEach((b) => {
          b.addEventListener('click', () => generatePoolMatches('generate_pool', b.dataset.divGen));
        });
        wrap.querySelectorAll('[data-div-del]').forEach((b) => {
          b.addEventListener('click', () => deleteTournamentDivision(b.dataset.divDel));
        });
        wrap.querySelectorAll('[data-te-place]').forEach((sel) => {
          sel.addEventListener('change', () => patchTournamentEntry(sel.dataset.tePlace, { final_placement: sel.value ? Number(sel.value) : null }));
        });
      }

      if (overallEl) {
        overallEl.innerHTML = renderRankTableHtml(tournBoard.overallRankings || [], false);
      }
    }

    async function patchTournamentEntry(regId, patch) {
      const r = await window.TBTAuth.apiFetch(`/api/admin/tournament-registrations/${encodeURIComponent(regId)}/weigh-in`, {
        method: 'POST',
        body: JSON.stringify(patch),
      });
      if (!r.ok) {
        const d = await r.json().catch(() => ({}));
        showStatus(d.error || 'Speichern fehlgeschlagen.', 'error');
        return;
      }
      showStatus(TT('tourn.msg_updated', 'Teilnehmer aktualisiert.'));
      await loadTournamentBoard();
    }

    async function deleteTournamentEntry(regId) {
      const r = await window.TBTAuth.apiFetch(`/api/admin/tournament-registrations/${encodeURIComponent(regId)}`, { method: 'DELETE' });
      if (!r.ok) { showStatus(TT('tourn.msg_delete_fail', 'Konnte nicht gelöscht werden.'), 'error'); return; }
      showStatus(TT('tourn.msg_deleted', 'Teilnehmer entfernt.'));
      await loadTournamentBoard();
    }

    async function deleteTournamentDivision(divId) {
      const r = await window.TBTAuth.apiFetch(`/api/admin/tournament-divisions/${encodeURIComponent(divId)}`, { method: 'DELETE' });
      if (!r.ok) { showStatus('Klasse konnte nicht gelöscht werden.', 'error'); return; }
      showStatus(TT('tourn.msg_class_deleted', 'Klasse gelöscht.'));
      await loadTournamentBoard();
    }

    async function generatePoolMatches(action, divisionId = '') {
      if (!selectedTournamentId) return;
      const r = await window.TBTAuth.apiFetch(`/api/admin/tournaments/${encodeURIComponent(selectedTournamentId)}/matches`, {
        method: 'POST',
        body: JSON.stringify({ action, division_id: divisionId }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) {
        showStatus(d.error || 'Paarungen konnten nicht generiert werden.', 'error');
        return;
      }
      showStatus(d.createdCount > 0 ? `${d.createdCount} neue Kämpfe in Queue erstellt.` : (d.message || 'Keine neuen Kämpfe erstellt.'));
      setTournSubtab('matches');
      await loadTournamentBoard();
    }

    async function moveTournamentMatch(matchId, direction) {
      const r = await window.TBTAuth.apiFetch(`/api/admin/tournament-matches/${encodeURIComponent(matchId)}/move`, {
        method: 'POST',
        body: JSON.stringify({ direction }),
      });
      if (r.ok) await loadTournamentBoard();
    }

    async function updateMatchResult(matchId, payload) {
      const r = await window.TBTAuth.apiFetch(`/api/admin/tournament-matches/${encodeURIComponent(matchId)}/result`, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) {
        showStatus(d.error || 'Aktion fehlgeschlagen.', 'error');
        return;
      }
      if (payload.action === 'completed') tournLiveDraft.matchId = null;
      showStatus(payload.action === 'start' ? 'Kampf auf Matte gestartet (LIVE).' : (payload.action === 'undo' ? 'Kampf zurückgestellt.' : 'Ergebnis gespeichert & Ranking aktualisiert.'));
      await loadTournamentBoard();
    }

    async function deleteTournamentMatch(matchId) {
      const r = await window.TBTAuth.apiFetch(`/api/admin/tournament-matches/${encodeURIComponent(matchId)}`, { method: 'DELETE' });
      if (r.ok) {
        showStatus('Kampf gelöscht.');
        await loadTournamentBoard();
      }
    }

    document.getElementById('tourn-select').addEventListener('change', (e) => {
      selectedTournamentId = e.target.value;
      updateSelectedTournamentText();
      loadTournamentBoard();
    });
    document.getElementById('tourn-refresh-btn').addEventListener('click', () => loadTournamentBoard());
    document.getElementById('tourn-status-select').addEventListener('change', async (e) => {
      if (!selectedTournamentId) return;
      const r = await window.TBTAuth.apiFetch('/api/admin/tournaments', {
        method: 'POST',
        body: JSON.stringify({ id: selectedTournamentId, status: e.target.value }),
      });
      if (r.ok) {
        showStatus(TT('tourn.msg_status', 'Turnierstatus aktualisiert.'));
        await loadTournamentBoard();
      }
    });
    document.getElementById('tourn-qr-toggle').addEventListener('click', () => {
      const box = document.getElementById('tourn-qr-box');
      const show = box.style.display === 'none';
      box.style.display = show ? 'block' : 'none';
      if (show) {
        const regUrl = `${window.location.origin}/turnier/anmeldung`;
        const liveUrl = `${window.location.origin}/turnier`;
        document.getElementById('tourn-reg-qr-img').src = `https://api.qrserver.com/v1/create-qr-code/?size=240x240&data=${encodeURIComponent(regUrl)}`;
        document.getElementById('tourn-qr-img').src = `https://api.qrserver.com/v1/create-qr-code/?size=240x240&data=${encodeURIComponent(liveUrl)}`;
      }
    });
    document.getElementById('tourn-reg-copy-btn').addEventListener('click', async () => {
      const regUrl = `${window.location.origin}/turnier/anmeldung`;
      try {
        await navigator.clipboard.writeText(regUrl);
        showStatus(`Anmelde-Link kopiert: ${regUrl}`);
      } catch {
        showStatus(regUrl);
      }
    });
    document.getElementById('tourn-new-toggle').addEventListener('click', () => {
      const f = document.getElementById('tourn-new-form');
      f.style.display = f.style.display === 'none' ? 'grid' : 'none';
    });
    document.getElementById('tourn-new-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const r = await window.TBTAuth.apiFetch('/api/admin/tournaments', {
        method: 'POST',
        body: JSON.stringify({
          name: document.getElementById('tn-name').value.trim(),
          date: document.getElementById('tn-date').value,
          description: document.getElementById('tn-desc').value.trim(),
        }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) { showStatus(d.error || 'Fehler beim Anlegen.', 'error'); return; }
      selectedTournamentId = d.tournament.id;
      document.getElementById('tourn-new-form').reset();
      document.getElementById('tourn-new-form').style.display = 'none';
      showStatus(TT('tourn.msg_created', 'Turnier erstellt.'));
      await loadTournamentsAdmin();
    });
    document.getElementById('tourn-gen-all-btn').addEventListener('click', () => generatePoolMatches('generate_all'));
    document.getElementById('tourn-add-match-toggle').addEventListener('click', () => {
      const f = document.getElementById('tourn-add-match-form');
      f.style.display = f.style.display === 'none' ? 'grid' : 'none';
    });
    document.getElementById('tourn-add-match-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!selectedTournamentId) return;
      const r = await window.TBTAuth.apiFetch(`/api/admin/tournaments/${encodeURIComponent(selectedTournamentId)}/matches`, {
        method: 'POST',
        body: JSON.stringify({
          action: 'create',
          division_id: document.getElementById('tm-div').value,
          red_registration_id: document.getElementById('tm-red').value,
          blue_registration_id: document.getElementById('tm-blue').value,
          round_label: document.getElementById('tm-round').value.trim() || 'Kampf',
        }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) { showStatus(d.error || 'Kampf konnte nicht angelegt werden.', 'error'); return; }
      document.getElementById('tourn-add-match-form').style.display = 'none';
      showStatus('Kampf zur Queue hinzugefügt.');
      await loadTournamentBoard();
    });
    document.getElementById('te-member').addEventListener('change', (e) => {
      const hasMember = e.target.value !== '';
      document.getElementById('te-guest-wrap').style.display = hasMember ? 'none' : 'block';
    });
    document.getElementById('tourn-entry-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!selectedTournamentId) return;
      const formEl = document.getElementById('tourn-entry-form');
      const submitBtn = document.getElementById('te-submit-btn');
      const memberId = document.getElementById('te-member').value;
      const guestName = document.getElementById('te-guest-name').value.trim();
      if (!memberId && !guestName) {
        showStatus(TT('form.err_empty', 'Bitte Club-Mitglied wählen oder Gast-Name eingeben.'), 'error');
        return;
      }
      const wRaw = document.getElementById('te-weight').value.trim();
      if (submitBtn) submitBtn.disabled = true;
      let r;
      try {
        r = await window.TBTAuth.apiFetch(`/api/admin/tournaments/${encodeURIComponent(selectedTournamentId)}/registrations`, {
          method: 'POST',
          body: JSON.stringify({
            profile_id: memberId || null,
            guest_name: memberId ? null : guestName,
            guest_club: document.getElementById('te-club').value.trim() || null,
            guest_contact: document.getElementById('te-contact').value.trim() || null,
            discipline: document.getElementById('te-disc').value,
            experience_level: document.getElementById('te-exp').value,
            age_group: document.getElementById('te-age').value.trim() || null,
            actual_weight_kg: wRaw === '' ? null : Number(wRaw),
            weighed_in: wRaw !== '',
            division_id: document.getElementById('te-div').value || null,
            source: document.getElementById('te-source').value,
            has_headgear: document.getElementById('te-headgear').checked,
            has_shinguards: document.getElementById('te-shinguards').checked,
          }),
        });
      } catch (err) {
        if (submitBtn) submitBtn.disabled = false;
        showStatus(TT('form.err_unconfirmed', 'Speichern konnte nicht bestätigt werden. Prüfe zuerst die Teilnehmerliste.'), 'error');
        return;
      }
      let d = null;
      try { d = await r.json(); } catch (err) { d = null; }
      if (!r.ok) {
        if (submitBtn) submitBtn.disabled = false;
        const apiCode = d && typeof d.code === 'string' ? d.code : '';
        let msg;
        if (r.status === 400) {
          msg = apiCode === 'invalid_reference'
            ? TT('form.err_invalid_reference', 'Die gewählte Klasse ist nicht gültig.')
            : TT('form.err_invalid', 'Die Eingabe ist nicht gültig. Bitte prüfen und erneut senden.');
        } else if (r.status === 401 || r.status === 403) {
          msg = TT('form.err_forbidden', 'Keine Berechtigung für diese Aktion.');
        } else if (r.status === 409 || apiCode === 'entry_conflict') {
          msg = TT('form.err_conflict', 'Dieses Mitglied ist in dieser Disziplin bereits eingetragen.');
        } else if (r.status === 422) {
          msg = TT('form.err_invalid', 'Die Eingabe ist nicht gültig. Bitte prüfen und erneut senden.');
        } else {
          msg = TT('form.err_internal', 'Teilnehmer konnte nicht eingetragen werden. Bitte später erneut versuchen.');
        }
        showStatus(msg, 'error');
        return;
      }
      if (!d || d.ok !== true) {
        // 2xx without a verifiable body: the write may or may not have landed.
        if (submitBtn) submitBtn.disabled = false;
        showStatus(TT('form.err_unconfirmed', 'Speichern konnte nicht bestätigt werden. Prüfe zuerst die Teilnehmerliste.'), 'error');
        return;
      }
      formEl.reset();
      document.getElementById('te-guest-wrap').style.display = 'block';
      if (submitBtn) submitBtn.disabled = false;
      showStatus(TT('tourn.msg_entry_added', 'Teilnehmer eingetragen.'));
      await loadTournamentBoard();
    });
    document.getElementById('tourn-entry-search').addEventListener('input', () => renderTournamentEntries());
    document.getElementById('tourn-entry-disc-filter').addEventListener('change', () => renderTournamentEntries());
    document.getElementById('tourn-div-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!selectedTournamentId) return;
      const r = await window.TBTAuth.apiFetch(`/api/admin/tournaments/${encodeURIComponent(selectedTournamentId)}/divisions`, {
        method: 'POST',
        body: JSON.stringify({
          name: document.getElementById('td-name').value.trim(),
          discipline: document.getElementById('td-disc').value,
          experience_level: document.getElementById('td-exp').value,
          weight_label: document.getElementById('td-weight').value.trim() || null,
        }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) { showStatus(d.error || 'Klasse konnte nicht erstellt werden.', 'error'); return; }
      document.getElementById('tourn-div-form').reset();
      showStatus(TT('tourn.msg_class_created', 'Klasse erstellt.'));
      await loadTournamentBoard();
    });

if (typeof loadTournamentsAdmin === 'function') { loadTournamentsAdmin(); }

// Re-render translated tournament strings after a language switch.
// Keeps the selected tournament, filter/search values and unsaved weight inputs.
window.addEventListener('tbt:langchange', () => {
  if (!tournBoard) { loadTournamentsAdmin(); return; }
  const pendingWeights = {};
  document.querySelectorAll('[data-te-weight]').forEach((inp) => { pendingWeights[inp.dataset.teWeight] = inp.value; });
  const formSnapshot = {};
  ['te-guest-name', 'te-club', 'te-contact', 'te-age', 'te-weight'].forEach((id) => {
    const el = document.getElementById(id);
    if (el) formSnapshot[id] = el.value;
  });
  const checkSnapshot = {};
  ['te-headgear', 'te-shinguards'].forEach((id) => {
    const el = document.getElementById(id);
    if (el) checkSnapshot[id] = el.checked;
  });
  const selectSnapshot = {};
  ['te-member', 'te-disc', 'te-exp', 'te-div', 'te-source'].forEach((id) => {
    const el = document.getElementById(id);
    if (el) selectSnapshot[id] = el.value;
  });
  const activeWeightId = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.teWeight : null;
  renderTournamentSelectors();
  renderTournamentLiveCard();
  renderTournamentQueue();
  renderTournamentPending();
  renderTournamentEntries();
  renderTournamentDivisionsAndRankings();
  Object.entries(pendingWeights).forEach(([id, val]) => {
    const inp = document.querySelector(`[data-te-weight="${id}"]`);
    if (inp && val !== '') inp.value = val;
  });
  Object.entries(formSnapshot).forEach(([id, val]) => { const el = document.getElementById(id); if (el) el.value = val; });
  Object.entries(selectSnapshot).forEach(([id, val]) => {
    const el = document.getElementById(id);
    if (!el) return;
    if (Array.from(el.options).some((o) => o.value === val)) el.value = val;
  });
  Object.entries(checkSnapshot).forEach(([id, val]) => { const el = document.getElementById(id); if (el) el.checked = val; });
  if (activeWeightId) {
    const el = document.querySelector(`[data-te-weight="${activeWeightId}"]`);
    if (el) el.focus();
  }
});
