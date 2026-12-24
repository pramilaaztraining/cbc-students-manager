/**
 * ============================================================================
 * @file src/screens/StudentDetail/studentUploadGuards.js
 * @description Shared upload size, MIME/extension, and combined-payload guard
 *              helpers for student photos and supporting documents.
 * ============================================================================
 */

import {
  MAX_CERTIFICATE_SIZE_BYTES,
  formatFileSize,
} from './certificateVerifier';
import { validateStudentUploadLimits } from './studentFormValidation';
import { UPLOAD_LIMITS } from '../../App';

export function validatePassportPhotoUpload(file, otherFileBytes = 0) {
  if (!file) return null;
  const maxPhotoBytes = Math.min(
    MAX_CERTIFICATE_SIZE_BYTES,
    UPLOAD_LIMITS.PHOTO_MAX_BYTES
  );
  return validateStudentUploadLimits({
    file,
    maxPerFileBytes: maxPhotoBytes,
    otherFileBytes,
    totalMaxBytes: UPLOAD_LIMITS.TOTAL_MAX_BYTES,
    labelEn: 'Passport photo',
    labelTe: 'పాస్‌పోర్ట్ ఫోటో',
  });
}

export function validateSupportingDocUpload(file, otherFileBytes = 0) {
  if (!file) return null;
  const maxDocBytes = Math.min(
    MAX_CERTIFICATE_SIZE_BYTES,
    UPLOAD_LIMITS.DOC_MAX_BYTES
  );
  return validateStudentUploadLimits({
    file,
    maxPerFileBytes: maxDocBytes,
    otherFileBytes,
    totalMaxBytes: UPLOAD_LIMITS.TOTAL_MAX_BYTES,
    labelEn: 'Supporting document',
    labelTe: 'సపోర్టింగ్ డాక్యుమెంట్',
  });
}

export function buildUploadLimitsSummary() {
  return {
    photoMaxLabel: formatFileSize(UPLOAD_LIMITS.PHOTO_MAX_BYTES),
    docMaxLabel: formatFileSize(UPLOAD_LIMITS.DOC_MAX_BYTES),
    totalMaxLabel: formatFileSize(UPLOAD_LIMITS.TOTAL_MAX_BYTES),
  };
}