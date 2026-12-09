/**
 * ============================================================================
 * @file src/utils/api.js
 * @description Shared API base URL resolver, endpoint URL builder, safe JSON
 *              parser, and authenticated HTTP fetch helpers (JSON & Blob)
 *              for CBC Students Manager.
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

export function getStoredAuthToken() {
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

/**
 * Extracts a filename from a `Content-Disposition` response header if present.
 */
function extractFilenameFromDisposition(disposition = '') {
  if (!disposition) return '';
  const utf8Match = disposition.match(/filename\*=UTF-8''([^;]+)/i);
  if (utf8Match && utf8Match[1]) {
    try {
      return decodeURIComponent(utf8Match[1].trim());
    } catch {
      return utf8Match[1].trim();
    }
  }
  const plainMatch = disposition.match(/filename="?([^";]+)"?/i);
  if (plainMatch && plainMatch[1]) {
    try {
      return decodeURIComponent(plainMatch[1].trim());
    } catch {
      return plainMatch[1].trim();
    }
  }
  return '';
}

/**
 * Authenticated fetch helper for binary file downloads (PDF, images, Office docs).
 * Returns `{ blob, filename, contentType }` directly from `response.blob()`
 * without passing binary bytes through `.text()`.
 */
export async function apiFetchBlob(endpoint, options = {}) {
  const token = getStoredAuthToken();
  const headers = {
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {}),
  };

  const response = await fetch(resolveApiUrl(endpoint), {
    ...options,
    headers,
  });

  if (!response.ok) {
    const payload = await parseJsonSafely(response, null);
    const message =
      (payload && typeof payload === 'object' && (payload.error || payload.message)) ||
      (typeof payload === 'string' && payload) ||
      `Download failed with status ${response.status}.`;
    const err = new Error(message);
    err.status = response.status;
    err.data = payload;
    throw err;
  }

  const blob = await response.blob();
  const contentDisposition = response.headers.get('content-disposition') || '';
  const filename = extractFilenameFromDisposition(contentDisposition);
  const contentType =
    response.headers.get('content-type') || blob.type || 'application/octet-stream';

  return { blob, filename, contentType };
}

export async function apiFetch(endpoint, options = {}) {
  if (options.responseType === 'blob') {
    const { responseType, ...restOptions } = options;
    return apiFetchBlob(endpoint, restOptions);
  }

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