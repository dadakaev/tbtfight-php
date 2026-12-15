(function initAllCollapsibleCards() {
  const pageKey = (window.location.pathname || 'page').replace(/[^a-z0-9]+/gi, '_').toLowerCase();
  const STORAGE_PREFIX = 'tbt_card_collapsed_' + pageKey + '_';

  function findHeader(card) {
    const firstEl = card.firstElementChild;
    if (!firstEl) return null;
    if (/^H[1-6]$/.test(firstEl.tagName)) {
      return { el: firstEl, label: firstEl.textContent || '' };
    }
    const nestedH = firstEl.querySelector('h2, h3, h4');
    if (nestedH) {
      return { el: firstEl, label: nestedH.textContent || '' };
    }
    if (firstEl.id === 'qr-session-label' || firstEl.matches('.pill, .small.muted')) {
      return { el: firstEl, label: firstEl.textContent || '' };
    }
    return null;
  }

  function setup() {
    document.querySelectorAll('.admin-page .card').forEach((card, idx) => {
      if (card.dataset.noCollapse === '1' || card.dataset.collapsibleInit === '1') return;
      const found = findHeader(card);
      if (!found) return;
      const headEl = found.el;
      if (headEl.querySelector('.card-collapse-chevron')) return;

      card.dataset.collapsibleInit = '1';
      const rawKey = card.id || found.label.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').slice(0, 32) || String(idx);
      const key = STORAGE_PREFIX + rawKey;

      headEl.classList.add('card-collapse-trigger');
      headEl.setAttribute('role', 'button');
      headEl.setAttribute('tabindex', '0');

      const chev = document.createElement('span');
      chev.className = 'card-collapse-chevron';
      chev.setAttribute('aria-hidden', 'true');
      chev.textContent = '▾';
      headEl.appendChild(chev);

      const applyState = (collapsed) => {
        card.classList.toggle('is-collapsed', collapsed);
        headEl.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
      };

      try {
        if (localStorage.getItem(key) === '1') applyState(true);
        else headEl.setAttribute('aria-expanded', 'true');
      } catch {
        headEl.setAttribute('aria-expanded', 'true');
      }

      const toggle = (e) => {
        if (e.target.closest('input, select, button, a, label')) return;
        const next = !card.classList.contains('is-collapsed');
        applyState(next);
        try { localStorage.setItem(key, next ? '1' : '0'); } catch {}
      };

      headEl.addEventListener('click', toggle);
      headEl.addEventListener('keydown', (e) => {
        if (e.target.closest('input, select, button, a, label')) return;
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          toggle(e);
        }
      });
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', setup);
  } else {
    setup();
  }
})();
