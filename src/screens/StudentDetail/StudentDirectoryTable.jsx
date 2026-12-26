/**
 * ============================================================================
 * @file src/screens/StudentDetail/StudentDirectoryTable.jsx
 * @description Renders the student directory table (full directory for Admin/
 *              Faculty; self-only profile card for Students/Guests). Supports
 *              envelope-safe row normalization, database-driven course & batch
 *              filters (consuming active DB batches from BatchesContext with
 *              CurriculumContext course catalog), stale-draft pruning when rows
 *              refresh/delete, backend-authoritative roll_no synchronization
 *              when course or batch changes, manual refresh, row-anchored
 *              watermarked in-app document viewing via React Portal with binary
 *              verification, row-anchored error/confirmation popups, and zero
 *              inline CSS.
 * ============================================================================
 */

import React, { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import AdminStudentFilterBar from '../../components/common/AdminStudentFilterBar';
import { useCurriculum } from '../../context/CurriculumContext';
import { useBatches } from '../../context/BatchesContext';
import { API_BASE_URL } from '../../utils/api';
import {
  ALL_BATCH_ITEMS,
  DEFAULT_ADMISSION_STATUSES,
  getBatchItems,
  getStudentStatusFilterOptions,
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
  formatCourseNameOnly,
  compareStudentsByCourseRollName,
} from './StudentFormConstants';
import {
  downloadStudentDirectoryPdf,
  downloadSingleStudentPdf,
} from './StudentDirectoryPdfExport';
import './StudentDirectoryTable.css';

// Validates active DB batch records before populating inline dropdowns
const isActiveBatchObj = (b) => {
  if (!b || typeof b !== 'object') return false;
  if (b.is_active === false || b.active === false) return false;
  if (b.is_closed === true || b.is_blocked === true) return false;
  const status = String(b.status || b.batch_status || '').trim().toLowerCase();
  if (
    [
      'inactive',
      'closed',
      'archived',
      'completed',
      'disabled',
      'blocked',
      'draft',
    ].includes(status)
  ) {
    return false;
  }
  return (
    b.is_active === true ||
    b.active === true ||
    status === 'open' ||
    status === 'active'
  );
};

const resolveRowCourseRaw = (row = {}) =>
  String(
    row.course ||
      row.course_name ||
      row.course_code ||
      row.track_key ||
      ''
  ).trim();

const isRowBtcCourse = (row = {}) => {
  const courseRaw = resolveRowCourseRaw(row);
  if (courseRaw && isBtcCourse(courseRaw)) return true;
  const roll = String(row.roll_no || '').trim();
  return /^BTC_/i.test(roll);
};

const resolveDisplayMediaUrl = (rawUrl, options = {}) => {
  const resolved = resolveMediaUrl(rawUrl, options);
  if (resolved) return resolved;
  const clean = String(rawUrl || '').trim();
  if (!clean || /^(?:https?:\/\/|blob:|data:)/i.test(clean)) return clean;
  const base = String(API_BASE_URL || '').replace(/\/+$/, '');
  return base ? `${base}/${clean.replace(/^\/+/, '')}` : clean;
};

const resolveDisplayRollNo = (student = {}) =>
  formatStudentRollNo(student, { useYearForNonBtc: true }) || '—';

const formatDisplayEmail = (rawEmail) => {
  const clean = String(rawEmail || '').trim();
  if (!clean || /^anon_/i.test(clean)) return '—';
  return clean;
};

const formatCleanCourseOptionLabel = (courseOrCode) => {
  if (!courseOrCode) return '';
  const code =
    typeof courseOrCode === 'string'
      ? courseOrCode
      : courseOrCode.code || courseOrCode.course_name || courseOrCode.course || '';
  const cleanCode = String(code)
    .replace(/^(?:from\s*)?[-—–]+\s*/i, '')
    .trim();

  const rawLabel =
    typeof courseOrCode === 'object'
      ? courseOrCode.label || courseOrCode.title || cleanCode
      : cleanCode;

  const cleaned = String(rawLabel)
    .replace(/^(?:from\s*)?[-—–]+\s*/i, '')
    .replace(/\s*[-—–]?\s*subjects\s*$/i, '')
    .trim();

  const pairMatch = cleaned.match(/^([A-Za-z0-9./\s]+?)\s*[—–-]\s*(.+)$/);
  if (pairMatch) {
    const [, left, right] = pairMatch;
    if (left.trim().toLowerCase() === cleanCode.toLowerCase()) {
      const rightClean = right.trim();
      return rightClean.toLowerCase() === cleanCode.toLowerCase()
        ? cleanCode
        : rightClean;
    }
  }

  return cleaned || cleanCode;
};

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

const detectPreviewFileType = (url, fileName = '') => {
  const target = `${String(fileName || '')} ${String(url || '').split('?')[0]}`.toLowerCase();
  if (/\.(png|jpe?g|gif|webp|bmp|svg)(\b|$)/i.test(target)) return 'image';
  if (/\.pdf(\b|$)/i.test(target)) return 'pdf';
  return 'other';
};

const resolveReconciledStatusMeta = (row, decision, admitted, admissionStatuses) => {
  const courseRaw = resolveRowCourseRaw(row);
  const baseMeta = resolveAdmissionStatusMeta(row, admissionStatuses);
  const code = String(row?.admission_status_code || baseMeta?.code || '')
    .trim()
    .toUpperCase();
  const isApprovedOffice = String(decision || '').trim().toLowerCase() === 'approved';

  if (
    (isApprovedOffice || admitted) &&
    (!code || code === 'PENDING_ADMISSION' || code === 'DRAFT')
  ) {
    const targetCode = isExtendedCourse(courseRaw)
      ? 'ADMITTED_FEE_PENDING'
      : 'ACTIVE_ENROLLED';
    const matched = admissionStatuses.find(
      (st) => String(st?.code || '').trim().toUpperCase() === targetCode
    );
    return {
      ...(baseMeta || {}),
      code: matched?.code || targetCode,
      label_en:
        matched?.label_en ||
        (isExtendedCourse(courseRaw) ? 'Admitted (Fee Pending)' : 'Active / Enrolled'),
      label_te: matched?.label_te || baseMeta?.label_te || '',
      badge_variant: matched?.badge_variant || 'success',
      description: matched?.description || baseMeta?.description || '',
    };
  }

  return baseMeta;
};

function hasPdfSignature(bytes) {
  return (
    bytes.length >= 5 &&
    bytes[0] === 0x25 && // %
    bytes[1] === 0x50 && // P
    bytes[2] === 0x44 && // D
    bytes[3] === 0x46 && // F
    bytes[4] === 0x2d // -
  );
}

function getStoredAuthToken() {
  try {
    return (
      window.localStorage?.getItem('cbc_auth_token') ||
      window.sessionStorage?.getItem('cbc_auth_token') ||
      ''
    );
  } catch {
    return '';
  }
}

async function fetchVerifiedPreviewBlob(url, expectedType) {
  const headers = {};
  const token = getStoredAuthToken();
  const isSameOriginApi =
    url.startsWith('/api/') ||
    (typeof window !== 'undefined' && url.startsWith(window.location.origin));
  if (token && isSameOriginApi) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(url, { credentials: 'same-origin', headers });
  if (!response.ok) {
    return { ok: false, error: `Document could not be loaded (HTTP ${response.status}).` };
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
  if (expectedType === 'pdf') {
    if (blob.size < 5) {
      return { ok: false, error: 'The file at this link is not a valid PDF document (header mismatch).' };
    }
    const headerBytes = new Uint8Array(await blob.slice(0, 5).arrayBuffer());
    if (!hasPdfSignature(headerBytes)) {
      return { ok: false, error: 'The file at this link is not a valid PDF document (header mismatch).' };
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

function computeRowAnchorStyle(event) {
  if (typeof window === 'undefined') return null;
  const currentTarget = event?.currentTarget;
  const rowEl = currentTarget?.closest?.('tr') || currentTarget;
  const rect = rowEl?.getBoundingClientRect?.();
  if (!rect) return null;

  const margin = 16;
  const viewportW = window.innerWidth || document.documentElement.clientWidth || 1024;
  const viewportH = window.innerHeight || document.documentElement.clientHeight || 768;

  const paneWidth = Math.min(860, Math.max(280, viewportW - margin * 2));
  const estimatedPaneHeight = Math.min(540, Math.max(260, viewportH - margin * 2));

  const left = Math.min(
    Math.max(margin, rect.left),
    Math.max(margin, viewportW - paneWidth - margin)
  );

  // Open right over/above the clicked row; flip up if it would overflow the bottom edge
  let top = rect.top - 12;
  if (top + estimatedPaneHeight > viewportH - margin) {
    top = rect.bottom - estimatedPaneHeight + 12;
  }
  top = Math.min(
    Math.max(margin, top),
    Math.max(margin, viewportH - estimatedPaneHeight - margin)
  );

  return {
    '--sfs-viewer-top': `${Math.round(top)}px`,
    '--sfs-viewer-left': `${Math.round(left)}px`,
    '--sfs-viewer-width': `${Math.round(paneWidth)}px`,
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
  // Curriculum provides DB courses; BatchesContext provides live active DB batches from /api/batches
  const curriculum = useCurriculum();
  const batchesCtx = useBatches();
  const rawCourses = curriculum?.courses;

  const dbCourses = useMemo(
    () => (Array.isArray(rawCourses) ? rawCourses : []),
    [rawCourses]
  );

  const [admissionDrafts, setAdmissionDrafts] = useState({});
  const [optimisticOverrides, setOptimisticOverrides] = useState({});
  const [busyRowIds, setBusyRowIds] = useState({});
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [selectedStudentId, setSelectedStudentId] = useState('ALL');
  const [batchFilter, setBatchFilter] = useState('ALL');
  const [courseFilter, setCourseFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');

  const [confirmModal, setConfirmModal] = useState(null);
  const [guestLookupNotice, setGuestLookupNotice] = useState('');

  const [previewDoc, setPreviewDoc] = useState(null);
  const [isDownloadingDoc, setIsDownloadingDoc] = useState(false);
  const activePreviewBlobRef = useRef('');
  const previewRequestIdRef = useRef(0);

  const safeRows = useMemo(() => {
    if (Array.isArray(rows)) return rows;
    if (rows && Array.isArray(rows.students)) return rows.students;
    if (rows && Array.isArray(rows.data)) return rows.data;
    if (rows && Array.isArray(rows.rows)) return rows.rows;
    return [];
  }, [rows]);

  const cleanDbCourseOptions = useMemo(() => {
    const seen = new Set();
    const list = [];
    dbCourses.forEach((courseObj) => {
      const value = String(
        courseObj?.code || courseObj?.course_name || courseObj?.course || ''
      )
        .replace(/^(?:from\s*)?[-—–]+\s*/i, '')
        .trim();
      if (!value || value.toUpperCase() === 'ALL') return;
      const key = value.toUpperCase();
      if (seen.has(key)) return;
      seen.add(key);
      list.push({ value, label: formatCleanCourseOptionLabel(courseObj) });
    });
    return list;
  }, [dbCourses]);

  // Prefer activeBatches from BatchesContext; fall back to runtime getBatchItems() / ALL_BATCH_ITEMS
  const batchItems = useMemo(() => {
    const contextBatches =
      Array.isArray(batchesCtx?.activeBatches) && batchesCtx.activeBatches.length > 0
        ? batchesCtx.activeBatches
        : Array.isArray(batchesCtx?.batches)
          ? batchesCtx.batches.filter(isActiveBatchObj)
          : [];

    if (contextBatches.length > 0) {
      const seen = new Set();
      const items = [];
      contextBatches.forEach((b) => {
        if (!isActiveBatchObj(b)) return;
        const value = String(
          b.batch_name || b.batch_code || b.batch || b.name || ''
        ).trim();
        if (!value) return;
        const key = value.toLowerCase();
        if (seen.has(key)) return;
        seen.add(key);
        items.push({ value, label: value, isBlocked: false });
      });
      if (items.length > 0) {
        return items.sort((a, b) =>
          a.label.localeCompare(b.label, undefined, { numeric: true, sensitivity: 'base' })
        );
      }
    }

    const runtimeItems =
      typeof getBatchItems === 'function' ? getBatchItems() : null;
    if (Array.isArray(runtimeItems) && runtimeItems.length > 0) {
      return runtimeItems.filter((b) => !b?.isBlocked);
    }
    return ALL_BATCH_ITEMS.filter((b) => !b?.isBlocked);
  }, [batchesCtx?.activeBatches, batchesCtx?.batches]);

  const statusFilterOptions = useMemo(() => {
    if (typeof getStudentStatusFilterOptions === 'function') {
      const runtimeOptions = getStudentStatusFilterOptions(admissionStatuses);
      if (Array.isArray(runtimeOptions) && runtimeOptions.length > 0) {
        return runtimeOptions;
      }
    }
    return [];
  }, [admissionStatuses]);

  const closeDocumentViewer = useCallback(() => {
    previewRequestIdRef.current += 1;
    if (activePreviewBlobRef.current) {
      URL.revokeObjectURL(activePreviewBlobRef.current);
      activePreviewBlobRef.current = '';
    }
    setPreviewDoc(null);
  }, []);

  const closeConfirmModal = useCallback(() => {
    setConfirmModal(null);
  }, []);

  useEffect(() => {
    return () => {
      previewRequestIdRef.current += 1;
      if (activePreviewBlobRef.current) {
        URL.revokeObjectURL(activePreviewBlobRef.current);
        activePreviewBlobRef.current = '';
      }
    };
  }, []);

  useEffect(() => {
    setOptimisticOverrides({});
    const validIds = new Set(safeRows.map((r) => String(r.id)));
    setAdmissionDrafts((prev) => {
      const next = {};
      let changed = false;
      Object.entries(prev).forEach(([id, draft]) => {
        if (validIds.has(String(id))) {
          next[id] = draft;
        } else {
          changed = true;
        }
      });
      return changed ? next : prev;
    });
  }, [safeRows]);

  const mergedRows = useMemo(() => {
    const overrideKeys = Object.keys(optimisticOverrides);
    if (overrideKeys.length === 0) return safeRows;
    return safeRows.map((row) => {
      const override = optimisticOverrides[String(row.id)];
      return override ? { ...row, ...override } : row;
    });
  }, [safeRows, optimisticOverrides]);

  useEffect(() => {
    setSelectedStudentId('ALL');
  }, [statusFilter]);

  useEffect(() => {
    if (!previewDoc) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') closeDocumentViewer();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [previewDoc, closeDocumentViewer]);

  useEffect(() => {
    if (!confirmModal) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && !busyRowIds[confirmModal.rowId]) closeConfirmModal();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [confirmModal, busyRowIds, closeConfirmModal]);

  // Refreshes both student rows and BatchesContext so newly opened/closed batches appear immediately
  const handleManualRefresh = async () => {
    if (isRefreshing) return;
    setIsRefreshing(true);
    try {
      await Promise.all([
        typeof onRefreshStudents === 'function' ? onRefreshStudents() : Promise.resolve(),
        typeof batchesCtx?.refreshBatches === 'function'
          ? batchesCtx.refreshBatches()
          : Promise.resolve(),
      ]);
    } finally {
      setIsRefreshing(false);
    }
  };

  const openDocumentViewer = async ({ title, url, fileName, anchorStyle }) => {
    if (!url) return;
    const requestId = ++previewRequestIdRef.current;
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
      anchorStyle: anchorStyle || null,
      isLoading: true,
      error: '',
    });

    try {
      const check = await fetchVerifiedPreviewBlob(url, expectedType);
      if (requestId !== previewRequestIdRef.current) {
        if (check.ok && check.blobUrl) URL.revokeObjectURL(check.blobUrl);
        return;
      }
      if (!check.ok) {
        setPreviewDoc((prev) => (prev ? { ...prev, isLoading: false, error: check.error } : null));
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
      if (requestId !== previewRequestIdRef.current) return;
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

  const handleDownloadPreviewedDoc = async () => {
    if (!previewDoc?.url || isDownloadingDoc) return;
    setIsDownloadingDoc(true);
    try {
      const fileName = previewDoc.fileName || 'document';
      if (previewDoc.blobUrl) {
        const link = document.createElement('a');
        link.href = previewDoc.blobUrl;
        link.download = fileName;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        return;
      }
      const headers = {};
      const token = getStoredAuthToken();
      const isSameOriginApi =
        previewDoc.url.startsWith('/api/') ||
        (typeof window !== 'undefined' &&
          previewDoc.url.startsWith(window.location.origin));
      if (token && isSameOriginApi) {
        headers.Authorization = `Bearer ${token}`;
      }
      const response = await fetch(previewDoc.url, { credentials: 'same-origin', headers });
      if (!response.ok) throw new Error('Download failed');
      const blob = await response.blob();
      const blobUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = fileName;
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

  const handleAdmissionDraftChange = (row, field, value) => {
    const key = String(row.id);
    const currentCourse = resolveRowCourseRaw(row);
    setAdmissionDrafts((prev) => ({
      ...prev,
      [key]: {
        batch: prev[key]?.batch ?? (isBatchBlocked(row.batch) ? '' : row.batch ?? ''),
        course: prev[key]?.course ?? currentCourse,
        [field]: value,
      },
    }));
  };

  const sortedMergedRows = useMemo(
    () =>
      [...mergedRows]
        .sort(compareStudentsByCourseRollName)
        .map((row) => ({ ...row, roll_no: resolveDisplayRollNo(row) })),
    [mergedRows]
  );

  const indexedRows = useMemo(
    () =>
      sortedMergedRows.map((row) => {
        const decision = resolveEffectiveOfficeDecision(row, admissionStatuses);
        const admitted = isStudentAdmitted(row, admissionStatuses);
        const courseRaw = resolveRowCourseRaw(row);
        return {
          row,
          courseRaw,
          normBatch: String(row.batch || '').trim().toUpperCase(),
          normCourse: courseRaw.toUpperCase(),
          rowIsBtc: isRowBtcCourse(row),
          admitted,
          statusMeta: resolveReconciledStatusMeta(row, decision, admitted, admissionStatuses),
          decision,
          fullName: formatStudentFullName(row),
          displayEmail: formatDisplayEmail(row.email),
          locationLabel: [row.district, row.city, row.state].filter(Boolean).join(', '),
        };
      }),
    [sortedMergedRows, admissionStatuses]
  );

  const displayedRows = useMemo(() => {
    if (!canManageDirectory) return indexedRows;

    const normBatch = String(batchFilter || '').trim().toUpperCase();
    const normCourse = String(courseFilter || '').trim().toUpperCase();
    const applyBatchFilter =
      normBatch !== 'ALL' && (normCourse === 'ALL' || isBtcCourse(courseFilter));
    const hasSelectedStudent =
      selectedStudentId && String(selectedStudentId).toUpperCase() !== 'ALL';

    return indexedRows.filter(({ row, normBatch: rowBatch, normCourse: rowCourse }) => {
      if (applyBatchFilter && rowBatch !== normBatch) return false;
      if (normCourse !== 'ALL' && rowCourse !== normCourse) return false;
      if (!matchesStudentStatusFilter(row, statusFilter, admissionStatuses)) return false;
      if (hasSelectedStudent && String(row.id) !== String(selectedStudentId)) return false;
      return true;
    });
  }, [
    canManageDirectory,
    indexedRows,
    batchFilter,
    courseFilter,
    statusFilter,
    selectedStudentId,
    admissionStatuses,
  ]);

  const displayedStudentRows = useMemo(
    () => displayedRows.map((entry) => entry.row),
    [displayedRows]
  );

  const executeConfirmAction = async (modal) => {
    if (!modal || busyRowIds[modal.rowId]) return;
    const { row, action, payload, actionLabel, fullName, anchorStyle } = modal;
    closeConfirmModal();

    setBusyRowIds((prev) => ({ ...prev, [row.id]: true }));
    try {
      const updatedRecord = await handleAdmitStudentToBatch(row.id, payload);
      if (updatedRecord === false) {
        onGridError?.({
          title: `${actionLabel} Failed`,
          message: `Could not ${actionLabel.toLowerCase()} ${fullName}. Please try again.`,
          anchorStyle,
        });
        return;
      }

      const serverStudent =
        updatedRecord && typeof updatedRecord === 'object'
          ? updatedRecord.student || updatedRecord.data || (updatedRecord.id ? updatedRecord : null)
          : null;

      const nextPatch = serverStudent
        ? {
            ...payload,
            ...serverStudent,
            course: serverStudent.course ?? payload.course ?? row.course,
            batch: serverStudent.batch ?? payload.batch ?? row.batch,
            roll_no: serverStudent.roll_no ?? row.roll_no,
          }
        : action === 'admit'
          ? {
              ...payload,
              admitted_at: row.admitted_at || new Date().toISOString(),
              roll_no:
                payload.is_batch_admitted && payload.batch && payload.batch !== row.batch
                  ? formatStudentRollNo({ ...row, batch: payload.batch, roll_no: '' })
                  : row.roll_no,
            }
          : payload;

      setOptimisticOverrides((prev) => ({ ...prev, [String(row.id)]: nextPatch }));
      setAdmissionDrafts((prev) => {
        const next = { ...prev };
        delete next[String(row.id)];
        return next;
      });

      if (typeof onRefreshStudents === 'function') {
        try {
          await onRefreshStudents();
        } catch {
          // Keep optimistic/server update visible if background sync fails.
        }
      }
    } catch (err) {
      onGridError?.({
        title: `${actionLabel} Failed`,
        message: err?.message || `Unable to ${actionLabel.toLowerCase()} ${fullName}.`,
        anchorStyle,
      });
    } finally {
      setBusyRowIds((prev) => {
        const next = { ...prev };
        delete next[row.id];
        return next;
      });
    }
  };

  const executeDeleteAction = async (modal) => {
    if (!modal || busyRowIds[modal.rowId]) return;
    const { row, fullName, anchorStyle } = modal;
    closeConfirmModal();

    setBusyRowIds((prev) => ({ ...prev, [row.id]: true }));
    try {
      const deleted = await handleDelete(row.id);
      if (deleted === false) {
        onGridError?.({
          title: 'Delete Failed',
          message: `Could not delete ${fullName || 'this student'}. Please try again.`,
          anchorStyle,
        });
      }
    } catch (err) {
      onGridError?.({
        title: 'Delete Failed',
        message: err?.message || `Unable to delete ${fullName || 'this student'}.`,
        anchorStyle,
      });
    } finally {
      setBusyRowIds((prev) => {
        const next = { ...prev };
        delete next[row.id];
        return next;
      });
    }
  };

  const onClickInlineAdmit = (
    event,
    row,
    rowIsBtc,
    draftBatch,
    draftCourse,
    isAlreadyAdmitted
  ) => {
    const anchorStyle = computeRowAnchorStyle(event);

    if (!isAdmin) {
      onGridError?.({
        title: 'Permission Denied',
        message: 'Only Admin users can admit or update student applications.',
        anchorStyle,
      });
      return;
    }
    if (!handleAdmitStudentToBatch || busyRowIds[row.id]) return;

    const targetCourse = draftCourse || resolveRowCourseRaw(row);
    const cleanBatch = String(draftBatch || '').trim();
    const resolvedBatch = rowIsBtc
      ? cleanBatch || (isBatchBlocked(row.batch) ? '' : row.batch || '')
      : '';

    const fullName = formatStudentFullName(row) || 'this student';
    const rollNo = resolveDisplayRollNo(row);
    const actionLabel = isAlreadyAdmitted ? 'Update' : 'Admit';

    if (rowIsBtc && !resolvedBatch) {
      onGridError?.({
        title: 'Batch Required',
        message: `Please select an active batch before admitting ${fullName} (${rollNo}).`,
        anchorStyle,
      });
      return;
    }

    const courseLabel = formatCourseNameOnly(String(targetCourse));
    const programLabel =
      rowIsBtc && resolvedBatch ? `${courseLabel} (${resolvedBatch})` : courseLabel;

    const targetStatusCode = isExtendedCourse(targetCourse)
      ? 'ADMITTED_FEE_PENDING'
      : 'ACTIVE_ENROLLED';
    const matchedStatus = admissionStatuses.find((s) => s.code === targetStatusCode);

    const payload = {
      batch: rowIsBtc ? resolvedBatch : null,
      course: targetCourse,
      is_batch_admitted: rowIsBtc,
      office_decision: 'Approved',
      admission_status_id: matchedStatus?.id ?? null,
      admission_status_code: targetStatusCode,
    };

    setConfirmModal({
      row,
      rowId: row.id,
      action: 'admit',
      actionLabel,
      fullName,
      payload,
      anchorStyle,
      variant: 'admit',
      title: `${actionLabel} Student`,
      message: `Are you sure you want to ${actionLabel} ${fullName} (${rollNo}) for ${programLabel}?`,
    });
  };

  const onClickInlineReject = (event, row) => {
    const anchorStyle = computeRowAnchorStyle(event);

    if (!isAdmin) {
      onGridError?.({
        title: 'Permission Denied',
        message: 'Only Admin users can reject student applications.',
        anchorStyle,
      });
      return;
    }
    if (!handleAdmitStudentToBatch || busyRowIds[row.id]) return;

    const courseRaw = resolveRowCourseRaw(row);
    const fullName = formatStudentFullName(row) || 'this student';
    const rollNo = resolveDisplayRollNo(row);
    const courseLabel = formatCourseNameOnly(String(courseRaw));
    const onHoldStatus = admissionStatuses.find((s) => s.code === 'ON_HOLD');

    const payload = {
      batch: isRowBtcCourse(row) ? row.batch || null : null,
      course: courseRaw,
      is_batch_admitted: false,
      office_decision: 'Rejected',
      admission_status_id: onHoldStatus?.id ?? null,
      admission_status_code: 'ON_HOLD',
    };

    setConfirmModal({
      row,
      rowId: row.id,
      action: 'reject',
      actionLabel: 'Reject',
      fullName,
      payload,
      anchorStyle,
      variant: 'reject',
      title: 'Reject Application',
      message: `Are you sure you want to Reject ${fullName} (${rollNo}) for ${courseLabel}?`,
    });
  };

  const onClickRowDelete = (event, row) => {
    const anchorStyle = computeRowAnchorStyle(event);

    if (!isAdmin) {
      onGridError?.({
        title: 'Permission Denied',
        message: 'Only Admin users can delete student records.',
        anchorStyle,
      });
      return;
    }
    if (!handleDelete || busyRowIds[row.id]) return;

    const fullName = formatStudentFullName(row) || `Student #${row.id}`;
    const rollNo = resolveDisplayRollNo(row);

    setConfirmModal({
      row,
      rowId: row.id,
      fullName,
      action: 'delete',
      anchorStyle,
      variant: 'delete',
      title: 'Delete Student Record',
      message: `Are you sure you want to delete ${fullName} (${rollNo})?`,
    });
  };

  const quickSummaryOptions = statusFilterOptions.filter(
    (opt) => opt.group === 'Quick Summary'
  );
  const lifecycleStageOptions = statusFilterOptions.filter(
    (opt) => opt.group === 'Lifecycle Stage'
  );
  const officeReviewOptions = statusFilterOptions.filter(
    (opt) => opt.group === 'Office Review'
  );

  const canReviewAdmissions = Boolean(canManageDirectory || isAdmin);
  const totalColumns = canReviewAdmissions ? 8 : 7;

  const actionsGridModifier = canReviewAdmissions
    ? isAdmin
      ? 'is-admin-grid'
      : 'is-faculty-grid'
    : 'is-self-grid';

  const safePdfIframeSrc = previewDoc?.blobUrl
    ? `${previewDoc.blobUrl}#toolbar=0&navpanes=0`
    : '';

  const hasActiveFilters =
    courseFilter !== 'ALL' ||
    batchFilter !== 'ALL' ||
    statusFilter !== 'ALL' ||
    selectedStudentId !== 'ALL';

  const portalTarget = typeof document !== 'undefined' ? document.body : null;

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
              Review your submitted profile below or click <strong>Edit</strong> to make changes.
            </p>
          )}
        </div>

        {canManageDirectory ? (
          <div className="sfs-filter-group">
            <div className="sfs-filter-search">
              <AdminStudentFilterBar
                inputId="directory-admin-filter"
                students={sortedMergedRows}
                courses={cleanDbCourseOptions}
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
                selectedStudentId={selectedStudentId === 'ALL' ? '' : selectedStudentId}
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

            {(typeof onRefreshStudents === 'function' ||
              typeof batchesCtx?.refreshBatches === 'function') && (
              <button
                type="button"
                className="sfs-btn-edit"
                disabled={isRefreshing}
                onClick={handleManualRefresh}
                title="Reload student records and active batches from database"
              >
                {isRefreshing ? 'Refreshing...' : 'Refresh'}
              </button>
            )}

            <button
              type="button"
              className="sfs-btn-download-pdf"
              onClick={() =>
                downloadStudentDirectoryPdf({
                  rows: displayedStudentRows,
                  filters: {
                    searchTerm: selectedStudentId === 'ALL' ? '' : String(selectedStudentId),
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
                setGuestLookupNotice('');
                const found = await lookupOwnProfile({
                  phone: formData?.phone || '',
                  first_name: formData?.first_name || '',
                });
                if (!found) {
                  setGuestLookupNotice(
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

      {guestLookupNotice && (
        <div className="sfs-doc-warning" role="status">
          {guestLookupNotice}
        </div>
      )}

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
                  <div>
                    {canManageDirectory
                      ? hasActiveFilters && safeRows.length > 0
                        ? 'No student records match the selected filters.'
                        : 'No student records found.'
                      : 'No student profile saved yet. Fill out the form above and click "Save Student Details" (or enter your registered Phone Number and click "Find My Existing Record").'}
                  </div>
                  {canManageDirectory && hasActiveFilters && safeRows.length > 0 && (
                    <button
                      type="button"
                      className="sfs-btn-edit sfs-reset-filters-btn"
                      onClick={() => {
                        setCourseFilter('ALL');
                        setBatchFilter('ALL');
                        setStatusFilter('ALL');
                        setSelectedStudentId('ALL');
                      }}
                    >
                      Reset Filters
                    </button>
                  )}
                </td>
              </tr>
            ) : (
              displayedRows.map(
                ({
                  row,
                  courseRaw,
                  rowIsBtc,
                  admitted,
                  statusMeta,
                  decision,
                  fullName,
                  displayEmail,
                  locationLabel,
                }) => {
                  const rollNo = row.roll_no;
                  const mediaVersion = row.updated_at || row.id || '';

                  const rowPhoto = resolveDisplayMediaUrl(row.photo_url, {
                    cacheBust: false,
                    version: mediaVersion,
                  });
                  const idProofLink = resolveDisplayMediaUrl(row.aadhar_card_url, {
                    cacheBust: false,
                    version: mediaVersion,
                  });
                  const idProofFileName = extractUploadedFileName(
                    row.aadhar_card_url,
                    row.aadhar_card_name
                  );

                  const educationDocLink = resolveDisplayMediaUrl(row.education_doc_url, {
                    cacheBust: false,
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
                  const draftKey = String(row.id);
                  const draftBatch = admissionDrafts[draftKey]?.batch ?? defaultDraftBatch;
                  const draftCourse = admissionDrafts[draftKey]?.course ?? courseRaw;
                  const isRowBusy = Boolean(busyRowIds[row.id]);
                  const statusVariant =
                    statusMeta?.badge_variant || (admitted ? 'primary' : 'warning');
                  const isRejected = decision.toLowerCase() === 'rejected';

                  return (
                    <tr
                      key={row.id}
                      className={`${
                        Number(activeStudentId) === Number(row.id) ? 'sfs-active-row' : ''
                      } ${isRowBusy ? 'sfs-row-busy' : ''}`}
                    >
                      <td className="sfs-cell-student">
                        <div className="sfs-student-identity">
                          {rowPhoto ? (
                            <img
                              src={rowPhoto}
                              alt={fullName}
                              className="sfs-table-avatar"
                              loading="lazy"
                              decoding="async"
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

                      <td className="sfs-cell-contact">
                        <div className="sfs-nowrap sfs-bold">{row.phone || '—'}</div>
                        <div
                          className="sfs-email-wrap"
                          title={displayEmail !== '—' ? displayEmail : ''}
                        >
                          {displayEmail}
                        </div>
                      </td>

                      <td className="sfs-cell-course">
                        <div className="sfs-bold sfs-truncate" title={courseRaw || '—'}>
                          {courseRaw || '—'}
                        </div>
                        {rowIsBtc && (
                          <div className="sfs-subcell-meta">
                            {row.batch || 'To Be Assigned'}
                          </div>
                        )}
                      </td>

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

                      <td className="sfs-cell-location">
                        <div className="sfs-location-text" title={locationLabel || '—'}>
                          {locationLabel || '—'}
                        </div>
                        {row.country && row.country !== 'India' && (
                          <div className="sfs-subcell-meta">{row.country}</div>
                        )}
                      </td>

                      <td className="sfs-cell-docs">
                        {idProofLink || educationDocLink ? (
                          <div className="sfs-docs-combined">
                            {idProofLink && (
                              <div className="sfs-doc-cell">
                                <button
                                  type="button"
                                  onClick={(e) =>
                                    openDocumentViewer({
                                      title: `ID Proof — ${fullName}`,
                                      url: idProofLink,
                                      fileName: idProofFileName,
                                      anchorStyle: computeRowAnchorStyle(e),
                                    })
                                  }
                                  className="sfs-doc-link aadhar sfs-nowrap"
                                  title="Preview ID Proof with watermark"
                                >
                                  View ID Proof
                                </button>
                                {idProofFileName && (
                                  <span className="sfs-doc-filename" title={idProofFileName}>
                                    {idProofFileName}
                                  </span>
                                )}
                              </div>
                            )}

                            {educationDocLink && (
                              <div className="sfs-doc-cell">
                                <button
                                  type="button"
                                  onClick={(e) =>
                                    openDocumentViewer({
                                      title: `Education Document — ${fullName}`,
                                      url: educationDocLink,
                                      fileName: educationDocFileName,
                                      anchorStyle: computeRowAnchorStyle(e),
                                    })
                                  }
                                  className="sfs-doc-link education sfs-nowrap"
                                  title="Preview Education Document with watermark"
                                >
                                  View Edu Doc
                                </button>
                                {educationDocFileName && (
                                  <span className="sfs-doc-filename" title={educationDocFileName}>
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

                      <td className="sfs-cell-actions">
                        <div className={`sfs-actions-inline-bar ${actionsGridModifier}`}>
                          {canReviewAdmissions && handleAdmitStudentToBatch && (
                            <>
                              <div className="sfs-action-slot sfs-slot-batch">
                                {rowIsBtc ? (
                                  <select
                                    value={draftBatch}
                                    disabled={
                                      isRowBusy || !isAdmin || batchItems.length === 0
                                    }
                                    onChange={(e) =>
                                      handleAdmissionDraftChange(row, 'batch', e.target.value)
                                    }
                                    className="sfs-action-select"
                                    aria-label={`Select batch for ${fullName}`}
                                    title={
                                      !isAdmin
                                        ? 'Admin only'
                                        : batchItems.length === 0
                                          ? 'No active batches in DB'
                                          : 'Select Active Batch'
                                    }
                                  >
                                    <option value="">
                                      {batchItems.length === 0 ? 'No Active Batch' : 'Batch...'}
                                    </option>
                                    {batchItems.map((b) => (
                                      <option
                                        key={b.value}
                                        value={b.value}
                                        disabled={b.isBlocked}
                                      >
                                        {b.isBlocked ? `${b.label} (Closed)` : b.label}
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
                                  disabled={isRowBusy || !isAdmin}
                                  onClick={(e) =>
                                    onClickInlineAdmit(
                                      e,
                                      row,
                                      rowIsBtc,
                                      draftBatch,
                                      draftCourse,
                                      admitted
                                    )
                                  }
                                  className={`sfs-act-btn sfs-btn-admit ${
                                    admitted ? 'is-admitted' : ''
                                  }`}
                                  title={
                                    !isAdmin
                                      ? 'Admin only'
                                      : rowIsBtc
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
                                    disabled={isRowBusy || !isAdmin}
                                    onClick={(e) => onClickInlineReject(e, row)}
                                    className="sfs-act-btn sfs-btn-reject"
                                    title={isAdmin ? 'Reject / Place On Hold' : 'Admin only'}
                                  >
                                    Reject
                                  </button>
                                ) : (
                                  <span className="sfs-slot-placeholder" aria-hidden="true" />
                                )}
                              </div>
                            </>
                          )}

                          <div className="sfs-action-slot sfs-slot-edit">
                            <button
                              type="button"
                              disabled={isRowBusy}
                              onClick={() => handleEdit?.(row)}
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
                                onClick={(e) => onClickRowDelete(e, row)}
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
                }
              )
            )}
          </tbody>
        </table>
      </div>

      {confirmModal &&
        portalTarget &&
        createPortal(
          <div
            className={`sdt-confirm-backdrop ${
              confirmModal.anchorStyle ? 'is-anchored' : ''
            }`}
            role="dialog"
            aria-modal="true"
            aria-labelledby="sdt-confirm-title"
            onClick={(e) => {
              if (e.target === e.currentTarget && !busyRowIds[confirmModal.rowId]) {
                closeConfirmModal();
              }
            }}
          >
            <div
              className={`sdt-confirm-modal is-${confirmModal.variant} ${
                confirmModal.anchorStyle ? 'is-anchored' : ''
              }`}
              style={confirmModal.anchorStyle || undefined}
            >
              <div className="sdt-confirm-header">
                <div
                  className={`sdt-confirm-icon is-${confirmModal.variant}`}
                  aria-hidden="true"
                >
                  {confirmModal.variant === 'admit' ? '✓' : '!'}
                </div>
                <h4 id="sdt-confirm-title" className="sdt-confirm-title">
                  {confirmModal.title}
                </h4>
              </div>
              <p className="sdt-confirm-message">{confirmModal.message}</p>
              <div className="sdt-confirm-actions">
                <button
                  type="button"
                  className="sdt-confirm-btn is-no"
                  disabled={Boolean(busyRowIds[confirmModal.rowId])}
                  onClick={closeConfirmModal}
                >
                  No
                </button>
                <button
                  type="button"
                  className={`sdt-confirm-btn is-ok is-${confirmModal.variant}`}
                  disabled={Boolean(busyRowIds[confirmModal.rowId])}
                  onClick={() =>
                    confirmModal.action === 'delete'
                      ? executeDeleteAction(confirmModal)
                      : executeConfirmAction(confirmModal)
                  }
                >
                  OK
                </button>
              </div>
            </div>
          </div>,
          portalTarget
        )}

      {previewDoc &&
        portalTarget &&
        createPortal(
          <div
            className={`sfs-modal-backdrop sfs-viewer-backdrop ${
              previewDoc.anchorStyle ? 'is-anchored' : ''
            }`}
            role="dialog"
            aria-modal="true"
            aria-labelledby="sfs-viewer-title"
            onClick={(e) => {
              if (e.target === e.currentTarget) closeDocumentViewer();
            }}
          >
            <div
              className={`sfs-viewer-pane ${
                previewDoc.anchorStyle ? 'is-anchored' : ''
              }`}
              style={previewDoc.anchorStyle || undefined}
            >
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
                    <p className="sfs-viewer-fallback-title">Loading document preview...</p>
                  </div>
                )}

                {!previewDoc.isLoading && previewDoc.error && (
                  <div className="sfs-viewer-fallback" role="alert">
                    <p className="sfs-viewer-fallback-title">Preview unavailable</p>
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
                        Inline preview is not available for this file format ({previewDoc.fileName}).
                      </p>
                      <p className="sfs-viewer-fallback-sub">
                        Click <strong>Download</strong> above to save and open the file on your device.
                      </p>
                    </div>
                  )}
              </div>
            </div>
          </div>,
          portalTarget
        )}
    </div>
  );
}