/* TBT Fight Club — Team & Trainer Admin Module (TEAM-001) */
/* Extracted from assets/admin-settings.js */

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
