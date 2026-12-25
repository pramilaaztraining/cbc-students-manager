/**
 * ============================================================================
 * @file src/screens/StudentDetail/studentUploadGuards.js
 * @description Shared upload size, MIME/extension, and combined-payload guard
 *              helpers for student photos and supporting documents. Uses
 *              "Aadhaar Card or 10th Class Certificate" wording for BTC courses.
 * ============================================================================
 */

import {
  MAX_CERTIFICATE_SIZE_BYTES,
  formatFileSize,
} from './certificateVerifier';
import { isBtcCourse } from './StudentFormConstants';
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

export function validateSupportingDocUpload(file, otherFileBytes = 0, course = '') {
  if (!file) return null;
  const maxDocBytes = Math.min(
    MAX_CERTIFICATE_SIZE_BYTES,
    UPLOAD_LIMITS.DOC_MAX_BYTES
  );
  const isBtc = isBtcCourse(course);
  return validateStudentUploadLimits({
    file,
    maxPerFileBytes: maxDocBytes,
    otherFileBytes,
    totalMaxBytes: UPLOAD_LIMITS.TOTAL_MAX_BYTES,
    labelEn: isBtc
      ? 'Aadhaar Card or 10th Class Certificate'
      : 'Supporting document',
    labelTe: isBtc
      ? 'ఆధార్ కార్డ్ లేదా 10వ తరగతి సర్టిఫికెట్'
      : 'సపోర్టింగ్ డాక్యుమెంట్',
  });
}

export function buildUploadLimitsSummary() {
  return {
    photoMaxLabel: formatFileSize(UPLOAD_LIMITS.PHOTO_MAX_BYTES),
    docMaxLabel: formatFileSize(UPLOAD_LIMITS.DOC_MAX_BYTES),
    totalMaxLabel: formatFileSize(UPLOAD_LIMITS.TOTAL_MAX_BYTES),
  };
}