/* =========================================================
   auth.js  — Product Admin | Authentication & Session
   =========================================================
   Responsibilities:
   ▸ Token & user storage (localStorage)
   ▸ Login / Logout (with API call)
   ▸ Session guard (checkAuth) — redirects if unauthenticated
   ▸ 401 / 403 interception via the global API layer
   ▸ Token expiry detection (JWT or session age)
   ▸ Role awareness (admin / user / guest)
   ▸ Last-login tracking
   ========================================================= */

const Auth = (() => {
  /* ── Storage keys ── */
  const TOKEN_KEY      = 'pa_token';
  const USER_KEY       = 'pa_user';
  const LOGIN_AT_KEY   = 'pa_login_at';
  const SESSION_EXP_MS = 8 * 60 * 60 * 1000; // 8 hours soft expiry

  /* ────────────────────────────────────────────────────────
     Token helpers
  ──────────────────────────────────────────────────────── */
  function saveToken(token) {
    if (!token) return false;
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(LOGIN_AT_KEY, Date.now().toString());
    return true;
  }

  function getToken() {
    return localStorage.getItem(TOKEN_KEY);
  }

  function removeToken() {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(LOGIN_AT_KEY);
  }

  /* ────────────────────────────────────────────────────────
     User helpers
  ──────────────────────────────────────────────────────── */
  function saveUser(user) {
    if (!user) return false;
    localStorage.setItem(USER_KEY, JSON.stringify(user));
    return true;
  }

  function getUser() {
    const raw = localStorage.getItem(USER_KEY);
    if (!raw) return null;
    try { return JSON.parse(raw); }
    catch { return null; }
  }

  function removeUser() {
    localStorage.removeItem(USER_KEY);
  }

  /* ────────────────────────────────────────────────────────
     Session age / expiry
  ──────────────────────────────────────────────────────── */
  function getLoginAt() {
    const raw = localStorage.getItem(LOGIN_AT_KEY);
    return raw ? parseInt(raw, 10) : null;
  }

  function isSessionExpired() {
    const loginAt = getLoginAt();
    if (!loginAt) return false; // no timestamp = treat as fresh
    return Date.now() - loginAt > SESSION_EXP_MS;
  }

  /* ── JWT decode (payload only, no verify) ── */
  function decodeJwtPayload(token) {
    try {
      const parts = token.split('.');
      if (parts.length !== 3) return null;
      const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
      const json = atob(base64.padEnd(base64.length + (4 - base64.length % 4) % 4, '='));
      return JSON.parse(json);
    } catch {
      return null;
    }
  }

  function isTokenExpired(token) {
    const payload = decodeJwtPayload(token);
    if (!payload || !payload.exp) return false; // non-JWT: rely on soft expiry
    return Date.now() / 1000 > payload.exp;
  }

  /* ────────────────────────────────────────────────────────
     Authentication state
  ──────────────────────────────────────────────────────── */
  function isAuthenticated() {
    const token = getToken();
    if (!token) return false;
    if (isTokenExpired(token)) return false;
    if (isSessionExpired()) return false;
    return true;
  }

  /* ────────────────────────────────────────────────────────
     Role helpers
  ──────────────────────────────────────────────────────── */
  function getRole() {
    const user = getUser();
    if (!user) return 'guest';
    return user.role || user.user_role || user.type || 'user';
  }

  function isAdmin() {
    return getRole() === 'admin';
  }

  function hasRole(role) {
    return getRole() === role;
  }

  /* ────────────────────────────────────────────────────────
     Token extraction helpers
  ──────────────────────────────────────────────────────── */
  function extractToken(responseData) {
    if (!responseData || typeof responseData !== 'object') return null;
    return (
      responseData.token ||
      responseData.access_token ||
      responseData.accessToken ||
      responseData.data?.token ||
      responseData.data?.access_token ||
      responseData.data?.accessToken ||
      null
    );
  }

  function extractUser(responseData, fallbackEmail) {
    if (!responseData || typeof responseData !== 'object') {
      return { email: fallbackEmail };
    }
    return (
      responseData.user ||
      responseData.data?.user ||
      responseData.profile ||
      responseData.data?.profile ||
      { email: fallbackEmail }
    );
  }

  /* ────────────────────────────────────────────────────────
     Login
  ──────────────────────────────────────────────────────── */
  async function login(fields = {}) {
    const cleanFields = {
      email:    (fields.email || '').trim().toLowerCase(),
      password: fields.password || '',
    };

    const validation = Validation.validateLoginForm(cleanFields);
    if (!validation.valid) {
      return { ok: false, errors: validation.errors };
    }

    try {
      const endpoint = CONFIG.API_ENDPOINTS.login || '/login';
      const response = await apiPost(endpoint, cleanFields);
      const token    = extractToken(response);

      if (!token) {
        throw new Error('Authentication failed — no token returned by server.');
      }

      const user = extractUser(response, cleanFields.email);
      saveToken(token);
      saveUser(user);

      return { ok: true, token, user };

    } catch (err) {
      return { ok: false, message: err?.message || 'Sign-in failed. Please try again.' };
    }
  }

  /* ────────────────────────────────────────────────────────
     Logout  — calls API then clears local session
  ──────────────────────────────────────────────────────── */
  async function _callLogoutApi() {
    const token = getToken();
    if (!token) return;

    try {
      const endpoint = CONFIG.API_ENDPOINTS.logout || '/logout';
      // Fire-and-forget with short timeout — don't block UX
      const controller = new AbortController();
      const tid = setTimeout(() => controller.abort(), 4000);
      await fetch(buildApiUrl(endpoint), {
        method: 'POST',
        signal: controller.signal,
        headers: {
          Accept:        'application/json',
          'Content-Type':'application/json',
          Authorization: `Bearer ${token}`,
        },
      });
      clearTimeout(tid);
    } catch {
      /* Network error or abort — still clear session locally */
    }
  }

  async function logout(options = {}) {
    const { skipApi = false, redirectTo = 'index.html' } = options;

    if (!skipApi) {
      await _callLogoutApi();
    }

    /* Clear all session data */
    removeToken();
    removeUser();

    window.location.href = redirectTo;
  }

  /* ────────────────────────────────────────────────────────
     Session guard — call at top of every protected page
  ──────────────────────────────────────────────────────── */
  function checkAuth(redirectTo = 'index.html') {
    if (!isAuthenticated()) {
      /* Clear stale data silently */
      removeToken();
      removeUser();
      window.location.href = redirectTo;
      return false;
    }
    return true;
  }

  /* ────────────────────────────────────────────────────────
     401 / 403 global handler — called by api.js on error
  ──────────────────────────────────────────────────────── */
  function handleUnauthorized() {
    removeToken();
    removeUser();
    /* Show a brief message then redirect */
    if (typeof showError === 'function') {
      showError('Session expired. Please log in again.');
    }
    setTimeout(() => { window.location.href = 'index.html'; }, 1500);
  }

  /* ────────────────────────────────────────────────────────
     Public API
  ──────────────────────────────────────────────────────── */
  return {
    /* Storage */
    saveToken, getToken, removeToken,
    saveUser,  getUser,  removeUser,

    /* State */
    isAuthenticated,
    isSessionExpired,
    isTokenExpired,
    getLoginAt,

    /* Roles */
    getRole, isAdmin, hasRole,

    /* Auth actions */
    login, logout, checkAuth,
    handleUnauthorized,

    /* Helpers */
    extractToken, extractUser,
    decodeJwtPayload,
  };
})();