// Shared safe Markdown renderer & Blog helpers for TBT Fight Club
window.TBTBlog = (function () {
  function esc(str) {
    return String(str ?? '').replace(/[&<>"']/g, (c) => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    }[c]));
  }

  function safeUrl(raw) {
    const val = String(raw ?? '').trim();
    if (!val) return '';
    if (val.startsWith('/') || /^https?:\/\//i.test(val)) return val;
    return '';
  }

  function formatInline(rawText) {
    let text = esc(rawText);
    // Links: [label](url)
    text = text.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, label, url) => {
      const clean = safeUrl(url.replace(/&amp;/g, '&'));
      if (!clean) return label;
      const ext = /^https?:\/\//i.test(clean) ? ' target="_blank" rel="noopener noreferrer"' : '';
      return `<a href="${esc(clean)}"${ext}>${label}</a>`;
    });
    // Bold **...** and italic *...*
    text = text.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    text = text.replace(/(^|[^*])\*([^*]+)\*/g, '$1<em>$2</em>');
    return text;
  }

  function renderMarkdown(markdown) {
    const lines = String(markdown ?? '').replace(/\r\n/g, '\n').split('\n');
    const html = [];
    let listType = null; // 'ul' | 'ol'
    let quoteLines = [];
    let paraLines = [];

    function flushPara() {
      if (!paraLines.length) return;
      html.push(`<p>${formatInline(paraLines.join(' '))}</p>`);
      paraLines = [];
    }

    function flushList() {
      if (!listType) return;
      html.push(`</${listType}>`);
      listType = null;
    }

    function flushQuote() {
      if (!quoteLines.length) return;
      html.push(`<blockquote><p>${formatInline(quoteLines.join(' '))}</p></blockquote>`);
      quoteLines = [];
    }

    for (const rawLine of lines) {
      const line = rawLine.trim();

      if (line === '') {
        flushPara();
        flushList();
        flushQuote();
        continue;
      }

      if (/^---+$/.test(line)) {
        flushPara();
        flushList();
        flushQuote();
        html.push('<hr class="blog-rule" />');
        continue;
      }

      const hMatch = line.match(/^(#{1,3})\s+(.+)$/);
      if (hMatch) {
        flushPara();
        flushList();
        flushQuote();
        const level = hMatch[1].length === 1 ? 2 : hMatch[1].length;
        html.push(`<h${level}>${formatInline(hMatch[2])}</h${level}>`);
        continue;
      }

      if (line.startsWith('>')) {
        flushPara();
        flushList();
        quoteLines.push(line.replace(/^>\s*/, ''));
        continue;
      }
      flushQuote();

      const ulMatch = line.match(/^[-*]\s+(.+)$/);
      if (ulMatch) {
        flushPara();
        if (listType !== 'ul') {
          flushList();
          listType = 'ul';
          html.push('<ul>');
        }
        html.push(`<li>${formatInline(ulMatch[1])}</li>`);
        continue;
      }

      const olMatch = line.match(/^\d+\.\s+(.+)$/);
      if (olMatch) {
        flushPara();
        if (listType !== 'ol') {
          flushList();
          listType = 'ol';
          html.push('<ol>');
        }
        html.push(`<li>${formatInline(olMatch[1])}</li>`);
        continue;
      }

      flushList();
      paraLines.push(line);
    }

    flushPara();
    flushList();
    flushQuote();
    return html.join('\n');
  }

  function fmtDate(iso) {
    if (!iso) return 'Entwurf';
    try {
      return new Intl.DateTimeFormat('de-AT', {
        timeZone: 'Europe/Vienna',
        day: '2-digit',
        month: 'long',
        year: 'numeric',
      }).format(new Date(iso));
    } catch {
      return String(iso).slice(0, 10);
    }
  }

  function coverFor(post) {
    return safeUrl(post && post.cover_image_url) || '/assets/images/hero-gym.jpg';
  }

  async function hydrateHomeTeaser(containerId) {
    const root = document.getElementById(containerId);
    if (!root) return;
    try {
      const r = await fetch('/api/blog?limit=3');
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const data = await r.json();
      const posts = Array.isArray(data.posts) ? data.posts : [];
      if (!posts.length) {
        root.innerHTML = '<div class="blog-empty-box"><p class="muted">Aktuell entstehen unsere ersten Beiträge über Gründung, Philosophie und Trainingsalltag bei TBT.</p><a class="btn btn-ghost btn-sm" href="/blog">Zum Blog</a></div>';
        return;
      }
      const [lead, ...rest] = posts;
      const leadCover = coverFor(lead);
      root.innerHTML = `
        <div class="journal-grid">
          <a class="journal-lead" href="/blog/${encodeURIComponent(lead.slug)}">
            <div class="journal-lead-media">
              <img src="${esc(leadCover)}" alt="${esc(lead.title)}" width="1280" height="720" loading="lazy" />
            </div>
            <div class="journal-lead-body">
              <div class="blog-meta-line">
                <span class="blog-cat-stamp">${esc(lead.category)}</span>
                <span>${esc(fmtDate(lead.published_at || lead.created_at))}</span>
                <span>${Number(lead.reading_time_min || 4)} Min. Lesezeit</span>
              </div>
              <h3>${esc(lead.title)}</h3>
              <p>${esc(lead.excerpt)}</p>
              <span class="journal-read-more">Artikel lesen</span>
            </div>
          </a>
          <div class="journal-side">
            ${rest.length ? rest.map((p) => `
              <a class="journal-side-item" href="/blog/${encodeURIComponent(p.slug)}">
                <div class="blog-meta-line">
                  <span class="blog-cat-stamp">${esc(p.category)}</span>
                  <span>${Number(p.reading_time_min || 4)} Min.</span>
                </div>
                <h3>${esc(p.title)}</h3>
                <p>${esc(p.excerpt)}</p>
              </a>
            `).join('') : `
              <div class="journal-side-promo">
                <span class="blog-cat-stamp">Hintergrund</span>
                <h3>Mehr aus dem Club</h3>
                <p>Im Blog dokumentieren wir Schritt für Schritt unsere Trainingsprinzipien, Werte und Geschichten von der Matte.</p>
                <a class="btn btn-red btn-sm" href="/blog">Alle Beiträge ansehen</a>
              </div>
            `}
          </div>
        </div>
      `;
    } catch {
      root.innerHTML = '<div class="blog-empty-box"><p class="muted">Beiträge konnten gerade nicht geladen werden.</p><a class="btn btn-ghost btn-sm" href="/blog">Blog direkt öffnen</a></div>';
    }
  }

  function initMobileMenu() {
    const toggle = document.querySelector('[data-menu-toggle]');
    const nav = document.getElementById('main-nav');
    if (!toggle || !nav) return;

    function setOpen(open) {
      nav.classList.toggle('open', open);
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    }

    toggle.setAttribute('aria-expanded', 'false');
    toggle.addEventListener('click', () => setOpen(!nav.classList.contains('open')));
    nav.querySelectorAll('a').forEach((a) => {
      a.addEventListener('click', () => setOpen(false));
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && nav.classList.contains('open')) {
        setOpen(false);
        toggle.focus();
      }
    });
  }

  return {
    esc,
    safeUrl,
    renderMarkdown,
    fmtDate,
    coverFor,
    hydrateHomeTeaser,
    initMobileMenu,
  };
})();
