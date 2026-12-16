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

      const imgMatch = line.match(/^!\[([^\]]*)\]\(([^)]+)\)$/);
      if (imgMatch) {
        flushPara();
        flushList();
        flushQuote();
        const imgUrl = safeUrl(imgMatch[2]);
        if (imgUrl) {
          const alt = esc(imgMatch[1]);
          html.push(
            `<figure class="article-inline-figure"><img src="${esc(imgUrl)}" alt="${alt}" loading="lazy" />${alt ? `<figcaption>${alt}</figcaption>` : ''}</figure>`
          );
        }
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

  function coverFor(post, idx = 0) {
    const fallback = ['/assets/images/program-adults.jpg', '/assets/images/program-kids.jpg', '/assets/images/hero-gym.jpg'];
    return safeUrl(post && post.cover_image_url) || fallback[idx % fallback.length];
  }

  async function hydrateHeroSlider(containerId) {
    const root = document.getElementById(containerId);
    if (!root) return;
    const track = root.querySelector('.hbs-slides');
    if (!track) return;

    let posts = [];
    try {
      const r = await fetch('/api/blog?limit=5');
      if (!r.ok) return;
      const data = await r.json();
      posts = Array.isArray(data.posts) ? data.posts : [];
    } catch {
      return;
    }
    if (!posts.length) return;

    // Append blog slides after the existing Slide 0 (main club hero card)
    const blogSlidesHtml = posts.map((p, idx) => `
      <div class="hbs-slide" data-hbs-slide="${idx + 1}" aria-hidden="true">
        <img src="${esc(coverFor(p, idx))}" alt="${esc(p.title)}" width="1280" height="720" />
        <div class="hero-photo-overlay hbs-overlay hbs-overlay--main">
          <div class="hbs-top">
            <div class="hbs-meta">
              <span class="blog-cat-stamp">${esc(p.category || 'Blog')}</span>
              <span class="hbs-reading">${Number(p.reading_time_min || 4)} Min. Lesezeit</span>
            </div>
          </div>
          <a class="hbs-link" href="/blog/${encodeURIComponent(p.slug)}">
            <h2 class="hbs-title hbs-title--hero">${esc(p.title)}</h2>
            <p class="hbs-excerpt hbs-excerpt--hero">${esc(p.excerpt || '')}</p>
            <span class="hbs-more">Artikel lesen</span>
          </a>
        </div>
      </div>
    `).join('');
    track.insertAdjacentHTML('beforeend', blogSlidesHtml);

    const slides = [...track.querySelectorAll('[data-hbs-slide]')];
    const total = slides.length;
    if (total <= 1) return;

    let active = 0;
    let paused = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let timer = null;
    let pointerStartX = null;

    const controlsHtml = `
      <div class="hbs-controls hbs-controls--main">
        <div class="hbs-dots" role="tablist" aria-label="Hero &amp; Blog-Beiträge">
          ${slides.map((_, idx) => `
            <button type="button" class="hbs-dot ${idx === 0 ? 'is-active' : ''}" data-hbs-dot="${idx}" aria-label="${idx === 0 ? 'Start-Ansicht' : 'Blog-Beitrag ' + idx}" aria-selected="${idx === 0 ? 'true' : 'false'}"></button>
          `).join('')}
        </div>
        <div class="hbs-nav">
          <span class="hbs-counter" data-hbs-counter>1 / ${total}</span>
          <button type="button" class="hbs-ctrl-btn" data-hbs-prev aria-label="Vorherige Folie">‹</button>
          <button type="button" class="hbs-ctrl-btn" data-hbs-pause aria-label="${paused ? 'Auto-Wiedergabe starten' : 'Auto-Wiedergabe pausieren'}" aria-pressed="${paused ? 'true' : 'false'}">${paused ? '▶' : '❚❚'}</button>
          <button type="button" class="hbs-ctrl-btn" data-hbs-next aria-label="Nächste Folie">›</button>
        </div>
      </div>
    `;
    root.insertAdjacentHTML('beforeend', controlsHtml);

    const dots = [...root.querySelectorAll('[data-hbs-dot]')];
    const counterEl = root.querySelector('[data-hbs-counter]');
    const pauseBtn = root.querySelector('[data-hbs-pause]');

    function showSlide(nextIdx) {
      active = ((nextIdx % total) + total) % total;
      slides.forEach((s, idx) => {
        const on = idx === active;
        s.classList.toggle('is-active', on);
        s.setAttribute('aria-hidden', on ? 'false' : 'true');
      });
      dots.forEach((d, idx) => {
        const on = idx === active;
        d.classList.toggle('is-active', on);
        d.setAttribute('aria-selected', on ? 'true' : 'false');
      });
      if (counterEl) counterEl.textContent = `${active + 1} / ${total}`;
    }

    function stopAuto() {
      if (timer) {
        clearInterval(timer);
        timer = null;
      }
    }

    function startAuto() {
      stopAuto();
      if (paused || total <= 1) return;
      timer = setInterval(() => showSlide(active + 1), 6000);
    }

    root.querySelector('[data-hbs-prev]')?.addEventListener('click', () => {
      showSlide(active - 1);
      startAuto();
    });
    root.querySelector('[data-hbs-next]')?.addEventListener('click', () => {
      showSlide(active + 1);
      startAuto();
    });
    dots.forEach((d) => {
      d.addEventListener('click', () => {
        showSlide(Number(d.dataset.hbsDot));
        startAuto();
      });
    });
    if (pauseBtn) {
      pauseBtn.addEventListener('click', () => {
        paused = !paused;
        pauseBtn.textContent = paused ? '▶' : '❚❚';
        pauseBtn.setAttribute('aria-pressed', paused ? 'true' : 'false');
        pauseBtn.setAttribute('aria-label', paused ? 'Auto-Wiedergabe starten' : 'Auto-Wiedergabe pausieren');
        if (paused) stopAuto();
        else startAuto();
      });
    }

    root.addEventListener('mouseenter', stopAuto);
    root.addEventListener('mouseleave', startAuto);
    root.addEventListener('focusin', stopAuto);
    root.addEventListener('focusout', startAuto);

    root.addEventListener('pointerdown', (e) => {
      if (e.target.closest('button')) return;
      pointerStartX = e.clientX;
    });
    root.addEventListener('pointerup', (e) => {
      if (pointerStartX === null) return;
      const dx = e.clientX - pointerStartX;
      pointerStartX = null;
      if (Math.abs(dx) >= 40) {
        showSlide(dx < 0 ? active + 1 : active - 1);
        startAuto();
      }
    });

    startAuto();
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
            ${rest.length ? rest.map((p, idx) => `
              <a class="journal-side-item" href="/blog/${encodeURIComponent(p.slug)}">
                <div class="journal-side-copy">
                  <div class="blog-meta-line">
                    <span class="blog-cat-stamp">${esc(p.category)}</span>
                    <span>${Number(p.reading_time_min || 4)} Min.</span>
                  </div>
                  <h3>${esc(p.title)}</h3>
                  <p>${esc(p.excerpt)}</p>
                  <span class="journal-read-more journal-side-more">Artikel lesen</span>
                </div>
                <div class="journal-side-media">
                  <img src="${esc(coverFor(p, idx + 1))}" alt="${esc(p.title)}" width="400" height="300" loading="lazy" />
                </div>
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
    hydrateHeroSlider,
    hydrateHomeTeaser,
    initMobileMenu,
  };
})();
