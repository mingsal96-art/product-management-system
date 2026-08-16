/* =========================================================
   session.js  — Product Admin | Session & Navbar Manager
   =========================================================
   Responsibilities:
   ▸ Bootstrap topbar user info (avatar, name, role badge)
   ▸ Wire sidebar & topbar logout buttons → modal
   ▸ Logout confirmation modal flow (API → clear → redirect)
   ▸ Session heartbeat: detect expiry while page is open
   ▸ 401 detection from API responses → auto-redirect
   ▸ Reusable across Dashboard, Products, Categories,
     Profile, and Settings — just call Session.init()
   ========================================================= */

const Session = (() => {

  /* ────────────────────────────────────────────────────────
     Constants
  ──────────────────────────────────────────────────────── */
  const HEARTBEAT_INTERVAL_MS = 60 * 1000;   // check every 60 s
  let _heartbeatTimer = null;
  let _logoutModal    = null;

  /* ────────────────────────────────────────────────────────
     Navbar user info
  ──────────────────────────────────────────────────────── */
  function populateNavbar() {
    const user = Auth.getUser() || {};
    const name = (
      user.name        ||
      user.full_name   ||
      user.first_name  ||
      user.username    ||
      user.email       ||
      'User'
    ).trim();

    const role  = Auth.getRole();
    const email = user.email || '';

    /* Avatar initial */
    const avatarEl = document.getElementById('userAvatar');
    if (avatarEl) avatarEl.textContent = name.charAt(0).toUpperCase();

    /* Name label */
    const nameEl = document.getElementById('userNameDisplay');
    if (nameEl) nameEl.textContent = name;

    /* Optional: role badge in dropdown */
    const roleEl = document.getElementById('userRoleDisplay');
    if (roleEl) {
      roleEl.textContent = _roleLabel(role);
      roleEl.className   = `badge ${_roleBadgeClass(role)} ms-1`;
    }

    /* Optional: email in dropdown */
    const emailEl = document.getElementById('userEmailDisplay');
    if (emailEl) emailEl.textContent = email;

    /* Optional: full name header in dropdown */
    const fullNameEl = document.getElementById('userFullNameDisplay');
    if (fullNameEl) fullNameEl.textContent = name;
  }

  function _roleLabel(role) {
    const map = { admin: 'Admin', user: 'User', manager: 'Manager', viewer: 'Viewer' };
    return map[role] || 'User';
  }

  function _roleBadgeClass(role) {
    const map = {
      admin:   'bg-danger',
      manager: 'bg-warning text-dark',
      user:    'bg-secondary',
      viewer:  'bg-light text-dark border',
    };
    return map[role] || 'bg-secondary';
  }

  /* ────────────────────────────────────────────────────────
     Logout confirmation modal
  ──────────────────────────────────────────────────────── */
  function _ensureLogoutModal() {
    if (document.getElementById('logoutConfirmModal')) return;

    const el = document.createElement('div');
    el.innerHTML = `
      <div class="modal fade" id="logoutConfirmModal" tabindex="-1"
           aria-labelledby="logoutModalLabel" aria-hidden="true">
        <div class="modal-dialog modal-dialog-centered" style="max-width:420px;">
          <div class="modal-content rounded-4 border-0 shadow-lg">
            <div class="modal-header border-0 px-4 pt-4 pb-0">
              <div class="d-flex align-items-center gap-3 w-100">
                <div class="logout-modal-icon">🚪</div>
                <div>
                  <h5 class="modal-title fw-bold mb-0" id="logoutModalLabel">Sign Out?</h5>
                  <p class="text-muted mb-0" style="font-size:.83rem;" id="logoutModalSub">
                    You will be redirected to the login page.
                  </p>
                </div>
              </div>
              <button type="button" class="btn-close ms-auto" data-bs-dismiss="modal"
                aria-label="Close"></button>
            </div>

            <div class="modal-body px-4 py-3">
              <div class="logout-user-card rounded-3 p-3 d-flex align-items-center gap-3">
                <div class="logout-avatar" id="logoutAvatarLetter">U</div>
                <div class="min-w-0">
                  <div class="fw-semibold" id="logoutUserName" style="font-size:.92rem;">User</div>
                  <div class="text-muted" id="logoutUserEmail" style="font-size:.8rem;">—</div>
                </div>
              </div>
            </div>

            <div class="modal-footer border-0 px-4 pb-4 pt-0 gap-2">
              <button type="button" class="btn btn-light rounded-3 px-4 fw-semibold flex-grow-1"
                data-bs-dismiss="modal" id="logoutCancelBtn">
                Cancel
              </button>
              <button type="button" class="btn btn-danger rounded-3 px-4 fw-bold flex-grow-1"
                id="logoutConfirmBtn">
                <span class="spinner-border spinner-border-sm d-none me-1"
                      id="logoutSpinner" role="status"></span>
                Sign Out
              </button>
            </div>
          </div>
        </div>
      </div>

      <style>
        .logout-modal-icon {
          width:48px; height:48px; border-radius:14px;
          background:linear-gradient(135deg,#ef4444,#dc2626);
          display:inline-flex; align-items:center;
          justify-content:center; font-size:1.4rem;
          flex-shrink:0;
        }
        .logout-user-card {
          background:#f8fafc; border:1px solid #e2e8f0;
        }
        .logout-avatar {
          width:42px; height:42px; border-radius:50%;
          background:linear-gradient(135deg,#0d6efd,#6366f1);
          color:#fff; font-size:1.1rem; font-weight:800;
          display:inline-flex; align-items:center;
          justify-content:center; flex-shrink:0;
        }
        #logoutConfirmBtn:disabled { opacity:.7; cursor:not-allowed; }
      </style>`;
    document.body.appendChild(el.firstElementChild);
    /* Also inject the style (second child) */
    document.head.appendChild(el.lastElementChild);
  }

  function openLogoutModal() {
    _ensureLogoutModal();

    const user  = Auth.getUser() || {};
    const name  = user.name || user.full_name || user.first_name || user.email || 'User';
    const email = user.email || '—';

    const avatarEl = document.getElementById('logoutAvatarLetter');
    const nameEl   = document.getElementById('logoutUserName');
    const emailEl  = document.getElementById('logoutUserEmail');
    if (avatarEl) avatarEl.textContent = name.charAt(0).toUpperCase();
    if (nameEl)   nameEl.textContent   = name;
    if (emailEl)  emailEl.textContent  = email;

    _logoutModal = bootstrap.Modal.getOrCreateInstance(
      document.getElementById('logoutConfirmModal')
    );
    _logoutModal.show();

    /* Bind confirm button once */
    const confirmBtn = document.getElementById('logoutConfirmBtn');
    if (confirmBtn) {
      /* Remove old listener to avoid duplicate fires */
      const fresh = confirmBtn.cloneNode(true);
      confirmBtn.replaceWith(fresh);
      fresh.addEventListener('click', _executeLogout);
    }
  }

  async function _executeLogout() {
    const btn     = document.getElementById('logoutConfirmBtn');
    const spinner = document.getElementById('logoutSpinner');

    if (btn)     { btn.disabled = true; btn.innerHTML = '<span class="spinner-border spinner-border-sm me-2" role="status"></span>Signing out…'; }
    if (spinner) spinner.classList.remove('d-none');

    await Auth.logout({ skipApi: false, redirectTo: 'index.html' });
    /* Auth.logout redirects — code below won't execute in normal flow */
  }

  /* ────────────────────────────────────────────────────────
     Wire logout triggers
  ──────────────────────────────────────────────────────── */
  function bindLogoutButtons() {
    const triggers = [
      'sidebarLogoutButton',
      'topbarLogoutButton',
      'navbarLogoutButton',
      'mobileLogoutButton',
    ];

    triggers.forEach(id => {
      document.getElementById(id)?.addEventListener('click', openLogoutModal);
    });

    /* Also catch any element with data-action="logout" */
    document.querySelectorAll('[data-action="logout"]').forEach(el => {
      el.addEventListener('click', openLogoutModal);
    });
  }

  /* ────────────────────────────────────────────────────────
     Session heartbeat — detects expiry while page is open
  ──────────────────────────────────────────────────────── */
  function startHeartbeat() {
    stopHeartbeat();
    _heartbeatTimer = setInterval(() => {
      if (!Auth.isAuthenticated()) {
        stopHeartbeat();
        if (typeof showError === 'function') {
          showError('Session expired. Redirecting to login…');
        }
        setTimeout(() => {
          Auth.logout({ skipApi: true, redirectTo: 'index.html' });
        }, 2000);
      }
    }, HEARTBEAT_INTERVAL_MS);
  }

  function stopHeartbeat() {
    if (_heartbeatTimer) {
      clearInterval(_heartbeatTimer);
      _heartbeatTimer = null;
    }
  }

  /* ────────────────────────────────────────────────────────
     Global 401 / 403 intercept
     Patch the global apiRequest to catch auth errors
  ──────────────────────────────────────────────────────── */
  function _install401Interceptor() {
    if (typeof apiRequest !== 'function') return;

    const _original = apiRequest;
    /* Redefine the global — works because api.js uses plain function declarations */
    window._apiRequestOriginal = _original;
    window.apiRequest = async function interceptedApiRequest(endpoint, options = {}) {
      try {
        return await _original(endpoint, options);
      } catch (err) {
        const msg = (err?.message || '').toLowerCase();
        if (
          msg.includes('401') ||
          msg.includes('403') ||
          msg.includes('unauthenticated') ||
          msg.includes('unauthorized')
        ) {
          Auth.handleUnauthorized();
        }
        throw err;
      }
    };
  }

  /* ────────────────────────────────────────────────────────
     Init — call once per protected page
  ──────────────────────────────────────────────────────── */
  function init() {
    /* 1. Guard — redirect if not authenticated */
    if (!Auth.checkAuth()) return;

    /* 2. Populate navbar */
    populateNavbar();

    /* 3. Wire logout buttons */
    bindLogoutButtons();

    /* 4. Install 401 interceptor */
    _install401Interceptor();

    /* 5. Start heartbeat */
    startHeartbeat();
  }

  /* Public API */
  return {
    init,
    populateNavbar,
    openLogoutModal,
    bindLogoutButtons,
    startHeartbeat,
    stopHeartbeat,
  };
})();
