/* TBT Fight Club — Admin Blog & Philosophie Editor Module */
/* Extracted from admin.html — shares global state with main admin script. */

    // ── Blog & Philosophie Admin Editor ─────────────────────────────────────
    let adminBlogPosts = [];
    let slugTouchedManually = false;
    let pendingDeleteId = null;

    function slugifyClient(str) {
      return String(str || '')
        .toLowerCase()
        .replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 80);
    }

    function showBlogStatus(msg, type = 'ok') {
      const box = document.getElementById('blog-form-status');
      box.textContent = msg;
      box.className = `inline-status ${type === 'error' ? 'is-error' : 'is-ok'}`;
      box.style.display = 'block';
      if (type === 'ok') setTimeout(() => { box.style.display = 'none'; }, 4000);
    }

    function syncBlogCoverPreview(rawUrl) {
      const box = document.getElementById('blog-cover-preview');
      const img = document.getElementById('blog-cover-preview-img');
      if (!box || !img) return;
      const clean = String(rawUrl || '').trim();
      if (!clean) {
        box.style.display = 'none';
        img.src = '';
        return;
      }
      img.src = (clean.startsWith('http') || clean.startsWith('/')) ? clean : '/' + clean;
      box.style.display = 'block';
    }

    function resetBlogEditor() {
      document.getElementById('blog-edit-id').value = '';
      document.getElementById('blog-title').value = '';
      document.getElementById('blog-slug').value = '';
      document.getElementById('blog-category').value = 'Entstehung';
      document.getElementById('blog-tags').value = '';
      document.getElementById('blog-cover').value = '';
      document.getElementById('blog-cover-preset').value = '';
      syncBlogCoverPreview('');
      document.getElementById('blog-excerpt').value = '';
      document.getElementById('blog-body').value = '';
      document.getElementById('blog-published').checked = true;
      document.getElementById('blog-featured').checked = false;
      document.getElementById('blog-save-btn').textContent = 'Artikel speichern';
      document.getElementById('blog-cancel-edit').style.display = 'none';
      document.getElementById('blog-preview-box').style.display = 'none';
      document.getElementById('blog-toggle-preview').textContent = 'Vorschau anzeigen';
      slugTouchedManually = false;
    }

    function fillBlogEditor(post) {
      setAdminTab('blog');
      setBlogEditorOpen(true);
      document.getElementById('blog-edit-id').value = post.id;
      document.getElementById('blog-title').value = post.title || '';
      document.getElementById('blog-slug').value = post.slug || '';
      document.getElementById('blog-category').value = post.category || 'Philosophie';
      document.getElementById('blog-tags').value = Array.isArray(post.tags) ? post.tags.join(', ') : '';
      document.getElementById('blog-cover').value = post.cover_image_url || '';
      document.getElementById('blog-cover-preset').value = '';
      syncBlogCoverPreview(post.cover_image_url || '');
      document.getElementById('blog-excerpt').value = post.excerpt || '';
      document.getElementById('blog-body').value = post.body || '';
      document.getElementById('blog-published').checked = Boolean(post.published);
      document.getElementById('blog-featured').checked = Boolean(post.featured);
      document.getElementById('blog-save-btn').textContent = 'Änderungen speichern';
      document.getElementById('blog-cancel-edit').style.display = 'inline-flex';
      slugTouchedManually = true;
      document.getElementById('blog-admin-card').scrollIntoView({ behavior: 'smooth', block: 'start' });
    }

    document.getElementById('blog-title').addEventListener('input', (e) => {
      if (!slugTouchedManually && !document.getElementById('blog-edit-id').value) {
        document.getElementById('blog-slug').value = slugifyClient(e.target.value);
      }
    });

    document.getElementById('blog-slug').addEventListener('input', () => {
      slugTouchedManually = true;
    });

    document.getElementById('blog-cover').addEventListener('input', (e) => {
      syncBlogCoverPreview(e.target.value);
    });

    document.getElementById('blog-cover-preset').addEventListener('change', (e) => {
      if (e.target.value) {
        document.getElementById('blog-cover').value = e.target.value;
        syncBlogCoverPreview(e.target.value);
      }
    });

    document.getElementById('blog-cover-upload-btn').addEventListener('click', () => {
      document.getElementById('blog-cover-file').click();
    });

    document.getElementById('blog-cover-file').addEventListener('change', async (e) => {
      const input = e.target;
      const file = input.files && input.files[0];
      if (!file) return;
      const btn = document.getElementById('blog-cover-upload-btn');
      btn.disabled = true;
      btn.textContent = 'Lädt hoch...';
      try {
        const payload = await fileToOptimizedUploadPayload(file);
        payload.folder = 'blog';
        const r = await window.TBTAuth.apiFetch('/api/admin/upload', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        const d = await r.json().catch(() => ({}));
        if (!r.ok || !d.url) {
          throw new Error(d.error || 'Foto-Upload fehlgeschlagen.');
        }
        document.getElementById('blog-cover').value = d.url;
        document.getElementById('blog-cover-preset').value = '';
        syncBlogCoverPreview(d.url);
        showBlogStatus('Titelbild hochgeladen. Bitte Artikel noch speichern.');
      } catch (err) {
        showBlogStatus(err.message || 'Foto-Upload fehlgeschlagen.', 'error');
      } finally {
        btn.disabled = false;
        btn.textContent = 'Foto hochladen';
        input.value = '';
      }
    });

    document.getElementById('blog-cancel-edit').addEventListener('click', () => {
      resetBlogEditor();
      setBlogEditorOpen(false);
    });

    document.getElementById('blog-toggle-preview').addEventListener('click', () => {
      const box = document.getElementById('blog-preview-box');
      const btn = document.getElementById('blog-toggle-preview');
      const showing = box.style.display !== 'none';
      if (showing) {
        box.style.display = 'none';
        btn.textContent = 'Vorschau anzeigen';
      } else {
        const md = document.getElementById('blog-body').value;
        box.innerHTML = md.trim()
          ? window.TBTBlog.renderMarkdown(md)
          : '<p class="muted">Noch kein Artikeltext eingegeben.</p>';
        box.style.display = 'block';
        btn.textContent = 'Vorschau ausblenden';
      }
    });

    document.querySelectorAll('[data-md-insert]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const ta = document.getElementById('blog-body');
        const start = ta.selectionStart ?? ta.value.length;
        const end = ta.selectionEnd ?? ta.value.length;
        const selected = ta.value.slice(start, end);
        const kind = btn.dataset.mdInsert;
        let snippet = '';
        if (kind === 'heading') snippet = `\n## ${selected || 'Zwischenüberschrift'}\n`;
        if (kind === 'bold') snippet = `**${selected || 'wichtiger Gedanke'}**`;
        if (kind === 'quote') snippet = `\n> ${selected || 'Leitsatz von TBT Fight Club'}\n`;
        if (kind === 'list') snippet = `\n- ${selected || 'Erster Punkt'}\n- Zweiter Punkt\n`;
        ta.value = ta.value.slice(0, start) + snippet + ta.value.slice(end);
        ta.focus();
      });
    });

    function renderAdminBlogList() {
      const listEl = document.getElementById('blog-admin-list');
      const countEl = document.getElementById('blog-admin-count');
      countEl.textContent = `${adminBlogPosts.length} Artikel`;
      if (!adminBlogPosts.length) {
        listEl.innerHTML = '<p class="small muted">Noch keine Artikel angelegt. Nutze das Formular oben für den ersten Beitrag.</p>';
        return;
      }

      listEl.innerHTML = adminBlogPosts.map((p) => {
        const isConfirmingDel = pendingDeleteId === p.id;
        return `
          <div class="flat-list-row" style="align-items:flex-start;">
            <div style="min-width:0;flex:1;">
              <div style="display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-bottom:4px;">
                <strong>${esc(p.title)}</strong>
                <span class="pill pill-gold">${esc(p.category)}</span>
                <span class="pill ${p.published ? 'pill-gold' : 'pill-red'}">${p.published ? 'Veröffentlicht' : 'Entwurf'}</span>
                ${p.featured ? '<span class="pill pill-red">Leitartikel</span>' : ''}
              </div>
              <div class="small muted">/blog/${esc(p.slug)} · ${esc(window.TBTBlog.fmtDate(p.published_at || p.created_at))}</div>
            </div>
            <div style="display:flex;flex-wrap:wrap;gap:6px;align-items:center;">
              ${p.published ? `<a class="btn btn-ghost btn-sm" href="/blog/${encodeURIComponent(p.slug)}" target="_blank" rel="noopener">Öffnen</a>` : ''}
              <button type="button" class="btn btn-ghost btn-sm" data-blog-edit="${esc(p.id)}">Bearbeiten</button>
              <button type="button" class="btn btn-ghost btn-sm" data-blog-toggle="${esc(p.id)}">${p.published ? 'Verstecken' : 'Veröffentlichen'}</button>
              ${isConfirmingDel
                ? `<button type="button" class="btn btn-red btn-sm" data-blog-del-confirm="${esc(p.id)}">Wirklich löschen?</button>
                   <button type="button" class="btn btn-ghost btn-sm" data-blog-del-cancel>Abbrechen</button>`
                : `<button type="button" class="btn btn-ghost btn-sm" data-blog-del="${esc(p.id)}">Löschen</button>`
              }
            </div>
          </div>
        `;
      }).join('');

      listEl.querySelectorAll('[data-blog-edit]').forEach((b) => {
        b.addEventListener('click', () => {
          const found = adminBlogPosts.find((x) => x.id === b.dataset.blogEdit);
          if (found) fillBlogEditor(found);
        });
      });

      listEl.querySelectorAll('[data-blog-toggle]').forEach((b) => {
        b.addEventListener('click', async () => {
          const id = b.dataset.blogToggle;
          const found = adminBlogPosts.find((x) => x.id === id);
          if (!found) return;
          b.disabled = true;
          const res = await window.TBTAuth.apiFetch(`/api/admin/blog/${encodeURIComponent(id)}`, {
            method: 'PATCH',
            body: JSON.stringify({ published: !found.published }),
          });
          if (!res.ok) {
            b.disabled = false;
            showBlogStatus('Status konnte nicht geändert werden.', 'error');
            return;
          }
          await loadAdminBlog();
        });
      });

      listEl.querySelectorAll('[data-blog-del]').forEach((b) => {
        b.addEventListener('click', () => {
          pendingDeleteId = b.dataset.blogDel;
          renderAdminBlogList();
        });
      });

      listEl.querySelectorAll('[data-blog-del-cancel]').forEach((b) => {
        b.addEventListener('click', () => {
          pendingDeleteId = null;
          renderAdminBlogList();
        });
      });

      listEl.querySelectorAll('[data-blog-del-confirm]').forEach((b) => {
        b.addEventListener('click', async () => {
          const id = b.dataset.blogDelConfirm;
          b.disabled = true;
          const res = await window.TBTAuth.apiFetch(`/api/admin/blog/${encodeURIComponent(id)}`, {
            method: 'DELETE',
          });
          pendingDeleteId = null;
          if (!res.ok) {
            showBlogStatus('Artikel konnte nicht gelöscht werden.', 'error');
            return;
          }
          if (document.getElementById('blog-edit-id').value === id) resetBlogEditor();
          showBlogStatus('Artikel gelöscht.');
          await loadAdminBlog();
        });
      });
    }

    async function loadAdminBlog() {
      const listEl = document.getElementById('blog-admin-list');
      const r = await window.TBTAuth.apiFetch('/api/admin/blog');
      if (!r.ok) {
        listEl.innerHTML = '<p class="small muted">Artikel konnten nicht geladen werden.</p>';
        return;
      }
      const d = await r.json();
      adminBlogPosts = Array.isArray(d.posts) ? d.posts : [];
      renderAdminBlogList();
    }

    document.getElementById('blog-editor-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const saveBtn = document.getElementById('blog-save-btn');
      const editId = document.getElementById('blog-edit-id').value.trim();
      const payload = {
        title: document.getElementById('blog-title').value.trim(),
        slug: document.getElementById('blog-slug').value.trim(),
        category: document.getElementById('blog-category').value,
        tags: document.getElementById('blog-tags').value,
        cover_image_url: document.getElementById('blog-cover').value.trim(),
        excerpt: document.getElementById('blog-excerpt').value.trim(),
        body: document.getElementById('blog-body').value.trim(),
        published: document.getElementById('blog-published').checked,
        featured: document.getElementById('blog-featured').checked,
      };

      saveBtn.disabled = true;
      saveBtn.textContent = 'Speichere...';
      const r = await window.TBTAuth.apiFetch(
        editId ? `/api/admin/blog/${encodeURIComponent(editId)}` : '/api/admin/blog',
        {
          method: editId ? 'PATCH' : 'POST',
          body: JSON.stringify(payload),
        }
      );
      const d = await r.json().catch(() => ({}));
      saveBtn.disabled = false;
      saveBtn.textContent = editId ? 'Änderungen speichern' : 'Artikel speichern';
      if (!r.ok) {
        showBlogStatus(d.error || 'Artikel konnte nicht gespeichert werden.', 'error');
        return;
      }
      showBlogStatus(editId ? 'Artikel aktualisiert.' : 'Artikel gespeichert.');
      resetBlogEditor();
      await loadAdminBlog();
    });


if (typeof loadAdminBlog === 'function') { loadAdminBlog(); }
