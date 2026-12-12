/**
 * ============================================================================
 * @file src/screens/StudentDetail/StudentDirectoryTable.jsx
 * @description Renders the student directory table (full directory for Admin/
 *              Faculty; self-only profile card for Students/Guests) with
 *              AdminStudentFilterBar (Course, Batch, and Roll No / Student Name
 *              without internal DB IDs), formatted roll numbers
 *              (BTC_<BATCH>_<SEQ> or CBC_<COURSE>_<YEAR>_<SEQ>), normalized
 *              10-stage `public.admission_statuses` badges (English + Telugu +
 *              hover description) & lifecycle filters, uploaded filenames beneath
 *              ID Proof & Education Doc buttons, watermarked in-app document
 *              viewer with Download option, inline batch/course admission, and
 *              PDF export.
 * ============================================================================
 */

import React, { useState, useMemo, useEffect } from 'react';
import AdminStudentFilterBar from '../../components/common/AdminStudentFilterBar';
import {
  ALL_BATCH_ITEMS,
  DEFAULT_ADMISSION_STATUSES,
  STUDENT_STATUS_FILTER_OPTIONS,
  isBtcCourse,
  isBatchBlocked,
  isExtendedCourse,
  isStudentAdmitted,
  resolveAdmissionStatusMeta,
  resolveEffectiveOfficeDecision,
  matchesStudentStatusFilter,
  resolveMediaUrl,
  formatStudentRollNo,
  formatStudentFullName,
} from './StudentFormConstants';
import {
  downloadStudentDirectoryPdf,
  downloadSingleStudentPdf,
} from './StudentDirectoryPdfExport';
import './StudentDirectoryTable.css';

// Resolves a student record's formatted roll number for display and filtering
const resolveDisplayRollNo = (student = {}) =>
  formatStudentRollNo(student, { useYearForNonBtc: true }) || '—';

// Extracts a clean, decoded filename from a stored document URL or fallback name
const extractUploadedFileName = (rawUrl, fallbackName = '') => {
  const cleanUrl = String(rawUrl || '').trim();
  if (!cleanUrl) return String(fallbackName || '').trim();

  const withoutQuery = cleanUrl.split('?')[0].split('#')[0];
  const lastSegment = withoutQuery.split('/').pop() || '';
  if (!lastSegment) return String(fallbackName || '').trim();

  try {
    return decodeURIComponent(lastSegment);
  } catch {
    return lastSegment;
  }
};

// Detects whether a file URL/name is an image, PDF, or other document type
const detectPreviewFileType = (url, fileName = '') => {
  const target = `${String(fileName || '')} ${String(url || '').split('?')[0]}`.toLowerCase();
  if (/\.(png|jpe?g|gif|webp|bmp|svg)(\b|$)/i.test(target)) {
    return 'image';
  }
  if (/\.pdf(\b|$)/i.test(target)) {
    return 'pdf';
  }
  return 'other';
};

export default function StudentDirectoryTable({
  rows = [],
  activeStudentId,
  canManageDirectory,
  isAdmin,
  formData,
  admissionStatuses = DEFAULT_ADMISSION_STATUSES,
  handleEdit,
  handleDelete,
  handleAdmitStudentToBatch,
  lookupOwnProfile,
}) {
  // Per-row inline admission draft state and table filter state
  const [admissionDrafts, setAdmissionDrafts] = useState({});
  const [selectedStudentId, setSelectedStudentId] = useState('ALL');
  const [batchFilter, setBatchFilter] = useState('ALL');
  const [courseFilter, setCourseFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');

  // In-app watermarked Document View Pane state
  const [previewDoc, setPreviewDoc] = useState(null);
  const [isDownloadingDoc, setIsDownloadingDoc] = useState(false);

  const safeRows = useMemo(() => (Array.isArray(rows) ? rows : []), [rows]);

  // Reset selected student whenever the status filter changes
  useEffect(() => {
    setSelectedStudentId('ALL');
  }, [statusFilter]);

  // Close in-app document viewer modal on Escape key press
  useEffect(() => {
    if (!previewDoc) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setPreviewDoc(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [previewDoc]);

  // Opens an uploaded document in the watermarked in-app View Pane
  const openDocumentViewer = ({ title, url, fileName }) => {
    if (!url) return;
    const resolvedName = fileName || extractUploadedFileName(url) || 'document';
    const fileType = detectPreviewFileType(url, resolvedName);
    setPreviewDoc({
      title,
      url,
      fileName: resolvedName,
      fileType,
    });
  };

  // Downloads the currently viewed document when user clicks Download inside the pane
  const handleDownloadPreviewedDoc = async () => {
    if (!previewDoc?.url || isDownloadingDoc) return;
    setIsDownloadingDoc(true);
    try {
      const response = await fetch(previewDoc.url);
      if (!response.ok) throw new Error('Download failed');
      const blob = await response.blob();
      const blobUrl = URL.createObjectURL(blob);

      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = previewDoc.fileName || 'document';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      setTimeout(() => URL.revokeObjectURL(blobUrl), 1500);
    } catch {
      const fallbackLink = document.createElement('a');
      fallbackLink.href = previewDoc.url;
      fallbackLink.download = previewDoc.fileName || 'document';
      fallbackLink.target = '_blank';
      fallbackLink.rel = 'noopener noreferrer';
      document.body.appendChild(fallbackLink);
      fallbackLink.click();
      document.body.removeChild(fallbackLink);
    } finally {
      setIsDownloadingDoc(false);
    }
  };

  // Updates draft batch or course selection for a specific row
  const handleAdmissionDraftChange = (row, field, value) => {
    setAdmissionDrafts((prev) => ({
      ...prev,
      [row.id]: {
        batch:
          prev[row.id]?.batch ?? (isBatchBlocked(row.batch) ? '' : row.batch ?? ''),
        course: prev[row.id]?.course ?? row.course ?? '',
        [field]: value,
      },
    }));
  };

  // Applies course, BTC-only batch, and 10-stage `admission_statuses` filters across rows
  const filteredByFacetRows = useMemo(() => {
    if (!canManageDirectory) {
      return safeRows;
    }

    const normBatch = String(batchFilter || '').trim().toUpperCase();
    const normCourse = String(courseFilter || '').trim().toUpperCase();
    const applyBatchFilter =
      normBatch !== 'ALL' && (normCourse === 'ALL' || isBtcCourse(courseFilter));

    return safeRows.filter((row) => {
      const rowBatch = String(row.batch || '').trim().toUpperCase();
      const rowCourse = String(row.course || '').trim().toUpperCase();

      if (applyBatchFilter && rowBatch !== normBatch) return false;
      if (normCourse !== 'ALL' && rowCourse !== normCourse) return false;
      if (!matchesStudentStatusFilter(row, statusFilter, admissionStatuses)) return false;
      return true;
    });
  }, [safeRows, canManageDirectory, batchFilter, courseFilter, statusFilter, admissionStatuses]);

  // Attach formatted roll numbers for search and table cells
  const enrichedFacetRows = useMemo(
    () =>
      filteredByFacetRows.map((row) => ({
        ...row,
        roll_no: resolveDisplayRollNo(row),
      })),
    [filteredByFacetRows]
  );

  // Narrow rows down to a single chosen student when one is selected in the filter bar
  const displayedRows = useMemo(() => {
    if (!canManageDirectory) {
      return enrichedFacetRows;
    }

    if (
      !selectedStudentId ||
      String(selectedStudentId).toUpperCase() === 'ALL'
    ) {
      return enrichedFacetRows;
    }

    return enrichedFacetRows.filter(
      (row) => String(row.id) === String(selectedStudentId)
    );
  }, [canManageDirectory, enrichedFacetRows, selectedStudentId]);

  // Validates and triggers inline admission/batch update for a row
  const onClickInlineAdmit = (row, rowIsBtc, draftBatch, draftCourse) => {
    if (!handleAdmitStudentToBatch) return;

    const targetCourse = draftCourse || row.course || '';
    if (rowIsBtc && !String(draftBatch || '').trim()) {
      alert('Please select an active Batch (Batch 8–20) before admitting a BTC student.');
      return;
    }

    handleAdmitStudentToBatch(row.id, {
      batch: rowIsBtc ? draftBatch : null,
      course: targetCourse,
      is_batch_admitted: true,
      office_decision: 'Approved',
      admission_status_code: isExtendedCourse(targetCourse)
        ? 'ADMITTED_FEE_PENDING'
        : 'ACTIVE_ENROLLED',
    });
  };

  const quickSummaryOptions = STUDENT_STATUS_FILTER_OPTIONS.filter(
    (opt) => opt.group === 'Quick Summary'
  );
  const lifecycleStageOptions = STUDENT_STATUS_FILTER_OPTIONS.filter(
    (opt) => opt.group === 'Lifecycle Stage'
  );
  const officeReviewOptions = STUDENT_STATUS_FILTER_OPTIONS.filter(
    (opt) => opt.group === 'Office Review'
  );

  return (
    <div className="sfs-directory-card">
      <div className="sfs-directory-toolbar">
        <div>
          <h3 className="sfs-directory-title">
            {canManageDirectory
              ? `Registered Students (${displayedRows.length})`
              : 'My Student Profile'}
          </h3>
          {!canManageDirectory && (
            <p className="sfs-directory-subnote">
              Review your submitted profile below or click <strong>Edit</strong> to
              make changes.
            </p>
          )}
        </div>

        {canManageDirectory ? (
          <div className="sfs-filter-group">
            <div className="sfs-filter-search">
              <AdminStudentFilterBar
                inputId="directory-admin-filter"
                students={safeRows.map((r) => ({
                  ...r,
                  roll_no: resolveDisplayRollNo(r),
                }))}
                selectedCourse={courseFilter}
                onCourseChange={(nextCourse) => {
                  setCourseFilter(nextCourse || 'ALL');
                  setBatchFilter('ALL');
                  setSelectedStudentId('ALL');
                }}
                selectedBatch={batchFilter}
                onBatchChange={(nextBatch) => {
                  setBatchFilter(nextBatch || 'ALL');
                  setSelectedStudentId('ALL');
                }}
                selectedStudentId={
                  selectedStudentId === 'ALL' ? '' : selectedStudentId
                }
                onStudentChange={(id) => setSelectedStudentId(id || 'ALL')}
                includeAllCourses={true}
                includeAllBatches={true}
                allowAllStudents={false}
              />
            </div>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="sfs-input sfs-filter-select sfs-filter-status"
              aria-label="Filter by Status"
            >
              <option value="ALL">All Statuses</option>
              <optgroup label="Quick Summary">
                {quickSummaryOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </optgroup>
              <optgroup label="Admission Lifecycle Stage">
                {lifecycleStageOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </optgroup>
              {isAdmin && (
                <optgroup label="Office Review">
                  {officeReviewOptions.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </optgroup>
              )}
            </select>

            <button
              type="button"
              className="sfs-btn-download-pdf"
              onClick={() =>
                downloadStudentDirectoryPdf({
                  rows: displayedRows,
                  filters: {
                    searchTerm:
                      selectedStudentId === 'ALL' ? '' : String(selectedStudentId),
                    batchFilter,
                    courseFilter,
                    statusFilter,
                  },
                  isAdmin,
                })
              }
            >
              Download PDF
            </button>
          </div>
        ) : (
          <div className="sfs-filter-group">
            <button
              type="button"
              className="sfs-btn-edit"
              onClick={async () => {
                if (!lookupOwnProfile) return;
                const found = await lookupOwnProfile({
                  phone: formData.phone || '',
                  first_name: formData.first_name || '',
                });
                if (!found) {
                  alert(
                    'No existing student profile found yet. Enter your Phone Number above and click "Find My Existing Record", or fill out the form to create your profile.'
                  );
                }
              }}
            >
              Find My Existing Record
            </button>
          </div>
        )}
      </div>

      <div className="sfs-table-scroll">
        <table className="sfs-table">
          <thead>
            <tr>
              <th className="sfs-col-id">Roll No</th>
              <th>Photo</th>
              <th>Full Name</th>
              <th>Phone</th>
              <th>Email</th>
              <th>Course / Batch</th>
              <th>Admission Status</th>
              {isAdmin && <th>Office Review</th>}
              <th>District / City / State</th>
              <th>Country</th>
              <th>ID Proof</th>
              <th>Education Doc</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {displayedRows.length === 0 ? (
              <tr>
                <td colSpan={isAdmin ? 13 : 12} className="sfs-empty-row">
                  {canManageDirectory
                    ? 'No student records found.'
                    : 'No student profile saved yet. Fill out the form above and click "Save Student Details" (or enter your registered Phone Number and click "Find My Existing Record").'}
                </td>
              </tr>
            ) : (
              displayedRows.map((row) => {
                const rollNo = resolveDisplayRollNo(row);
                const fullName = formatStudentFullName(row);
                // Version media URLs by row update timestamp/ID so updated files refresh cleanly
                const mediaVersion = row.updated_at || row.id || '';
                const rowPhoto = resolveMediaUrl(row.photo_url, {
                  cacheBust: Boolean(mediaVersion),
                  version: mediaVersion,
                });
                const idProofLink = resolveMediaUrl(row.aadhar_card_url, {
                  cacheBust: Boolean(mediaVersion),
                  version: mediaVersion,
                });
                const idProofFileName = extractUploadedFileName(
                  row.aadhar_card_url,
                  row.aadhar_card_name
                );

                const educationDocLink = resolveMediaUrl(row.education_doc_url, {
                  cacheBust: Boolean(mediaVersion),
                  version: mediaVersion,
                });
                const educationDocFileName = extractUploadedFileName(
                  row.education_doc_url,
                  row.education_doc_name
                );

                const normalizedRowBatch = String(row.batch || '').trim();
                const isPlaceholderBatch =
                  normalizedRowBatch.toLowerCase() === 'to be assigned';
                const defaultDraftBatch =
                  isBatchBlocked(normalizedRowBatch) || isPlaceholderBatch
                    ? ''
                    : normalizedRowBatch;
                const draftBatch =
                  admissionDrafts[row.id]?.batch ?? defaultDraftBatch;
                const draftCourse =
                  admissionDrafts[row.id]?.course ?? row.course ?? '';
                const admitted = isStudentAdmitted(row);
                const rowIsBtc = isBtcCourse(row.course);
                const courseDisplay = rowIsBtc
                  ? `${row.course}${row.batch ? ` (${row.batch})` : ''}`
                  : row.course || '—';

                const statusMeta = resolveAdmissionStatusMeta(row, admissionStatuses);
                const statusVariant =
                  statusMeta?.badge_variant || (admitted ? 'primary' : 'warning');

                const locationLabel = [row.district, row.city, row.state]
                  .filter(Boolean)
                  .join(', ');

                const decision = resolveEffectiveOfficeDecision(row);

                return (
                  <tr
                    key={row.id}
                    className={
                      Number(activeStudentId) === Number(row.id)
                        ? 'sfs-active-row'
                        : ''
                    }
                  >
                    <td className="sfs-col-id">{rollNo}</td>
                    <td>
                      {rowPhoto ? (
                        <img
                          src={rowPhoto}
                          alt={fullName}
                          className="sfs-table-avatar"
                        />
                      ) : (
                        <span className="sfs-muted">—</span>
                      )}
                    </td>
                    <td className="sfs-bold">
                      {fullName}
                      {row.gender && (
                        <div className="sfs-subcell-meta">
                          {row.gender}
                          {row.age ? ` • ${row.age} yrs` : ''}
                          {row.marital_status ? ` • ${row.marital_status}` : ''}
                        </div>
                      )}
                    </td>
                    <td className="sfs-nowrap">{row.phone || '—'}</td>
                    <td>{row.email || '—'}</td>
                    <td className="sfs-nowrap">{courseDisplay}</td>
                    <td>
                      <span
                        className={`sfs-status-pill variant-${statusVariant} sfs-nowrap`}
                        title={statusMeta?.description || statusMeta?.label_en}
                      >
                        {statusMeta?.label_en ||
                          (admitted ? 'Active / Enrolled' : 'Pending Admission')}
                        {rowIsBtc && row.batch && admitted ? ` (${row.batch})` : ''}
                      </span>
                      {statusMeta?.label_te && (
                        <div className="sfs-subcell-meta">{statusMeta.label_te}</div>
                      )}
                    </td>
                    {isAdmin && (
                      <td>
                        <span
                          className={`sfs-office-status-pill sfs-nowrap status-${decision.toLowerCase()}`}
                        >
                          {decision}
                        </span>
                        {row.office_reviewed_by && (
                          <div className="sfs-subcell-meta">
                            By: {row.office_reviewed_by}
                          </div>
                        )}
                      </td>
                    )}
                    <td>{locationLabel || '—'}</td>
                    <td>{row.country || 'India'}</td>
                    <td>
                      {idProofLink ? (
                        <div className="sfs-doc-cell">
                          <button
                            type="button"
                            onClick={() =>
                              openDocumentViewer({
                                title: `ID Proof — ${fullName}`,
                                url: idProofLink,
                                fileName: idProofFileName,
                              })
                            }
                            className="sfs-doc-link aadhar sfs-nowrap"
                            title="Preview ID Proof with watermark"
                          >
                            View ID Proof
                          </button>
                          {idProofFileName && (
                            <span
                              className="sfs-doc-filename"
                              title={idProofFileName}
                            >
                              {idProofFileName}
                            </span>
                          )}
                        </div>
                      ) : (
                        <span className="sfs-muted">—</span>
                      )}
                    </td>
                    <td>
                      {educationDocLink ? (
                        <div className="sfs-doc-cell">
                          <button
                            type="button"
                            onClick={() =>
                              openDocumentViewer({
                                title: `Education Document — ${fullName}`,
                                url: educationDocLink,
                                fileName: educationDocFileName,
                              })
                            }
                            className="sfs-doc-link education sfs-nowrap"
                            title="Preview Education Document with watermark"
                          >
                            View Education Doc
                          </button>
                          {educationDocFileName && (
                            <span
                              className="sfs-doc-filename"
                              title={educationDocFileName}
                            >
                              {educationDocFileName}
                            </span>
                          )}
                        </div>
                      ) : (
                        <span className="sfs-muted">—</span>
                      )}
                    </td>
                    <td>
                      <div className="sfs-table-actions">
                        {isAdmin && handleAdmitStudentToBatch && (
                          <div className="sfs-admit-group">
                            {rowIsBtc && (
                              <select
                                value={draftBatch}
                                onChange={(e) =>
                                  handleAdmissionDraftChange(
                                    row,
                                    'batch',
                                    e.target.value
                                  )
                                }
                                className="sfs-action-select"
                                aria-label={`Select batch for ${fullName}`}
                              >
                                <option value="">Batch...</option>
                                {ALL_BATCH_ITEMS.map((b) => (
                                  <option
                                    key={b.value}
                                    value={b.value}
                                    disabled={b.isBlocked}
                                  >
                                    {b.isBlocked
                                      ? `${b.label} (Closed)`
                                      : b.label}
                                  </option>
                                ))}
                              </select>
                            )}
                            <button
                              type="button"
                              onClick={() =>
                                onClickInlineAdmit(
                                  row,
                                  rowIsBtc,
                                  draftBatch,
                                  draftCourse
                                )
                              }
                              className={`sfs-btn-admit ${
                                admitted ? 'is-admitted' : ''
                              }`}
                            >
                              {admitted ? 'Update' : 'Admit'}
                            </button>
                          </div>
                        )}

                        <div className="sfs-crud-group">
                          <button
                            type="button"
                            onClick={() => handleEdit(row)}
                            className="sfs-btn-edit"
                          >
                            Edit
                          </button>

                          {isAdmin && (
                            <button
                              type="button"
                              onClick={() => handleDelete(row.id)}
                              className="sfs-btn-delete"
                            >
                              Delete
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() =>
                              downloadSingleStudentPdf(row, isAdmin)
                            }
                            className="sfs-btn-pdf"
                            title="Download Student Profile PDF"
                          >
                            PDF
                          </button>
                        </div>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* In-App Watermarked Document View Pane Modal (with optional Download button) */}
      {previewDoc && (
        <div
          className="sfs-viewer-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="sfs-viewer-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setPreviewDoc(null);
          }}
        >
          <div className="sfs-viewer-pane">
            <div className="sfs-viewer-header">
              <div className="sfs-viewer-meta">
                <h4 id="sfs-viewer-title" className="sfs-viewer-title">
                  {previewDoc.title}
                </h4>
                <span className="sfs-viewer-filename" title={previewDoc.fileName}>
                  {previewDoc.fileName}
                </span>
              </div>

              <div className="sfs-viewer-actions">
                <button
                  type="button"
                  onClick={handleDownloadPreviewedDoc}
                  disabled={isDownloadingDoc}
                  className="sfs-viewer-download-btn"
                >
                  {isDownloadingDoc ? 'Downloading...' : '⬇ Download'}
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewDoc(null)}
                  className="sfs-viewer-close-btn"
                  aria-label="Close document preview"
                >
                  ✕ Close
                </button>
              </div>
            </div>

            <div className="sfs-viewer-body">
              {previewDoc.fileType === 'image' && (
                <div className="sfs-viewer-media-stage">
                  <img
                    src={previewDoc.url}
                    alt={previewDoc.fileName}
                    className="sfs-viewer-image"
                  />
                  <div className="sfs-viewer-watermark" aria-hidden="true">
                    <span>CHRIST BIBLE COLLEGE (CBC) • OFFICIAL RECORD</span>
                    <span>CHRIST BIBLE COLLEGE (CBC) • OFFICIAL RECORD</span>
                    <span>CHRIST BIBLE COLLEGE (CBC) • OFFICIAL RECORD</span>
                  </div>
                </div>
              )}

              {previewDoc.fileType === 'pdf' && (
                <div className="sfs-viewer-pdf-stage">
                  <iframe
                    src={`${previewDoc.url}#toolbar=0&navpanes=0`}
                    title={previewDoc.fileName}
                    className="sfs-viewer-iframe"
                  />
                  <div className="sfs-viewer-watermark" aria-hidden="true">
                    <span>CHRIST BIBLE COLLEGE (CBC) • OFFICIAL RECORD</span>
                    <span>CHRIST BIBLE COLLEGE (CBC) • OFFICIAL RECORD</span>
                    <span>CHRIST BIBLE COLLEGE (CBC) • OFFICIAL RECORD</span>
                  </div>
                </div>
              )}

              {previewDoc.fileType === 'other' && (
                <div className="sfs-viewer-fallback">
                  <p className="sfs-viewer-fallback-title">
                    Inline preview is not available for this file format (
                    {previewDoc.fileName}).
                  </p>
                  <p className="sfs-viewer-fallback-sub">
                    Click <strong>Download</strong> above to save and open the file on
                    your device.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}