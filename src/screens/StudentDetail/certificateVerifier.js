/**
 * ============================================================================
 * @file src/screens/StudentDetail/certificateVerifier.js
 * @description Client-side file hygiene, magic-byte validation, file-size
 *              formatting, and lightweight certificate content inspection used
 *              by EligibilityGate and StudentFormScreen.
 * ============================================================================
 */

import { MAX_MINISTRY_YEARS_EXCLUSIVE } from './StudentFormConstants';

export { MAX_MINISTRY_YEARS_EXCLUSIVE };

/** Maximum allowed size for uploaded certificates and documents (10 MB). */
export const MAX_CERTIFICATE_SIZE_BYTES = 10 * 1024 * 1024;

/** Minimum byte size for image certificates to reduce thumbnail/blank uploads. */
export const MIN_IMAGE_CERTIFICATE_BYTES = 25 * 1024;

/** Maximum slice inspected when scanning PDF text streams (512 KB). */
const PDF_SCAN_SLICE_BYTES = 512_000;

/**
 * Formats byte counts into a human-readable size string.
 * @param {number} bytes
 * @returns {string}
 */
export function formatFileSize(bytes) {
  const num = Number(bytes);
  if (!Number.isFinite(num) || num <= 0) return '';
  if (num < 1024) return `${num} B`;
  if (num < 1024 * 1024) return `${(num / 1024).toFixed(1)} KB`;
  return `${(num / (1024 * 1024)).toFixed(2)} MB`;
}

/**
 * Filename patterns matching posters, flyers, invoices, reports, or study notes
 * that should be flagged/blocked in place of official certificates.
 */
export const JUNK_FILENAME_PATTERNS = [
  /stays[_-]?summary/i,
  /\b(poster|flyer|banner|post|invite|invitation|schedule|agenda)\b/i,
  /\b(invoice|receipt|statement|payslip|salary|ticket|boarding|resume|cv)\b/i,
  /\b(report|summary|export|log|draft|temp|tmp|screenshot)\b/i,
  /\b(minor\s*prophets|major\s*prophets|sermon|study[\s_-]*notes?|syllabus|textbook|commentary|devotional)\b/i,
];

/** Keywords used to detect academic/degree context inside PDF text streams. */
const DEGREE_KEYWORDS = [
  /\b(degree|diploma|convocation|provisional|transcript|mark\s*sheet|marks\s*card)\b/i,
  /\b(university|college|board|institute|faculty|registrar|senate|controller\s+of\s+examinations)\b/i,
  /\b(b\.?a|b\.?sc|b\.?com|b\.?tech|b\.?e|m\.?a|m\.?sc|m\.?com|m\.?div|m\.?th|b\.?th|d\.?th)\b/i,
];

// Magic-byte signatures for supported certificate formats.
const PDF_MAGIC = [0x25, 0x50, 0x44, 0x46]; // %PDF
const PNG_MAGIC = [0x89, 0x50, 0x4e, 0x47];
const JPEG_MAGIC = [0xff, 0xd8, 0xff];

/** Checks whether `bytes` starts with the given `signature`. */
function startsWithBytes(bytes, signature) {
  return signature.every((byte, idx) => bytes[idx] === byte);
}

/** Returns true when a filename matches non-certificate heuristics. */
export function isSuspiciousCertificateFilename(name = '') {
  return JUNK_FILENAME_PATTERNS.some((rx) => rx.test(String(name || '')));
}

/** Extracts the lowercase file extension without a leading dot, or ''. */
function getFileExtension(name = '') {
  const clean = String(name || '').trim();
  const dotIdx = clean.lastIndexOf('.');
  if (dotIdx <= 0 || dotIdx === clean.length - 1) return '';
  return clean.slice(dotIdx + 1).toLowerCase();
}

/**
 * Inspects a File's size, magic bytes, extension match, filename hygiene,
 * and basic PDF metadata before allowing gate confirmation.
 * @param {File} file
 * @param {string} [requiredLabel='']
 * @returns {Promise<{status: 'ok'|'warning'|'error', reasons: string[], warnings: string[], signals: object}>}
 */
export async function inspectCertificateFile(file, requiredLabel = '') {
  if (!(file instanceof File)) {
    return {
      status: 'error',
      reasons: ['No valid file object was selected.'],
      warnings: [],
      signals: { requiredLabel },
    };
  }

  const reasons = [];
  const warnings = [];
  const signals = {
    name: file.name,
    sizeBytes: file.size,
    mimeType: file.type || 'unknown',
    magicType: 'unknown',
    pageCount: null,
    matchedDegreeKeywords: [],
    requiredLabel,
  };

  if (file.size === 0) {
    reasons.push('The uploaded file is empty (0 bytes).');
  }
  if (file.size > MAX_CERTIFICATE_SIZE_BYTES) {
    reasons.push(
      `Certificate file exceeds the ${formatFileSize(MAX_CERTIFICATE_SIZE_BYTES)} limit.`
    );
  }

  // Verify magic bytes so renamed files cannot bypass format checks.
  let header = new Uint8Array(0);
  if (file.size > 0) {
    try {
      const headerBuf = await file.slice(0, 16).arrayBuffer();
      header = new Uint8Array(headerBuf);
    } catch {
      reasons.push('Could not read the file header. Please re-select the file.');
    }
  }

  if (header.length >= 4 && startsWithBytes(header, PDF_MAGIC)) {
    signals.magicType = 'application/pdf';
  } else if (header.length >= 4 && startsWithBytes(header, PNG_MAGIC)) {
    signals.magicType = 'image/png';
  } else if (header.length >= 3 && startsWithBytes(header, JPEG_MAGIC)) {
    signals.magicType = 'image/jpeg';
  }

  const ext = getFileExtension(file.name);
  if (ext === 'pdf' && signals.magicType !== 'application/pdf') {
    reasons.push('File extension is .pdf, but the file header is not a valid PDF.');
  } else if ((ext === 'jpg' || ext === 'jpeg') && signals.magicType !== 'image/jpeg') {
    reasons.push('File extension is .jpg/.jpeg, but the file header is not a valid JPEG.');
  } else if (ext === 'png' && signals.magicType !== 'image/png') {
    reasons.push('File extension is .png, but the file header is not a valid PNG.');
  } else if (signals.magicType === 'unknown' && file.size > 0) {
    reasons.push('Unsupported file format. Upload a PDF, JPG, or PNG certificate.');
  }

  if (isSuspiciousCertificateFilename(file.name)) {
    reasons.push(
      `Filename "${file.name}" looks like a poster, report, or study note rather than an official certificate.`
    );
  }

  if (signals.magicType === 'application/pdf') {
    try {
      const rawText = await file.slice(0, PDF_SCAN_SLICE_BYTES).text();
      const pageMatches = rawText.match(/\/Type\s*\/Page\b(?!s\b)/g);
      if (pageMatches) {
        signals.pageCount = pageMatches.length;
      }

      const readableText = rawText.replace(/[^\x20-\x7E\r\n]+/g, ' ');
      signals.matchedDegreeKeywords = DEGREE_KEYWORDS
        .filter((rx) => rx.test(readableText))
        .map((rx) => rx.source);

      if (signals.matchedDegreeKeywords.length === 0 && file.size < 150_000) {
        warnings.push(
          'No standard degree/university keywords were detected in this PDF (it may be a scanned image; check the visual preview).'
        );
      }
    } catch {
      warnings.push(
        'Could not scan PDF text metadata; check the visual preview before continuing.'
      );
    }
  } else if (
    signals.magicType.startsWith('image/') &&
    file.size < MIN_IMAGE_CERTIFICATE_BYTES
  ) {
    warnings.push('Image file is very small and may be illegible or a thumbnail.');
  }

  if (reasons.length > 0) {
    return { status: 'error', reasons, warnings, signals };
  }
  if (warnings.length > 0) {
    return { status: 'warning', reasons: [], warnings, signals };
  }
  return { status: 'ok', reasons: [], warnings: [], signals };
}