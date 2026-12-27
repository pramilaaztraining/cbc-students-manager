/**
 * ============================================================================
 * @file DocumentUploadField.jsx
 * @description Reusable file-upload control with client-side size/type
 *              validation (`validateSelectedFile`), optional PDF magic-header
 *              check, bilingual error alerts, and input reset on rejected files.
 * ============================================================================
 */

import React, { useState } from 'react';
import {
  validateSelectedFile,
  validatePdfMagicHeader,
  MAX_DOCUMENT_SIZE_MB,
  DEFAULT_DOCUMENT_MIME_TYPES,
} from '../../utils/fileValidation';
import './DocumentUploadField.css';

export default function DocumentUploadField({
  label,
  secondaryLabel = '',
  name,
  accept = '.pdf,.jpg,.jpeg,.png',
  maxSizeMb = MAX_DOCUMENT_SIZE_MB,
  allowedMimeTypes = DEFAULT_DOCUMENT_MIME_TYPES,
  multiple = false,
  requirePdfHeader = false,
  disabled = false,
  onValidFileSelected,
}) {
  const [fileError, setFileError] = useState('');
  const [secondaryError, setSecondaryError] = useState('');
  const [selectedName, setSelectedName] = useState('');

  const handleFileChange = async (e) => {
    const fileList = Array.from(e.target.files || []);
    if (fileList.length === 0) {
      setFileError('');
      setSecondaryError('');
      setSelectedName('');
      return;
    }

    const validFiles = [];
    const errors = [];

    for (const file of fileList) {
      const check = validateSelectedFile(file, maxSizeMb, allowedMimeTypes);
      if (!check.valid) {
        errors.push(check.error);
        continue;
      }

      if (
        requirePdfHeader ||
        file.type === 'application/pdf' ||
        String(file.name || '').toLowerCase().endsWith('.pdf')
      ) {
        const pdfCheck = await validatePdfMagicHeader(file);
        if (!pdfCheck.valid) {
          errors.push(pdfCheck.error);
          continue;
        }
      }

      validFiles.push(file);
    }

    if (errors.length > 0) {
      setFileError(errors.join(' | '));
      setSecondaryError(
        `ఫైల్ పరిమాణ పరిమితి మించిపోయింది (గరిష్టం ${maxSizeMb} MB).`
      );
      if (validFiles.length === 0) {
        setSelectedName('');
        e.target.value = '';
        return;
      }
    } else {
      setFileError('');
      setSecondaryError('');
    }

    setSelectedName(validFiles.map((f) => f.name).join(', '));
    if (multiple) {
      onValidFileSelected?.(name, validFiles);
    } else {
      onValidFileSelected?.(name, validFiles[0]);
    }
  };

  return (
    <div className="doc-upload-field">
      <label htmlFor={`doc-${name}`}>
        {label}
        {secondaryLabel ? ` • ${secondaryLabel}` : ''}
      </label>
      <input
        id={`doc-${name}`}
        name={name}
        type="file"
        accept={accept}
        multiple={multiple}
        disabled={disabled}
        onChange={handleFileChange}
      />
      <small className="doc-upload-hint">
        Max allowed size: {maxSizeMb} MB • గరిష్ట పరిమితి: {maxSizeMb} MB
      </small>
      {selectedName && !fileError && (
        <small className="doc-upload-selected">
          Selected / ఎంచుకున్నది: {selectedName}
        </small>
      )}
      {fileError && (
        <div role="alert" className="doc-upload-error">
          <div>{fileError}</div>
          {secondaryError && <div>{secondaryError}</div>}
        </div>
      )}
    </div>
  );
}