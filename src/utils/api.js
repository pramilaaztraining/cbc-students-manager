/**
 * ============================================================================
 * @file src/utils/api.js
 * @description Shared HTTP API helper for CBC Manager Portal. Provides
 * `API_BASE_URL`, `resolveApiUrl`, `parseJsonSafely`, in-memory/storage auth
 * token helpers (`setMemoryAuthToken`, `clearMemoryAuthToken`,
 * `getMemoryAuthToken`), JSON/text request helper (`apiFetch`), and binary/blob
 * request helper (`apiFetchBlob`) with automatic header merging.
 * ============================================================================
 */

export const API_BASE_URL = String(process.env.REACT_APP_API_BASE_URL || '')
  .trim()
  .replace(/\/+$/, '');

let memoryAuthToken = '';

/**
 * Checks whether `window.localStorage` is usable in the current environment.
 *
 * @returns {Storage|null}
 */
const getSafeLocalStorage = () => {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage || null;
  } catch {
    return null;
  }
};

/**
 * Resolves a relative API path or full URL into a fetchable URL.
 *
 * @param {string} endpoint
 * @returns {string}
 */
export const resolveApiUrl = (endpoint) => {
  const raw = String(endpoint || '').trim();
  if (!raw) return API_BASE_URL || '';
  if (/^https?:\/\//i.test(raw)) {
    return raw;
  }
  const cleanPath = raw.startsWith('/') ? raw : `/${raw}`;
  return API_BASE_URL ? `${API_BASE_URL}${cleanPath}` : cleanPath;
};

/**
 * Safely parses a JSON string or returns a fallback value on invalid JSON.
 *
 * @param {string} text
 * @param {*} [fallback=null]
 * @returns {*}
 */
export const parseJsonSafely = (text, fallback = null) => {
  if (typeof text !== 'string') return text ?? fallback;
  const trimmed = text.trim();
  if (!trimmed) return fallback;
  try {
    return JSON.parse(trimmed);
  } catch {
    return fallback;
  }
};

/**
 * Updates the in-memory session token (and syncs `localStorage` when available).
 *
 * @param {string|null|undefined} token
 */
export const setMemoryAuthToken = (token) => {
  const cleaned = String(token || '').trim();
  memoryAuthToken =
    !cleaned || cleaned === 'null' || cleaned === 'undefined' ? '' : cleaned;

  const storage = getSafeLocalStorage();
  if (!storage) return;

  try {
    if (memoryAuthToken) {
      storage.setItem('token', memoryAuthToken);
    } else {
      storage.removeItem('token');
    }
  } catch {
    // Ignore storage quota or restricted-context errors
  }
};

/**
 * Clears any in-memory and stored auth tokens.
 */
export const clearMemoryAuthToken = () => {
  memoryAuthToken = '';
  const storage = getSafeLocalStorage();
  if (!storage) return;

  try {
    storage.removeItem('token');
    storage.removeItem('authToken');
    storage.removeItem('cbc_token');
  } catch {
    // Ignore storage errors
  }
};

/**
 * Resolves a token from memory or `localStorage`, ignoring empty or
 * stringified null/undefined values.
 *
 * @returns {string}
 */
export const getMemoryAuthToken = () => {
  if (memoryAuthToken) return memoryAuthToken;

  const storage = getSafeLocalStorage();
  if (!storage) return '';

  try {
    const raw =
      storage.getItem('token') ||
      storage.getItem('authToken') ||
      storage.getItem('cbc_token') ||
      '';
    const trimmed = String(raw).trim();
    if (!trimmed || trimmed === 'null' || trimmed === 'undefined') {
      return '';
    }
    memoryAuthToken = trimmed;
    return trimmed;
  } catch {
    return '';
  }
};

/**
 * Normalizes `Headers`, tuple arrays, or plain objects into a lowercase-key map.
 *
 * @param {HeadersInit|undefined} rawHeaders
 * @returns {Record<string, string>}
 */
const normalizeHeaders = (rawHeaders) => {
  const normalized = {};
  if (!rawHeaders) return normalized;

  if (typeof Headers !== 'undefined' && rawHeaders instanceof Headers) {
    rawHeaders.forEach((value, key) => {
      if (value !== undefined && value !== null && String(value).trim() !== '') {
        normalized[String(key).toLowerCase()] = String(value).trim();
      }
    });
    return normalized;
  }

  if (Array.isArray(rawHeaders)) {
    for (const entry of rawHeaders) {
      if (Array.isArray(entry) && entry.length >= 2) {
        const [k, v] = entry;
        if (k && v !== undefined && v !== null && String(v).trim() !== '') {
          normalized[String(k).toLowerCase()] = String(v).trim();
        }
      }
    }
    return normalized;
  }

  if (typeof rawHeaders === 'object') {
    for (const [k, v] of Object.entries(rawHeaders)) {
      if (k && v !== undefined && v !== null && String(v).trim() !== '') {
        normalized[String(k).toLowerCase()] = String(v).trim();
      }
    }
  }

  return normalized;
};

/**
 * Converts a lowercase-key header map into canonical header names.
 *
 * @param {Record<string, string>} headerMap
 * @returns {Record<string, string>}
 */
const toHeaderObject = (headerMap) => {
  const output = {};
  for (const [key, value] of Object.entries(headerMap)) {
    const canonicalKey = key
      .split('-')
      .map((part) => (part ? part[0].toUpperCase() + part.slice(1) : ''))
      .join('-');
    output[canonicalKey] = value;
  }
  return output;
};

/**
 * Builds merged headers for `apiFetch` and `apiFetchBlob`, attaching a stored
 * Bearer token when `Authorization` is not explicitly provided.
 *
 * @param {HeadersInit|undefined} callerHeaders
 * @param {*} body
 * @param {boolean} [includeJsonContentType=true]
 * @returns {Record<string, string>}
 */
const buildMergedHeaders = (callerHeaders, body, includeJsonContentType = true) => {
  const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;
  const mergedMap = {};

  if (includeJsonContentType && !isFormData) {
    mergedMap['content-type'] = 'application/json';
  }

  Object.assign(mergedMap, normalizeHeaders(callerHeaders));

  if (!mergedMap.authorization) {
    const token = getMemoryAuthToken();
    if (token) {
      mergedMap.authorization = `Bearer ${token}`;
    }
  }

  return toHeaderObject(mergedMap);
};

/**
 * Executes a `fetch` request and parses JSON or plain text responses.
 *
 * @param {string} endpoint
 * @param {RequestInit} [options={}]
 * @returns {Promise<any>}
 */
export const apiFetch = async (endpoint, options = {}) => {
  const { headers: callerHeaders, body, ...restOptions } = options;

  const response = await fetch(resolveApiUrl(endpoint), {
    ...restOptions,
    body,
    headers: buildMergedHeaders(callerHeaders, body, true),
  });

  const rawText = await response.text().catch(() => '');
  const contentType = response.headers.get('content-type') || '';
  const payload =
    contentType.includes('application/json') || /^\s*[{[]/.test(rawText)
      ? parseJsonSafely(rawText, {})
      : rawText;

  if (!response.ok) {
    const errorMessage =
      (typeof payload === 'object' &&
        payload !== null &&
        (payload.error || payload.message)) ||
      (typeof payload === 'string' && payload.trim()) ||
      `Request failed with status ${response.status}`;

    const err = new Error(errorMessage);
    err.status = response.status;
    err.data = payload;
    if (typeof payload === 'object' && payload !== null && payload.code) {
      err.code = payload.code;
    }
    throw err;
  }

  return payload;
};

/**
 * Executes a binary `fetch` request and returns a `Blob` (for downloads,
 * previews, or media/PDF/Excel responses).
 *
 * @param {string} endpoint
 * @param {RequestInit} [options={}]
 * @returns {Promise<Blob>}
 */
export const apiFetchBlob = async (endpoint, options = {}) => {
  const { headers: callerHeaders, body, ...restOptions } = options;

  const response = await fetch(resolveApiUrl(endpoint), {
    ...restOptions,
    body,
    headers: buildMergedHeaders(callerHeaders, body, false),
  });

  if (!response.ok) {
    const rawText = await response.text().catch(() => '');
    const parsed = parseJsonSafely(rawText, null);
    const errorMessage =
      (typeof parsed === 'object' &&
        parsed !== null &&
        (parsed.error || parsed.message)) ||
      (typeof rawText === 'string' && rawText.trim()) ||
      `Download failed with status ${response.status}`;

    const err = new Error(errorMessage);
    err.status = response.status;
    err.data = parsed ?? rawText;
    if (typeof parsed === 'object' && parsed !== null && parsed.code) {
      err.code = parsed.code;
    }
    throw err;
  }

  return response.blob();
};

export default apiFetch;