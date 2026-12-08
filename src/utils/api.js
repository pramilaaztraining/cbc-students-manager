
/**
 * ============================================================================
 * @file src/utils/api.js
 * @description Shared API base URL resolver, endpoint URL builder, safe JSON
 * parser, and authenticated HTTP fetch helper for CBC Students Manager.
 * ============================================================================
 */

const TOKEN_STORAGE_KEYS = ['token', 'authToken', 'cbc_token', 'jwt'];

export const API_BASE_URL = String(
  (typeof process !== 'undefined' &&
    process.env &&
    (process.env.REACT_APP_API_BASE_URL || process.env.REACT_APP_API_URL)) ||
    ''
)
  .trim()
  .replace(/\/+$/, '');

export function resolveApiUrl(pathOrUrl = '') {
  const raw = String(pathOrUrl || '').trim();
  if (!raw) {
    return API_BASE_URL;
  }

  if (/^(https?:|data:|blob:)/i.test(raw)) {
    return raw;
  }

  const normalizedPath = raw.startsWith('/') ? raw : `/${raw}`;
  return API_BASE_URL ? `${API_BASE_URL}${normalizedPath}` : normalizedPath;
}

function getStoredAuthToken() {
  if (typeof window === 'undefined' || !window.localStorage) {
    return '';
  }

  for (const key of TOKEN_STORAGE_KEYS) {
    const value = window.localStorage.getItem(key);
    if (value && String(value).trim()) {
      return String(value).trim();
    }
  }

  return '';
}

export async function parseJsonSafely(input, fallback = {}) {
  if (input === null || input === undefined) {
    return fallback;
  }

  if (typeof input === 'string') {
    const trimmed = input.trim();
    if (!trimmed) return fallback;
    try {
      return JSON.parse(trimmed);
    } catch {
      return trimmed;
    }
  }

  if (typeof input.text === 'function') {
    const rawText = await input.text();
    const trimmed = rawText.trim();
    if (!trimmed) return fallback;
    try {
      return JSON.parse(trimmed);
    } catch {
      return trimmed;
    }
  }

  return fallback;
}

export async function apiFetch(endpoint, options = {}) {
  const token = getStoredAuthToken();
  const isFormData =
    typeof FormData !== 'undefined' && options.body instanceof FormData;

  const headers = {
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {}),
  };

  const response = await fetch(resolveApiUrl(endpoint), {
    ...options,
    headers,
  });

  const payload = await parseJsonSafely(response, null);

  if (!response.ok) {
    const message =
      (payload && typeof payload === 'object' && (payload.error || payload.message)) ||
      (typeof payload === 'string' && payload) ||
      `Request failed with status ${response.status}.`;
    const err = new Error(message);
    err.status = response.status;
    err.data = payload;
    if (payload && typeof payload === 'object' && payload.code) {
      err.code = payload.code;
    }
    throw err;
  }

  return payload;
}

export default apiFetch;
