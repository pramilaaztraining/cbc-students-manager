/**
 * ============================================================================
 * @file src/screens/StudentDetail/StudentMinistryUploadsSection.jsx
 * @description Ministry interests and verification document upload/preview
 *              section extracted from StudentFormScreen for modular reuse and
 *              zero inline CSS. Shows "Aadhaar Card or 10th Class Certificate"
 *              as the supporting document requirement for BTC courses.
 * ============================================================================
 */

import React from 'react';
import { SUPPORTED_DOC_ACCEPT } from './certificateVerifier';
import { INTEREST_OPTIONS, isBtcCourse } from './StudentFormConstants';

export default function StudentMinistryUploadsSection({
    sectionNumber,
    formData,
    errors = {},
    isReadOnly = false,
    hasPhotoSelected = false,
    photoPreviewSrc = '',
    photoSizeLabel = '',
    hasSupportingDocument = false,
    selectedDocName = '',
    docSizeLabel = '',
    docPreviewSrc = '',
    docPreviewOpen = false,
    isDocImage = false,
    isDocPdf = false,
    isSuspiciousDocName = false,
    uploadLimitsSummary,
    onInterestToggle,
    onPhotoUploadChange,
    onClearPhoto,
    onDocumentUploadChange,
    onClearCertificate,
    onToggleDocPreview,
}) {
    const isBtc = isBtcCourse(formData?.course);
    const supportingDocLabel = isBtc
        ? 'Supporting Document (Aadhaar Card or 10th Class Certificate)'
        : 'Supporting Document';
    const supportingDocButtonText = isBtc
        ? 'Add Aadhaar / 10th Certificate'
        : 'Add Supporting Document';

    const photoMaxLabel = uploadLimitsSummary?.photoMaxLabel || '2.00 MB';
    const docMaxLabel = uploadLimitsSummary?.docMaxLabel || '10.00 MB';
    const totalMaxLabel = uploadLimitsSummary?.totalMaxLabel || '10.00 MB';

    return (
        <section className="sfs-category-card">
            <div className="sfs-category-header">
                <h3 className="sfs-category-title">
                    {sectionNumber}. Ministry Interests &amp; Verification Documents
                </h3>
            </div>

            <div className="sfs-field sfs-section-gap">
                <label className="sfs-label">Areas of Interest</label>
                <div className="sfs-interest-box">
                    {INTEREST_OPTIONS.map((item) => {
                        const checked = Array.isArray(formData.interest)
                            ? formData.interest.includes(item)
                            : false;
                        return (
                            <label
                                key={item}
                                className={`sfs-checkbox-pill ${checked ? 'checked' : ''}`}
                            >
                                <input
                                    type="checkbox"
                                    checked={checked}
                                    disabled={isReadOnly}
                                    onChange={() => onInterestToggle(item)}
                                />
                                <span>{item}</span>
                            </label>
                        );
                    })}
                </div>
            </div>

            <div className="sfs-grid-2">
                <div className="sfs-field">
                    <label className="sfs-label">Upload Passport Photo</label>
                    <div className={`sfs-upload-box ${errors.photo ? 'sfs-input-error' : ''}`}>
                        <div className="sfs-upload-controls">
                            <div className="sfs-upload-btn-row">
                                <label className="sfs-upload-btn">
                                    Choose Passport Photo
                                    <input
                                        type="file"
                                        accept="image/jpeg,image/png,image/webp"
                                        disabled={isReadOnly}
                                        onChange={onPhotoUploadChange}
                                        hidden
                                    />
                                </label>
                                {hasPhotoSelected && !isReadOnly && (
                                    <button
                                        type="button"
                                        className="sfs-clear-file-btn"
                                        onClick={onClearPhoto}
                                    >
                                        Remove
                                    </button>
                                )}
                            </div>
                            <span className="sfs-file-status">
                                {photoPreviewSrc
                                    ? `Passport photo ready${photoSizeLabel ? ` (${photoSizeLabel})` : ''}`
                                    : `No photo chosen (max ${photoMaxLabel})`}
                            </span>
                        </div>
                        {photoPreviewSrc && (
                            <img
                                src={photoPreviewSrc}
                                alt="Passport Preview"
                                className="sfs-photo-preview"
                            />
                        )}
                    </div>
                    {errors.photo && <span className="sfs-error-text">{errors.photo}</span>}
                </div>

                <div className="sfs-field">
                    <label className="sfs-label">{supportingDocLabel}</label>
                    <div
                        className={`sfs-upload-box ${errors.document ? 'sfs-input-error' : ''}`}
                    >
                        <div className="sfs-upload-controls">
                            <div className="sfs-upload-btn-row">
                                <label className="sfs-upload-btn">
                                    {supportingDocButtonText}
                                    <input
                                        type="file"
                                        accept={SUPPORTED_DOC_ACCEPT}
                                        disabled={isReadOnly}
                                        onChange={onDocumentUploadChange}
                                        hidden
                                    />
                                </label>
                                {hasSupportingDocument && !isReadOnly && (
                                    <button
                                        type="button"
                                        className="sfs-clear-file-btn"
                                        onClick={onClearCertificate}
                                    >
                                        Remove
                                    </button>
                                )}
                            </div>
                            <span className="sfs-file-status">
                                {selectedDocName
                                    ? `${selectedDocName}${docSizeLabel ? ` (${docSizeLabel})` : ''}`
                                    : `No file chosen (max ${docMaxLabel}, combined ${totalMaxLabel})`}
                            </span>

                            {docPreviewSrc && (
                                <div className="sfs-doc-preview-row">
                                    <button
                                        type="button"
                                        className="sfs-step-btn"
                                        onClick={onToggleDocPreview}
                                    >
                                        {docPreviewOpen ? 'Hide Preview' : 'Preview Document'}
                                    </button>
                                    <a
                                        href={docPreviewSrc}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="sfs-doc-preview-link"
                                    >
                                        Open in new tab
                                    </a>
                                </div>
                            )}

                            {isSuspiciousDocName && (
                                <div className="sfs-doc-warning" role="status">
                                    This filename looks like study notes or a report.
                                </div>
                            )}

                            {docPreviewOpen && docPreviewSrc && isDocImage && (
                                <img
                                    src={docPreviewSrc}
                                    alt={
                                        isBtc
                                            ? 'Aadhaar Card or 10th Class Certificate preview'
                                            : 'Supporting document preview'
                                    }
                                    className="sfs-photo-preview"
                                />
                            )}

                            {docPreviewOpen && docPreviewSrc && isDocPdf && (
                                <iframe
                                    src={docPreviewSrc}
                                    title={
                                        isBtc
                                            ? 'Aadhaar Card or 10th Class Certificate PDF preview'
                                            : 'Supporting document PDF preview'
                                    }
                                    className="sfs-doc-preview-frame"
                                />
                            )}
                        </div>
                    </div>
                    {errors.document && <span className="sfs-error-text">{errors.document}</span>}
                </div>
            </div>
        </section>
    );
}