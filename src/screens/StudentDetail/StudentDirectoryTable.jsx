/**
 * ============================================================================
 * @file src/screens/StudentDetail/StudentDirectoryTable.jsx
 * @description Renders the student directory table (full directory for Admin/
 *              Faculty; self-only profile card for Students/Guests) with
 *              AdminStudentFilterBar (Course, Batch, and Roll No / Student Name
 *              without internal DB IDs), formatted roll numbers
 *              (BTC_<BATCH>_<SEQ> or CBC_<COURSE>_<YEAR>_<SEQ>), status
 *              filtering, separate ID Proof & Education Doc popup viewers,
 *              inline batch/course admission, and PDF export.
 * ============================================================================
 */

import React, { useState, useMemo, useEffect } from 'react';
import AdminStudentFilterBar from '../../components/common/AdminStudentFilterBar';
import {
  ALL_BATCH_ITEMS,
  isBtcCourse,
  isBatchBlocked,
  isExtendedCourse,
  resolveEffectiveOfficeDecision,
  resolveMediaUrl,
  formatStudentRollNo,
  formatStudentFullName,
} from './StudentFormConstants';
import {
  downloadStudentDirectoryPdf,
  downloadSingleStudentPdf,
} from './StudentDirectoryPdfExport';
import './StudentDirectoryTable.css';

/**
 * Resolves a student record's formatted roll number:
 * - BTC_<BATCH>_<SEQ> for BTC students
 * - CBC_<COURSE>_<YEAR>_<SEQ> for non-BTC courses
 */
const resolveDisplayRollNo = (student = {}) =>
  formatStudentRollNo(student, { useYearForNonBtc: true }) || '—';

/**
 * Evaluates whether a student record matches the selected Admission or Office Review status.
 */
const matchesStudentStatus = (row, statusFilter) => {
  if (!statusFilter || statusFilter === 'ALL') return true;

  const admitted = Boolean(row.is_batch_admitted);
  const decision = resolveEffectiveOfficeDecision(row).toLowerCase();

  switch (statusFilter) {
    case 'ADMITTED':
      return admitted;
    case 'PENDING_ADMISSION':
      return !admitted;
    case 'APPROVED':
      return decision === 'approved';
    case 'PENDING_REVIEW':
      return decision === 'pending';
    case 'REJECTED':
      return decision === 'rejected';
    default:
      return true;
  }
};

/**
 * Opens an uploaded document URL (ID Proof or Education Document) inside a
 * centered compact browser popup window, falling back to a new tab if blocked.
 */
const openDocumentPopup = (docUrl, windowTitle = 'Uploaded Document') => {
  if (!docUrl) return;

  const popupWidth = Math.min(
    880,
    Math.max(520, Math.round(window.screen.availWidth * 0.65))
  );
  const popupHeight = Math.min(
    700,
    Math.max(460, Math.round(window.screen.availHeight * 0.75))
  );
  const left = Math.max(
    0,
    Math.round((window.screen.availWidth - popupWidth) / 2)
  );
  const top = Math.max(
    0,
    Math.round((window.screen.availHeight - popupHeight) / 2)
  );

  const features = [
    'popup=yes',
    `width=${popupWidth}`,
    `height=${popupHeight}`,
    `left=${left}`,
    `top=${top}`,
    'resizable=yes',
    'scrollbars=yes',
    'menubar=no',
    'toolbar=no',
    'location=no',
    'status=no',
  ].join(',');

  const popup = window.open(docUrl, '_blank', features);
  if (popup) {
    popup.focus();
    try {
      popup.document.title = windowTitle;
    } catch {
      // Cross-origin file URLs manage their own title
    }
  } else {
    // Fallback if browser blocks popups
    window.open(docUrl, '_blank', 'noopener,noreferrer');
  }
};

export default function StudentDirectoryTable({
  rows = [],
  activeStudentId,
  canManageDirectory,
  isAdmin,
  formData,
  handleEdit,
  handleDelete,
  handleAdmitStudentToBatch,
  lookupOwnProfile,
}) {
  // Per-student draft batch/course selections used by inline Admit/Update buttons
  const [admissionDrafts, setAdmissionDrafts] = useState({});
  const [selectedStudentId, setSelectedStudentId] = useState('ALL');
  const [batchFilter, setBatchFilter] = useState('ALL');
  const [courseFilter, setCourseFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');

  const safeRows = useMemo(() => (Array.isArray(rows) ? rows : []), [rows]);

  // Reset selected student filter to ALL when status filter changes
  useEffect(() => {
    setSelectedStudentId('ALL');
  }, [statusFilter]);

  /**
   * Updates per-row draft batch or course selection before clicking Admit / Update.
   */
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

  /**
   * Filters rows by course, BTC-only batch, and admission/office review status.
   * Ignores batchFilter when a non-BTC course is selected so non-BTC students
   * are never excluded by a stale batch value.
   */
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
      if (!matchesStudentStatus(row, statusFilter)) return false;
      return true;
    });
  }, [safeRows, canManageDirectory, batchFilter, courseFilter, statusFilter]);

  // Enrich filtered rows with formatted roll_no for searching and display without DB IDs
  const enrichedFacetRows = useMemo(
    () =>
      filteredByFacetRows.map((row) => ({
        ...row,
        roll_no: resolveDisplayRollNo(row),
      })),
    [filteredByFacetRows]
  );

  // Final rows displayed in the table (either ALL matching rows or the selected student)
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

  /**
   * Validates and submits inline batch/course admission for a student row.
   * Non-BTC courses clear batch to null since batches apply only to BTC.
   */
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

  return (
    <div className="sfs-directory-card">
      {/* Directory Header & Filter Controls */}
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
            {/* Course, Batch (BTC only), and Roll No / Name Search Filter Bar */}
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

            {/* Admission & Office Review Status Filter */}
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="sfs-input sfs-filter-select sfs-filter-status"
              aria-label="Filter by Status"
            >
              <option value="ALL">All Statuses</option>
              <optgroup label="Admission Status">
                <option value="ADMITTED">Admitted</option>
                <option value="PENDING_ADMISSION">Pending Admission</option>
              </optgroup>
              {isAdmin && (
                <optgroup label="Office Review">
                  <option value="APPROVED">Approved</option>
                  <option value="PENDING_REVIEW">Pending Review</option>
                  <option value="REJECTED">Rejected</option>
                </optgroup>
              )}
            </select>

            {/* Landscape Directory PDF Download Button */}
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

      {/* Student Records Table */}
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
                const rowPhoto = resolveMediaUrl(row.photo_url);
                const idProofLink = resolveMediaUrl(row.aadhar_card_url);
                const educationDocLink = resolveMediaUrl(row.education_doc_url);

                // Avoid pre-selecting closed batches (Batches 1–7) or "To Be Assigned"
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
                const admitted = Boolean(row.is_batch_admitted);
                const rowIsBtc = isBtcCourse(row.course);
                const courseDisplay = rowIsBtc
                  ? `${row.course}${row.batch ? ` (${row.batch})` : ''}`
                  : row.course || '—';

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
                      {admitted ? (
                        <span className="sfs-editing-pill sfs-nowrap">
                          {rowIsBtc && row.batch
                            ? `Admitted (${row.batch})`
                            : 'Admitted'}
                        </span>
                      ) : (
                        <span className="sfs-pending-pill sfs-nowrap">
                          Pending Admission
                        </span>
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
                        <button
                          type="button"
                          onClick={() =>
                            openDocumentPopup(
                              idProofLink,
                              `${fullName} - ID Proof`
                            )
                          }
                          className="sfs-doc-link aadhar sfs-nowrap"
                          title="Open ID Proof in small window"
                        >
                          View ID Proof
                        </button>
                      ) : (
                        <span className="sfs-muted">—</span>
                      )}
                    </td>
                    <td>
                      {educationDocLink ? (
                        <button
                          type="button"
                          onClick={() =>
                            openDocumentPopup(
                              educationDocLink,
                              `${fullName} - Education Document`
                            )
                          }
                          className="sfs-doc-link education sfs-nowrap"
                          title="Open Education Document in small window"
                        >
                          View Education Doc
                        </button>
                      ) : (
                        <span className="sfs-muted">—</span>
                      )}
                    </td>
                    <td>
                      <div className="sfs-table-actions">
                        {/* Admin inline batch/course assignment & admission update */}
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

                        {/* Edit, Delete, and Single-Student PDF Export Actions */}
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
    </div>
  );
}