/**
 * ============================================================================
 * @file ResourceCategoryCard.jsx
 * @description Single-row subject / miscellaneous category strip card with:
 *              - Multi-file drag-and-drop & click-to-upload file trigger
 *                (`multiple` enabled, max 25 MB per file)
 *              - Expandable file drawer listing all uploaded documents
 *              - Select All / individual row checkboxes with Bulk Delete
 *                ("Delete Selected (N)" or "Delete All (N)")
 *              - Authenticated binary `Blob` download via `apiFetchBlob`
 *                with CBC watermark stamping for Images & PDFs
 * ============================================================================
 */

import React, { useState, useEffect, useMemo } from 'react';
import { apiFetchBlob } from '../../../utils/api';
import {
  buildReadablePdfFileName,
  downloadPdfWithWatermark,
} from '../../../utils/pdfWatermark';
import {
  MAX_FILE_SIZE_MB,
  formatBytes,
  resolveShareMimeType,
  isImageMimeType,
  createLabeledImageFile,
} from '../utils/resourceShareUtils';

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
  bulkDeleting,
  rowWarning,
  onFileUpload,
  onDeleteDoc,
  onDeleteMultipleDocs,
}) {
  const [isDragOver, setIsDragOver] = useState(false);
  const [downloadingDocId, setDownloadingDocId] = useState(null);
  const [selectedIds, setSelectedIds] = useState([]);

  const hasFiles = docs.length > 0;
  const isUploadingThisRow = uploadingRowKey === rowKey;
  const inputId = `upfront-row-file-${rowKey}`;

  // Prune any stale selected IDs when documents are deleted or refreshed
  useEffect(() => {
    setSelectedIds((prev) =>
      prev.filter((id) => docs.some((doc) => doc.id === id))
    );
  }, [docs]);

  const selectedDocsInCard = useMemo(
    () => docs.filter((doc) => selectedIds.includes(doc.id)),
    [docs, selectedIds]
  );

  const allSelectedInCard =
    docs.length > 0 && selectedDocsInCard.length === docs.length;

  const handleToggleSelectAllInCard = () => {
    if (allSelectedInCard) {
      setSelectedIds([]);
    } else {
      setSelectedIds(docs.map((d) => d.id));
    }
  };

  const handleToggleSingleDoc = (docId) => {
    setSelectedIds((prev) =>
      prev.includes(docId)
        ? prev.filter((id) => id !== docId)
        : [...prev, docId]
    );
  };

  // Handle single or multiple file selection via the hidden native file input
  const handleFileChange = (e) => {
    const inputEl = e.target;
    const files = Array.from(inputEl.files || []);
    if (files.length === 0) return;
    onFileUpload(files, rowKey, targetMeta, inputEl);
  };

  // Handle single or multiple drag-and-drop files onto the subject/category strip
  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
    const files = Array.from(e.dataTransfer?.files || []);
    if (files.length === 0) return;
    onFileUpload(files, rowKey, targetMeta, null);
  };

  /**
   * Downloads a document via an authenticated binary `Blob` request, applies
   * the CHRIST BIBLE COLLEGE (CBC) watermark for Images and PDFs, and saves
   * it directly in the current tab without corrupting binary bytes.
   */
  const handleDownloadDoc = async (doc) => {
    if (!doc?.id || downloadingDocId === doc.id) return;
    setDownloadingDocId(doc.id);

    let tempPdfUrl = '';
    try {
      const rawBlob = await apiFetchBlob(
        `/api/faculty-documents/${doc.id}/download`
      );

      if (!(rawBlob instanceof Blob)) {
        throw new Error('Invalid binary file received from server.');
      }

      const mimeType = resolveShareMimeType(
        doc.original_filename,
        rawBlob.type
      );

      // 1. Stamp CBC watermark on PDFs using pdfWatermark.js
      if (mimeType === 'application/pdf') {
        const readablePdfName = buildReadablePdfFileName(
          doc.original_filename || doc.title,
          'CBC_Document'
        );
        tempPdfUrl = window.URL.createObjectURL(rawBlob);
        const result = await downloadPdfWithWatermark(
          tempPdfUrl,
          readablePdfName
        );
        if (result && result.ok === false) {
          throw new Error(result.message || 'Failed to watermark PDF.');
        }
        return;
      }

      // 2. Stamp CBC title/course/subject watermark banner on Images
      let finalBlob = rawBlob;
      let downloadName = doc.original_filename || `${doc.title || 'document'}`;

      if (isImageMimeType(mimeType)) {
        const stampedImageFile = await createLabeledImageFile(rawBlob, doc);
        finalBlob = stampedImageFile;
        downloadName = stampedImageFile.name;
      }

      // 3. Save Images or Office/Text files directly in current tab
      const blobUrl = window.URL.createObjectURL(finalBlob);
      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = downloadName;
      document.body.appendChild(link);
      link.click();
      link.remove();

      setTimeout(() => window.URL.revokeObjectURL(blobUrl), 1500);
    } catch (err) {
      alert(err.message || 'Failed to download document.');
    } finally {
      if (tempPdfUrl) {
        setTimeout(() => window.URL.revokeObjectURL(tempPdfUrl), 1500);
      }
      setDownloadingDocId(null);
    }
  };

  const docsTargetForBulkDelete =
    selectedDocsInCard.length > 0 ? selectedDocsInCard : docs;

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
              title={`Click or drop one or more files up to ${MAX_FILE_SIZE_MB} MB each`}
            >
              <UploadCloudIcon />
              <span>{isUploadingThisRow ? 'Uploading...' : 'Upload'}</span>
            </label>
            <input
              id={inputId}
              type="file"
              multiple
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
        <div className="fr-strip-warning-wrap">
          <span className="fr-field-warning" role="alert">
            ⚠ {rowWarning}
          </span>
        </div>
      )}

      {/* Expandable file drawer showing uploaded files for this subject/category */}
      {hasFiles && isExpanded && (
        <div className="fr-strip-docs-drawer">
          {/* Subject / Category Select All & Bulk Delete Bar */}
          <div className="fr-drawer-bulk-bar">
            <label className="fr-drawer-select-all">
              <input
                type="checkbox"
                checked={allSelectedInCard}
                disabled={bulkDeleting}
                onChange={handleToggleSelectAllInCard}
              />
              <span>
                {selectedDocsInCard.length > 0
                  ? `${selectedDocsInCard.length} of ${docs.length} selected`
                  : `Select All (${docs.length})`}
              </span>
            </label>

            {typeof onDeleteMultipleDocs === 'function' && (
              <button
                type="button"
                className="fr-btn fr-btn-delete fr-btn-xs"
                disabled={bulkDeleting}
                onClick={() =>
                  onDeleteMultipleDocs(docsTargetForBulkDelete, () =>
                    setSelectedIds([])
                  )
                }
                title={
                  selectedDocsInCard.length > 0
                    ? `Delete ${selectedDocsInCard.length} selected file(s)`
                    : `Delete all ${docs.length} file(s) in ${title}`
                }
              >
                {bulkDeleting
                  ? 'Deleting...'
                  : selectedDocsInCard.length > 0
                    ? `Delete Selected (${selectedDocsInCard.length})`
                    : `Delete All (${docs.length})`}
              </button>
            )}
          </div>

          {docs.map((doc) => {
            const isDeletingThis = deletingDocId === doc.id;
            const isDownloadingThis = downloadingDocId === doc.id;
            const isChecked = selectedIds.includes(doc.id);

            return (
              <div
                key={doc.id}
                className={`fr-drawer-doc-row ${
                  isChecked ? 'is-selected' : ''
                }`}
              >
                <div className="fr-drawer-doc-left">
                  <input
                    type="checkbox"
                    checked={isChecked}
                    disabled={bulkDeleting}
                    onChange={() => handleToggleSingleDoc(doc.id)}
                    aria-label={`Select ${doc.title || doc.original_filename}`}
                  />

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
                  <button
                    type="button"
                    className="fr-btn fr-btn-download fr-btn-xs"
                    disabled={isDownloadingThis || bulkDeleting}
                    onClick={() => handleDownloadDoc(doc)}
                    title={`Download ${doc.original_filename || doc.title}`}
                  >
                    {isDownloadingThis ? 'Downloading...' : 'Download'}
                  </button>

                  {typeof onDeleteDoc === 'function' && (
                    <button
                      type="button"
                      className="fr-btn fr-btn-delete fr-btn-xs"
                      disabled={isDeletingThis || bulkDeleting}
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