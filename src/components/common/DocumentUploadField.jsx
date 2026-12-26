/**
 * ============================================================================
 * @file DocumentUploadField.jsx
 * @description Reusable file-upload control with client-side size/type
 *              validation (`validateSelectedFile`), inline error alerts, and
 *              input reset on rejected files.
 * ============================================================================
 */

import React, { useState } from 'react';
import {
  validateSelectedFile,
  MAX_DOCUMENT_SIZE_MB,
} from '../../utils/fileValidation';
import './DocumentUploadField.css';

const ALLOWED_DOC_MIME_TYPES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
]);

export default function DocumentUploadField({
  label,
  secondaryLabel = '',
  name,
  accept = '.pdf,.jpg,.jpeg,.png',
  disabled = false,
  onValidFileSelected,
}) {
  const [fileError, setFileError] = useState('');
  const [secondaryError, setSecondaryError] = useState('');
  const [selectedName, setSelectedName] = useState('');

  const handleFileChange = (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) {
      setFileError('');
      setSecondaryError('');
      setSelectedName('');
      return;
    }

    const { valid, error } = validateSelectedFile(
      file,
      MAX_DOCUMENT_SIZE_MB,
      ALLOWED_DOC_MIME_TYPES
    );
    if (!valid) {
      setFileError(error);
      setSecondaryError(
        `ఫైల్ పరిమాణ పరిమితి మించిపోయింది (గరిష్టం ${MAX_DOCUMENT_SIZE_MB} MB, PDF/JPG/PNG).`
      );
      setSelectedName('');
      e.target.value = '';
      return;
    }

    setFileError('');
    setSecondaryError('');
    setSelectedName(file.name);
    onValidFileSelected?.(name, file);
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
        disabled={disabled}
        onChange={handleFileChange}
      />
      <small className="doc-upload-hint">
        Max allowed size: {MAX_DOCUMENT_SIZE_MB} MB (PDF, JPG, PNG) • గరిష్ట పరిమితి: {MAX_DOCUMENT_SIZE_MB} MB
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