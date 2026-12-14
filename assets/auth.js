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
    // Check 15-min pre-training window (members only; staff always allowed) & log to Google Sheets
    let checkRes = null;
    try {
      checkRes = await fetch('/api/auth/log-login', {
        method: 'POST',
        headers: { Authorization: `Bearer ${data.access_token}` },
      });
    } catch {
      // Do not lock out users on transient network errors
    }
    if (checkRes && checkRes.status === 403) {
      const checkData = await checkRes.json().catch(() => ({}));
      setSession(null);
      throw new Error(checkData.error || 'Login ist erst 15 Minuten vor Trainingsbeginn möglich.');
    }
    return data;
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

  async function apiFetch(url, options = {}) {
    const token = getAccessToken();
    const headers = {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {}),
    };
    const r = await fetch(url, { ...options, headers });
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

  return { getConfig, getSession, setSession, getAccessToken, signIn, signUp, claimInviteCode, signOut, apiFetch, fmtDateTime };
})();
