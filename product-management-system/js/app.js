/* =========================================================
   app.js  — Product Admin | Login Page Controller
   =========================================================
   Handles:
   ▸ Login form submit (validation → API → redirect)
   ▸ Password show/hide toggle
   ▸ Loading / error states
   ▸ Auto-redirect if already authenticated
   ========================================================= */

const App = (() => {

  /* ────────────────────────────────────────────────────────
     Status banner
  ──────────────────────────────────────────────────────── */
  function setStatus(element, message, type = 'error') {
    if (!element) return;
    element.textContent = message;
    element.className   = 'alert mt-3';

    if (type === 'success') {
      element.classList.add('alert-success');
    } else {
      element.classList.add('alert-danger');
    }
    element.classList.remove('d-none');
  }

  function clearStatus(element) {
    if (!element) return;
    element.textContent = '';
    element.className   = 'alert mt-3 d-none';
  }

  /* ────────────────────────────────────────────────────────
     Loading state
  ──────────────────────────────────────────────────────── */
  function toggleLoginLoading(isLoading) {
    const btn     = document.getElementById('loginButton');
    const spinner = document.getElementById('loginSpinner');
    const text    = document.getElementById('loginButtonText');

    if (!btn) return;
    btn.disabled = isLoading;
    if (spinner) spinner.classList.toggle('d-none', !isLoading);
    if (text)    text.textContent = isLoading ? 'Signing in…' : 'Sign In';
  }

  /* ────────────────────────────────────────────────────────
     Field error helpers
  ──────────────────────────────────────────────────────── */
  function setFieldError(fieldId, errorId, message) {
    const field = document.getElementById(fieldId);
    const errEl = document.getElementById(errorId);
    if (errEl) errEl.textContent = message || '';
    if (field) {
      field.classList.toggle('is-invalid', Boolean(message));
      field.classList.toggle('is-valid',   !message && field.value.length > 0);
    }
  }

  function clearFieldErrors() {
    setFieldError('email',    'emailError',    '');
    setFieldError('password', 'passwordError', '');
  }

  /* ────────────────────────────────────────────────────────
     Password toggle
  ──────────────────────────────────────────────────────── */
  function bindPasswordToggle() {
    const pwInput  = document.getElementById('password');
    const toggleEl = document.getElementById('togglePassword');
    const iconEl   = document.getElementById('togglePasswordIcon');

    if (!pwInput || !toggleEl) return;

    toggleEl.addEventListener('click', () => {
      const isHidden = pwInput.type === 'password';
      pwInput.type   = isHidden ? 'text' : 'password';
      if (iconEl) iconEl.textContent = isHidden ? '🙈' : '👁️';
      toggleEl.setAttribute('aria-label', isHidden ? 'Hide password' : 'Show password');
      toggleEl.setAttribute('aria-pressed', isHidden ? 'true' : 'false');
    });
  }

  /* ────────────────────────────────────────────────────────
     Login form
  ──────────────────────────────────────────────────────── */
  function bindLoginForm() {
    const form       = document.getElementById('loginForm');
    const emailInput = document.getElementById('email');
    const pwInput    = document.getElementById('password');
    const statusEl   = document.getElementById('loginStatus');

    if (!form) return;

    /* Clear errors on input */
    emailInput?.addEventListener('input', () => {
      setFieldError('email', 'emailError', '');
      clearStatus(statusEl);
    });
    pwInput?.addEventListener('input', () => {
      setFieldError('password', 'passwordError', '');
      clearStatus(statusEl);
    });

    form.addEventListener('submit', async event => {
      event.preventDefault();
      clearFieldErrors();
      clearStatus(statusEl);

      const formData = {
        email:    (emailInput?.value || '').trim(),
        password:  pwInput?.value    || '',
      };

      /* Client-side validation */
      const validation = Validation.validateLoginForm(formData);

      if (!validation.valid) {
        if (validation.errors.email)    setFieldError('email',    'emailError',    validation.errors.email);
        if (validation.errors.password) setFieldError('password', 'passwordError', validation.errors.password);
        setStatus(statusEl, 'Please correct the highlighted fields.', 'error');
        return;
      }

      toggleLoginLoading(true);

      try {
        const result = await Auth.login(formData);

        if (!result.ok) {
          const msg = result.message || 'Invalid email or password. Please try again.';
          setStatus(statusEl, msg, 'error');
          if (typeof showError === 'function') showError(msg);

          /* Shake the form for visual feedback */
          form.classList.add('shake-anim');
          setTimeout(() => form.classList.remove('shake-anim'), 500);
          return;
        }

        /* ✅ Login success */
        setStatus(statusEl, '✓ Login successful! Redirecting…', 'success');
        if (typeof showSuccess === 'function') showSuccess('Welcome back!');

        /* Brief pause so user sees the success state */
        setTimeout(() => {
          window.location.href = 'dashboard.html';
        }, 600);

      } catch (err) {
        const msg = err?.message || 'Network error. Please check your connection.';
        setStatus(statusEl, msg, 'error');
        if (typeof showError === 'function') showError(msg);
      } finally {
        toggleLoginLoading(false);
      }
    });
  }

  /* ────────────────────────────────────────────────────────
     Init
  ──────────────────────────────────────────────────────── */
  function init() {
    /* Already logged in → skip login page */
    if (Auth.isAuthenticated()) {
      window.location.href = 'dashboard.html';
      return;
    }

    bindLoginForm();
    bindPasswordToggle();
  }

  /* Public API */
  return { init, setStatus, clearStatus, toggleLoginLoading };
})();

document.addEventListener('DOMContentLoaded', App.init);