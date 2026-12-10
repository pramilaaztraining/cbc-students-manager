/**
 * ============================================================================
 * @file src/components/PdfPreviewModal/PdfPreviewModal.jsx
 * @description Reusable in-app modal dialog for previewing watermarked CBC
 *              PDF documents with a readable header badge, bilingual title,
 *              direct clean-filename download button, Escape-key closing, and
 *              automatic Blob URL cleanup. Contains zero inline CSS and zero
 *              inline JSX arrow handlers.
 * ============================================================================
 */

import React, { useEffect } from 'react';
import './PdfPreviewModal.css';

/**
 * Displays a watermarked PDF inside a modal dialog.
 *
 * @param {object} props
 * @param {object|null} props.previewData - Active PDF preview descriptor
 * @param {string} props.previewData.blobUrl - Object URL for the watermarked PDF
 * @param {string} props.previewData.title - Primary readable document title
 * @param {string} [props.previewData.teluguTitle] - Optional Telugu subtitle
 * @param {string} [props.previewData.badgeLabel] - Optional uppercase header badge
 * @param {string} [props.previewData.fileName] - Clean `.pdf` download filename
 * @param {Function} props.onClose - Callback invoked to close the modal
 */
export default function PdfPreviewModal({ previewData, onClose }) {
  // Close the modal when the user presses the Escape key
  useEffect(() => {
    if (!previewData) return undefined;

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [previewData, onClose]);

  if (!previewData || !previewData.blobUrl) {
    return null;
  }

  /** Prevents clicks inside the dialog box from triggering the backdrop close. */
  const handleDialogClick = (event) => {
    event.stopPropagation();
  };

  const badgeText =
    previewData.badgeLabel || 'CHRIST BIBLE COLLEGE (CBC) • WATERMARKED READER';
  const downloadFileName = previewData.fileName || 'CBC_Document.pdf';

  return (
    <div
      className="cbc-pdf-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cbc-pdf-modal-title"
      onClick={onClose}
    >
      <div className="cbc-pdf-modal-dialog" onClick={handleDialogClick}>
        <header className="cbc-pdf-modal-header">
          <div className="cbc-pdf-modal-title-group">
            <span className="cbc-pdf-modal-badge">{badgeText}</span>
            <h2 id="cbc-pdf-modal-title" className="cbc-pdf-modal-title">
              {previewData.title}
            </h2>
            {previewData.teluguTitle && (
              <p className="cbc-pdf-modal-subtitle">
                {previewData.teluguTitle}
              </p>
            )}
          </div>

          <div className="cbc-pdf-modal-actions">
            <a
              href={previewData.blobUrl}
              download={downloadFileName}
              className="cbc-pdf-modal-btn cbc-pdf-modal-btn--download"
            >
              Download PDF
            </a>
            <button
              type="button"
              onClick={onClose}
              className="cbc-pdf-modal-btn cbc-pdf-modal-btn--close"
              aria-label="Close PDF reader"
            >
              ✕ Close
            </button>
          </div>
        </header>

        <div className="cbc-pdf-modal-body">
          <iframe
            src={previewData.blobUrl}
            title={previewData.title}
            className="cbc-pdf-modal-iframe"
          />
        </div>
      </div>
    </div>
  );
}