export const API_BASE_URL = (
  process.env.REACT_APP_API_URL || 'http://localhost:5000'
).replace(/\/+$/, '');

export function resolveApiUrl(path = '') {
  if (!path) return API_BASE_URL;
  const trimmed = String(path).trim();
  if (/^(https?:\/\/|data:|blob:)/i.test(trimmed)) return trimmed;
  return `${API_BASE_URL}${trimmed.startsWith('/') ? '' : '/'}${trimmed}`;
}

export async function apiFetch(endpoint, options = {}) {
  const url = resolveApiUrl(endpoint);
  const headers = { ...(options.headers || {}) };

  if (options.body instanceof FormData) {
    delete headers['Content-Type'];
  }

  return fetch(url, {
    ...options,
    headers,
  });
}