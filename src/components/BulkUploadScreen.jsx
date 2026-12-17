import React, { useRef, useState } from 'react';
import * as XLSX from 'xlsx';
import { apiFetch } from '../../utils/api';
import './BulkUploadScreen.css';

export default function BulkUploadScreen({ onUploadSuccess }) {
  const fileInputRef = useRef(null);
  const [uploading, setUploading] = useState(false);

  const handleFileUpload = (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file || uploading) return;

    const reader = new FileReader();
    reader.onload = async (evt) => {
      setUploading(true);
      try {
        const bstr = evt.target?.result;
        const wb = XLSX.read(bstr, { type: 'binary' });
        const wsname = wb.SheetNames[0];
        const ws = wb.Sheets[wsname];
        const data = ws ? XLSX.utils.sheet_to_json(ws) : [];

        if (!Array.isArray(data) || data.length === 0) {
          alert('No student rows found in the selected spreadsheet.');
          return;
        }

        await apiFetch('/api/students/upload', {
          method: 'POST',
          body: JSON.stringify({ students: data }),
        });

        alert('Excel file uploaded and students saved successfully!');
        if (typeof onUploadSuccess === 'function') {
          onUploadSuccess();
        }
      } catch (err) {
        console.error('Upload error:', err);
        alert(err?.message || 'Failed to import students.');
      } finally {
        setUploading(false);
        if (fileInputRef.current) {
          fileInputRef.current.value = '';
        }
      }
    };
    reader.readAsBinaryString(file);
  };

  return (
    <div className="bulk-upload-card">
      <h3>📁 Bulk Upload Students via Excel</h3>
      <p className="bulk-upload-hint">
        Upload an .xlsx file with columns matching: <code>first_name</code>,{' '}
        <code>last_name</code>, <code>district</code>, <code>phone</code>,{' '}
        <code>email</code>, <code>course</code>, <code>batch</code>.
      </p>
      <input
        ref={fileInputRef}
        type="file"
        accept=".xlsx, .xls, .csv"
        disabled={uploading}
        onChange={handleFileUpload}
        className="bulk-upload-input"
      />
    </div>
  );
}