/**
 * ============================================================================
 * ResourceCategoryCard — Clean Single-Row Subject / Category Card with File Drawer
 * ============================================================================
 */

import React, { useState } from 'react';
import { MAX_FILE_SIZE_MB, formatBytes } from '../utils/resourceShareUtils';

// Upload cloud icon for the file picker trigger
const UploadCloudIcon = () => (
  <svg
    className="fr-upload-svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.1"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
    <polyline points="17 8 12 3 7 8" />
    <line x1="12" y1="3" x2="12" y2="15" />
  </svg>
);

export default function ResourceCategoryCard({
  rowKey,
  rowIdx,
  title,
  pillLabel,
  emptyStatusText = 'No files yet • Drop or upload',
  docs,
  targetMeta,
  isExpanded,
  onToggleExpand,
  uploadingRowKey,
  deletingDocId,
  rowWarning,
  onFileUpload,
  onDeleteDoc,
}) {
  const [isDragOver, setIsDragOver] = useState(false);

  const hasFiles = docs.length > 0;
  const isUploadingThisRow = uploadingRowKey === rowKey;
  const inputId = `upfront-row-file-${rowKey}`;

  // Handle file selection via the hidden file input
  const handleFileChange = (e) => {
    const inputEl = e.target;
    const file = inputEl.files?.[0] || null;
    onFileUpload(file, rowKey, targetMeta, inputEl);
  };

  // Handle drag-and-drop onto the card
  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
    const file = e.dataTransfer?.files?.[0] || null;
    onFileUpload(file, rowKey, targetMeta, null);
  };

  return (
    <div
      className={`fr-cat-strip ${hasFiles ? 'is-uploaded' : 'is-empty'} ${
        isDragOver ? 'is-drag-over' : ''
      } ${isExpanded ? 'is-panel-open' : ''}`}
      onDragOver={(e) => {
        e.preventDefault();
        if (!isDragOver) setIsDragOver(true);
      }}
      onDragLeave={() => {
        if (isDragOver) setIsDragOver(false);
      }}
      onDrop={handleDrop}
    >
      <div className="fr-cat-strip-main">
        <div className="fr-cat-strip-info">
          <span className="fr-subject-index-pill">
            {String(rowIdx + 1).padStart(2, '0')}
          </span>

          <div className="fr-subject-title-block">
            <span className="fr-cat-strip-name">{title}</span>
            <div className="fr-subject-meta-row">
              {!hasFiles && (
                <span className="fr-cat-status-pending">{emptyStatusText}</span>
              )}
              {pillLabel && <span className="fr-cat-sem-pill">• {pillLabel}</span>}
              {hasFiles && (
                <span className="fr-cat-sem-pill">
                  • {docs.length} {docs.length === 1 ? 'file' : 'files'}
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="fr-cat-strip-actions">
          {hasFiles && (
            <button
              type="button"
              className={`fr-btn fr-btn-toggle-files fr-btn-xs ${
                isExpanded ? 'is-open' : ''
              }`}
              aria-expanded={isExpanded}
              onClick={() => onToggleExpand(rowKey)}
              title={isExpanded ? 'Hide attached files' : 'View attached files'}
            >
              <span>{isExpanded ? 'Hide Files' : 'View Files'}</span>
              <span className="fr-cat-chevron" aria-hidden="true">
                {isExpanded ? '▴' : '▾'}
              </span>
            </button>
          )}

          <div className="fr-upfront-picker-wrap">
            <label
              htmlFor={inputId}
              className={`fr-custom-file-trigger ${
                isUploadingThisRow ? 'is-uploading' : ''
              }`}
              title={`Click or drop a file up to ${MAX_FILE_SIZE_MB} MB`}
            >
              <UploadCloudIcon />
              <span>{isUploadingThisRow ? 'Uploading...' : 'Upload'}</span>
            </label>
            <input
              id={inputId}
              type="file"
              className="fr-hidden-native-input"
              accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt,.csv,image/*"
              disabled={isUploadingThisRow}
              onChange={handleFileChange}
            />
          </div>
        </div>
      </div>

      {/* File size or validation warning for this row */}
      {rowWarning && (
        <div style={{ padding: '0 14px 10px' }}>
          <span className="fr-field-warning" role="alert">
            ⚠ {rowWarning}
          </span>
        </div>
      )}

      {/* Expandable file drawer showing uploaded files for this subject/category */}
      {hasFiles && isExpanded && (
        <div className="fr-strip-docs-drawer">
          {docs.map((doc) => {
            const isDeletingThis = deletingDocId === doc.id;

            return (
              <div key={doc.id} className="fr-drawer-doc-row">
                <div className="fr-drawer-doc-left">
                  <div className="fr-drawer-doc-info">
                    <div className="fr-drawer-doc-title-row">
                      <span className="fr-drawer-doc-title">{doc.title}</span>
                      <span className="fr-badge fr-badge-batch">
                        Batch: {doc.batch}
                      </span>
                    </div>
                    <div className="fr-drawer-doc-sub">
                      {doc.original_filename} ({formatBytes(doc.file_size)})
                      {doc.description ? ` • ${doc.description}` : ''}
                    </div>
                  </div>
                </div>

                <div className="fr-drawer-doc-actions">
                  <a
                    href={`/api/faculty-documents/${doc.id}/download`}
                    target="_blank"
                    rel="noreferrer"
                    className="fr-btn fr-btn-download fr-btn-xs"
                  >
                    Download
                  </a>

                  {typeof onDeleteDoc === 'function' && (
                    <button
                      type="button"
                      className="fr-btn fr-btn-delete fr-btn-xs"
                      disabled={isDeletingThis}
                      onClick={() => onDeleteDoc(doc)}
                      title={`Delete ${doc.title}`}
                    >
                      {isDeletingThis ? 'Deleting...' : 'Delete'}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}