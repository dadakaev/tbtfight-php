/* TBT Fight Club — Admin Design/Theme, Programs & Trainers Module */
/* Extracted from admin.html — shares global state with main admin script. */

    // ── Design & Theme Customizer ──────────────────────────────────────────
    let themeLoadedOnce = false;
    let themePresetsCache = [];
    let currentThemeDraft = {
      preset: 'vintage',
      mobileStyle: 'modern',
      adminDock: Array.isArray(window.__TBT_ADMIN_DOCK__) && window.__TBT_ADMIN_DOCK__.length
        ? [...window.__TBT_ADMIN_DOCK__]
        : ['members', 'checkin', 'payments', 'turnier'],
      bg: '#E8DEC8',
      surface: '#DFD3BC',
      surfaceAlt: '#F3ECE0',
      text: '#24201C',
      accent: '#A6261E',
      border: '#8C7A5B',
      chrome: '#1E1E1E',
      grayscalePhotos: false,
    };

    function hexToRgbJs(hex) {
      const h = String(hex || '').replace('#', '');
      if (h.length !== 6) return [36, 32, 28];
      return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
    }

    function relLumJs(hex) {
      const [r, g, b] = hexToRgbJs(hex).map((c) => {
        const s = c / 255;
        return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
      });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    }

    function contrastRatioJs(hexA, hexB) {
      const la = relLumJs(hexA);
      const lb = relLumJs(hexB);
      const hi = Math.max(la, lb);
      const lo = Math.min(la, lb);
      return (hi + 0.05) / (lo + 0.05);
    }

    function mixHexJs(hexA, hexB, t) {
      const [r1, g1, b1] = hexToRgbJs(hexA);
      const [r2, g2, b2] = hexToRgbJs(hexB);
      const toHex = (n) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0');
      return `#${toHex(r1 + (r2 - r1) * t)}${toHex(g1 + (g2 - g1) * t)}${toHex(b1 + (b2 - b1) * t)}`.toUpperCase();
    }

    function updateContrastIndicator(t) {
      const box = document.getElementById('theme-contrast-info');
      if (!box) return;
      const rBg = contrastRatioJs(t.text, t.bg);
      const rSurf = contrastRatioJs(t.text, t.surface);
      const minR = Math.min(rBg, rSurf);
      const ok = minR >= 4.5;
      box.innerHTML = ok
        ? `Kontrast: <strong>${minR.toFixed(1)}:1</strong> (gut lesbar)`
        : `<strong style="color:var(--accent-red);">Achtung: niedriger Kontrast (${minR.toFixed(1)}:1)</strong> – bitte Text- und Hintergrundfarbe stärker trennen.`;
    }

    function applyThemeLivePreview(t) {
      let styleEl = document.getElementById('tbt-custom-theme-preview');
      if (t.preset === 'vintage' && !t.grayscalePhotos) {
        const presetV = themePresetsCache.find((p) => p.id === 'vintage');
        const unchanged = presetV &&
          t.bg.toUpperCase() === presetV.bg.toUpperCase() &&
          t.surface.toUpperCase() === presetV.surface.toUpperCase() &&
          t.surfaceAlt.toUpperCase() === presetV.surfaceAlt.toUpperCase() &&
          t.text.toUpperCase() === presetV.text.toUpperCase() &&
          t.accent.toUpperCase() === presetV.accent.toUpperCase() &&
          t.border.toUpperCase() === presetV.border.toUpperCase() &&
          t.chrome.toUpperCase() === presetV.chrome.toUpperCase();
        if (unchanged) {
          if (styleEl) styleEl.remove();
          return;
        }
      }

      if (!styleEl) {
        styleEl = document.createElement('style');
        styleEl.id = 'tbt-custom-theme-preview';
        document.head.appendChild(styleEl);
      }

      const isDarkBg = relLumJs(t.bg) < 0.36;
      const isDarkAccent = relLumJs(t.accent) < 0.36;
      const isDarkChrome = relLumJs(t.chrome) < 0.36;
      const muted = mixHexJs(t.text, t.bg, 0.34);
      const accentHover = isDarkAccent ? mixHexJs(t.accent, '#FFFFFF', 0.14) : mixHexJs(t.accent, '#000000', 0.16);
      const accentText = isDarkAccent ? '#F8F8F6' : '#111111';
      const chromeText = isDarkChrome ? '#F2F2EE' : '#141413';
      const chromeMuted = isDarkChrome ? '#B8B8B2' : '#4A4A46';
      const surfaceEven = mixHexJs(t.surfaceAlt, t.surface, 0.45);
      const surfaceHover = mixHexJs(t.surfaceAlt, t.surface, 0.72);
      const borderStrong = isDarkBg ? mixHexJs(t.border, '#FFFFFF', 0.18) : mixHexJs(t.border, '#000000', 0.25);
      const goldSignal = (t.preset === 'mono-light' || t.preset === 'mono-dark')
        ? t.text
        : (isDarkBg ? '#D4B05A' : '#6B5118');
      const redTextSignal = isDarkBg
        ? (t.preset === 'mono-dark' ? '#FCA5A5' : (relLumJs(t.accent) < 0.28 ? mixHexJs(t.accent, '#FFFFFF', 0.52) : t.accent))
        : (relLumJs(t.accent) > 0.35 ? '#A6261E' : t.accent);
      const greenSignal = isDarkBg ? '#6EE7B7' : '#0F5C29';
      const blueSignal = isDarkBg ? '#93C5FD' : '#1D4ED8';
      const darkBtnBg = isDarkBg ? '#F4F4F5' : '#1E1E1E';
      const darkBtnText = isDarkBg ? '#111111' : '#FFFFFF';
      const darkBtnHover = isDarkBg ? '#FFFFFF' : '#2E2E2C';
      const badgeActiveBg = accentText;
      const badgeActiveColor = isDarkAccent ? t.accent : '#111111';

      styleEl.textContent = `
        :root {
          --bg-parchment: ${t.bg}; --bg-card: ${t.surface}; --bg-card-soft: ${t.surface};
          --accent-red: ${t.accent}; --accent-red-dark: ${accentHover};
          --bg-dark-steel: ${t.chrome}; --bg-footer: ${t.chrome};
          --text-primary: ${t.text}; --text-muted: ${muted}; --border-ink: ${t.border};
          --bg: ${t.bg}; --surface: ${t.surfaceAlt}; --surface-2: ${t.surface};
          --text: ${t.text}; --muted: ${muted}; --border: ${t.border}; --border-strong: ${borderStrong};
          --red: ${t.accent}; --red-hover: ${accentHover}; --red-text: ${redTextSignal};
          --accent-text: ${accentText};
          --gold: ${goldSignal}; --gold-light: ${goldSignal};
        }
        html, body { background-color: ${t.bg} !important; background-image: ${isDarkBg ? 'none' : 'radial-gradient(ellipse at 20% 0%, rgba(255,255,255,0.28), transparent 60%)'} !important; color: ${t.text} !important; }
        .site-header, .site-header--belt, .site-footer { background: ${t.chrome} !important; color: ${chromeText} !important; border-color: ${borderStrong} !important; }
        .site-header a:not(.btn):not(.header-belt-buckle), .site-footer a, .header-belt-buckle, .admin-nav-ticket, .login-back-ticket, .login-list-btn { background: ${t.chrome} !important; color: ${chromeText} !important; border-color: ${t.border} !important; }
        .main-nav a, .footer-copy { color: ${chromeMuted} !important; }
        .card, .admin-page .card { background: ${t.surface} !important; color: ${t.text} !important; border-color: ${borderStrong} !important; }
        .admin-page main::before { border-color: ${borderStrong} !important; outline-color: ${t.accent} !important; }
        .admin-page .page-title::before, .admin-page .page-title::after { color: ${t.accent} !important; }
        .admin-page .card-accent-red { border-top-color: ${t.accent} !important; }
        .admin-page .card-accent-gold { border-top-color: ${goldSignal} !important; }
        .btn-red, .admin-page .btn-red, .site-header a.btn-red { background: ${t.accent} !important; color: ${accentText} !important; border-color: ${accentHover} !important; }
        .btn-dark, .btn-gold, .admin-page .btn-gold { background: ${darkBtnBg} !important; color: ${darkBtnText} !important; border: 2px solid ${borderStrong} !important; }
        .btn-dark:hover, .btn-gold:hover, .admin-page .btn-gold:hover { background: ${darkBtnHover} !important; color: ${darkBtnText} !important; }
        .btn-ghost { background: ${t.surfaceAlt} !important; color: ${t.text} !important; border-color: ${borderStrong} !important; }
        .admin-page .admin-kpi-tile, .admin-page .members-view-toggle, .admin-page .members-filters-drawer, .admin-page .checklist-session-bar,
        .admin-page .blog-editor-toolbar button, .admin-page .att-pts-btn, .admin-page .att-score, .admin-page .theme-preset-card, .admin-page .theme-color-field,
        .admin-page .prog-admin-card,
        .admin-page input:not([type="checkbox"]):not([type="color"]), .admin-page select, .admin-page textarea {
          background: ${t.surfaceAlt} !important; color: ${t.text} !important; border-color: ${borderStrong} !important;
          color-scheme: ${isDarkBg ? 'dark' : 'light'};
        }
        .admin-page input::placeholder, .admin-page textarea::placeholder { color: ${muted} !important; opacity: 1 !important; }
        .admin-page .admin-tab-btn { background: ${t.surface} !important; color: ${t.text} !important; border-color: ${t.border} !important; }
        .admin-page .admin-tab-btn.is-active, .admin-page .members-view-btn.is-active, .admin-page .weekday-pill.is-active { background: ${t.accent} !important; color: ${accentText} !important; border-color: ${accentHover} !important; }
        .admin-page .weekday-pill:not(.is-active), .admin-page .cal-exc-btn, .admin-page .session-act-btn { background: ${t.surfaceAlt} !important; color: ${t.text} !important; border-color: ${borderStrong} !important; }
        .admin-page .session-row-card { background: ${t.surfaceAlt} !important; color: ${t.text} !important; border-color: ${t.border} !important; }
        .admin-page .session-row-card.is-selected { border-color: ${goldSignal} !important; }
        .admin-page .session-row-actions { border-top-color: ${t.border} !important; }
        .admin-page .session-act-btn.is-danger { color: ${redTextSignal} !important; border-color: ${redTextSignal} !important; }
        .admin-page .admin-tab-badge { background: ${darkBtnBg} !important; color: ${darkBtnText} !important; }
        .admin-page .admin-tab-btn.is-active .admin-tab-badge { background: ${badgeActiveBg} !important; color: ${badgeActiveColor} !important; }
        .admin-page .members-view-btn { color: ${t.text} !important; border-right-color: ${t.border} !important; }
        .admin-page .mcl-list, .admin-page .mcl-row, .admin-page .schedule-wrap.is-excel-mode, .admin-page .schedule-wrap.is-excel-mode .members-responsive-table td {
          background: ${t.surfaceAlt} !important; color: ${t.text} !important; border-color: ${t.border} !important;
        }
        .admin-page .mcl-row:nth-child(even), .admin-page .schedule-wrap.is-excel-mode .members-responsive-table tbody tr:nth-child(even) td { background: ${surfaceEven} !important; }
        .admin-page .mcl-row.is-expanded, .admin-page .mcl-details, .admin-page .schedule-wrap.is-excel-mode .members-responsive-table tbody tr:hover td { background: ${surfaceHover} !important; }
        .admin-page .schedule-wrap.is-excel-mode .members-responsive-table th, .admin-page .schedule-wrap.is-excel-mode .members-responsive-table tfoot td,
        .admin-page .schedule-wrap.is-excel-mode .members-responsive-table td.excel-rownum-cell { background: ${t.surface} !important; color: ${t.text} !important; border-color: ${borderStrong} !important; }
        .admin-page .mcl-check-btn { background: ${t.surfaceAlt} !important; border-color: ${borderStrong} !important; color: ${t.text} !important; }
        .admin-page .mcl-check-btn.is-checked, .admin-page .mcl-open-tag { background: ${t.accent} !important; color: ${accentText} !important; border-color: ${accentHover} !important; }
        .admin-page .pill { background: ${t.surfaceAlt} !important; border-color: ${borderStrong} !important; color: ${t.text} !important; }
        .admin-page .pill-red { color: ${redTextSignal} !important; border-color: ${redTextSignal} !important; }
        .admin-page .pill-gold { color: ${goldSignal} !important; border-color: ${goldSignal} !important; }
        .admin-page .pill-green { color: ${greenSignal} !important; border-color: ${greenSignal} !important; }
        .att-status-btn, .tourn-gear-btn, .tourn-pick-btn, .tourn-corner-box, .tourn-podium-card, .tourn-pin-btn {
          background: ${t.surfaceAlt} !important; color: ${t.text} !important; border-color: ${borderStrong} !important;
        }
        .att-status-btn.is-confirm, .tourn-gear-btn.is-ok { color: ${greenSignal} !important; border-color: ${greenSignal} !important; }
        .att-status-btn.is-confirm.is-active { background: ${greenSignal} !important; color: #111111 !important; border-color: ${greenSignal} !important; }
        .att-status-btn.is-reject, .tourn-gear-btn.is-warn { color: ${redTextSignal} !important; border-color: ${redTextSignal} !important; }
        .att-status-btn.is-reject.is-active { background: #B91C2B !important; color: #FFFFFF !important; border-color: #B91C2B !important; }
        .tourn-corner-box.is-red { border-left-color: ${redTextSignal} !important; }
        .tourn-corner-box.is-blue { border-left-color: ${blueSignal} !important; }
        .tourn-corner-tag.is-red { color: ${redTextSignal} !important; }
        .tourn-corner-tag.is-blue { color: ${blueSignal} !important; }
        .tourn-pick-btn.is-selected { border-color: ${redTextSignal} !important; color: ${redTextSignal} !important; }
        .tourn-pick-btn.is-selected-blue { border-color: ${blueSignal} !important; color: ${blueSignal} !important; }
        .tourn-pick-btn.is-selected-gold, .tourn-pin-btn.is-pinned { border-color: ${goldSignal} !important; color: ${goldSignal} !important; }
        .kab-dock, .kab-dock-sheet { background: ${t.surface} !important; color: ${t.text} !important; border-color: ${borderStrong} !important; }
        .kab-dock-item { color: ${muted} !important; }
        .kab-dock-item.is-active { background: ${surfaceHover} !important; color: ${t.text} !important; box-shadow: inset 0 -2px 0 ${goldSignal}; }
        .kab-dock-sheet-btn { color: ${t.text} !important; }
        .kab-dock-sheet-btn:hover, .kab-dock-sheet-btn.is-active { background: ${surfaceHover} !important; }
        .kab-dock-sheet-sep { background: ${borderStrong} !important; }
        .flat-list-row.att-row-pending { border-left-color: ${redTextSignal} !important; background: ${surfaceHover} !important; }
        .inline-status { background: ${t.surfaceAlt} !important; color: ${t.text} !important; border-color: ${borderStrong} !important; }
        .inline-status.is-error { color: ${redTextSignal} !important; border-color: ${redTextSignal} !important; }
        .inline-status.is-ok { color: ${greenSignal} !important; border-color: ${greenSignal} !important; }
        ${t.preset === 'mono-dark' ? '.btn-red, .admin-page .btn-red, .site-header a.btn-red { background: #B91C2B !important; color: #FFFFFF !important; border-color: #841D17 !important; }' : ''}
      `;
    }

    function syncThemeFormInputs(applyPreview = true) {
      const fields = ['bg', 'surface', 'surfaceAlt', 'text', 'accent', 'border', 'chrome'];
      fields.forEach((f) => {
        const inp = document.getElementById(`theme-${f}`);
        const hexEl = document.getElementById(`theme-hex-${f}`);
        if (inp) inp.value = currentThemeDraft[f];
        if (hexEl) hexEl.textContent = String(currentThemeDraft[f]).toUpperCase();
      });
      const gsEl = document.getElementById('theme-grayscale');
      if (gsEl) gsEl.checked = Boolean(currentThemeDraft.grayscalePhotos);
      document.querySelectorAll('.theme-preset-card').forEach((card) => {
        card.classList.toggle('is-selected', card.dataset.presetId === currentThemeDraft.preset);
      });
      updateContrastIndicator(currentThemeDraft);
      if (applyPreview) applyThemeLivePreview(currentThemeDraft);
    }

    function renderThemePresets() {
      const grid = document.getElementById('theme-preset-grid');
      if (!grid || !themePresetsCache.length) return;
      grid.innerHTML = themePresetsCache.map((p) => `
        <button type="button" class="theme-preset-card ${currentThemeDraft.preset === p.id ? 'is-selected' : ''}" data-preset-id="${esc(p.id)}">
          <div class="theme-swatch-row" aria-hidden="true">
            <span class="theme-swatch" style="background:${esc(p.bg)};"></span>
            <span class="theme-swatch" style="background:${esc(p.surface)};"></span>
            <span class="theme-swatch" style="background:${esc(p.text)};"></span>
            <span class="theme-swatch" style="background:${esc(p.accent)};"></span>
          </div>
          <strong>${esc(p.label)}</strong>
          <span class="small muted">${esc(p.desc)}</span>
        </button>
      `).join('');
      grid.querySelectorAll('[data-preset-id]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const p = themePresetsCache.find((x) => x.id === btn.dataset.presetId);
          if (!p) return;
          currentThemeDraft = {
            preset: p.id,
            mobileStyle: currentThemeDraft.mobileStyle || 'modern',
            adminDock: Array.isArray(currentThemeDraft.adminDock) ? [...currentThemeDraft.adminDock] : ['members', 'checkin', 'payments', 'turnier'],
            bg: p.bg,
            surface: p.surface,
            surfaceAlt: p.surfaceAlt,
            text: p.text,
            accent: p.accent,
            border: p.border,
            chrome: p.chrome,
            grayscalePhotos: Boolean(p.grayscalePhotos),
          };
          syncThemeFormInputs();
        });
      });
    }

    function showThemeStatus(msg, type = 'ok') {
      const el = document.getElementById('theme-status');
      if (!el) return;
      el.textContent = msg;
      el.className = `inline-status ${type === 'error' ? 'is-error' : 'is-ok'}`;
      el.style.display = 'block';
      if (type === 'ok') setTimeout(() => { el.style.display = 'none'; }, 4000);
    }

    async function loadAdminTheme() {
      themeLoadedOnce = true;
      const r = await window.TBTAuth.apiFetch('/api/admin/theme');
      if (!r.ok) return;
      const d = await r.json().catch(() => null);
      if (!d) return;
      themePresetsCache = Array.isArray(d.presets) ? d.presets : [];
      if (d.theme) {
        currentThemeDraft = {
          preset: d.theme.preset || 'vintage',
          mobileStyle: 'modern',
          adminDock: Array.isArray(d.theme.adminDock) && d.theme.adminDock.length
            ? [...d.theme.adminDock]
            : ['members', 'checkin', 'payments', 'turnier'],
          bg: d.theme.bg || '#E8DEC8',
          surface: d.theme.surface || '#DFD3BC',
          surfaceAlt: d.theme.surfaceAlt || '#F3ECE0',
          text: d.theme.text || '#24201C',
          accent: d.theme.accent || '#A6261E',
          border: d.theme.border || '#8C7A5B',
          chrome: d.theme.chrome || '#1E1E1E',
          grayscalePhotos: Boolean(d.theme.grayscalePhotos),
        };
      }
      renderThemePresets();
      syncThemeFormInputs(false);
      if (typeof renderDockConfigEditor === 'function') renderDockConfigEditor();
      if (typeof renderAdminDock === 'function') renderAdminDock();
    }

    ['bg', 'surface', 'surfaceAlt', 'text', 'accent', 'border', 'chrome'].forEach((field) => {
      const inp = document.getElementById(`theme-${field}`);
      if (!inp) return;
      inp.addEventListener('input', () => {
        currentThemeDraft[field] = inp.value.toUpperCase();
        currentThemeDraft.preset = 'custom';
        syncThemeFormInputs();
      });
    });
    document.getElementById('theme-grayscale').addEventListener('change', (e) => {
      currentThemeDraft.grayscalePhotos = Boolean(e.target.checked);
      if (currentThemeDraft.preset === 'vintage' && currentThemeDraft.grayscalePhotos) {
        currentThemeDraft.preset = 'custom';
      }
      syncThemeFormInputs();
    });

    async function persistThemeDraft(btn, label) {
      btn.disabled = true;
      btn.textContent = 'Speichere...';
      const r = await window.TBTAuth.apiFetch('/api/admin/theme', {
        method: 'POST',
        body: JSON.stringify(currentThemeDraft),
      });
      const d = await r.json().catch(() => ({}));
      btn.disabled = false;
      btn.textContent = label;
      if (!r.ok) {
        showThemeStatus(d.error || 'Design konnte nicht gespeichert werden.', 'error');
        return;
      }
      if (d.theme) {
        currentThemeDraft = { ...currentThemeDraft, ...d.theme };
      }
      syncThemeFormInputs();
      showThemeStatus('Design gespeichert und auf allen Seiten aktiv.');
    }

    document.getElementById('theme-save-btn').addEventListener('click', () => {
      persistThemeDraft(document.getElementById('theme-save-btn'), 'Design speichern');
    });

    document.getElementById('theme-reset-btn').addEventListener('click', () => {
      const p = themePresetsCache.find((x) => x.id === 'vintage') || {
        id: 'vintage', bg: '#E8DEC8', surface: '#DFD3BC', surfaceAlt: '#F3ECE0',
        text: '#24201C', accent: '#A6261E', border: '#8C7A5B', chrome: '#1E1E1E', grayscalePhotos: false,
      };
      currentThemeDraft = {
        preset: p.id, mobileStyle: currentThemeDraft.mobileStyle || 'modern',
        adminDock: Array.isArray(currentThemeDraft.adminDock) ? [...currentThemeDraft.adminDock] : ['members', 'checkin', 'payments', 'turnier'],
        bg: p.bg, surface: p.surface, surfaceAlt: p.surfaceAlt,
        text: p.text, accent: p.accent, border: p.border, chrome: p.chrome, grayscalePhotos: false,
      };
      syncThemeFormInputs();
      if (typeof renderDockConfigEditor === 'function') renderDockConfigEditor();
      if (typeof renderAdminDock === 'function') renderAdminDock();
      persistThemeDraft(document.getElementById('theme-reset-btn'), 'Auf Vintage Hell zurücksetzen');
    });

    // ── Unsere Programme Admin Editor + Foto-Upload ──────────────────────────
    let adminProgramsList = [];
    let defaultProgramsCache = [];

    function showProgramsStatus(msg, type = 'ok') {
      const el = document.getElementById('programs-status');
      if (!el) return;
      el.textContent = msg;
      el.className = `inline-status ${type === 'error' ? 'is-error' : 'is-ok'}`;
      el.style.display = 'block';
      if (type === 'ok') setTimeout(() => { el.style.display = 'none'; }, 4000);
    }

    function fileToOptimizedUploadPayload(file) {
      return new Promise((resolve, reject) => {
        if (!file || !/^image\/(jpeg|png|webp)$/i.test(file.type)) {
          reject(new Error('Bitte nur JPG, PNG oder WebP auswählen.'));
          return;
        }
        const reader = new FileReader();
        reader.onerror = () => reject(new Error('Datei konnte nicht gelesen werden.'));
        reader.onload = () => {
          const img = new Image();
          img.onerror = () => reject(new Error('Bild konnte nicht geladen werden.'));
          img.onload = () => {
            const maxW = 1400;
            const scale = img.naturalWidth > maxW ? (maxW / img.naturalWidth) : 1;
            const w = Math.max(1, Math.round(img.naturalWidth * scale));
            const h = Math.max(1, Math.round(img.naturalHeight * scale));
            const canvas = document.createElement('canvas');
            canvas.width = w;
            canvas.height = h;
            const ctx = canvas.getContext('2d');
            if (!ctx) {
              reject(new Error('Canvas nicht verfügbar.'));
              return;
            }
            ctx.drawImage(img, 0, 0, w, h);
            const isPng = file.type.toLowerCase() === 'image/png';
            const outMime = isPng ? 'image/png' : 'image/jpeg';
            const dataUrl = isPng ? canvas.toDataURL('image/png') : canvas.toDataURL('image/jpeg', 0.86);
            resolve({
              filename: file.name || (isPng ? 'program.png' : 'program.jpg'),
              mimeType: outMime,
              dataBase64: dataUrl,
            });
          };
          img.src = String(reader.result || '');
        };
        reader.readAsDataURL(file);
      });
    }

    function renderProgramsAdminList() {
      const wrap = document.getElementById('programs-admin-list');
      if (!wrap) return;
      if (!adminProgramsList.length) {
        wrap.innerHTML = '<p class="small muted">Keine Programme vorhanden.</p>';
        return;
      }

      wrap.innerHTML = adminProgramsList.map((prog, idx) => {
        const previewSrc = prog.image_url
          ? (prog.image_url.startsWith('http') || prog.image_url.startsWith('/') ? prog.image_url : '/' + prog.image_url)
          : '/assets/images/hero-gym.jpg';
        return `
          <div class="prog-admin-card" data-prog-idx="${idx}">
            <div class="prog-admin-photo-col">
              <div class="prog-admin-thumb">
                <img src="${esc(previewSrc)}" alt="${esc(prog.title || 'Programm')}" loading="lazy" />
              </div>
              <div class="prog-admin-photo-actions">
                <input type="file" accept="image/jpeg,image/png,image/webp" class="prog-file-input" data-prog-file="${idx}" hidden />
                <button type="button" class="btn btn-ghost btn-sm" data-prog-upload-btn="${idx}">Foto hochladen</button>
                <select class="prog-preset-select" data-prog-preset="${idx}" aria-label="Standard-Foto wählen">
                  <option value="">Standard-Foto wählen...</option>
                  <option value="assets/images/program-kids.jpg">Kindertraining (Standard)</option>
                  <option value="assets/images/program-adults.jpg">Jugend &amp; Erwachsene (Standard)</option>
                  <option value="assets/images/hero-gym.jpg">Trainingshalle (Standard)</option>
                </select>
                <input type="text" value="${esc(prog.image_url || '')}" data-prog-field="image_url" data-prog-idx="${idx}" placeholder="/assets/images/... oder URL" aria-label="Bild-URL für ${esc(prog.title || 'Programm')}" />
              </div>
            </div>
            <div class="prog-admin-fields">
              <div class="prog-admin-card-head">
                <strong>Karte ${idx + 1}</strong>
                <div class="prog-admin-move-btns">
                  <button type="button" class="btn btn-ghost btn-sm" data-prog-move="${idx}" data-dir="-1" ${idx === 0 ? 'disabled' : ''} aria-label="Nach oben">↑</button>
                  <button type="button" class="btn btn-ghost btn-sm" data-prog-move="${idx}" data-dir="1" ${idx === adminProgramsList.length - 1 ? 'disabled' : ''} aria-label="Nach unten">↓</button>
                  <button type="button" class="btn btn-ghost btn-sm" data-prog-del="${idx}" ${adminProgramsList.length <= 1 ? 'disabled' : ''}>Entfernen</button>
                </div>
              </div>
              <div class="prog-admin-row">
                <div>
                  <label class="small muted" for="prog-title-${idx}">Titel *</label>
                  <input id="prog-title-${idx}" type="text" maxlength="80" value="${esc(prog.title || '')}" data-prog-field="title" data-prog-idx="${idx}" style="width:100%;margin-top:4px;padding:9px 10px;border-radius:8px;border:1px solid var(--border-strong);" />
                </div>
                <div>
                  <label class="small muted" for="prog-sched-${idx}">Trainingszeit</label>
                  <input id="prog-sched-${idx}" type="text" maxlength="80" value="${esc(prog.schedule || '')}" data-prog-field="schedule" data-prog-idx="${idx}" style="width:100%;margin-top:4px;padding:9px 10px;border-radius:8px;border:1px solid var(--border-strong);" />
                </div>
                <div>
                  <label class="small muted" for="prog-price-${idx}">Preis</label>
                  <input id="prog-price-${idx}" type="text" maxlength="40" value="${esc(prog.price || '')}" data-prog-field="price" data-prog-idx="${idx}" style="width:100%;margin-top:4px;padding:9px 10px;border-radius:8px;border:1px solid var(--border-strong);" />
                </div>
              </div>
              <div>
                <label class="small muted" for="prog-desc-${idx}">Beschreibung</label>
                <textarea id="prog-desc-${idx}" rows="2" maxlength="260" data-prog-field="description" data-prog-idx="${idx}" style="width:100%;margin-top:4px;padding:9px 10px;border-radius:8px;border:1px solid var(--border-strong);font:inherit;resize:vertical;">${esc(prog.description || '')}</textarea>
              </div>
            </div>
          </div>
        `;
      }).join('');

      wrap.querySelectorAll('[data-prog-field]').forEach((inp) => {
        inp.addEventListener('input', () => {
          const i = Number(inp.dataset.progIdx);
          const field = inp.dataset.progField;
          if (!adminProgramsList[i]) return;
          adminProgramsList[i][field] = inp.value;
          if (field === 'image_url') {
            const card = inp.closest('.prog-admin-card');
            const img = card ? card.querySelector('.prog-admin-thumb img') : null;
            const raw = inp.value.trim();
            if (img && raw) {
              img.src = (raw.startsWith('http') || raw.startsWith('/')) ? raw : '/' + raw;
            }
          }
        });
      });

      wrap.querySelectorAll('[data-prog-preset]').forEach((sel) => {
        sel.addEventListener('change', () => {
          const i = Number(sel.dataset.progPreset);
          if (!sel.value || !adminProgramsList[i]) return;
          adminProgramsList[i].image_url = sel.value;
          renderProgramsAdminList();
        });
      });

      wrap.querySelectorAll('[data-prog-upload-btn]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const i = Number(btn.dataset.progUploadBtn);
          const input = wrap.querySelector(`[data-prog-file="${i}"]`);
          if (input) input.click();
        });
      });

      wrap.querySelectorAll('[data-prog-file]').forEach((input) => {
        input.addEventListener('change', async () => {
          const i = Number(input.dataset.progFile);
          const file = input.files && input.files[0];
          if (!file || !adminProgramsList[i]) return;
          const btn = wrap.querySelector(`[data-prog-upload-btn="${i}"]`);
          if (btn) {
            btn.disabled = true;
            btn.textContent = 'Lädt hoch...';
          }
          try {
            const payload = await fileToOptimizedUploadPayload(file);
            payload.folder = 'programs';
            const r = await window.TBTAuth.apiFetch('/api/admin/upload', {
              method: 'POST',
              body: JSON.stringify(payload),
            });
            const d = await r.json().catch(() => ({}));
            if (!r.ok || !d.url) {
              throw new Error(d.error || 'Foto-Upload fehlgeschlagen.');
            }
            adminProgramsList[i].image_url = d.url;
            renderProgramsAdminList();
            showProgramsStatus('Foto hochgeladen. Bitte noch „Programme speichern“ klicken.');
          } catch (err) {
            showProgramsStatus(err.message || 'Foto-Upload fehlgeschlagen.', 'error');
            if (btn) {
              btn.disabled = false;
              btn.textContent = 'Foto hochladen';
            }
          } finally {
            input.value = '';
          }
        });
      });

      wrap.querySelectorAll('[data-prog-move]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const i = Number(btn.dataset.progMove);
          const dir = Number(btn.dataset.dir);
          const target = i + dir;
          if (target < 0 || target >= adminProgramsList.length) return;
          const tmp = adminProgramsList[i];
          adminProgramsList[i] = adminProgramsList[target];
          adminProgramsList[target] = tmp;
          renderProgramsAdminList();
        });
      });

      wrap.querySelectorAll('[data-prog-del]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const i = Number(btn.dataset.progDel);
          if (adminProgramsList.length <= 1) return;
          adminProgramsList.splice(i, 1);
          renderProgramsAdminList();
        });
      });
    }

    async function loadAdminPrograms() {
      const r = await window.TBTAuth.apiFetch('/api/admin/programs');
      if (!r.ok) return;
      const d = await r.json().catch(() => null);
      if (!d) return;
      adminProgramsList = Array.isArray(d.programs) ? d.programs.map((x) => ({ ...x })) : [];
      defaultProgramsCache = Array.isArray(d.defaults) ? d.defaults.map((x) => ({ ...x })) : [];
      renderProgramsAdminList();
    }

    document.getElementById('prog-add-btn').addEventListener('click', () => {
      if (adminProgramsList.length >= 8) {
        showProgramsStatus('Maximal 8 Programme möglich.', 'error');
        return;
      }
      adminProgramsList.push({
        id: 'prog-' + Date.now(),
        title: 'Neues Programm',
        description: 'Trainingsgruppe im TBT Fight Club Wien.',
        schedule: 'Mo–Fr · nach Plan',
        price: '60 € / Mon.',
        image_url: 'assets/images/hero-gym.jpg',
      });
      renderProgramsAdminList();
    });

    async function persistProgramsList(list, btn, resetLabel) {
      const clean = list.filter((p) => String(p.title || '').trim() !== '');
      if (!clean.length) {
        showProgramsStatus('Bitte mindestens einen Programmtitel eingeben.', 'error');
        return;
      }
      btn.disabled = true;
      btn.textContent = 'Speichere...';
      const r = await window.TBTAuth.apiFetch('/api/admin/programs', {
        method: 'POST',
        body: JSON.stringify({ programs: clean }),
      });
      const d = await r.json().catch(() => ({}));
      btn.disabled = false;
      btn.textContent = resetLabel;
      if (!r.ok) {
        showProgramsStatus(d.error || 'Programme konnten nicht gespeichert werden.', 'error');
        return;
      }
      if (Array.isArray(d.programs)) {
        adminProgramsList = d.programs.map((x) => ({ ...x }));
        renderProgramsAdminList();
      }
      showProgramsStatus('Programme gespeichert und auf der Startseite aktiv.');
    }

    document.getElementById('programs-save-btn').addEventListener('click', () => {
      persistProgramsList(adminProgramsList, document.getElementById('programs-save-btn'), 'Programme speichern');
    });

    document.getElementById('programs-reset-btn').addEventListener('click', () => {
      if (!defaultProgramsCache.length) return;
      adminProgramsList = defaultProgramsCache.map((x) => ({ ...x }));
      renderProgramsAdminList();
      persistProgramsList(adminProgramsList, document.getElementById('programs-reset-btn'), 'Auf Standard zurücksetzen');
    });

    // ── Gründer & Trainerteam Admin Editor + Foto-Upload ─────────────────────
    let adminTrainersList = [];
    let defaultTrainersCache = [];

    function showTrainersStatus(msg, type = 'ok') {
      const el = document.getElementById('trainers-status');
      if (!el) return;
      el.textContent = msg;
      el.className = `inline-status ${type === 'error' ? 'is-error' : 'is-ok'}`;
      el.style.display = 'block';
      if (type === 'ok') setTimeout(() => { el.style.display = 'none'; }, 4000);
    }

    function getTrainerInitials(name) {
      const parts = String(name || '').trim().split(/\s+/);
      let s = '';
      for (const p of parts) {
        if (p) s += p[0];
        if (s.length >= 2) break;
      }
      return (s || 'TB').toUpperCase();
    }

    function renderTrainersAdminList() {
      const wrap = document.getElementById('trainers-admin-list');
      if (!wrap) return;
      if (!adminTrainersList.length) {
        wrap.innerHTML = '<p class="small muted">Keine Trainer vorhanden.</p>';
        return;
      }

      wrap.innerHTML = adminTrainersList.map((tr, idx) => {
        const rawPhoto = String(tr.photo_url || '').trim();
        const previewSrc = rawPhoto
          ? (rawPhoto.startsWith('http') || rawPhoto.startsWith('/') ? rawPhoto : '/' + rawPhoto)
          : '';
        const achText = Array.isArray(tr.achievements) ? tr.achievements.join('\n') : String(tr.achievements || '');
        const thumbHtml = previewSrc
          ? `<img src="${esc(previewSrc)}" alt="${esc(tr.name || 'Trainer')}" loading="lazy" />`
          : `<div style="width:100%;height:100%;display:flex;align-items:center;justify-content:center;color:#E8DEC8;font-family:Oswald,sans-serif;font-size:2rem;font-weight:700;">${esc(getTrainerInitials(tr.name))}</div>`;

        return `
          <div class="prog-admin-card" data-trainer-idx="${idx}">
            <div class="prog-admin-photo-col">
              <div class="prog-admin-thumb" style="aspect-ratio:4/5;">
                ${thumbHtml}
              </div>
              <div class="prog-admin-photo-actions">
                <input type="file" accept="image/jpeg,image/png,image/webp" class="trainer-file-input" data-trainer-file="${idx}" hidden />
                <button type="button" class="btn btn-ghost btn-sm" data-trainer-upload-btn="${idx}">Foto hochladen</button>
                ${previewSrc ? `<button type="button" class="btn btn-ghost btn-sm" data-trainer-clear-photo="${idx}">Badge statt Foto</button>` : ''}
                <input type="text" value="${esc(rawPhoto)}" data-trainer-field="photo_url" data-trainer-idx="${idx}" placeholder="Foto-URL (leer = Badge)" aria-label="Foto-URL für ${esc(tr.name || 'Trainer')}" />
              </div>
            </div>
            <div class="prog-admin-fields">
              <div class="prog-admin-card-head">
                <strong>${idx === 0 ? 'Hauptbereich (Gründer / Cheftrainer)' : `Trainer ${idx + 1}`}</strong>
                <div class="prog-admin-move-btns">
                  <button type="button" class="btn btn-ghost btn-sm" data-trainer-move="${idx}" data-dir="-1" ${idx === 0 ? 'disabled' : ''} aria-label="Nach oben">↑</button>
                  <button type="button" class="btn btn-ghost btn-sm" data-trainer-move="${idx}" data-dir="1" ${idx === adminTrainersList.length - 1 ? 'disabled' : ''} aria-label="Nach unten">↓</button>
                  <button type="button" class="btn btn-ghost btn-sm" data-trainer-del="${idx}" ${adminTrainersList.length <= 1 ? 'disabled' : ''}>Entfernen</button>
                </div>
              </div>
              <div class="trainer-admin-row">
                <div>
                  <label class="small muted" for="trainer-name-${idx}">Name *</label>
                  <input id="trainer-name-${idx}" type="text" maxlength="80" value="${esc(tr.name || '')}" data-trainer-field="name" data-trainer-idx="${idx}" style="width:100%;margin-top:4px;padding:9px 10px;border-radius:8px;border:1px solid var(--border-strong);" />
                </div>
                <div>
                  <label class="small muted" for="trainer-role-${idx}">Rolle / Titel</label>
                  <input id="trainer-role-${idx}" type="text" maxlength="80" value="${esc(tr.role || '')}" data-trainer-field="role" data-trainer-idx="${idx}" placeholder="z. B. Trainer · Ringen &amp; BJJ" style="width:100%;margin-top:4px;padding:9px 10px;border-radius:8px;border:1px solid var(--border-strong);" />
                </div>
              </div>
              <div>
                <label class="small muted" for="trainer-bio-${idx}">Kurzbeschreibung</label>
                <textarea id="trainer-bio-${idx}" rows="2" maxlength="420" data-trainer-field="bio" data-trainer-idx="${idx}" style="width:100%;margin-top:4px;padding:9px 10px;border-radius:8px;border:1px solid var(--border-strong);font:inherit;resize:vertical;">${esc(tr.bio || '')}</textarea>
              </div>
              <div>
                <label class="small muted" for="trainer-ach-${idx}">Errungenschaften &amp; Erfolge (eine Zeile pro Punkt)</label>
                <textarea id="trainer-ach-${idx}" rows="3" data-trainer-field="achievements" data-trainer-idx="${idx}" placeholder="Österreichischer Staatsmeister&#10;10+ Jahre Trainererfahrung&#10;Mehrfacher Turniersieger" style="width:100%;margin-top:4px;padding:9px 10px;border-radius:8px;border:1px solid var(--border-strong);font:inherit;resize:vertical;">${esc(achText)}</textarea>
              </div>
              <div class="trainer-admin-row trainer-admin-contact">
                <div>
                  <label class="small muted" for="trainer-phone-${idx}">Telefon (optional)</label>
                  <input id="trainer-phone-${idx}" type="text" maxlength="30" value="${esc(tr.phone || '')}" data-trainer-field="phone" data-trainer-idx="${idx}" placeholder="+43 676 ..." style="width:100%;margin-top:4px;padding:9px 10px;border-radius:8px;border:1px solid var(--border-strong);" />
                </div>
                <div>
                  <label class="small muted" for="trainer-ig-${idx}">Instagram (ohne @)</label>
                  <input id="trainer-ig-${idx}" type="text" maxlength="60" value="${esc(tr.instagram || '')}" data-trainer-field="instagram" data-trainer-idx="${idx}" placeholder="tbt_fight_club" style="width:100%;margin-top:4px;padding:9px 10px;border-radius:8px;border:1px solid var(--border-strong);" />
                </div>
                <div>
                  <label class="small muted" for="trainer-tt-${idx}">TikTok (ohne @)</label>
                  <input id="trainer-tt-${idx}" type="text" maxlength="60" value="${esc(tr.tiktok || '')}" data-trainer-field="tiktok" data-trainer-idx="${idx}" placeholder="tbt.fight.club" style="width:100%;margin-top:4px;padding:9px 10px;border-radius:8px;border:1px solid var(--border-strong);" />
                </div>
              </div>
            </div>
          </div>
        `;
      }).join('');

      wrap.querySelectorAll('[data-trainer-field]').forEach((inp) => {
        inp.addEventListener('input', () => {
          const i = Number(inp.dataset.trainerIdx);
          const field = inp.dataset.trainerField;
          if (!adminTrainersList[i]) return;
          if (field === 'achievements') {
            adminTrainersList[i].achievements = inp.value.split(/\r?\n/).map((s) => s.trim()).filter(Boolean).slice(0, 8);
          } else {
            adminTrainersList[i][field] = inp.value;
          }
          if (field === 'photo_url') {
            const card = inp.closest('.prog-admin-card');
            const img = card ? card.querySelector('.prog-admin-thumb img') : null;
            const raw = inp.value.trim();
            if (img && raw) {
              img.src = (raw.startsWith('http') || raw.startsWith('/')) ? raw : '/' + raw;
            }
          }
        });
      });

      wrap.querySelectorAll('[data-trainer-upload-btn]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const i = Number(btn.dataset.trainerUploadBtn);
          const input = wrap.querySelector(`[data-trainer-file="${i}"]`);
          if (input) input.click();
        });
      });

      wrap.querySelectorAll('[data-trainer-clear-photo]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const i = Number(btn.dataset.trainerClearPhoto);
          if (!adminTrainersList[i]) return;
          adminTrainersList[i].photo_url = '';
          renderTrainersAdminList();
        });
      });

      wrap.querySelectorAll('[data-trainer-file]').forEach((input) => {
        input.addEventListener('change', async () => {
          const i = Number(input.dataset.trainerFile);
          const file = input.files && input.files[0];
          if (!file || !adminTrainersList[i]) return;
          const btn = wrap.querySelector(`[data-trainer-upload-btn="${i}"]`);
          if (btn) {
            btn.disabled = true;
            btn.textContent = 'Lädt hoch...';
          }
          try {
            const payload = await fileToOptimizedUploadPayload(file);
            payload.folder = 'trainers';
            const r = await window.TBTAuth.apiFetch('/api/admin/upload', {
              method: 'POST',
              body: JSON.stringify(payload),
            });
            const d = await r.json().catch(() => ({}));
            if (!r.ok || !d.url) {
              throw new Error(d.error || 'Foto-Upload fehlgeschlagen.');
            }
            adminTrainersList[i].photo_url = d.url;
            renderTrainersAdminList();
            showTrainersStatus('Foto hochgeladen. Bitte noch „Trainer speichern“ klicken.');
          } catch (err) {
            showTrainersStatus(err.message || 'Foto-Upload fehlgeschlagen.', 'error');
            if (btn) {
              btn.disabled = false;
              btn.textContent = 'Foto hochladen';
            }
          } finally {
            input.value = '';
          }
        });
      });

      wrap.querySelectorAll('[data-trainer-move]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const i = Number(btn.dataset.trainerMove);
          const dir = Number(btn.dataset.dir);
          const target = i + dir;
          if (target < 0 || target >= adminTrainersList.length) return;
          const tmp = adminTrainersList[i];
          adminTrainersList[i] = adminTrainersList[target];
          adminTrainersList[target] = tmp;
          renderTrainersAdminList();
        });
      });

      wrap.querySelectorAll('[data-trainer-del]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const i = Number(btn.dataset.trainerDel);
          if (adminTrainersList.length <= 1) return;
          adminTrainersList.splice(i, 1);
          renderTrainersAdminList();
        });
      });
    }

    async function loadAdminTrainers() {
      const r = await window.TBTAuth.apiFetch('/api/admin/trainers');
      if (!r.ok) return;
      const d = await r.json().catch(() => null);
      if (!d) return;
      adminTrainersList = Array.isArray(d.trainers) ? d.trainers.map((x) => ({
        ...x,
        achievements: Array.isArray(x.achievements) ? [...x.achievements] : [],
      })) : [];
      defaultTrainersCache = Array.isArray(d.defaults) ? d.defaults.map((x) => ({
        ...x,
        achievements: Array.isArray(x.achievements) ? [...x.achievements] : [],
      })) : [];
      renderTrainersAdminList();
    }

    document.getElementById('trainer-add-btn').addEventListener('click', () => {
      if (adminTrainersList.length >= 12) {
        showTrainersStatus('Maximal 12 Trainer-Profile möglich.', 'error');
        return;
      }
      adminTrainersList.push({
        id: 'trainer-' + Date.now(),
        name: 'Neuer Trainer',
        role: 'Trainer · Kampfsport',
        bio: 'Unterstützt das Team auf der Matte bei Technik, Sparring und Wettkampfvorbereitung.',
        achievements: [],
        photo_url: '',
        phone: '',
        instagram: '',
        tiktok: '',
      });
      renderTrainersAdminList();
    });

    async function persistTrainersList(list, btn, resetLabel) {
      const clean = list.filter((t) => String(t.name || '').trim() !== '');
      if (!clean.length) {
        showTrainersStatus('Bitte mindestens einen Trainer-Namen eingeben.', 'error');
        return;
      }
      btn.disabled = true;
      btn.textContent = 'Speichere...';
      const r = await window.TBTAuth.apiFetch('/api/admin/trainers', {
        method: 'POST',
        body: JSON.stringify({ trainers: clean }),
      });
      const d = await r.json().catch(() => ({}));
      btn.disabled = false;
      btn.textContent = resetLabel;
      if (!r.ok) {
        showTrainersStatus(d.error || 'Trainer konnten nicht gespeichert werden.', 'error');
        return;
      }
      if (Array.isArray(d.trainers)) {
        adminTrainersList = d.trainers.map((x) => ({
          ...x,
          achievements: Array.isArray(x.achievements) ? [...x.achievements] : [],
        }));
        renderTrainersAdminList();
      }
      showTrainersStatus('Trainerteam gespeichert und auf der Startseite aktiv.');
    }

    document.getElementById('trainers-save-btn').addEventListener('click', () => {
      persistTrainersList(adminTrainersList, document.getElementById('trainers-save-btn'), 'Trainer speichern');
    });

    document.getElementById('trainers-reset-btn').addEventListener('click', () => {
      if (!defaultTrainersCache.length) return;
      adminTrainersList = defaultTrainersCache.map((x) => ({
        ...x,
        achievements: Array.isArray(x.achievements) ? [...x.achievements] : [],
      }));
      renderTrainersAdminList();
      persistTrainersList(adminTrainersList, document.getElementById('trainers-reset-btn'), 'Auf Standard zurücksetzen');
    });


if (typeof loadAdminPrograms === 'function') { loadAdminPrograms(); }
if (typeof loadAdminTrainers === 'function') { loadAdminTrainers(); }
