function getApiBaseUrl() {
  if (typeof CONFIG !== 'undefined' && CONFIG.API_BASE_URL) {
    return CONFIG.API_BASE_URL;
  }

  return 'https://api-loukbontor.g2.ant.com.kh/api';
}

function buildApiUrl(endpoint) {
  const normalizedEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
  return `${getApiBaseUrl()}${normalizedEndpoint}`;
}

function getAuthToken() {
  return localStorage.getItem('token');
}

function getAuthHeaders(extraHeaders = {}) {
  const token = getAuthToken();

  if (!token) {
    return extraHeaders;
  }

  return {
    ...extraHeaders,
    Authorization: `Bearer ${token}`,
  };
}

function tokenExists() {
  return Boolean(getAuthToken());
}

/**
 * Unwrap API envelope: { result, code, message, data }
 * Returns the inner `data` payload when present.
 */
function normalizeApiData(responseData) {
  if (responseData && typeof responseData === 'object' && 'data' in responseData) {
    return responseData.data;
  }

  return responseData;
}

/**
 * Normalize list endpoints that may return:
 * - an array
 * - { data: [...] }
 * - { products|categories|items: [...] }
 */
function normalizeApiList(payload, keys = []) {
  const data = normalizeApiData(payload);

  if (Array.isArray(data)) {
    return data;
  }

  if (!data || typeof data !== 'object') {
    return [];
  }

  if (Array.isArray(data.data)) {
    return data.data;
  }

  for (const key of keys) {
    if (Array.isArray(data[key])) {
      return data[key];
    }
  }

  return [];
}

function normalizeApiItem(payload) {
  const data = normalizeApiData(payload);

  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    return null;
  }

  if (data.data && typeof data.data === 'object' && !Array.isArray(data.data)) {
    return data.data;
  }

  return data;
}

function getApiErrorMessage(data, status) {
  if (data && typeof data === 'object') {
    if (typeof data.message === 'string' && data.message.trim()) {
      return data.message;
    }

    if (typeof data.error === 'string' && data.error.trim()) {
      return data.error;
    }
  }

  return `Request failed with status ${status}`;
}

function assertApiSuccess(data, status) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    return;
  }

  if ('result' in data && data.result === false) {
    throw new Error(getApiErrorMessage(data, status));
  }

  if ('success' in data && data.success === false) {
    throw new Error(getApiErrorMessage(data, status));
  }
}

async function apiRequest(endpoint, options = {}) {
  const method = (options.method || 'GET').toUpperCase();
  const hasBody = options.body !== undefined && options.body !== null;
  const headers = {
    Accept: 'application/json',
    ...(options.headers || {}),
  };

  if (tokenExists() && !headers.Authorization) {
    headers.Authorization = `Bearer ${getAuthToken()}`;
  }

  if (hasBody && !headers['Content-Type'] && !(options.body instanceof FormData) && !(options.body instanceof URLSearchParams)) {
    headers['Content-Type'] = 'application/json';
  }

  const requestConfig = {
    ...options,
    method,
    headers,
  };

  if (hasBody) {
    if (typeof options.body === 'object' && !(options.body instanceof FormData) && !(options.body instanceof URLSearchParams) && !(options.body instanceof Blob)) {
      requestConfig.body = JSON.stringify(options.body);
    } else {
      requestConfig.body = options.body;
    }
  }

  try {
    const response = await fetch(buildApiUrl(endpoint), requestConfig);
    const contentType = response.headers.get('content-type') || '';
    const data = contentType.includes('application/json') ? await response.json() : await response.text();

    if (!response.ok) {
      throw new Error(getApiErrorMessage(data, response.status));
    }

    if (typeof data === 'object') {
      assertApiSuccess(data, response.status);
    }

    return normalizeApiData(data);
  } catch (error) {
    console.error(`API request failed for ${method} ${endpoint}:`, error);
    throw error;
  }
}

async function apiGet(endpoint, options = {}) {
  return apiRequest(endpoint, { ...options, method: 'GET' });
}

async function apiPost(endpoint, body, options = {}) {
  return apiRequest(endpoint, { ...options, method: 'POST', body });
}

async function apiPut(endpoint, body, options = {}) {
  return apiRequest(endpoint, { ...options, method: 'PUT', body });
}

async function apiPatch(endpoint, body, options = {}) {
  return apiRequest(endpoint, { ...options, method: 'PATCH', body });
}

async function apiDelete(endpoint, options = {}) {
  return apiRequest(endpoint, { ...options, method: 'DELETE' });
}

// Example usage:
// apiGet('/products')
// apiPost('/products', { name: 'Laptop', price: 999 })
// apiPut('/products/1', { name: 'Updated Laptop', price: 1099 })
// apiPatch('/products/1', { price: 899 })
// apiDelete('/products/1')
