(function () {
  'use strict';

  var DISMISS_KEY = 'tbt_pwa_dismissed_at';
  var DISMISS_MS = 24 * 60 * 60 * 1000; // 24 Stunden
  var BANNER_ID = 'tbt-pwa-install-prompt';

  // Service Worker registrieren (Voraussetzung für beforeinstallprompt)
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('/sw.js').catch(function () {});
    });
  }

  function isStandalone() {
    return (
      window.matchMedia('(display-mode: standalone)').matches ||
      window.navigator.standalone === true
    );
  }

  function wasDismissedRecently() {
    try {
      var ts = Number(localStorage.getItem(DISMISS_KEY) || '0');
      return ts > 0 && Date.now() - ts < DISMISS_MS;
    } catch (e) {
      return false;
    }
  }

  function rememberDismiss() {
    try {
      localStorage.setItem(DISMISS_KEY, String(Date.now()));
    } catch (e) {}
  }

  function detectPlatform() {
    var ua = window.navigator.userAgent || '';
    var isIos = /iPhone|iPad|iPod/i.test(ua);
    var isOtherIosBrowser = /CriOS|FxiOS|EdgiOS|OPiOS|DuckDuckGo/i.test(ua);
    var isSafari = /Safari/i.test(ua);
    if (isIos && isSafari && !isOtherIosBrowser) return 'ios-safari';
    if (isIos) return 'ios-other';
    return 'generic';
  }

  function getLang() {
    try {
      var stored = localStorage.getItem('tbt_lang');
      if (stored === 'ru' || stored === 'de') return stored;
    } catch (e) {}
    return (document.documentElement.lang || 'de').toLowerCase().indexOf('ru') === 0 ? 'ru' : 'de';
  }

  var deferredPrompt = null;

  function removeBanner() {
    var el = document.getElementById(BANNER_ID);
    if (el) el.remove();
  }

  function getCopy(mode) {
    var ru = getLang() === 'ru';
    var title = ru ? 'Установить TBT App' : 'TBT App installieren';
    var desc;
    if (mode === 'prompt') {
      desc = ru
        ? 'Быстрый доступ к расписанию, QR Check-In и кабинету прямо с экрана.'
        : 'Schneller Zugriff auf Trainingsplan, QR Check-In & Kabinett direkt vom Startbildschirm.';
    } else if (mode === 'ios-safari') {
      desc = ru
        ? 'Нажмите «Поделиться» (↑) и выберите «На экран „Домой“».'
        : 'Tippe auf „Teilen“ (↑) und dann auf „Zum Home-Bildschirm“.';
    } else if (mode === 'ios-other') {
      desc = ru
        ? 'Откройте сайт в Safari → «Поделиться» (↑) → «На экран „Домой“».'
        : 'Öffne die Seite in Safari → „Teilen“ (↑) → „Zum Home-Bildschirm“.';
    } else {
      desc = ru
        ? 'Откройте меню браузера (⋮) и выберите «Установить приложение» или «На главный экран».'
        : 'Öffne das Browser-Menü (⋮) und tippe auf „App installieren“ oder „Zum Startbildschirm hinzufügen“.';
    }
    return {
      title: title,
      desc: desc,
      installLabel: ru ? 'Установить' : 'App installieren',
      laterLabel: ru ? 'Позже' : 'Später',
      closeLabel: ru ? 'Закрыть' : 'Schließen'
    };
  }

  function bindInstallClick(btn) {
    if (!btn) return;
    btn.addEventListener('click', function () {
      if (!deferredPrompt) {
        removeBanner();
        return;
      }
      deferredPrompt.prompt();
      deferredPrompt.userChoice
        .then(function (choice) {
          if (choice && choice.outcome === 'accepted') {
            removeBanner();
          } else {
            rememberDismiss();
            removeBanner();
          }
          deferredPrompt = null;
        })
        .catch(function () {
          removeBanner();
          deferredPrompt = null;
        });
    });
  }

  function showBanner(mode) {
    if (isStandalone() || wasDismissedRecently()) return;
    if (!document.body) {
      document.addEventListener('DOMContentLoaded', function () { showBanner(mode); }, { once: true });
      return;
    }

    var existing = document.getElementById(BANNER_ID);
    if (existing) {
      // Upgrade an already-visible fallback banner to a native install button if prompt arrives later
      if (mode === 'prompt' && !existing.querySelector('[data-pwa-install]')) {
        var copyUp = getCopy('prompt');
        var descEl = existing.querySelector('[data-pwa-desc]');
        if (descEl) descEl.textContent = copyUp.desc;
        var actionsEl = existing.querySelector('[data-pwa-actions]');
        if (actionsEl) {
          var newBtn = document.createElement('button');
          newBtn.type = 'button';
          newBtn.setAttribute('data-pwa-install', '');
          newBtn.textContent = copyUp.installLabel;
          newBtn.style.cssText = 'min-height:40px;padding:0 16px;border-radius:8px;border:0;background:#A6261E;color:#FFFFFF;font-size:13px;font-weight:700;cursor:pointer;';
          actionsEl.appendChild(newBtn);
          bindInstallClick(newBtn);
        }
      }
      return;
    }

    var copy = getCopy(mode);
    var wrap = document.createElement('div');
    wrap.id = BANNER_ID;
    wrap.setAttribute('role', 'dialog');
    wrap.setAttribute('aria-live', 'polite');
    wrap.setAttribute('aria-label', copy.title);
    wrap.style.cssText = [
      'position:fixed',
      'left:12px',
      'right:12px',
      'bottom:12px',
      'max-width:440px',
      'margin:0 auto',
      'z-index:2147483000',
      'background:var(--bg-dark-steel, #1E1E1E)',
      'color:#F5F5F0',
      'border:1px solid rgba(255,255,255,0.2)',
      'border-radius:12px',
      'padding:14px 14px 12px',
      'box-shadow:0 16px 40px rgba(0,0,0,0.45)',
      'font-family:Inter,-apple-system,BlinkMacSystemFont,sans-serif',
      'display:flex',
      'flex-direction:column',
      'gap:10px'
    ].join(';');

    wrap.innerHTML =
      '<div style="display:flex;align-items:flex-start;gap:12px;">' +
        '<img src="/assets/images/tbt-logo.png" alt="TBT" width="44" height="44" style="width:44px;height:44px;border-radius:10px;flex-shrink:0;object-fit:cover;background:#111;border:1px solid rgba(255,255,255,0.16);" />' +
        '<div style="flex:1;min-width:0;">' +
          '<div style="font-size:15px;font-weight:700;line-height:1.2;color:#FFFFFF;margin-bottom:3px;">' + copy.title + '</div>' +
          '<div data-pwa-desc style="font-size:13px;line-height:1.4;color:#D4D4CE;">' + copy.desc + '</div>' +
        '</div>' +
        '<button type="button" data-pwa-close aria-label="' + copy.closeLabel + '" style="background:transparent;border:0;color:#C8C8C2;font-size:22px;line-height:1;width:32px;height:32px;display:flex;align-items:center;justify-content:center;cursor:pointer;flex-shrink:0;margin:-4px -4px 0 0;">×</button>' +
      '</div>' +
      '<div data-pwa-actions style="display:flex;align-items:center;gap:8px;justify-content:flex-end;">' +
        '<button type="button" data-pwa-dismiss style="min-height:40px;padding:0 14px;border-radius:8px;border:1px solid rgba(255,255,255,0.22);background:transparent;color:#E8E8E2;font-size:13px;font-weight:600;cursor:pointer;">' + copy.laterLabel + '</button>' +
        (mode === 'prompt'
          ? '<button type="button" data-pwa-install style="min-height:40px;padding:0 16px;border-radius:8px;border:0;background:#A6261E;color:#FFFFFF;font-size:13px;font-weight:700;cursor:pointer;">' + copy.installLabel + '</button>'
          : '') +
      '</div>';

    document.body.appendChild(wrap);

    function dismiss() {
      rememberDismiss();
      removeBanner();
    }

    var closeBtn = wrap.querySelector('[data-pwa-close]');
    var dismissBtn = wrap.querySelector('[data-pwa-dismiss]');
    if (closeBtn) closeBtn.addEventListener('click', dismiss);
    if (dismissBtn) dismissBtn.addEventListener('click', dismiss);
    bindInstallClick(wrap.querySelector('[data-pwa-install]'));
  }

  // Pages with the public dock offer the install path inside the "Mehr" menu,
  // so the automatic hint never covers the hero actions or the dock.
  function hasPublicShell() {
    return !!document.getElementById('pub-dock');
  }

  function openInstall() {
    showBanner(deferredPrompt ? 'prompt' : detectPlatform());
  }

  window.TBTPwaInstall = { open: openInstall };

  if (isStandalone()) return;

  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();
    deferredPrompt = e;
    if (!hasPublicShell()) showBanner('prompt');
  });

  window.addEventListener('appinstalled', function () {
    deferredPrompt = null;
    removeBanner();
  });

  // Other pages (admin, login, check-in) keep the automatic offer after load.
  window.setTimeout(function () {
    if (hasPublicShell()) return;
    if (deferredPrompt) {
      showBanner('prompt');
    } else {
      showBanner(detectPlatform());
    }
  }, 600);
})();
