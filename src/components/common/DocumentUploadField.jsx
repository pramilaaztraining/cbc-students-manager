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

export default function DocumentUploadField({
  label,
  name,
  accept = '.pdf,.jpg,.jpeg,.png',
  disabled = false,
  onValidFileSelected,
}) {
  const [fileError, setFileError] = useState('');
  const [selectedName, setSelectedName] = useState('');

  // Validate selected file before notifying parent; reset input on failure
  const handleFileChange = (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) {
      setFileError('');
      setSelectedName('');
      return;
    }

    const { valid, error } = validateSelectedFile(file, MAX_DOCUMENT_SIZE_MB);
    if (!valid) {
      setFileError(error);
      setSelectedName('');
      e.target.value = '';
      return;
    }

    setFileError('');
    setSelectedName(file.name);
    onValidFileSelected?.(name, file);
  };

  return (
    <div className="doc-upload-field">
      <label htmlFor={`doc-${name}`}>{label}</label>
      <input
        id={`doc-${name}`}
        name={name}
        type="file"
        accept={accept}
        disabled={disabled}
        onChange={handleFileChange}
      />
      <small className="doc-upload-hint">
        Max allowed size: {MAX_DOCUMENT_SIZE_MB} MB (PDF, JPG, PNG)
      </small>
      {selectedName && !fileError && (
        <small className="doc-upload-selected">
          Selected: {selectedName}
        </small>
      )}
      {fileError && (
        <div role="alert" className="doc-upload-error">
          {fileError}
        </div>
      )}
    </div>
  );
}