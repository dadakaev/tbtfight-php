/* TBT Fight Club — Admin Design/Theme, Programs & Trainers Module */
/* Extracted from admin.html — shares global state with main admin script. */

    // ── Admin-Dock (Reihenfolge im Admin-Bottom-Dock) ──────────────────────
    // Das Erscheinungsbild der Seite ist fest auf „Noir Dunkel" gesetzt (lib/theme.php);
    // hier bleibt nur die Admin-Dock-Reihenfolge konfigurierbar.
    let themeLoadedOnce = false;
    let currentThemeDraft = {
      preset: 'mono-dark',
      mobileStyle: 'modern',
      adminDock: Array.isArray(window.__TBT_ADMIN_DOCK__) && window.__TBT_ADMIN_DOCK__.length
        ? [...window.__TBT_ADMIN_DOCK__]
        : ['members', 'checkin', 'payments', 'turnier'],
    };

    async function loadAdminTheme() {
      themeLoadedOnce = true;
      const r = await window.TBTAuth.apiFetch('/api/admin/theme');
      if (!r.ok) return;
      const d = await r.json().catch(() => null);
      if (d && d.theme && Array.isArray(d.theme.adminDock) && d.theme.adminDock.length) {
        currentThemeDraft.adminDock = [...d.theme.adminDock];
      }
      if (typeof renderDockConfigEditor === 'function') renderDockConfigEditor();
      if (typeof renderAdminDock === 'function') renderAdminDock();
    }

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
                  <label class="small muted" for="prog-title-ru-${idx}">Titel Russisch (optional)</label>
                  <input id="prog-title-ru-${idx}" type="text" maxlength="80" value="${esc(prog.title_ru || '')}" data-prog-field="title_ru" data-prog-idx="${idx}" placeholder="Leer = deutscher Titel" style="width:100%;margin-top:4px;padding:9px 10px;border-radius:8px;border:1px solid var(--border-strong);" />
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
              <div>
                <label class="small muted" for="prog-desc-ru-${idx}">Beschreibung Russisch (optional)</label>
                <textarea id="prog-desc-ru-${idx}" rows="2" maxlength="260" data-prog-field="description_ru" data-prog-idx="${idx}" placeholder="Leer = auf der russischen Seite erscheint der deutsche Text" style="width:100%;margin-top:4px;padding:9px 10px;border-radius:8px;border:1px solid var(--border-strong);font:inherit;resize:vertical;">${esc(prog.description_ru || '')}</textarea>
                <p class="small muted" style="margin:4px 0 0;">Ohne russische Angabe fällt die Anzeige auf den deutschen Text zurück.</p>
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


if (typeof loadAdminPrograms === 'function') { loadAdminPrograms(); }
