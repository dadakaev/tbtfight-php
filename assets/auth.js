// Shared Supabase Auth & session helper for TBT Fight Club pages
window.TBTAuth = (function () {
  const SESSION_KEY = 'tbt_auth_session_v1';
  let cachedConfig = null;

  async function getConfig() {
    if (cachedConfig) return cachedConfig;
    const r = await fetch('/api/config');
    cachedConfig = await r.json();
    return cachedConfig;
  }

  function getSession() {
    try {
      return JSON.parse(localStorage.getItem(SESSION_KEY) || 'null');
    } catch {
      return null;
    }
  }

  function setSession(session) {
    if (!session) {
      localStorage.removeItem(SESSION_KEY);
    } else {
      localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    }
  }

  function getAccessToken() {
    const s = getSession();
    return s && s.access_token ? s.access_token : null;
  }

  // Shared post-login gate: 15-min pre-training window for members + login log.
  async function runLoginGate(accessToken, method) {
    let checkRes = null;
    try {
      checkRes = await fetch('/api/auth/log-login', {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ method }),
      });
    } catch {
      // Do not lock out users on transient network errors
    }
    if (checkRes && checkRes.status === 403) {
      const checkData = await checkRes.json().catch(() => ({}));
      setSession(null);
      throw new Error(checkData.error || 'Login ist erst 15 Minuten vor Trainingsbeginn möglich.');
    }
    return checkRes;
  }

  async function signIn(email, password) {
    const cfg = await getConfig();
    const r = await fetch(`${cfg.supabaseUrl}/auth/v1/token?grant_type=password`, {
      method: 'POST',
      headers: { apikey: cfg.anonKey, 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: email.trim().toLowerCase(), password }),
    });
    const data = await r.json().catch(() => ({}));
    if (!r.ok || !data.access_token) {
      throw new Error(data.error_description || data.msg || 'Anmeldung fehlgeschlagen. Prüfe E-Mail und Passwort.');
    }
    setSession(data);
    await runLoginGate(data.access_token, 'password');
    return data;
  }

  // Start the Google OAuth flow (Supabase GoTrue redirect flow).
  async function signInWithGoogle() {
    const cfg = await getConfig();
    const redirectTo = `${window.location.origin}/login`;
    window.location.href = `${cfg.supabaseUrl}/auth/v1/authorize?provider=google&redirect_to=${encodeURIComponent(redirectTo)}`;
  }

  // Read a Supabase implicit-flow session from the URL hash (#access_token=…).
  function readSessionFromHash() {
    const raw = String(window.location.hash || '').replace(/^#/, '');
    if (raw === '') return { session: null, error: null };
    const p = new URLSearchParams(raw);
    const err = p.get('error_description') || p.get('error');
    const accessToken = p.get('access_token');
    if (!accessToken) {
      return { session: null, error: err ? decodeURIComponent(err.replace(/\+/g, ' ')) : null };
    }
    const expiresIn = Number(p.get('expires_in') || 3600);
    return {
      error: null,
      session: {
        access_token: accessToken,
        refresh_token: p.get('refresh_token') || null,
        token_type: p.get('token_type') || 'bearer',
        expires_in: expiresIn,
        expires_at: Number(p.get('expires_at') || 0) || Math.floor(Date.now() / 1000) + expiresIn,
      },
    };
  }

  // Called on the login page after the Google redirect: store the session,
  // strip the tokens out of the address bar and run the same login gate.
  async function completeOAuthFromHash() {
    if (getSession()?.access_token && !/access_token=|error=/.test(String(window.location.hash || ''))) {
      return null;
    }
    const { session, error } = readSessionFromHash();
    try {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    } catch {}
    if (error && !session) {
      throw new Error(error);
    }
    if (!session) return null;
    setSession(session);
    await runLoginGate(session.access_token, 'oauth');
    return session;
  }

  async function signUp(fullName, email, password, phone) {
    const r = await fetch('/api/signup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ fullName, email, password, phone }),
    });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) {
      throw new Error(data.error || 'Registrierung fehlgeschlagen.');
    }
    return signIn(email, password);
  }

  async function claimInviteCode(code) {
    const r = await fetch('/api/invite/claim', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: String(code || '').trim().toUpperCase() }),
    });
    const data = await r.json().catch(() => ({}));
    if (!r.ok || !data.session || !data.session.access_token) {
      throw new Error(data.error || 'Ungültiger oder bereits benutzter Code.');
    }
    setSession(data.session);
    return data.session;
  }

  function signOut() {
    setSession(null);
    window.location.href = '/login';
  }


  let refreshPromise = null;
  async function refreshSession() {
    const s = getSession();
    if (!s || !s.refresh_token) return null;
    if (refreshPromise) return refreshPromise;
    refreshPromise = (async () => {
      try {
        const cfg = await getConfig();
        const r = await fetch(`${cfg.supabaseUrl}/auth/v1/token?grant_type=refresh_token`, {
          method: 'POST',
          headers: { apikey: cfg.anonKey, 'Content-Type': 'application/json' },
          body: JSON.stringify({ refresh_token: s.refresh_token }),
        });
        if (!r.ok) {
          setSession(null);
          return null;
        }
        const data = await r.json().catch(() => null);
        if (!data || !data.access_token) {
          setSession(null);
          return null;
        }
        setSession(data);
        return data;
      } catch {
        return null;
      } finally {
        refreshPromise = null;
      }
    })();
    return refreshPromise;
  }

  async function apiFetch(url, options = {}) {
    let token = getAccessToken();
    const makeHeaders = (t) => ({
      'Content-Type': 'application/json',
      ...(t ? { Authorization: `Bearer ${t}` } : {}),
      ...(options.headers || {}),
    });
    let r = await fetch(url, { ...options, headers: makeHeaders(token) });
    if (r.status === 401 && getSession()?.refresh_token) {
      const refreshed = await refreshSession();
      if (refreshed && refreshed.access_token) {
        token = refreshed.access_token;
        r = await fetch(url, { ...options, headers: makeHeaders(token) });
      }
    }
    if (r.status === 401) {
      setSession(null);
    }
    return r;
  }

  function fmtDateTime(iso) {
    try {
      return new Intl.DateTimeFormat('de-AT', {
        timeZone: 'Europe/Vienna',
        weekday: 'short',
        day: '2-digit',
        month: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      }).format(new Date(iso));
    } catch {
      return iso;
    }
  }

  return { getConfig, getSession, setSession, getAccessToken, refreshSession, signIn, signInWithGoogle, completeOAuthFromHash, signUp, claimInviteCode, signOut, apiFetch, fmtDateTime };
})();
