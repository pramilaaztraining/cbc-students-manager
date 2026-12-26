export const MAX_DOCUMENT_SIZE_MB = 5;    // 5 MB limit for ID proofs / certificates (e.g., aadhar_card)
export const MAX_EVAL_MEDIA_SIZE_MB = 25; // 25 MB limit for subject PDF / video uploads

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

  if (
    allowedMimeTypes &&
    file.type &&
    !(allowedMimeTypes instanceof Set
      ? allowedMimeTypes.has(file.type)
      : Array.isArray(allowedMimeTypes) && allowedMimeTypes.includes(file.type))
  ) {
    return {
      valid: false,
      error: `"${file.name}" has an unsupported file type (${file.type}).`,
    };
  }

  const maxBytes = maxSizeMB * 1024 * 1024;
  if (file.size > maxBytes) {
    return {
      valid: false,
      error: `"${file.name}" is ${formatFileSizeMB(
        file.size
      )}, which exceeds the ${maxSizeMB} MB upload limit. Please compress or choose a smaller file.`,
    };
  }

  return { valid: true, error: '' };
}