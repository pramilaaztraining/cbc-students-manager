/**
 * ============================================================================
 * Frontend API Client Utility (`src/utils/api.js`)
 * ============================================================================
 * Resolves local vs. production API base URLs, handles FormData boundaries,
 * enforces a client-side request timeout so buttons never stay stuck in
 * loading states, and safely parses JSON responses.
 * ============================================================================
 */

const DEFAULT_TIMEOUT_MS = 12000;

// Determine the default backend base URL depending on whether the app is running locally or on Vercel
const getDefaultBaseUrl = () => {
  if (typeof window !== 'undefined') {
    const host = window.location.hostname;
    if (host === 'localhost' || host === '127.0.0.1') {
      return 'http://localhost:5000';
    }
  }
  return '';
};

// Use REACT_APP_API_URL when configured; otherwise use localhost:5000 locally or relative '/api' routes in production
export const API_BASE_URL = (
  process.env.REACT_APP_API_URL || getDefaultBaseUrl()
).replace(/\/+$/, '');

// Build a full request or media URL while preserving absolute, data, and blob URLs
export function resolveApiUrl(path = '') {
  if (!path) return API_BASE_URL;
  const trimmed = String(path).trim();
  if (/^(https?:\/\/|data:|blob:)/i.test(trimmed)) return trimmed;
  return `${API_BASE_URL}${trimmed.startsWith('/') ? '' : '/'}${trimmed}`;
}

// Safely parse JSON from a Response without throwing "Unexpected end of JSON input" on empty bodies
export async function parseJsonSafely(response) {
  const rawText = await response.text();
  if (!rawText || !rawText.trim()) {
    return {};
  }
  try {
    return JSON.parse(rawText);
  } catch {
    throw new Error(
      `Server returned a non-JSON response (HTTP ${response.status}). Verify Vercel API routing or REACT_APP_API_URL.`
    );
  }
}

/**
 * Wrapper around `fetch` that resolves API endpoints, strips manual `Content-Type`
 * on `FormData` bodies, and aborts hung requests after `timeoutMs` (default 12s)
 * so login/submit buttons never remain stuck indefinitely.
 *
 * @param {string} endpoint - Relative API path or absolute URL
 * @param {RequestInit & { timeoutMs?: number }} [options] - Fetch options
 * @returns {Promise<Response>}
 */
export async function apiFetch(endpoint, options = {}) {
  const url = resolveApiUrl(endpoint);
  const { timeoutMs = DEFAULT_TIMEOUT_MS, signal: externalSignal, ...fetchOptions } = options;
  const headers = { ...(fetchOptions.headers || {}) };

  if (fetchOptions.body instanceof FormData) {
    delete headers['Content-Type'];
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  // Propagate caller abort signal if provided
  if (externalSignal) {
    if (externalSignal.aborted) {
      controller.abort();
    } else {
      externalSignal.addEventListener('abort', () => controller.abort(), { once: true });
    }
  }

  try {
    return await fetch(url, {
      ...fetchOptions,
      headers,
      signal: controller.signal,
    });
  } catch (err) {
    if (err?.name === 'AbortError') {
      throw new Error(
        'Server took too long to respond. Please ensure the backend server and PostgreSQL database are running.'
      );
    }
    throw err;
  } finally {
    clearTimeout(timeoutId);
  }
}

/**
 * Convenience helper that executes `apiFetch`, parses JSON safely, and throws
 * an `Error` populated with `data.error` / `data.message` on non-2xx responses.
 *
 * @param {string} endpoint - Relative API path or absolute URL
 * @param {RequestInit & { timeoutMs?: number }} [options] - Fetch options
 * @returns {Promise<any>}
 */
export async function apiJson(endpoint, options = {}) {
  const response = await apiFetch(endpoint, options);
  const data = await parseJsonSafely(response);

  if (!response.ok) {
    const err = new Error(
      data.error || data.message || `Request failed with status ${response.status}`
    );
    err.status = response.status;
    err.code = data.code;
    err.data = data;
    throw err;
  }

  return data;
}