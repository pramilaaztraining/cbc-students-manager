import React, { useState } from 'react';
import {
  validateSelectedFile,
  MAX_DOCUMENT_SIZE_MB,
} from '../../utils/fileValidation';

export default function DocumentUploadField({
  label,
  name,
  accept = '.pdf,.jpg,.jpeg,.png',
  disabled = false,
  onValidFileSelected,
}) {
  const [fileError, setFileError] = useState('');
  const [selectedName, setSelectedName] = useState('');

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
    if (typeof onValidFileSelected === 'function') {
      onValidFileSelected(name, file);
    }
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
      <small style={{ display: 'block', color: '#64748b', marginTop: '4px' }}>
        Max allowed size: {MAX_DOCUMENT_SIZE_MB} MB (PDF, JPG, PNG)
      </small>
      {selectedName && !fileError && (
        <small style={{ display: 'block', color: '#15803d', fontWeight: 600 }}>
          Selected: {selectedName}
        </small>
      )}
      {fileError && (
        <div
          role="alert"
          style={{
            marginTop: '6px',
            padding: '6px 10px',
            fontSize: '12.5px',
            fontWeight: 600,
            color: '#b91c1c',
            backgroundColor: '#fef2f2',
            border: '1px solid #fecaca',
            borderRadius: '6px',
          }}
        >
          {fileError}
        </div>
      )}
    </div>
  );
}