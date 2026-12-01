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

// Wrapper around fetch that resolves API endpoints and lets the browser set multipart boundaries for FormData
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