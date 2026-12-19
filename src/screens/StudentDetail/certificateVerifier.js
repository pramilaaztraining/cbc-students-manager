/**
 * ============================================================================
 * @file src/screens/StudentDetail/certificateVerifier.js
 * @description Client-side file hygiene, magic-byte validation, file-size
 *              formatting, and lightweight certificate content inspection used
 *              by EligibilityGate before opening the full registration form.
 *              Flags non-certificate exports, study notes/sermons, corrupt
 *              headers, or oversized uploads.
 * ============================================================================
 */

// Maximum allowed size for uploaded eligibility certificates (10 MB)
export const MAX_CERTIFICATE_SIZE_BYTES = 10 * 1024 * 1024;

// Formats byte counts into compact human-readable units (B, KB, MB)
export function formatFileSize(bytes) {
  const num = Number(bytes);
  if (!Number.isFinite(num) || num <= 0) return '';
  if (num < 1024) return `${num} B`;
  if (num < 1024 * 1024) return `${(num / 1024).toFixed(1)} KB`;
  return `${(num / (1024 * 1024)).toFixed(2)} MB`;
}

// Filenames that typically indicate receipts, logs, exports, or study notes
// rather than official academic/ministry eligibility certificates
const JUNK_FILENAME_PATTERNS = [
  /stays[_-]?summary/i,
  /\b(invoice|receipt|statement|payslip|salary|ticket|boarding|resume|cv)\b/i,
  /\b(report|summary|export|log|draft|temp|tmp|screenshot)\b/i,
  /\b(minor\s*prophets|major\s*prophets|sermon|study[\s_-]*notes?|syllabus|textbook|commentary|devotional)\b/i,
];

// Lightweight text signals indicating an academic/theological credential PDF
const DEGREE_KEYWORDS = [
  /\b(degree|diploma|convocation|provisional|transcript|mark\s*sheet|marks\s*card)\b/i,
  /\b(university|college|board|institute|faculty|registrar|senate|controller\s+of\s+examinations)\b/i,
  /\b(b\.?a|b\.?sc|b\.?com|b\.?tech|b\.?e|m\.?a|m\.?sc|m\.?com|m\.?div|m\.?th|b\.?th|d\.?th)\b/i,
];

// Magic-byte signatures for supported binary formats
const PDF_MAGIC = [0x25, 0x50, 0x44, 0x46]; // %PDF
const PNG_MAGIC = [0x89, 0x50, 0x4e, 0x47];
const JPEG_MAGIC = [0xff, 0xd8, 0xff];

function startsWithBytes(bytes, signature) {
  return signature.every((byte, idx) => bytes[idx] === byte);
}

/**
 * Inspects a certificate File for size limits, extension/header consistency,
 * filename mismatches, and basic PDF structure/keyword signals.
 *
 * @param {File} file
 * @param {string} [requiredLabel='']
 * @returns {Promise<{
 *   status: 'ok' | 'warning' | 'error',
 *   reasons: string[],
 *   warnings: string[],
 *   signals: Record<string, any>
 * }>}
 */
export async function inspectCertificateFile(file, requiredLabel = '') {
  if (!(file instanceof File)) {
    return {
      status: 'error',
      reasons: ['No valid file object was selected.'],
      warnings: [],
      signals: {},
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
  };

  if (file.size === 0) {
    reasons.push('The uploaded file is empty (0 bytes).');
  }
  if (file.size > MAX_CERTIFICATE_SIZE_BYTES) {
    reasons.push(
      `Certificate file exceeds the ${formatFileSize(MAX_CERTIFICATE_SIZE_BYTES)} limit.`
    );
  }

  const headerBuf = await file.slice(0, 16).arrayBuffer();
  const header = new Uint8Array(headerBuf);

  if (startsWithBytes(header, PDF_MAGIC)) {
    signals.magicType = 'application/pdf';
  } else if (startsWithBytes(header, PNG_MAGIC)) {
    signals.magicType = 'image/png';
  } else if (startsWithBytes(header, JPEG_MAGIC)) {
    signals.magicType = 'image/jpeg';
  }

  const ext = (file.name.split('.').pop() || '').toLowerCase();
  if (ext === 'pdf' && signals.magicType !== 'application/pdf') {
    reasons.push('File extension is .pdf, but the file header is not a valid PDF.');
  }
  if ((ext === 'jpg' || ext === 'jpeg') && signals.magicType !== 'image/jpeg') {
    reasons.push('File extension is .jpg/.jpeg, but the file header is not a valid JPEG.');
  }
  if (ext === 'png' && signals.magicType !== 'image/png') {
    reasons.push('File extension is .png, but the file header is not a valid PNG.');
  }

  if (JUNK_FILENAME_PATTERNS.some((rx) => rx.test(file.name))) {
    warnings.push(
      `Filename "${file.name}" looks like a report, study note, or non-certificate export. Verify the preview before continuing.`
    );
  }

  if (signals.magicType === 'application/pdf') {
    const rawText = await file.slice(0, 250_000).text();
    const pageMatches = rawText.match(/\/Type\s*\/Page\b/g);
    if (pageMatches) {
      signals.pageCount = pageMatches.length;
    }

    const readableText = rawText.replace(/[^\x20-\x7E\r\n]+/g, ' ');
    const hits = DEGREE_KEYWORDS.filter((rx) => rx.test(readableText)).map(
      (rx) => rx.source
    );
    signals.matchedDegreeKeywords = hits;

    if (hits.length === 0 && file.size < 150_000) {
      warnings.push(
        'No standard degree/university keywords were detected in this PDF (it may be a scanned image; check the visual preview).'
      );
    }
  } else if (signals.magicType.startsWith('image/')) {
    if (file.size < 25_000) {
      warnings.push('Image file is very small and may be illegible or a thumbnail.');
    }
  }

  if (reasons.length > 0) {
    return { status: 'error', reasons, warnings, signals };
  }
  if (warnings.length > 0) {
    return { status: 'warning', reasons: [], warnings, signals };
  }
  return {
    status: 'ok',
    reasons: [],
    warnings: [],
    signals: { ...signals, requiredLabel },
  };
}