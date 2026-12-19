/**
 * ============================================================================
 * @file src/components/PdfPreviewModal/PdfPreviewModal.jsx
 * @description Reusable in-app modal dialog for previewing watermarked CBC
 *              PDF documents and valid image attachments with a readable
 *              header badge, bilingual title, direct clean-filename download
 *              button, Escape-key closing, and graceful handling of invalid
 *              or truncated Base64 sources. Contains zero inline CSS.
 * ============================================================================
 */

import React, { useEffect, useMemo } from 'react';
import { resolvePreviewSource } from '../../utils/pdfWatermark';
import './PdfPreviewModal.css';

/**
 * Displays a watermarked PDF or image inside a modal dialog.
 *
 * @param {object} props
 * @param {object|null} props.previewData - Active preview descriptor
 * @param {string} props.previewData.blobUrl - Object URL, URL, or data URI
 * @param {string} props.previewData.title - Primary readable document title
 * @param {string} [props.previewData.teluguTitle] - Optional Telugu subtitle
 * @param {string} [props.previewData.badgeLabel] - Optional uppercase header badge
 * @param {string} [props.previewData.fileName] - Clean download filename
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

  const resolved = useMemo(
    () => resolvePreviewSource(previewData?.blobUrl),
    [previewData?.blobUrl]
  );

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
            {resolved.ok && (
              <a
                href={resolved.src}
                download={downloadFileName}
                className="cbc-pdf-modal-btn cbc-pdf-modal-btn--download"
              >
                Download
              </a>
            )}
            <button
              type="button"
              onClick={onClose}
              className="cbc-pdf-modal-btn cbc-pdf-modal-btn--close"
              aria-label="Close document preview"
            >
              ✕ Close
            </button>
          </div>
        </header>

        <div className="cbc-pdf-modal-body">
          {resolved.ok ? (
            resolved.kind === 'image' ? (
              <img
                src={resolved.src}
                alt={previewData.title}
                className="cbc-pdf-modal-image"
              />
            ) : (
              <iframe
                src={resolved.src}
                title={previewData.title}
                className="cbc-pdf-modal-iframe"
              />
            )
          ) : (
            <div className="cbc-pdf-modal-fallback" role="alert">
              <p className="cbc-pdf-modal-fallback-title">
                Preview unavailable
              </p>
              <p className="cbc-pdf-modal-fallback-text">
                {resolved.reason} Please re-upload the document from Student
                Edit.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}