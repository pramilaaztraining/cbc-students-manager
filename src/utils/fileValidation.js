/**
 * ============================================================================
 * @file src/utils/fileValidation.js
 * @description Shared client-side file validation constants and helpers for
 *              documents, admissions attachments, and PDF notes proofs.
 * ============================================================================
 */

export const MAX_DOCUMENT_SIZE_MB = 5; // 5 MB limit for ID proofs / certificates
export const MAX_DOCUMENT_SIZE_BYTES = MAX_DOCUMENT_SIZE_MB * 1024 * 1024;
export const MAX_EVAL_MEDIA_SIZE_MB = 25; // 25 MB limit for subject PDF / video uploads

// Shared evaluation notes proof limits (re-exported by academicEvaluationHelpers.js)
export const MAX_PROOF_FILE_MB = MAX_EVAL_MEDIA_SIZE_MB;
export const MAX_PROOF_FILE_BYTES = MAX_PROOF_FILE_MB * 1024 * 1024;
export const MAX_PERMISSIONS = 20;

export const DEFAULT_DOCUMENT_MIME_TYPES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
]);

export const PDF_ONLY_MIME_TYPES = new Set(['application/pdf']);

export function formatFileSizeMB(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 MB';
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function validateSelectedFile(
  file,
  maxSizeMB = MAX_DOCUMENT_SIZE_MB,
  allowedMimeTypes = null
) {
  if (!file) {
    return { valid: false, error: 'No file selected.' };
  }

  const mime = String(file.type || '').toLowerCase();
  const lowerName = String(file.name || '').toLowerCase();

  if (allowedMimeTypes) {
    const allowedByMime =
      allowedMimeTypes instanceof Set
        ? mime && allowedMimeTypes.has(mime)
        : Array.isArray(allowedMimeTypes) && mime && allowedMimeTypes.includes(mime);

    const allowedByExt =
      allowedMimeTypes === PDF_ONLY_MIME_TYPES
        ? lowerName.endsWith('.pdf')
        : /\.(pdf|jpe?g|png)$/i.test(lowerName);

    if (!allowedByMime && !allowedByExt) {
      return {
        valid: false,
        error: `"${file.name}" has an unsupported file type (${file.type || 'unknown'}).`,
      };
    }
  }

  const maxBytes = maxSizeMB * 1024 * 1024;
  if (file.size <= 0 || file.size > maxBytes) {
    return {
      valid: false,
      error: `"${file.name}" is ${formatFileSizeMB(
        file.size
      )}, which exceeds the ${maxSizeMB} MB upload limit. Please compress or choose a smaller file.`,
    };
  }

  return { valid: true, error: '' };
}

export async function validatePdfMagicHeader(file) {
  if (!file || typeof file.slice !== 'function') {
    return { valid: false, error: 'Invalid file object.' };
  }
  const headerBytes = new Uint8Array(await file.slice(0, 5).arrayBuffer());
  const magic = String.fromCharCode(...headerBytes);
  if (magic !== '%PDF-') {
    return {
      valid: false,
      error: `"${file.name}" is not a valid PDF file (%PDF- header missing).`,
    };
  }
  return { valid: true, error: '' };
}