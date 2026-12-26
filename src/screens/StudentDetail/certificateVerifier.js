/**
 * ============================================================================
 * @file src/screens/StudentDetail/certificateVerifier.js
 * @description Client-side certificate and supporting-document verification
 *              helpers. Performs file-size formatting, filename heuristic
 *              checks, binary header (magic-byte) validation for PDF, PNG,
 *              JPEG, and WebP containers, and lightweight latin1-decoded PDF
 *              text/page inspection (safe against invalid UTF-8 binary streams)
 *              prior to form submission.
 * ============================================================================
 */

import { MAX_MINISTRY_YEARS_EXCLUSIVE } from './StudentFormConstants';

// Re-export the ministry-experience ceiling so callers importing from the
// verifier share a single source of truth with StudentFormConstants.
export { MAX_MINISTRY_YEARS_EXCLUSIVE };

/** Maximum allowed size for uploaded certificates and documents (10 MB). */
export const MAX_CERTIFICATE_SIZE_BYTES = 10 * 1024 * 1024;

/** Accept attribute string aligned with supported supporting-document types. */
export const SUPPORTED_DOC_ACCEPT =
  'image/jpeg,image/png,image/webp,application/pdf';

/** Minimum byte size for image certificates to catch thumbnails or blank files. */
export const MIN_IMAGE_CERTIFICATE_BYTES = 25 * 1024;

/** Maximum byte slice read when scanning PDF structure and text keywords (512 KB). */
const PDF_SCAN_SLICE_BYTES = 512_000;

/** Byte threshold below which PDFs without detectable degree keywords trigger a warning. */
const PDF_LOW_TEXT_WARNING_BYTES = 150_000;

/**
 * Formats a byte count into a human-readable file size string (B, KB, or MB).
 *
 * @param {number} bytes - Raw file size in bytes.
 * @returns {string} Formatted size string, or an empty string if invalid/zero.
 */
export function formatFileSize(bytes) {
  const num = Number(bytes);
  if (!Number.isFinite(num) || num <= 0) return '';
  if (num < 1024) return `${num} B`;
  if (num < 1024 * 1024) return `${(num / 1024).toFixed(1)} KB`;
  return `${(num / (1024 * 1024)).toFixed(2)} MB`;
}

/**
 * Filename patterns that commonly indicate non-certificate uploads (posters,
 * invoices, study notes, exports, or screenshots).
 */
export const JUNK_FILENAME_PATTERNS = [
  /stays[_-]?summary/i,
  /\b(poster|flyer|banner|post|invite|invitation|schedule|agenda)\b/i,
  /\b(invoice|receipt|statement|payslip|salary|ticket|boarding|resume|cv)\b/i,
  /\b(report|summary|export|log|draft|temp|tmp|screenshot)\b/i,
  /\b(minor\s*prophets|major\s*prophets|sermon|study[\s_-]*notes?|syllabus|textbook|commentary|devotional)\b/i,
];

/**
 * Keywords used to spot academic or theological credential text inside PDFs.
 * Optional trailing dots cover both dotted (B.Sc.) and plain (BSc) abbreviations.
 */
const DEGREE_KEYWORDS = [
  /\b(degree|diploma|convocation|provisional|transcript|mark\s*sheet|marks\s*card)\b/i,
  /\b(university|college|board|institute|faculty|registrar|senate|controller\s+of\s+examinations)\b/i,
  /\b(b\.?a\.?|b\.?sc\.?|b\.?com\.?|b\.?tech\.?|b\.?e\.?|m\.?a\.?|m\.?sc\.?|m\.?com\.?|m\.?div\.?|m\.?th\.?|b\.?th\.?|d\.?th\.?)\b/i,
];

// Binary signatures (magic bytes) for supported upload formats.
const PDF_MAGIC = [0x25, 0x50, 0x44, 0x46]; // %PDF
const PNG_MAGIC = [0x89, 0x50, 0x4e, 0x47]; // .PNG
const JPEG_MAGIC = [0xff, 0xd8, 0xff]; // JPEG SOI marker
const RIFF_MAGIC = [0x52, 0x49, 0x46, 0x46]; // RIFF (WebP container prefix)
const WEBP_MAGIC = [0x57, 0x45, 0x42, 0x50]; // WEBP (offset 8 in RIFF header)

/**
 * Checks whether a byte buffer contains `signature` starting at `offset`.
 *
 * @param {Uint8Array} bytes - Header bytes read from the file.
 * @param {number[]} signature - Expected byte sequence.
 * @param {number} [offset=0] - Starting index within `bytes`.
 * @returns {boolean}
 */
function startsWithBytes(bytes, signature, offset = 0) {
  if (bytes.length < offset + signature.length) return false;
  return signature.every((byte, idx) => bytes[offset + idx] === byte);
}

const SIGNATURE_RULES = [
  {
    exts: ['pdf'],
    mime: 'application/pdf',
    extLabel: '.pdf',
    typeLabel: 'PDF',
    matches: (header) => startsWithBytes(header, PDF_MAGIC),
  },
  {
    exts: ['jpg', 'jpeg'],
    mime: 'image/jpeg',
    extLabel: '.jpg/.jpeg',
    typeLabel: 'JPEG',
    matches: (header) => startsWithBytes(header, JPEG_MAGIC),
  },
  {
    exts: ['png'],
    mime: 'image/png',
    extLabel: '.png',
    typeLabel: 'PNG',
    matches: (header) => startsWithBytes(header, PNG_MAGIC),
  },
  {
    exts: ['webp'],
    mime: 'image/webp',
    extLabel: '.webp',
    typeLabel: 'WebP image',
    matches: (header) =>
      startsWithBytes(header, RIFF_MAGIC) &&
      startsWithBytes(header, WEBP_MAGIC, 8),
  },
];

/**
 * Returns true if a filename matches any known non-certificate pattern.
 *
 * @param {string} [name=''] - File name to test.
 * @returns {boolean}
 */
export function isSuspiciousCertificateFilename(name = '') {
  return JUNK_FILENAME_PATTERNS.some((rx) => rx.test(String(name || '')));
}

/**
 * Extracts the lowercase file extension (without leading dot) from a filename.
 *
 * @param {string} [name=''] - File name to parse.
 * @returns {string}
 */
function getFileExtension(name = '') {
  const clean = String(name || '').trim();
  const dotIdx = clean.lastIndexOf('.');
  if (dotIdx <= 0 || dotIdx === clean.length - 1) return '';
  return clean.slice(dotIdx + 1).toLowerCase();
}

/**
 * Inspects a selected certificate `File` for size limits, magic-byte/extension
 * consistency, suspicious naming, and (for PDFs) page count and degree keywords.
 *
 * @param {File} file - Browser File instance to validate.
 * @param {string} [requiredLabel=''] - Label of the expected document for diagnostics.
 * @param {{ maxBytes?: number }} [options] - Optional size limit override.
 * @returns {Promise<{
 *   status: 'ok' | 'warning' | 'error',
 *   reasons: string[],
 *   warnings: string[],
 *   signals: Object
 * }>}
 */
export async function inspectCertificateFile(
  file,
  requiredLabel = '',
  { maxBytes = MAX_CERTIFICATE_SIZE_BYTES } = {}
) {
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

  // Enforce basic non-empty and maximum size constraints.
  if (file.size === 0) {
    reasons.push('The uploaded file is empty (0 bytes).');
  }
  if (file.size > maxBytes) {
    reasons.push(
      `Certificate file exceeds the ${formatFileSize(maxBytes)} limit.`
    );
  }

  // Read the first 16 bytes to detect actual container type regardless of extension.
  let header = new Uint8Array(0);
  if (file.size > 0) {
    try {
      const headerBuf = await file.slice(0, 16).arrayBuffer();
      header = new Uint8Array(headerBuf);
    } catch {
      reasons.push('Could not read the file header. Please re-select the file.');
    }
  }

  const detectedRule = SIGNATURE_RULES.find((rule) => rule.matches(header));
  if (detectedRule) {
    signals.magicType = detectedRule.mime;
  }

  // Verify that the file extension matches the detected binary signature.
  const ext = getFileExtension(file.name);
  const expectedRule = SIGNATURE_RULES.find((rule) => rule.exts.includes(ext));
  if (expectedRule && signals.magicType !== expectedRule.mime) {
    reasons.push(
      `File extension is ${expectedRule.extLabel}, but the file header is not a valid ${expectedRule.typeLabel}.`
    );
  } else if (signals.magicType === 'unknown' && file.size > 0) {
    reasons.push('Unsupported file format. Upload a PDF, JPG, PNG, or WebP certificate.');
  }

  // Flag filenames that look like non-certificate documents.
  if (isSuspiciousCertificateFilename(file.name)) {
    reasons.push(
      `Filename "${file.name}" looks like a poster, report, or study note rather than an official certificate.`
    );
  }

  // Perform lightweight metadata/keyword checks for PDFs using latin1 decoding
  // so compressed/binary streams never fail UTF-8 decoding.
  if (signals.magicType === 'application/pdf') {
    try {
      const buf = await file.slice(0, PDF_SCAN_SLICE_BYTES).arrayBuffer();
      const rawText = new TextDecoder('latin1').decode(new Uint8Array(buf));
      const pageMatches = rawText.match(/\/Type\s*\/Page\b(?!s\b)/g);
      if (pageMatches) {
        signals.pageCount = pageMatches.length;
      }

      const readableText = rawText.replace(/[^\x20-\x7E\r\n]+/g, ' ');
      signals.matchedDegreeKeywords = DEGREE_KEYWORDS
        .filter((rx) => rx.test(readableText))
        .map((rx) => rx.source);

      if (
        signals.matchedDegreeKeywords.length === 0 &&
        file.size < PDF_LOW_TEXT_WARNING_BYTES
      ) {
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