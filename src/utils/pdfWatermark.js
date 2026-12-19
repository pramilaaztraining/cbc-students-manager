/**
 * ============================================================================
 * @file src/utils/pdfWatermark.js
 * @description Fetches an existing PDF, dynamically loads `pdf-lib` on demand
 *              to keep the initial main bundle small, stamps a diagonal
 *              semi-transparent "CHRIST BIBLE COLLEGE (CBC)" watermark across
 *              every page, and supports in-app preview modals ("Read Online"),
 *              new-tab viewing, and clean-filename downloads. Also exports
 *              `resolvePreviewSource` and `applyJsPdfWatermark`.
 * ============================================================================
 */

const WATERMARK_TEXT = 'CHRIST BIBLE COLLEGE (CBC)';
const UUID_ONLY_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}(\.pdf)?$/i;

/** Cached promise for lazy-loaded `pdf-lib` module. */
let pdfLibModulePromise = null;

/**
 * Lazily imports `pdf-lib` on demand so it is code-split out of the initial
 * main JavaScript bundle.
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
 * Strips ASCII control characters (`0x00`–`0x1F`) without triggering ESLint's
 * `no-control-regex` rule.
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
 * Detects whether a string is a valid fetchable URL, blob URI, or complete
 * image/PDF data URI (rejecting truncated Base64 fragments like "2Q==").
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

  // Raw base64 fragment (e.g. "2Q==") without a data URI prefix
  return {
    ok: false,
    reason: `Invalid or truncated file format received from server (${value.slice(0, 12)}).`,
  };
}

/**
 * Converts a title or filename into a clean, readable `.pdf` filename,
 * avoiding raw UUIDs or query strings.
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
 * Builds candidate URLs in case the PDF is stored under /documents/, /books/,
 * or the public root folder.
 *
 * @param {string} pdfUrl - Source PDF path or URL
 * @returns {string[]}
 */
function buildCandidateUrls(pdfUrl) {
  const candidates = [pdfUrl];
  const withoutQuery = String(pdfUrl || '').split(/[?#]/)[0];
  const fileName = withoutQuery.split('/').pop();

  if (fileName && !/^data:/i.test(String(pdfUrl || ''))) {
    const base = process.env.PUBLIC_URL || '';
    candidates.push(`${base}/books/${fileName}`);
    candidates.push(`${base}/documents/${fileName}`);
    candidates.push(`${base}/${fileName}`);
  }

  return Array.from(new Set(candidates.filter(Boolean)));
}

/**
 * Fetches the first reachable valid PDF from candidate paths.
 * Returns null when no valid PDF is found instead of throwing.
 *
 * @param {string} pdfUrl - Source PDF path or URL
 * @returns {Promise<ArrayBuffer|null>}
 */
async function fetchValidPdfBuffer(pdfUrl) {
  const candidates = buildCandidateUrls(pdfUrl);

  for (const url of candidates) {
    try {
      const response = await fetch(url, { credentials: 'same-origin' });
      if (!response.ok) continue;

      const buffer = await response.arrayBuffer();
      const header = new TextDecoder().decode(new Uint8Array(buffer.slice(0, 5)));
      if (header === '%PDF-') {
        return buffer;
      }
    } catch {
      // Try next candidate URL quietly
    }
  }

  return null;
}

/**
 * Stamps "CHRIST BIBLE COLLEGE (CBC)" diagonally across every page of a PDF
 * and returns a Blob URL ready for in-app modal preview or downloading.
 *
 * @param {string} pdfUrl - Relative or absolute URL to the source PDF
 * @param {string} [documentTitle] - Optional readable title for PDF metadata
 * @returns {Promise<{ ok: boolean, blobUrl?: string, fileName?: string, message?: string }>}
 */
export async function createWatermarkedPdfPreview(pdfUrl, documentTitle = '') {
  try {
    const [existingPdfBytes, pdfLib] = await Promise.all([
      fetchValidPdfBuffer(pdfUrl),
      loadPdfLib(),
    ]);

    if (!existingPdfBytes) {
      return {
        ok: false,
        message:
          'This document is currently being updated by the CBC office. Please try again shortly or contact +91 8074852725.',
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
 * Opens a watermarked PDF in a new browser tab ("Read Online" / "View").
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
 * Stamps "CHRIST BIBLE COLLEGE (CBC)" diagonally across every page of a PDF
 * and triggers a browser file download using a clean, readable filename.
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

  // Keep the object URL alive for 60s so slow system viewers can open or save it
  setTimeout(() => URL.revokeObjectURL(result.blobUrl), 60000);

  return { ok: true };
}

/**
 * Stamps the diagonal "CHRIST BIBLE COLLEGE (CBC)" watermark across all pages
 * of a jsPDF instance before saving.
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