/* =========================================================
   utils.js — shared helpers
   showLoading / hideLoading / showToast / showError / showSuccess
   formatDate / formatPrice / escapeHTML
========================================================= */

function showLoading(target) {
  const el = typeof target === 'string' ? document.querySelector(target) : target;
  if (!el) return;
  el.innerHTML = `
    <div class="text-center py-5">
      <div class="spinner-border text-primary" role="status"></div>
      <p class="mt-2 mb-0 text-muted">Loading products...</p>
    </div>`;
}

function hideLoading(target) {
  const el = typeof target === 'string' ? document.querySelector(target) : target;
  if (!el) return;

  // Only clear when the element still shows the loading spinner,
  // so successful renders are not wiped in finally blocks.
  const loader = el.querySelector('.spinner-border');
  if (!loader) return;

  const isLoadingOnly = el.children.length === 1 && el.firstElementChild?.contains(loader);
  if (isLoadingOnly) {
    el.innerHTML = '';
  } else {
    loader.closest('.text-center')?.remove();
  }
}

function ensureToastHost() {
  let host = document.getElementById('toastHost');
  if (!host) {
    host = document.createElement('div');
    host.id = 'toastHost';
    host.className = 'toast-host';
    document.body.appendChild(host);
  }
  return host;
}

function showToast(message, variant = 'success') {
  const host = ensureToastHost();
  const toast = document.createElement('div');
  toast.className = `ledger-toast ledger-toast--${variant}`;
  toast.innerHTML = `
    <span class="ledger-toast__mark">${variant === 'error' ? '✕' : variant === 'warn' ? '!' : '✓'}</span>
    <span class="ledger-toast__msg">${escapeHTML(message)}</span>`;
  host.appendChild(toast);
  requestAnimationFrame(() => toast.classList.add('is-in'));
  setTimeout(() => {
    toast.classList.remove('is-in');
    setTimeout(() => toast.remove(), 250);
  }, 3200);
}

function showError(message) { showToast(message, 'error'); }
function showSuccess(message) { showToast(message, 'success'); }

function debounce(fn, delay = 300) {
  let timeoutId = null;

  return (...args) => {
    if (timeoutId) {
      clearTimeout(timeoutId);
    }

    timeoutId = setTimeout(() => {
      fn(...args);
    }, delay);
  };
}

function formatDate(dateInput) {
  const d = new Date(dateInput);
  if (isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: '2-digit' });
}

function formatPrice(value) {
  const n = Number(value);
  if (isNaN(n)) return '$0.00';
  return n.toLocaleString('en-US', { style: 'currency', currency: 'USD' });
}

function escapeHTML(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}