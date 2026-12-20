/**
 * ============================================================================
 * @file src/utils/pdfWatermark.js
 * @description Client-side PDF retrieval, lazy `pdf-lib` watermarking, and
 *              preview/download helpers for Christ Bible College (CBC).
 *
 * Responsibilities:
 *  - Dynamically code-splits `pdf-lib` on demand so the initial bundle stays small.
 *  - Fetches PDFs using `resolveApiUrl` and attaches Bearer auth from `api.js`
 *    (with a `localStorage` fallback for environments that persist tokens) ONLY
 *    for authenticated `/api/...` routes—never for public static PDFs.
 *  - Prevents noisy 404 fallback spam and `:5000` port mismatches by serving
 *    explicit `/documents/` or `/books/` static paths directly from `PUBLIC_URL`
 *    (the frontend origin) instead of passing them through `resolveApiUrl`.
 *  - Stamps a diagonal "CHRIST BIBLE COLLEGE (CBC)" watermark and footer on
 *    every page, returning a short-lived Blob URL for modals, tabs, or downloads.
 *  - Provides `resolvePreviewSource` (guards against truncated Base64) and
 *    `applyJsPdfWatermark` (for client-generated `jsPDF` exports).
 * ============================================================================
 */

import { resolveApiUrl, getMemoryAuthToken } from './api';

const WATERMARK_TEXT = 'CHRIST BIBLE COLLEGE (CBC)';
const UUID_ONLY_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}(\.pdf)?$/i;

/** Cached promise for lazy-loaded `pdf-lib` module to avoid duplicate imports. */
let pdfLibModulePromise = null;

/**
 * Lazily imports `pdf-lib` under a dedicated webpack chunk.
 * Resets the cached promise on failure so subsequent retries can recover.
 *
 * @returns {Promise<typeof import('pdf-lib')>}
 */
function loadPdfLib() {
  if (!pdfLibModulePromise) {
    pdfLibModulePromise = import(
      /* webpackChunkName: "pdf-lib-vendor" */ 'pdf-lib'
    ).catch((err) => {
      pdfLibModulePromise = null;
      throw err;
    });
  }
  return pdfLibModulePromise;
}

/**
 * Replaces ASCII control characters (`0x00`–`0x1F`) with spaces without
 * triggering ESLint's `no-control-regex` rule.
 *
 * @param {string} text
 * @returns {string}
 */
function stripControlCharacters(text) {
  return Array.from(String(text || ''))
    .map((char) => (char.charCodeAt(0) < 32 ? ' ' : char))
    .join('');
}

/**
 * Resolves the active JWT from `api.js` memory first (matching `AuthContext`),
 * falling back to `localStorage` if a deployment stores a token there.
 *
 * @returns {string}
 */
function getAuthToken() {
  const memoryToken =
    typeof getMemoryAuthToken === 'function'
      ? String(getMemoryAuthToken() || '').trim()
      : '';
  if (memoryToken) return memoryToken;

  if (typeof window === 'undefined') return '';
  try {
    const raw =
      window.localStorage.getItem('token') ||
      window.localStorage.getItem('authToken') ||
      window.localStorage.getItem('cbc_token') ||
      '';
    const trimmed = String(raw).trim();
    return !trimmed || trimmed === 'null' || trimmed === 'undefined'
      ? ''
      : trimmed;
  } catch {
    return '';
  }
}

/**
 * Validates and classifies a preview source (URL, Blob URL, or data URI),
 * rejecting empty or truncated Base64 payloads.
 *
 * @param {string} rawSource
 * @returns {{ ok: boolean, src?: string, kind?: 'url'|'pdf'|'image', reason?: string }}
 */
export function resolvePreviewSource(rawSource) {
  const value = String(rawSource || '').trim();
  if (!value) {
    return { ok: false, reason: 'Empty file source.' };
  }

  if (/^(https?:\/\/|blob:|\/)/i.test(value)) {
    const kind = /\.(png|jpe?g|webp|gif)(\?|#|$)/i.test(value)
      ? 'image'
      : /\.pdf(\?|#|$)/i.test(value)
        ? 'pdf'
        : 'url';
    return { ok: true, src: value, kind };
  }

  if (/^data:(image\/[a-z0-9+.-]+|application\/pdf);base64,/i.test(value)) {
    const [, base64Payload = ''] = value.split(',');
    if (base64Payload.length < 32) {
      return { ok: false, reason: 'File data is truncated or corrupted.' };
    }
    return {
      ok: true,
      src: value,
      kind: value.toLowerCase().startsWith('data:application/pdf')
        ? 'pdf'
        : 'image',
    };
  }

  return {
    ok: false,
    reason: `Invalid or truncated file format received from server (${value.slice(0, 12)}).`,
  };
}

/**
 * Builds a filesystem-safe, readable `.pdf` filename from a title or URL,
 * replacing UUID-only segments with `fallbackBase`.
 *
 * @param {string} rawNameOrTitle - Book/course title or URL/filename
 * @param {string} [fallbackBase='CBC_Document'] - Fallback base name
 * @returns {string} Clean filename ending in `.pdf`
 */
export function buildReadablePdfFileName(
  rawNameOrTitle,
  fallbackBase = 'CBC_Document'
) {
  const withoutQuery = String(rawNameOrTitle || '').split(/[?#]/)[0].trim();
  const lastSegment = withoutQuery.split('/').pop() || '';

  let decoded = lastSegment;
  try {
    decoded = decodeURIComponent(lastSegment).trim();
  } catch {
    decoded = lastSegment.trim();
  }

  const strippedExt = decoded.replace(/\.pdf$/i, '').trim();
  const isUuid =
    UUID_ONLY_PATTERN.test(decoded) || UUID_ONLY_PATTERN.test(strippedExt);

  const candidate = !strippedExt || isUuid ? fallbackBase : strippedExt;
  const sanitized = stripControlCharacters(candidate)
    .replace(/[<>:"/\\|?*]+/g, ' ')
    .replace(/\s+/g, '_')
    .replace(/^_+|_+$/g, '');

  return `${sanitized || fallbackBase}.pdf`;
}

/**
 * Builds candidate URLs for PDF retrieval.
 *  - Authenticated `/api/...` routes are resolved through `resolveApiUrl` and
 *    intentionally skip static `/books` and `/documents` fallbacks so auth
 *    errors are not masked.
 *  - Explicit `/documents/` or `/books/` static paths resolve directly against
 *    `PUBLIC_URL` (the frontend origin) so they do not hit the backend API
 *    port (`:5000`) and trigger a 404 before falling back.
 *  - Bare filenames without a folder path fall back to `/documents/` and `/books/`.
 *
 * @param {string} pdfUrl - Source PDF path or URL
 * @returns {string[]}
 */
function buildCandidateUrls(pdfUrl) {
  const raw = String(pdfUrl || '').trim();
  if (!raw) return [];

  const withoutQuery = raw.split(/[?#]/)[0];
  const fileName = withoutQuery.split('/').pop();
  const base = (process.env.PUBLIC_URL || '').replace(/\/+$/, '');

  // Serve explicit static folders directly from the frontend origin (skip resolveApiUrl)
  if (!/^data:/i.test(raw) && !/^https?:\/\//i.test(raw)) {
    if (/\/documents\//i.test(withoutQuery)) {
      return [`${base}/documents/${fileName}`];
    }
    if (/\/books\//i.test(withoutQuery)) {
      return [`${base}/books/${fileName}`];
    }
  }

  const resolvedPrimary = resolveApiUrl(raw);
  const candidates = [resolvedPrimary];

  // Do not fall back to unauthenticated static paths for API endpoints
  if (/^\/api\//i.test(raw) || /\/api\//i.test(resolvedPrimary)) {
    return candidates;
  }

  if (fileName && !/^data:/i.test(raw)) {
    // Only guess folders when given a bare filename
    candidates.push(`${base}/documents/${fileName}`);
    candidates.push(`${base}/books/${fileName}`);
  }

  return Array.from(new Set(candidates.filter(Boolean)));
}

/**
 * Fetches the first reachable valid `%PDF-` buffer across candidate URLs.
 * Attaches Bearer authorization ONLY for `/api/...` endpoints so public static
 * PDFs under `/documents/` or `/books/` do not send unnecessary JWT headers.
 * Tracks 401/403 responses so callers can surface an auth-specific message.
 *
 * @param {string} pdfUrl - Source PDF path or URL
 * @returns {Promise<{ buffer: ArrayBuffer|null, unauthorized: boolean }>}
 */
async function fetchValidPdfBuffer(pdfUrl) {
  const candidates = buildCandidateUrls(pdfUrl);
  const token = getAuthToken();
  let unauthorized = false;

  for (const url of candidates) {
    try {
      const isApiEndpoint = /\/api\//i.test(url);
      const headers =
        isApiEndpoint && token ? { Authorization: `Bearer ${token}` } : undefined;

      const response = await fetch(url, {
        credentials: 'same-origin',
        headers,
      });
      if (response.status === 401 || response.status === 403) {
        unauthorized = true;
        continue;
      }
      if (!response.ok) continue;

      const buffer = await response.arrayBuffer();
      const header = new TextDecoder().decode(new Uint8Array(buffer.slice(0, 5)));
      if (header === '%PDF-') {
        return { buffer, unauthorized: false };
      }
    } catch {
      // Continue to next candidate URL if this attempt fails
    }
  }

  return { buffer: null, unauthorized };
}

/**
 * Fetches a PDF, stamps the diagonal CBC watermark and footer on every page,
 * and returns a Blob URL for in-app preview or download.
 *
 * @param {string} pdfUrl - Relative or absolute URL to the source PDF
 * @param {string} [documentTitle] - Optional readable title for PDF metadata
 * @returns {Promise<{ ok: boolean, blobUrl?: string, fileName?: string, message?: string }>}
 */
export async function createWatermarkedPdfPreview(pdfUrl, documentTitle = '') {
  try {
    const [{ buffer: existingPdfBytes, unauthorized }, pdfLib] =
      await Promise.all([fetchValidPdfBuffer(pdfUrl), loadPdfLib()]);

    if (!existingPdfBytes) {
      return {
        ok: false,
        message: unauthorized
          ? 'Your session expired or is not authorized for CBC Digital Library. Please sign in again.'
          : 'This document is currently being updated by the CBC office. Please try again shortly or contact +91 8074852725.',
      };
    }

    const { PDFDocument, rgb, degrees, StandardFonts } = pdfLib;
    const pdfDoc = await PDFDocument.load(existingPdfBytes);
    const readableFileName = buildReadablePdfFileName(
      documentTitle || pdfUrl,
      'CBC_Document'
    );
    const cleanTitle = readableFileName.replace(/\.pdf$/i, '').replace(/_/g, ' ');

    if (cleanTitle) {
      pdfDoc.setTitle(cleanTitle);
    }

    const boldFont = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
    const pages = pdfDoc.getPages();

    // Center the 35-degree diagonal watermark using trigonometric half-span offsets
    pages.forEach((page) => {
      const { width, height } = page.getSize();
      const fontSize = Math.max(22, Math.min(width, height) * 0.052);
      const textWidth = boldFont.widthOfTextAtSize(WATERMARK_TEXT, fontSize);

      const angleRad = (35 * Math.PI) / 180;
      const x = width / 2 - (textWidth / 2) * Math.cos(angleRad);
      const y = height / 2 - (textWidth / 2) * Math.sin(angleRad);

      page.drawText(WATERMARK_TEXT, {
        x,
        y,
        size: fontSize,
        font: boldFont,
        color: rgb(0.12, 0.23, 0.54),
        opacity: 0.14,
        rotate: degrees(35),
      });

      const footerText =
        'Official Document • CHRIST BIBLE COLLEGE (CBC), Bangalore';
      const footerSize = 8.5;
      const footerWidth = boldFont.widthOfTextAtSize(footerText, footerSize);

      page.drawText(footerText, {
        x: (width - footerWidth) / 2,
        y: 16,
        size: footerSize,
        font: boldFont,
        color: rgb(0.35, 0.42, 0.52),
        opacity: 0.65,
      });
    });

    const watermarkedBytes = await pdfDoc.save();
    const blob = new Blob([watermarkedBytes], { type: 'application/pdf' });
    const blobUrl = URL.createObjectURL(blob);

    return { ok: true, blobUrl, fileName: readableFileName };
  } catch {
    return {
      ok: false,
      message:
        'We could not prepare the watermarked copy right now. Please try again in a moment.',
    };
  }
}

/**
 * Generates a watermarked PDF and opens it in a new browser tab.
 *
 * @param {string} pdfUrl - Relative or absolute URL to the source PDF
 * @param {string} [documentTitle] - Optional readable document title
 * @returns {Promise<{ ok: boolean, message?: string }>}
 */
export async function openPdfWithWatermark(pdfUrl, documentTitle = '') {
  const result = await createWatermarkedPdfPreview(pdfUrl, documentTitle);
  if (!result.ok) {
    return result;
  }

  window.open(result.blobUrl, '_blank', 'noopener,noreferrer');
  setTimeout(() => URL.revokeObjectURL(result.blobUrl), 60000);
  return { ok: true };
}

/**
 * Generates a watermarked PDF and triggers a browser download with a clean name.
 *
 * @param {string} pdfUrl - Relative or absolute URL to the source PDF
 * @param {string} [downloadFileName] - Suggested title or filename for download
 * @returns {Promise<{ ok: boolean, message?: string }>}
 */
export async function downloadPdfWithWatermark(pdfUrl, downloadFileName) {
  const finalFileName = buildReadablePdfFileName(
    downloadFileName || pdfUrl,
    'CBC_Document'
  );

  const result = await createWatermarkedPdfPreview(pdfUrl, finalFileName);
  if (!result.ok) {
    return result;
  }

  const link = document.createElement('a');
  link.href = result.blobUrl;
  link.download = finalFileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  setTimeout(() => URL.revokeObjectURL(result.blobUrl), 60000);

  return { ok: true };
}

/**
 * Stamps the diagonal CBC watermark across all pages of a `jsPDF` document.
 *
 * @param {import('jspdf').jsPDF} doc
 * @param {Function} [GStateClass] - Optional jsPDF `GState` constructor if imported externally
 */
export function applyJsPdfWatermark(doc, GStateClass) {
  const pageCount = doc.getNumberOfPages();
  const ResolvedGState =
    typeof GStateClass === 'function' ? GStateClass : doc.GState;

  for (let i = 1; i <= pageCount; i += 1) {
    doc.setPage(i);
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();

    doc.saveGraphicsState();
    if (
      typeof ResolvedGState === 'function' &&
      typeof doc.setGState === 'function'
    ) {
      doc.setGState(new ResolvedGState({ opacity: 0.11 }));
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(34);
    doc.setTextColor(30, 58, 138);
    doc.text(WATERMARK_TEXT, pageWidth / 2, pageHeight / 2, {
      align: 'center',
      angle: 35,
    });
    doc.restoreGraphicsState();
  }
  
}