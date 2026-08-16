/* =========================================================
   settings.js  — Product Admin | Settings page logic
   =========================================================
   Architecture:
   - Account section  → read from Auth.getUser() / localStorage
   - Display section  → localStorage only (no backend endpoint)
   - Notifications    → localStorage only
   - Security         → localStorage token info + change-password via API
   - API Status       → live fetch ping to the base URL
   ========================================================= */

const Settings = (() => {
  /* ── Storage key ── */
  const STORAGE_KEY = 'productAdmin_settings';

  /* ── Defaults ── */
  const DEFAULTS = {
    display: {
      theme: 'light',
      sidebar: 'expanded',
      defaultView: 'grid',
      itemsPerPage: '20',
    },
    notifications: {
      emailNotifications: true,
      systemAlerts: true,
      productAlerts: false,
      categoryAlerts: false,
    },
  };

  /* ── State ── */
  let _currentTab = 'account';
  let _isDirty = false;

  /* ────────────────────────────────────────────────────────
     Storage helpers
  ──────────────────────────────────────────────────────── */
  function loadSaved() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  }

  function saveToDisk(patch) {
    const current = loadSaved();
    const merged = deepMerge(current, patch);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
    return merged;
  }

  function deepMerge(target, source) {
    const out = { ...target };
    for (const key of Object.keys(source)) {
      if (source[key] !== null && typeof source[key] === 'object' && !Array.isArray(source[key])) {
        out[key] = deepMerge(out[key] || {}, source[key]);
      } else {
        out[key] = source[key];
      }
    }
    return out;
  }

  function getEffectiveSettings() {
    const saved = loadSaved();
    return deepMerge(DEFAULTS, saved);
  }

  /* ────────────────────────────────────────────────────────
     Tab navigation
  ──────────────────────────────────────────────────────── */
  function switchTab(tabId) {
    _currentTab = tabId;

    document.querySelectorAll('.settings-tab-btn').forEach(btn => {
      btn.classList.toggle('is-active', btn.dataset.tab === tabId);
      btn.setAttribute('aria-selected', btn.dataset.tab === tabId ? 'true' : 'false');
    });

    document.querySelectorAll('.settings-section').forEach(sec => {
      const isVisible = sec.id === `section-${tabId}`;
      sec.classList.toggle('is-visible', isVisible);
      sec.setAttribute('aria-hidden', isVisible ? 'false' : 'true');
    });

    /* Trigger lazy section logic */
    if (tabId === 'api') renderApiSection();
    if (tabId === 'security') renderSecuritySection();
  }

  /* ────────────────────────────────────────────────────────
     Account section
  ──────────────────────────────────────────────────────── */
  function renderAccountSection() {
    const user = Auth.getUser() || {};
    const saved = loadSaved();
    const account = saved.account || {};

    const name  = account.name  ?? (user.name || user.full_name || user.first_name || '');
    const email = account.email ?? (user.email || '');
    const phone = account.phone ?? (user.phone || user.phone_number || '');
    const lang  = account.language ?? 'en';
    const tz    = account.timezone ?? Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';

    setVal('acc-name',     name);
    setVal('acc-email',    email);
    setVal('acc-phone',    phone);
    setVal('acc-language', lang);
    setVal('acc-timezone', tz);
  }

  /* ────────────────────────────────────────────────────────
     Display section
  ──────────────────────────────────────────────────────── */
  function renderDisplaySection() {
    const s = getEffectiveSettings().display;
    setVal('disp-theme',        s.theme);
    setVal('disp-sidebar',      s.sidebar);
    setVal('disp-defaultView',  s.defaultView);
    setVal('disp-itemsPerPage', s.itemsPerPage);
  }

  /* ────────────────────────────────────────────────────────
     Notifications section
  ──────────────────────────────────────────────────────── */
  function renderNotificationsSection() {
    const s = getEffectiveSettings().notifications;
    setChecked('notif-email',    s.emailNotifications);
    setChecked('notif-system',   s.systemAlerts);
    setChecked('notif-products', s.productAlerts);
    setChecked('notif-category', s.categoryAlerts);
  }

  /* ────────────────────────────────────────────────────────
     Security section (live render on tab open)
  ──────────────────────────────────────────────────────── */
  function renderSecuritySection() {
    const token = Auth.getToken();
    const savedData = loadSaved();
    const lastLogin = savedData.security?.lastLogin || null;

    /* Login status */
    const statusEl = document.getElementById('sec-login-status');
    if (statusEl) {
      statusEl.innerHTML = token
        ? '<span class="badge-secure">✓ Authenticated</span>'
        : '<span class="badge-danger">✕ Not logged in</span>';
    }

    /* Last login */
    const lastEl = document.getElementById('sec-last-login');
    if (lastEl) {
      if (lastLogin) {
        const d = new Date(lastLogin);
        lastEl.textContent = isNaN(d.getTime()) ? '—' :
          d.toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' });
      } else {
        lastEl.textContent = 'This session';
      }
    }

    /* Token presence */
    const tokenEl = document.getElementById('sec-token-status');
    if (tokenEl) {
      tokenEl.innerHTML = token
        ? '<span class="badge-secure">Present</span>'
        : '<span class="badge-danger">Missing</span>';
    }
  }

  /* ────────────────────────────────────────────────────────
     API section (live ping)
  ──────────────────────────────────────────────────────── */
  async function renderApiSection() {
    const baseUrl = getApiBaseUrl();
    const urlEl   = document.getElementById('api-base-url');
    const authEl  = document.getElementById('api-auth-status');
    const statusEl= document.getElementById('api-connection-status');
    const dotEl   = document.getElementById('api-status-dot');
    const latencyEl = document.getElementById('api-latency');

    if (urlEl)   urlEl.textContent  = baseUrl;
    if (authEl)  {
      const token = Auth.getToken();
      authEl.innerHTML = token
        ? '<span class="badge-secure">Bearer token present</span>'
        : '<span class="badge-warning">No token — not authenticated</span>';
    }

    /* Ping */
    if (statusEl) statusEl.textContent = 'Checking…';
    if (dotEl)    dotEl.className = 'api-status-dot checking';
    if (latencyEl) latencyEl.textContent = '—';

    const t0 = performance.now();
    try {
      const res = await fetch(`${baseUrl}/products`, {
        method: 'GET',
        headers: { Accept: 'application/json', Authorization: `Bearer ${Auth.getToken() || ''}` },
        signal: AbortSignal.timeout(7000),
      });
      const latency = Math.round(performance.now() - t0);

      if (statusEl) statusEl.textContent = res.ok ? 'Online' : `Reachable (HTTP ${res.status})`;
      if (dotEl) dotEl.className = res.ok ? 'api-status-dot online' : 'api-status-dot checking';
      if (latencyEl) latencyEl.textContent = `${latency} ms`;
    } catch {
      if (statusEl) statusEl.textContent = 'Offline / unreachable';
      if (dotEl) dotEl.className = 'api-status-dot offline';
      if (latencyEl) latencyEl.textContent = '—';
    }
  }

  /* ────────────────────────────────────────────────────────
     Collect form values
  ──────────────────────────────────────────────────────── */
  function collectSettings() {
    return {
      account: {
        name:     getVal('acc-name'),
        email:    getVal('acc-email'),
        phone:    getVal('acc-phone'),
        language: getVal('acc-language'),
        timezone: getVal('acc-timezone'),
      },
      display: {
        theme:        getVal('disp-theme'),
        sidebar:      getVal('disp-sidebar'),
        defaultView:  getVal('disp-defaultView'),
        itemsPerPage: getVal('disp-itemsPerPage'),
      },
      notifications: {
        emailNotifications: getChecked('notif-email'),
        systemAlerts:       getChecked('notif-system'),
        productAlerts:      getChecked('notif-products'),
        categoryAlerts:     getChecked('notif-category'),
      },
    };
  }

  /* ────────────────────────────────────────────────────────
     Save & Reset
  ──────────────────────────────────────────────────────── */
  function handleSave() {
    const saveBtn = document.getElementById('settings-save-btn');
    if (saveBtn) {
      saveBtn.disabled = true;
      saveBtn.innerHTML = '<span class="spinner-border spinner-border-sm me-1" role="status"></span>Saving…';
    }

    /* Artificial short delay for perceived feedback */
    setTimeout(() => {
      try {
        const data = collectSettings();

        /* Persist security.lastLogin on first-ever save */
        const current = loadSaved();
        if (!current.security?.lastLogin) {
          data.security = { lastLogin: new Date().toISOString() };
        } else {
          data.security = current.security;
        }

        saveToDisk(data);
        _isDirty = false;
        showSuccess('Settings saved successfully!');
      } catch (err) {
        showError('Failed to save settings: ' + (err.message || 'Unknown error'));
      } finally {
        if (saveBtn) {
          saveBtn.disabled = false;
          saveBtn.innerHTML = '<span>💾</span> Save Settings';
        }
      }
    }, 650);
  }

  function handleReset() {
    const modal = bootstrap.Modal.getOrCreateInstance(document.getElementById('resetConfirmModal'));
    modal.show();
  }

  function confirmReset() {
    localStorage.removeItem(STORAGE_KEY);
    _isDirty = false;
    renderAllSections();
    showSuccess('Settings have been reset to defaults.');
    const modal = bootstrap.Modal.getInstance(document.getElementById('resetConfirmModal'));
    if (modal) modal.hide();
  }

  /* ────────────────────────────────────────────────────────
     Change password flow
  ──────────────────────────────────────────────────────── */
  function openPasswordModal() {
    const modal = bootstrap.Modal.getOrCreateInstance(document.getElementById('changePasswordModal'));
    const form  = document.getElementById('changePasswordForm');
    if (form) form.reset();
    resetPasswordStrength();
    const errEl = document.getElementById('pw-modal-error');
    if (errEl) { errEl.textContent = ''; errEl.classList.add('d-none'); }
    modal.show();
  }

  function resetPasswordStrength() {
    const fill = document.getElementById('pw-strength-fill');
    const label = document.getElementById('pw-strength-label');
    if (fill) { fill.style.width = '0%'; fill.style.background = '#e2e8f0'; }
    if (label) label.textContent = '';
  }

  function checkPasswordStrength(password) {
    let score = 0;
    if (password.length >= 8) score++;
    if (password.length >= 12) score++;
    if (/[A-Z]/.test(password)) score++;
    if (/[0-9]/.test(password)) score++;
    if (/[^A-Za-z0-9]/.test(password)) score++;

    const fill  = document.getElementById('pw-strength-fill');
    const label = document.getElementById('pw-strength-label');
    const configs = [
      { w: '0%',   bg: '#e2e8f0', text: '' },
      { w: '20%',  bg: '#ef4444', text: 'Very weak' },
      { w: '40%',  bg: '#f97316', text: 'Weak' },
      { w: '60%',  bg: '#f59e0b', text: 'Fair' },
      { w: '80%',  bg: '#22c55e', text: 'Strong' },
      { w: '100%', bg: '#16a34a', text: 'Very strong' },
    ];
    const c = configs[score] || configs[0];
    if (fill)  { fill.style.width = c.w; fill.style.background = c.bg; }
    if (label) { label.textContent = c.text; label.style.color = c.bg; }
  }

  async function submitPasswordChange() {
    const oldPw  = getVal('pw-current');
    const newPw  = getVal('pw-new');
    const confPw = getVal('pw-confirm');
    const errEl  = document.getElementById('pw-modal-error');
    const submitBtn = document.getElementById('pw-submit-btn');

    const showErr = msg => {
      if (errEl) { errEl.textContent = msg; errEl.classList.remove('d-none'); }
    };

    if (!oldPw || !newPw || !confPw) { showErr('All fields are required.'); return; }
    if (newPw !== confPw) { showErr('New passwords do not match.'); return; }
    if (newPw.length < 8) { showErr('Password must be at least 8 characters.'); return; }
    if (newPw === oldPw)  { showErr('New password must be different from current password.'); return; }

    if (errEl) errEl.classList.add('d-none');
    if (submitBtn) { submitBtn.disabled = true; submitBtn.textContent = 'Changing…'; }

    try {
      /* Try the API — endpoint may or may not exist */
      await apiPatch('/profile/password', { current_password: oldPw, new_password: newPw, confirm_password: confPw });
      showSuccess('Password changed successfully!');
      const modal = bootstrap.Modal.getInstance(document.getElementById('changePasswordModal'));
      if (modal) modal.hide();
    } catch (err) {
      /* Backend doesn't expose a password endpoint → graceful fallback */
      if (err.message && (err.message.includes('404') || err.message.includes('Not Found'))) {
        showError('Password change is not supported by this server.');
      } else {
        showErr(err.message || 'Failed to change password. Please try again.');
      }
    } finally {
      if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = 'Change Password'; }
    }
  }

  /* ────────────────────────────────────────────────────────
     Render all sections
  ──────────────────────────────────────────────────────── */
  function renderAllSections() {
    renderAccountSection();
    renderDisplaySection();
    renderNotificationsSection();
    if (_currentTab === 'security') renderSecuritySection();
    if (_currentTab === 'api')      renderApiSection();
  }

  /* ────────────────────────────────────────────────────────
     DOM helpers
  ──────────────────────────────────────────────────────── */
  function getVal(elId)  {
    const el = document.getElementById(elId);
    return el ? el.value : '';
  }
  function setVal(elId, value) {
    const el = document.getElementById(elId);
    if (el) el.value = value ?? '';
  }
  function getChecked(elId) {
    const el = document.getElementById(elId);
    return el ? el.checked : false;
  }
  function setChecked(elId, value) {
    const el = document.getElementById(elId);
    if (el) el.checked = Boolean(value);
  }

  /* ────────────────────────────────────────────────────────
     Dirty tracking
  ──────────────────────────────────────────────────────── */
  function markDirty() { _isDirty = true; }

  function bindDirtyTracking() {
    const container = document.getElementById('settingsRoot');
    if (!container) return;
    container.addEventListener('change', markDirty);
    container.addEventListener('input', markDirty);
  }

  /* ────────────────────────────────────────────────────────
     Bind all events
  ──────────────────────────────────────────────────────── */
  function bindEvents() {
    /* Tab buttons */
    document.querySelectorAll('.settings-tab-btn').forEach(btn => {
      btn.addEventListener('click', () => switchTab(btn.dataset.tab));
    });

    /* Save / Reset */
    document.getElementById('settings-save-btn')?.addEventListener('click', handleSave);
    document.getElementById('settings-reset-btn')?.addEventListener('click', handleReset);
    document.getElementById('reset-confirm-btn')?.addEventListener('click', confirmReset);

    /* Change password */
    document.getElementById('open-pw-modal-btn')?.addEventListener('click', openPasswordModal);
    document.getElementById('pw-submit-btn')?.addEventListener('click', submitPasswordChange);

    /* Password strength meter */
    document.getElementById('pw-new')?.addEventListener('input', e => checkPasswordStrength(e.target.value));

    /* API re-ping button */
    document.getElementById('api-recheck-btn')?.addEventListener('click', renderApiSection);

    /* Warn on page unload if dirty */
    window.addEventListener('beforeunload', e => {
      if (_isDirty) { e.preventDefault(); e.returnValue = ''; }
    });

    bindDirtyTracking();
  }

  /* ────────────────────────────────────────────────────────
     Init
  ──────────────────────────────────────────────────────── */
  function init() {
    renderAllSections();
    switchTab('account');
    bindEvents();

    /* Record last login time when first loading settings */
    const saved = loadSaved();
    if (!saved.security?.lastLogin) {
      saveToDisk({ security: { lastLogin: new Date().toISOString() } });
    }
  }

  /* Public API */
  return { init, switchTab, handleSave, handleReset };
})();
