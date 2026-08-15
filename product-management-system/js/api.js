// Simple API wrapper (placeholder)
async function apiFetch(path, opts = {}) {
    const res = await fetch(CONFIG.apiBase + path, opts);
    return res.json();
}
