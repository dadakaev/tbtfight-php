/* TBT Fight Club — Centralized Finance & Payments Module (FIN-002) */
/* Single source of truth for payment formatting, validation, submission, confirmation & rejection. */

    function fmtPayMethod(method) {
      const m = String(method || '').toLowerCase();
      const t = window.TBTAdminCore && window.TBTAdminCore.t;
      if (m === 'ueberweisung') return t ? t('method.transfer') : 'Überweisung';
      if (m === 'bar') return (window.TBTAdminCore && window.TBTAdminCore.getLang() === 'ru') ? 'Наличные' : 'Barzahlung';
      return method || 'k. A.';
    }

    async function confirmPayment(payId, triggerBtn) {
      if (triggerBtn && triggerBtn.disabled) return false;
      if (triggerBtn) triggerBtn.disabled = true;
      try {
        const r = await window.TBTAuth.apiFetch(`/api/admin/payments/${encodeURIComponent(payId)}/confirm`, { method: 'POST' });
        if (!r.ok) {
          const d = await r.json().catch(() => ({}));
          if (typeof showStatus === 'function') showStatus(d.error || 'Zahlung konnte nicht bestätigt werden.', 'error');
          return false;
        }
        if (typeof showStatus === 'function') showStatus('Zahlung bestätigt.');
        if (typeof loadOverview === 'function') await loadOverview();
        await loadPayments();
        return true;
      } finally {
        if (triggerBtn) triggerBtn.disabled = false;
      }
    }

    async function rejectPayment(payId, triggerBtn) {
      if (triggerBtn && triggerBtn.disabled) return false;
      if (triggerBtn) triggerBtn.disabled = true;
      try {
        const r = await window.TBTAuth.apiFetch(`/api/admin/payments/${encodeURIComponent(payId)}/reject`, {
          method: 'POST',
          body: JSON.stringify({ note: 'Abgelehnt durch Trainer/Admin' }),
        });
        if (!r.ok) {
          const d = await r.json().catch(() => ({}));
          if (typeof showStatus === 'function') showStatus(d.error || 'Zahlung konnte nicht abgelehnt werden.', 'error');
          return false;
        }
        if (typeof showStatus === 'function') showStatus('Zahlung abgelehnt.');
        if (typeof loadOverview === 'function') await loadOverview();
        await loadPayments();
        return true;
      } finally {
        if (triggerBtn) triggerBtn.disabled = false;
      }
    }

    async function recordCashPayment(payload, triggerBtn) {
      if (triggerBtn && triggerBtn.disabled) return { ok: false, error: 'busy' };
      if (triggerBtn) triggerBtn.disabled = true;
      try {
        const r = await window.TBTAuth.apiFetch('/api/staff/cash-payment', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        const d = await r.json().catch(() => ({}));
        if (r.ok && typeof loadOverview === 'function') {
          await loadOverview();
          if (typeof loadPayments === 'function' && isOwnerState) await loadPayments();
        }
        return { ok: r.ok, data: d, error: d.error || '' };
      } finally {
        if (triggerBtn) triggerBtn.disabled = false;
      }
    }

    window.TBTFinance = { fmtPayMethod, confirmPayment, rejectPayment, recordCashPayment };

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
              <strong>${esc(p.member_name)}</strong> · ${fmtEur(p.amount || p.expected_amount)} · ${esc(fmtPayMethod(p.payment_method))}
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
          b.addEventListener('click', () => confirmPayment(b.dataset.confirmPay, b));
        });
        list.querySelectorAll('[data-reject-pay]').forEach((b) => {
          b.addEventListener('click', () => rejectPayment(b.dataset.rejectPay, b));
        });
      }
    }

    document.getElementById('new-payment-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const submitBtn = e.currentTarget.querySelector('button[type="submit"]');
      if (submitBtn && submitBtn.disabled) return;
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = 'Speichert…';
      }
      const profile_id = document.getElementById('np-member').value;
      const monthVal = document.getElementById('np-month').value;
      const amount = Number(document.getElementById('np-amount').value || 0);
      const payment_method = document.getElementById('np-method').value;
      const status = document.getElementById('np-status').value;
      let year = new Date().getFullYear();
      let month = new Date().getMonth() + 1;
      if (/^\d{4}-\d{2}$/.test(monthVal)) {
        const parts = monthVal.split('-');
        year = Number(parts[0]);
        month = Number(parts[1]);
      }
      try {
        const r = await window.TBTAuth.apiFetch('/api/admin/payments', {
          method: 'POST',
          body: JSON.stringify({ profile_id, year, month, payment_method, expected_amount: amount, amount, status }),
        });
        const d = await r.json().catch(() => ({}));
        if (!r.ok) { showStatus(d.error || 'Zahlung konnte nicht gespeichert werden.', 'error'); return; }
        showStatus('Zahlung gespeichert.');
        if (typeof loadOverview === 'function') await loadOverview();
        await loadPayments();
      } finally {
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = 'Zahlung speichern';
        }
      }
    });
