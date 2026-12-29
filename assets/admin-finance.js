/* TBT Fight Club — Finance & Payments Admin Module (FIN-001) */
/* Extracted from assets/admin-members.js */

    async function loadPayments() {
      const year = new Date().getFullYear();
      const warn = document.getElementById('pay-migration-warning');
      const saveBtn = document.querySelector('#new-payment-form button[type="submit"]');
      const setUnavailable = (msg) => {
        if (warn) { warn.textContent = msg; warn.style.display = 'block'; }
        const col = document.getElementById('pay-kpi-collected');
        const op = document.getElementById('pay-kpi-open');
        const aw = document.getElementById('pay-kpi-awaiting');
        if (col) col.textContent = 'Bezahlt: —';
        if (op) op.textContent = 'Offen: —';
        if (aw) aw.textContent = 'Prüfung: —';
        if (saveBtn) saveBtn.disabled = true;
      };
      let r;
      try {
        r = await window.TBTAuth.apiFetch(`/api/admin/payments?year=${year}`);
      } catch {
        setUnavailable('Zahlungsdaten konnten nicht geladen werden. Bitte erneut versuchen.');
        return;
      }
      if (!r.ok) {
        setUnavailable(r.status === 403 ? 'Keine Berechtigung für Finanzdaten.' : 'Zahlungsdaten vorübergehend nicht verfügbar.');
        return;
      }
      const d = await r.json();
      if (!d.available) {
        setUnavailable('Zahlungsbereich ist derzeit nicht verfügbar.');
        return;
      }
      if (warn) warn.style.display = 'none';
      if (saveBtn) saveBtn.disabled = false;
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
