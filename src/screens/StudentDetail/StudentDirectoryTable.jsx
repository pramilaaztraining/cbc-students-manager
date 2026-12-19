/**
 * ============================================================================
 * @file src/screens/StudentDetail/StudentDirectoryTable.jsx
 * @description Renders the student directory table (full directory for Admin/
 *              Faculty; self-only profile card for Students/Guests) sorted
 *              deterministically by Course -> Roll No -> Name, with zero
 *              horizontal scroll, aligned fixed-column Actions across all
 *              courses, direct action confirmation dialogs, immediate optimistic
 *              + server-synced grid refresh upon Admit / Update / Reject,
 *              AdminStudentFilterBar, formatted roll numbers, synchronized
 *              10-stage `public.admission_statuses` badges, masked synthetic
 *              guest emails, uploaded filenames beneath document buttons,
 *              verified watermarked in-app document viewer (rejects SPA
 *              index.html fallbacks), and PDF export.
 * ============================================================================
 */

import React, { useState, useMemo, useEffect, useRef, useCallback } from 'react';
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
  compareStudentsByCourseRollName,
} from './StudentFormConstants';
import {
  downloadStudentDirectoryPdf,
  downloadSingleStudentPdf,
} from './StudentDirectoryPdfExport';
import './StudentDirectoryTable.css';

// Resolves a student record's formatted roll number for display and filtering
const resolveDisplayRollNo = (student = {}) =>
  formatStudentRollNo(student, { useYearForNonBtc: true }) || '—';

// Hides synthetic guest session emails (e.g., "anon_36968a1a-...") from display
const formatDisplayEmail = (rawEmail) => {
  const clean = String(rawEmail || '').trim();
  if (!clean || /^anon_/i.test(clean)) return '—';
  return clean;
};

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

/**
 * Fetches a document and verifies it is not an HTML SPA fallback page before
 * returning a safe Blob URL for inline preview.
 */
async function fetchVerifiedPreviewBlob(url, expectedType) {
  const response = await fetch(url, { credentials: 'same-origin' });
  if (!response.ok) {
    return {
      ok: false,
      error: `Document could not be loaded (HTTP ${response.status}).`,
    };
  }

  const contentType = (response.headers.get('content-type') || '').toLowerCase();
  if (contentType.includes('text/html')) {
    return {
      ok: false,
      error:
        'The server returned the website homepage instead of the document file. The file may be missing on the server or blocked by a routing rule.',
    };
  }

  const blob = await response.blob();
  if (!blob || blob.size === 0) {
    return { ok: false, error: 'The document file is empty (0 bytes).' };
  }

  // Verify %PDF- header for PDF previews so renamed/HTML files are rejected
  if (expectedType === 'pdf') {
    const headerBytes = new Uint8Array(await blob.slice(0, 5).arrayBuffer());
    const headerText = new TextDecoder().decode(headerBytes);
    if (headerText !== '%PDF-') {
      return {
        ok: false,
        error:
          'The file at this link is not a valid PDF document (header mismatch).',
      };
    }
  }

  return {
    ok: true,
    blobUrl: URL.createObjectURL(blob),
    detectedType: contentType.startsWith('image/')
      ? 'image'
      : contentType.includes('pdf')
        ? 'pdf'
        : expectedType,
  };
}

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
  onRefreshStudents,
  onGridError,
  lookupOwnProfile,
}) {
  // Per-row inline admission draft state, optimistic updates, busy IDs, and filters
  const [admissionDrafts, setAdmissionDrafts] = useState({});
  const [optimisticOverrides, setOptimisticOverrides] = useState({});
  const [busyRowIds, setBusyRowIds] = useState({});
  const [selectedStudentId, setSelectedStudentId] = useState('ALL');
  const [batchFilter, setBatchFilter] = useState('ALL');
  const [courseFilter, setCourseFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');

  // In-app watermarked Document View Pane state
  const [previewDoc, setPreviewDoc] = useState(null);
  const [isDownloadingDoc, setIsDownloadingDoc] = useState(false);
  const activePreviewBlobRef = useRef('');

  const safeRows = useMemo(() => (Array.isArray(rows) ? rows : []), [rows]);

  // Revoke any active Blob URL when closing the viewer or unmounting
  const closeDocumentViewer = useCallback(() => {
    if (activePreviewBlobRef.current) {
      URL.revokeObjectURL(activePreviewBlobRef.current);
      activePreviewBlobRef.current = '';
    }
    setPreviewDoc(null);
  }, []);

  useEffect(() => {
    return () => {
      if (activePreviewBlobRef.current) {
        URL.revokeObjectURL(activePreviewBlobRef.current);
        activePreviewBlobRef.current = '';
      }
    };
  }, []);

  // Clear optimistic overrides once fresh server `rows` arrive from parent state
  useEffect(() => {
    setOptimisticOverrides({});
  }, [rows]);

  // Merge any immediate post-action overrides with server rows so the grid
  // reflects Admit / Update / Reject instantaneously
  const mergedRows = useMemo(() => {
    if (Object.keys(optimisticOverrides).length === 0) return safeRows;
    return safeRows.map((row) =>
      optimisticOverrides[row.id]
        ? { ...row, ...optimisticOverrides[row.id] }
        : row
    );
  }, [safeRows, optimisticOverrides]);

  // Reset selected student whenever the status filter changes
  useEffect(() => {
    setSelectedStudentId('ALL');
  }, [statusFilter]);

  // Close in-app document viewer modal on Escape key press
  useEffect(() => {
    if (!previewDoc) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        closeDocumentViewer();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [previewDoc, closeDocumentViewer]);

  /**
   * Opens an uploaded document in the watermarked in-app View Pane after
   * verifying the server actually returned a valid PDF or image (not index.html).
   */
  const openDocumentViewer = async ({ title, url, fileName }) => {
    if (!url) return;
    const resolvedName = fileName || extractUploadedFileName(url) || 'document';
    const expectedType = detectPreviewFileType(url, resolvedName);

    if (activePreviewBlobRef.current) {
      URL.revokeObjectURL(activePreviewBlobRef.current);
      activePreviewBlobRef.current = '';
    }

    setPreviewDoc({
      title,
      url,
      blobUrl: '',
      fileName: resolvedName,
      fileType: expectedType,
      isLoading: true,
      error: '',
    });

    try {
      const check = await fetchVerifiedPreviewBlob(url, expectedType);
      if (!check.ok) {
        setPreviewDoc((prev) =>
          prev ? { ...prev, isLoading: false, error: check.error } : null
        );
        return;
      }

      activePreviewBlobRef.current = check.blobUrl;
      setPreviewDoc((prev) =>
        prev
          ? {
            ...prev,
            isLoading: false,
            blobUrl: check.blobUrl,
            fileType: check.detectedType,
            error: '',
          }
          : null
      );
    } catch {
      setPreviewDoc((prev) =>
        prev
          ? {
            ...prev,
            isLoading: false,
            error: 'Unable to fetch this document. Please check your connection.',
          }
          : null
      );
    }
  };

  // Downloads the currently viewed document when user clicks Download inside the pane
  const handleDownloadPreviewedDoc = async () => {
    if (!previewDoc?.url || isDownloadingDoc) return;
    setIsDownloadingDoc(true);
    try {
      const targetUrl = previewDoc.blobUrl || previewDoc.url;
      const response = await fetch(targetUrl);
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
      return mergedRows;
    }

    const normBatch = String(batchFilter || '').trim().toUpperCase();
    const normCourse = String(courseFilter || '').trim().toUpperCase();
    const applyBatchFilter =
      normBatch !== 'ALL' && (normCourse === 'ALL' || isBtcCourse(courseFilter));

    return mergedRows.filter((row) => {
      const rowBatch = String(row.batch || '').trim().toUpperCase();
      const rowCourse = String(row.course || '').trim().toUpperCase();

      if (applyBatchFilter && rowBatch !== normBatch) return false;
      if (normCourse !== 'ALL' && rowCourse !== normCourse) return false;
      if (!matchesStudentStatusFilter(row, statusFilter, admissionStatuses)) return false;
      return true;
    });
  }, [mergedRows, canManageDirectory, batchFilter, courseFilter, statusFilter, admissionStatuses]);

  // Sort all rows deterministically by Course -> Roll No -> Name and attach formatted roll_no
  const enrichedFacetRows = useMemo(
    () =>
      [...filteredByFacetRows]
        .sort(compareStudentsByCourseRollName)
        .map((row) => ({
          ...row,
          roll_no: resolveDisplayRollNo(row),
        })),
    [filteredByFacetRows]
  );

  // Sorted student list passed into AdminStudentFilterBar so dropdown order matches table order
  const sortedFilterBarStudents = useMemo(
    () =>
      [...mergedRows]
        .sort(compareStudentsByCourseRollName)
        .map((r) => ({
          ...r,
          roll_no: resolveDisplayRollNo(r),
        })),
    [mergedRows]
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

  // Asks for confirmation for the specific Admit or Update action and refreshes the grid
  const onClickInlineAdmit = async (
    row,
    rowIsBtc,
    draftBatch,
    draftCourse,
    isAlreadyAdmitted
  ) => {
    if (!handleAdmitStudentToBatch || busyRowIds[row.id]) return;

    const targetCourse = draftCourse || row.course || '';
    const cleanBatch = String(draftBatch || '').trim();
    const resolvedBatch = rowIsBtc
      ? cleanBatch || (isBatchBlocked(row.batch) ? '' : row.batch || '')
      : '';

    const fullName = formatStudentFullName(row) || 'this student';
    const rollNo = resolveDisplayRollNo(row);
    const actionLabel = isAlreadyAdmitted ? 'Update' : 'Admit';
    const programLabel =
      rowIsBtc && resolvedBatch
        ? `${targetCourse} (${resolvedBatch})`
        : targetCourse || 'the selected course';

    const confirmed = window.confirm(
      `Are you sure you want to ${actionLabel} ${fullName} (${rollNo}) for ${programLabel}?`
    );
    if (!confirmed) return;

    const targetStatusCode = isExtendedCourse(targetCourse)
      ? 'ADMITTED_FEE_PENDING'
      : 'ACTIVE_ENROLLED';
    const matchedStatus = admissionStatuses.find((s) => s.code === targetStatusCode);

    const payload = {
      batch: rowIsBtc ? resolvedBatch || null : null,
      course: targetCourse,
      is_batch_admitted: true,
      office_decision: 'Approved',
      admission_status_id:
        matchedStatus?.id ?? (isExtendedCourse(targetCourse) ? 4 : 5),
      admission_status_code: targetStatusCode,
    };

    setBusyRowIds((prev) => ({ ...prev, [row.id]: true }));
    try {
      const updatedRecord = await handleAdmitStudentToBatch(row.id, payload);
      if (updatedRecord === false) {
        onGridError?.({
          title: `${actionLabel} Failed`,
          message: `Could not ${actionLabel.toLowerCase()} ${fullName}. Please try again.`,
        });
        return;
      }

      const nextPatch =
        updatedRecord && typeof updatedRecord === 'object' && updatedRecord.id
          ? updatedRecord
          : {
            ...payload,
            admitted_at: row.admitted_at || new Date().toISOString(),
            roll_no:
              rowIsBtc && resolvedBatch && resolvedBatch !== row.batch
                ? formatStudentRollNo({ ...row, batch: resolvedBatch, roll_no: '' })
                : row.roll_no,
          };

      setOptimisticOverrides((prev) => ({
        ...prev,
        [row.id]: nextPatch,
      }));

      setAdmissionDrafts((prev) => {
        const next = { ...prev };
        delete next[row.id];
        return next;
      });

      if (typeof onRefreshStudents === 'function') {
        try {
          await onRefreshStudents();
        } catch {
          // Keep optimistic update visible if background sync fails
        }
      }
    } catch (err) {
      onGridError?.({
        title: `${actionLabel} Failed`,
        message: err?.message || `Unable to ${actionLabel.toLowerCase()} ${fullName}.`,
      });
    } finally {
      setBusyRowIds((prev) => {
        const next = { ...prev };
        delete next[row.id];
        return next;
      });
    }
  };

  // Asks for confirmation for the Reject action and refreshes the grid
  const onClickInlineReject = async (row) => {
    if (!handleAdmitStudentToBatch || busyRowIds[row.id]) return;

    const fullName = formatStudentFullName(row) || 'this student';
    const rollNo = resolveDisplayRollNo(row);
    const courseLabel = row.course || 'the selected course';

    const confirmed = window.confirm(
      `Are you sure you want to Reject ${fullName} (${rollNo}) for ${courseLabel}?`
    );
    if (!confirmed) return;

    const onHoldStatus = admissionStatuses.find((s) => s.code === 'ON_HOLD');
    const payload = {
      batch: isBtcCourse(row.course) ? row.batch || null : null,
      course: row.course || '',
      is_batch_admitted: false,
      office_decision: 'Rejected',
      admission_status_id: onHoldStatus?.id ?? 10,
      admission_status_code: 'ON_HOLD',
    };

    setBusyRowIds((prev) => ({ ...prev, [row.id]: true }));
    try {
      const updatedRecord = await handleAdmitStudentToBatch(row.id, payload);
      if (updatedRecord === false) {
        onGridError?.({
          title: 'Reject Failed',
          message: `Could not reject ${fullName}'s application. Please try again.`,
        });
        return;
      }

      const nextPatch =
        updatedRecord && typeof updatedRecord === 'object' && updatedRecord.id
          ? updatedRecord
          : payload;

      setOptimisticOverrides((prev) => ({
        ...prev,
        [row.id]: nextPatch,
      }));

      setAdmissionDrafts((prev) => {
        const next = { ...prev };
        delete next[row.id];
        return next;
      });

      if (typeof onRefreshStudents === 'function') {
        try {
          await onRefreshStudents();
        } catch {
          // Keep optimistic update visible if background sync fails
        }
      }
    } catch (err) {
      onGridError?.({
        title: 'Reject Failed',
        message: err?.message || `Unable to reject ${fullName}'s application.`,
      });
    } finally {
      setBusyRowIds((prev) => {
        const next = { ...prev };
        delete next[row.id];
        return next;
      });
    }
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

  // Enable Office Review column & inline batch admission for both Admin and Faculty
  const canReviewAdmissions = Boolean(canManageDirectory || isAdmin);
  const totalColumns = canReviewAdmissions ? 8 : 7;

  // Build deterministic grid class for the aligned Actions bar based on role capabilities
  const actionsGridModifier = canReviewAdmissions
    ? isAdmin
      ? 'is-admin-grid'
      : 'is-faculty-grid'
    : 'is-self-grid';

  const safePdfIframeSrc = previewDoc?.blobUrl
    ? `${previewDoc.blobUrl}#toolbar=0&navpanes=0`
    : '';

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
                students={sortedFilterBarStudents}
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
              {canReviewAdmissions && (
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
                  isAdmin: canReviewAdmissions,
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
        <table
          className={`sfs-table ${canReviewAdmissions ? 'has-review-col' : 'no-review-col'}`}
        >
          <thead>
            <tr>
              <th className="sfs-th-student">Student</th>
              <th className="sfs-th-contact">Contact</th>
              <th className="sfs-th-course">Course / Batch</th>
              <th className="sfs-th-status">Admission Status</th>
              {canReviewAdmissions && <th className="sfs-th-review">Office Review</th>}
              <th className="sfs-th-location">Location</th>
              <th className="sfs-th-docs">Documents</th>
              <th className="sfs-th-actions">Actions</th>
            </tr>
          </thead>
          <tbody>
            {displayedRows.length === 0 ? (
              <tr>
                <td colSpan={totalColumns} className="sfs-empty-row">
                  {canManageDirectory
                    ? 'No student records found.'
                    : 'No student profile saved yet. Fill out the form above and click "Save Student Details" (or enter your registered Phone Number and click "Find My Existing Record").'}
                </td>
              </tr>
            ) : (
              displayedRows.map((row) => {
                const rollNo = resolveDisplayRollNo(row);
                const fullName = formatStudentFullName(row);
                const displayEmail = formatDisplayEmail(row.email);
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
                const isRowBusy = Boolean(busyRowIds[row.id]);

                const statusMeta = resolveAdmissionStatusMeta(row, admissionStatuses);
                const statusVariant =
                  statusMeta?.badge_variant || (admitted ? 'primary' : 'warning');

                const locationLabel = [row.district, row.city, row.state]
                  .filter(Boolean)
                  .join(', ');

                const decision = resolveEffectiveOfficeDecision(row);
                const isRejected = decision.toLowerCase() === 'rejected';

                return (
                  <tr
                    key={row.id}
                    className={`${Number(activeStudentId) === Number(row.id)
                        ? 'sfs-active-row'
                        : ''
                      } ${isRowBusy ? 'sfs-row-busy' : ''}`}
                  >
                    {/* 1. Consolidated Student Cell */}
                    <td className="sfs-cell-student">
                      <div className="sfs-student-identity">
                        {rowPhoto ? (
                          <img
                            src={rowPhoto}
                            alt={fullName}
                            className="sfs-table-avatar"
                          />
                        ) : (
                          <div className="sfs-table-avatar-fallback">
                            {(row.first_name || 'S')[0].toUpperCase()}
                          </div>
                        )}
                        <div className="sfs-student-text">
                          <span className="sfs-col-id">{rollNo}</span>
                          <div className="sfs-bold sfs-truncate" title={fullName}>
                            {fullName}
                          </div>
                          {row.gender && (
                            <div className="sfs-subcell-meta sfs-truncate">
                              {row.gender}
                              {row.age ? ` • ${row.age} yrs` : ''}
                              {row.marital_status ? ` • ${row.marital_status}` : ''}
                            </div>
                          )}
                        </div>
                      </div>
                    </td>

                    {/* 2. Consolidated Contact Cell */}
                    <td className="sfs-cell-contact">
                      <div className="sfs-nowrap sfs-bold">{row.phone || '—'}</div>
                      <div
                        className="sfs-email-wrap"
                        title={displayEmail !== '—' ? displayEmail : ''}
                      >
                        {displayEmail}
                      </div>
                    </td>

                    {/* 3. Course & Batch */}
                    <td className="sfs-cell-course">
                      <div className="sfs-bold sfs-truncate" title={row.course || '—'}>
                        {row.course || '—'}
                      </div>
                      {rowIsBtc && (
                        <div className="sfs-subcell-meta">
                          {row.batch || 'To Be Assigned'}
                        </div>
                      )}
                    </td>

                    {/* 4. Synchronized Lifecycle Badge */}
                    <td className="sfs-cell-status">
                      <span
                        className={`sfs-status-pill variant-${statusVariant}`}
                        title={statusMeta?.description || statusMeta?.label_en}
                      >
                        {statusMeta?.label_en ||
                          (admitted ? 'Active / Enrolled' : 'Pending Admission')}
                        {rowIsBtc && row.batch && admitted ? ` (${row.batch})` : ''}
                      </span>
                      {statusMeta?.label_te && (
                        <div className="sfs-subcell-meta sfs-truncate">
                          {statusMeta.label_te}
                        </div>
                      )}
                    </td>

                    {/* 5. Office Review */}
                    {canReviewAdmissions && (
                      <td className="sfs-cell-review">
                        <span
                          className={`sfs-office-status-pill sfs-nowrap status-${decision.toLowerCase()}`}
                        >
                          {decision}
                        </span>
                        {row.office_reviewed_by && (
                          <div
                            className="sfs-subcell-meta sfs-truncate"
                            title={`By: ${row.office_reviewed_by}`}
                          >
                            By: {row.office_reviewed_by}
                          </div>
                        )}
                      </td>
                    )}

                    {/* 6. Consolidated Location Cell */}
                    <td className="sfs-cell-location">
                      <div className="sfs-location-text" title={locationLabel || '—'}>
                        {locationLabel || '—'}
                      </div>
                      {row.country && row.country !== 'India' && (
                        <div className="sfs-subcell-meta">{row.country}</div>
                      )}
                    </td>

                    {/* 7. Consolidated Documents Cell */}
                    <td className="sfs-cell-docs">
                      {idProofLink || educationDocLink ? (
                        <div className="sfs-docs-combined">
                          {idProofLink && (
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
                          )}

                          {educationDocLink && (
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
                                View Edu Doc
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
                          )}
                        </div>
                      ) : (
                        <span className="sfs-muted">—</span>
                      )}
                    </td>

                    {/* 8. Fixed-Slot Single-Line Actions Grid */}
                    <td className="sfs-cell-actions">
                      <div className={`sfs-actions-inline-bar ${actionsGridModifier}`}>
                        {canReviewAdmissions && handleAdmitStudentToBatch && (
                          <>
                            <div className="sfs-action-slot sfs-slot-batch">
                              {rowIsBtc ? (
                                <select
                                  value={draftBatch}
                                  disabled={isRowBusy}
                                  onChange={(e) =>
                                    handleAdmissionDraftChange(
                                      row,
                                      'batch',
                                      e.target.value
                                    )
                                  }
                                  className="sfs-action-select"
                                  aria-label={`Select batch for ${fullName}`}
                                  title="Select Active Batch (Batch 8–20)"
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
                              ) : (
                                <span
                                  className="sfs-batch-na-badge"
                                  title="Batch not applicable for this course"
                                >
                                  —
                                </span>
                              )}
                            </div>

                            <div className="sfs-action-slot sfs-slot-admit">
                              <button
                                type="button"
                                disabled={isRowBusy}
                                onClick={() =>
                                  onClickInlineAdmit(
                                    row,
                                    rowIsBtc,
                                    draftBatch,
                                    draftCourse,
                                    admitted
                                  )
                                }
                                className={`sfs-act-btn sfs-btn-admit ${admitted ? 'is-admitted' : ''
                                  }`}
                                title={
                                  rowIsBtc
                                    ? 'Admit or update BTC student batch'
                                    : 'Approve & admit or update student'
                                }
                              >
                                {admitted ? 'Update' : 'Admit'}
                              </button>
                            </div>

                            <div className="sfs-action-slot sfs-slot-reject">
                              {!isRejected ? (
                                <button
                                  type="button"
                                  disabled={isRowBusy}
                                  onClick={() => onClickInlineReject(row)}
                                  className="sfs-act-btn sfs-btn-reject"
                                  title="Reject / Place On Hold"
                                >
                                  Reject
                                </button>
                              ) : (
                                <span
                                  className="sfs-slot-placeholder"
                                  aria-hidden="true"
                                />
                              )}
                            </div>
                          </>
                        )}

                        <div className="sfs-action-slot sfs-slot-edit">
                          <button
                            type="button"
                            disabled={isRowBusy}
                            onClick={() => handleEdit(row)}
                            className="sfs-act-btn sfs-btn-edit"
                            title="Edit Student Details"
                          >
                            Edit
                          </button>
                        </div>

                        {isAdmin && (
                          <div className="sfs-action-slot sfs-slot-delete">
                            <button
                              type="button"
                              disabled={isRowBusy}
                              onClick={() => handleDelete(row.id)}
                              className="sfs-act-btn sfs-btn-delete"
                              title="Delete Student Record"
                            >
                              Delete
                            </button>
                          </div>
                        )}

                        <div className="sfs-action-slot sfs-slot-pdf">
                          <button
                            type="button"
                            disabled={isRowBusy}
                            onClick={() =>
                              downloadSingleStudentPdf(row, canReviewAdmissions)
                            }
                            className="sfs-act-btn sfs-btn-pdf"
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

      {/* In-App Watermarked Document View Pane Modal */}
      {previewDoc && (
        <div
          className="sfs-viewer-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="sfs-viewer-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) closeDocumentViewer();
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
                  disabled={isDownloadingDoc || Boolean(previewDoc.error)}
                  className="sfs-viewer-download-btn"
                >
                  {isDownloadingDoc ? 'Downloading...' : '⬇ Download'}
                </button>
                <button
                  type="button"
                  onClick={closeDocumentViewer}
                  className="sfs-viewer-close-btn"
                  aria-label="Close document preview"
                >
                  ✕ Close
                </button>
              </div>
            </div>

            <div className="sfs-viewer-body">
              {previewDoc.isLoading && (
                <div className="sfs-viewer-fallback">
                  <p className="sfs-viewer-fallback-title">
                    Loading document preview...
                  </p>
                </div>
              )}

              {!previewDoc.isLoading && previewDoc.error && (
                <div className="sfs-viewer-fallback" role="alert">
                  <p className="sfs-viewer-fallback-title">
                    Preview unavailable
                  </p>
                  <p className="sfs-viewer-fallback-sub">{previewDoc.error}</p>
                </div>
              )}

              {!previewDoc.isLoading &&
                !previewDoc.error &&
                previewDoc.fileType === 'image' && (
                  <div className="sfs-viewer-media-stage">
                    <img
                      src={previewDoc.blobUrl || previewDoc.url}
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

              {!previewDoc.isLoading &&
                !previewDoc.error &&
                previewDoc.fileType === 'pdf' && (
                  <div className="sfs-viewer-pdf-stage">
                    <iframe
                      src={safePdfIframeSrc}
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

              {!previewDoc.isLoading &&
                !previewDoc.error &&
                previewDoc.fileType === 'other' && (
                  <div className="sfs-viewer-fallback">
                    <p className="sfs-viewer-fallback-title">
                      Inline preview is not available for this file format (
                      {previewDoc.fileName}).
                    </p>
                    <p className="sfs-viewer-fallback-sub">
                      Click <strong>Download</strong> above to save and open the
                      file on your device.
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