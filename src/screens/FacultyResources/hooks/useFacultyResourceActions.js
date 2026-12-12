/**
 * ============================================================================
 * @file useFacultyResourceActions.js
 * @description Custom React hook managing Faculty Resources API operations:
 *              - Fetching persisted faculty documents and student rosters
 *              - Single & multi-file card click / drag-and-drop uploads
 *                (`uploadFileForRow`, `uploadMultipleFilesForRow`)
 *              - Single & bulk document deletion (`deleteDocument`,
 *                `deleteMultipleDocuments`)
 *              - On-demand binary `Blob` fetching & image labeling for
 *                watermarked downloads and WhatsApp / Web Share
 *              - Batch SMTP email delivery to enrolled students
 * ============================================================================
 */

import { useState, useEffect, useCallback, useRef } from 'react';
import { apiFetch, apiFetchBlob, parseJsonSafely } from '../../../utils/api';
import {
  MAX_FILE_SIZE_MB,
  MAX_FILE_SIZE_BYTES,
  WHATSAPP_SENT_STORAGE_KEY,
  MISC_SUBJECT_PREFIX,
  resolveShareMimeType,
  isImageMimeType,
  formatBytes,
  buildTitleAndDescriptionFilename,
  createLabeledImageFile,
} from '../utils/resourceShareUtils';

/**
 * Normalizes responses from `authorizedApiFetch` / `apiFetch`, which may return:
 *   1. `null` / `undefined` (e.g., unauthenticated or expired session),
 *   2. A standard Fetch `Response` object (`typeof res.ok === 'boolean'`), or
 *   3. An already-parsed JSON object (e.g., `{ document: {...} }` or `{ error: '...' }`).
 */
async function resolveApiResponse(res, fallbackError = 'Request failed.') {
  if (!res) {
    return { ok: false, data: null, error: fallbackError };
  }

  if (typeof res.ok === 'boolean') {
    const data = await parseJsonSafely(res);
    if (!res.ok) {
      return {
        ok: false,
        data,
        error: data?.error || data?.message || fallbackError,
      };
    }
    return { ok: true, data, error: '' };
  }

  if (typeof res === 'object') {
    if (res.error) {
      return { ok: false, data: res, error: String(res.error) };
    }
    return { ok: true, data: res, error: '' };
  }

  return { ok: false, data: null, error: fallbackError };
}

export function useFacultyResourceActions({
  isFacultyAllowed,
  initialStudents = [],
  authorizedApiFetch,
}) {
  const fetchWithAuth = useCallback(
    (endpoint, options = {}) => {
      if (typeof authorizedApiFetch === 'function') {
        return authorizedApiFetch(endpoint, options);
      }
      return apiFetch(endpoint, options);
    },
    [authorizedApiFetch]
  );

  const [students, setStudents] = useState(
    Array.isArray(initialStudents) ? initialStudents : []
  );
  const [documents, setDocuments] = useState([]);
  const [loadingDocs, setLoadingDocs] = useState(true);

  const [uploading, setUploading] = useState(false);
  const [uploadingRowKey, setUploadingRowKey] = useState(null);
  const [deletingDocId, setDeletingDocId] = useState(null);
  const [bulkDeleting, setBulkDeleting] = useState(false);
  const [rowWarnings, setRowWarnings] = useState({});
  const [sendingBatchKey, setSendingBatchKey] = useState('');
  const [preparingFiles, setPreparingFiles] = useState(false);
  const [statusBanner, setStatusBanner] = useState({ type: '', text: '' });

  const [whatsappSentCounts, setWhatsappSentCounts] = useState(() => {
    try {
      const raw = localStorage.getItem(WHATSAPP_SENT_STORAGE_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  });

  const shareFileCacheRef = useRef(new Map());

  // Auto-dismiss success status banners after 5 seconds
  useEffect(() => {
    if (!statusBanner.text || statusBanner.type !== 'success') return undefined;
    const timer = setTimeout(() => {
      setStatusBanner({ type: '', text: '' });
    }, 5000);
    return () => clearTimeout(timer);
  }, [statusBanner]);

  const recordWhatsAppSent = useCallback((docIds) => {
    setWhatsappSentCounts((prev) => {
      const next = { ...prev };
      docIds.forEach((id) => {
        next[id] = (Number(next[id]) || 0) + 1;
      });
      try {
        localStorage.setItem(WHATSAPP_SENT_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage quota errors
      }
      return next;
    });
  }, []);

  const prepareShareReadyFile = useCallback(async (doc, blob) => {
    const mimeType = resolveShareMimeType(doc.original_filename, blob.type);
    if (isImageMimeType(mimeType)) {
      return createLabeledImageFile(blob, doc);
    }
    const titledFilename = buildTitleAndDescriptionFilename(doc);
    return new File([blob], titledFilename, { type: mimeType });
  }, []);

  /**
   * Downloads and caches only the specific documents requested for sharing
   * using binary `apiFetchBlob` when the user triggers WhatsApp / Web Share.
   */
  const prefetchDocumentFiles = useCallback(
    async (docsList) => {
      const uncachedDocs = docsList.filter(
        (d) => !shareFileCacheRef.current.has(d.id)
      );
      if (uncachedDocs.length === 0) return;

      setPreparingFiles(true);
      try {
        await Promise.all(
          uncachedDocs.map(async (doc) => {
            try {
              const blob = await apiFetchBlob(
                `/api/faculty-documents/${doc.id}/download`
              );
              const readyFile = await prepareShareReadyFile(doc, blob);
              shareFileCacheRef.current.set(doc.id, readyFile);
            } catch {
              // Ignore individual fetch failures
            }
          })
        );
      } finally {
        setPreparingFiles(false);
      }
    },
    [prepareShareReadyFile]
  );

  const loadDocuments = useCallback(async () => {
    setLoadingDocs(true);
    try {
      const res = await fetchWithAuth('/api/faculty-documents');
      const { ok, data } = await resolveApiResponse(
        res,
        'Failed to load faculty documents.'
      );
      if (ok) {
        const list = Array.isArray(data?.documents)
          ? data.documents
          : Array.isArray(data)
            ? data
            : [];
        setDocuments(list);
      }
    } catch (err) {
      console.error('Failed to load faculty documents:', err);
    } finally {
      setLoadingDocs(false);
    }
  }, [fetchWithAuth]);

  useEffect(() => {
    if (!isFacultyAllowed) return;
    loadDocuments();

    fetchWithAuth('/api/students')
      .then(async (res) => {
        const { ok, data } = await resolveApiResponse(res);
        if (ok && Array.isArray(data)) {
          setStudents(data);
        }
      })
      .catch(() => { });
  }, [isFacultyAllowed, loadDocuments, fetchWithAuth]);

  /**
   * Uploads one or multiple selected/dropped files to a subject or
   * miscellaneous category card in sequence, validating each file's size.
   */
  const uploadMultipleFilesForRow = useCallback(
    async (filesInput, rowKey, targetMeta, onSuccessExpand, inputEl = null) => {
      const fileList = Array.isArray(filesInput)
        ? filesInput.filter(Boolean)
        : filesInput
          ? [filesInput]
          : [];

      if (fileList.length === 0) return;
      setStatusBanner({ type: '', text: '' });

      const validFiles = [];
      const oversizedNames = [];

      fileList.forEach((f) => {
        if (f.size > MAX_FILE_SIZE_BYTES) {
          oversizedNames.push(`${f.name} (${formatBytes(f.size)})`);
        } else {
          validFiles.push(f);
        }
      });

      if (oversizedNames.length > 0) {
        const msg = `${oversizedNames.join(', ')} exceeded the ${MAX_FILE_SIZE_MB} MB limit and ${oversizedNames.length === 1 ? 'was' : 'were'
          } skipped.`;
        setRowWarnings((prev) => ({ ...prev, [rowKey]: msg }));
      } else {
        setRowWarnings((prev) => {
          const next = { ...prev };
          delete next[rowKey];
          return next;
        });
      }

      if (validFiles.length === 0) {
        if (inputEl) inputEl.value = '';
        return;
      }

      setUploadingRowKey(rowKey);

      const isCourseSub = targetMeta.scenario === 'COURSE_SUBJECT';
      const effectiveCourse = isCourseSub ? targetMeta.targetCourse : 'ALL';
      const effectiveSubject = isCourseSub
        ? targetMeta.targetSubject
        : `${MISC_SUBJECT_PREFIX}${targetMeta.targetMiscCat}`;
      const effectiveSem = isCourseSub
        ? targetMeta.targetSem || 'General / All Semesters'
        : 'General / All Semesters';

      let uploadedCount = 0;
      let lastTitle = '';
      let lastError = '';

      try {
        for (const file of validFiles) {
          const autoTitle = file.name.replace(/\.[^.]+$/, '');
          const formData = new FormData();
          formData.append('title', autoTitle);
          formData.append('course', effectiveCourse);
          formData.append('year_semester', effectiveSem);
          formData.append('batch', 'ALL');
          formData.append('subject', effectiveSubject);
          formData.append('description', '');
          formData.append('file', file);

          const res = await fetchWithAuth('/api/faculty-documents', {
            method: 'POST',
            body: formData,
          });
          const { ok, data, error } = await resolveApiResponse(
            res,
            `Failed to upload "${file.name}".`
          );

          if (ok) {
            uploadedCount += 1;
            const savedDoc = data?.document || (data?.id ? data : null);
            lastTitle = savedDoc?.title || autoTitle;

            if (savedDoc?.id) {
              const readyFile = await prepareShareReadyFile(savedDoc, file);
              shareFileCacheRef.current.set(savedDoc.id, readyFile);
            }
          } else if (error) {
            lastError = error;
          }
        }

        if (uploadedCount > 0) {
          const destinationLabel = isCourseSub
            ? `${effectiveCourse} • ${effectiveSubject}`
            : targetMeta.targetMiscCat;

          setStatusBanner({
            type: 'success',
            text:
              uploadedCount === 1
                ? `Uploaded "${lastTitle}" under ${destinationLabel}.`
                : `Uploaded ${uploadedCount} of ${validFiles.length} files under ${destinationLabel}.`,
          });

          if (typeof onSuccessExpand === 'function') {
            onSuccessExpand(rowKey);
          }
          await loadDocuments();
        } else {
          setStatusBanner({
            type: 'error',
            text: lastError || 'Failed to upload selected files.',
          });
        }
      } catch (err) {
        setStatusBanner({
          type: 'error',
          text: err.message || 'Network error uploading files.',
        });
      } finally {
        setUploadingRowKey(null);
        if (inputEl) inputEl.value = '';
      }
    },
    [fetchWithAuth, loadDocuments, prepareShareReadyFile]
  );

  // Backward-compatible single-file wrapper
  const uploadFileForRow = useCallback(
    (file, rowKey, targetMeta, onSuccessExpand, inputEl = null) =>
      uploadMultipleFilesForRow(
        file ? [file] : [],
        rowKey,
        targetMeta,
        onSuccessExpand,
        inputEl
      ),
    [uploadMultipleFilesForRow]
  );

  const uploadFormDocument = useCallback(
    async ({ formData, file, locationLabel, onReset }) => {
      setUploading(true);
      setStatusBanner({ type: '', text: '' });

      try {
        const res = await fetchWithAuth('/api/faculty-documents', {
          method: 'POST',
          body: formData,
        });
        const { ok, data, error } = await resolveApiResponse(
          res,
          'Failed to upload document.'
        );

        if (!ok) {
          setStatusBanner({
            type: 'error',
            text: error,
          });
          return;
        }

        const savedDoc = data?.document || (data?.id ? data : null);

        if (savedDoc?.id && file) {
          const readyFile = await prepareShareReadyFile(savedDoc, file);
          shareFileCacheRef.current.set(savedDoc.id, readyFile);
        }

        const displayTitle = savedDoc?.title || file?.name || 'Document';
        setStatusBanner({
          type: 'success',
          text: `Uploaded "${displayTitle}" under ${locationLabel}.`,
        });
        if (typeof onReset === 'function') onReset();
        await loadDocuments();
      } catch (err) {
        setStatusBanner({
          type: 'error',
          text: err.message || 'Network error uploading document.',
        });
      } finally {
        setUploading(false);
      }
    },
    [fetchWithAuth, loadDocuments, prepareShareReadyFile]
  );

  const deleteDocument = useCallback(
    async (doc) => {
      if (!doc?.id || deletingDocId === doc.id || bulkDeleting) return;
      const confirmed = window.confirm(
        `Delete "${doc.title || doc.original_filename}"? This action cannot be undone.`
      );
      if (!confirmed) return;

      setDeletingDocId(doc.id);
      setStatusBanner({ type: '', text: '' });

      try {
        const res = await fetchWithAuth(`/api/faculty-documents/${doc.id}`, {
          method: 'DELETE',
        });
        const { ok, error } = await resolveApiResponse(
          res,
          'Failed to delete document.'
        );

        if (!ok) {
          setStatusBanner({ type: 'error', text: error });
          return;
        }

        shareFileCacheRef.current.delete(doc.id);
        setStatusBanner({
          type: 'success',
          text: `Deleted "${doc.title || doc.original_filename}".`,
        });
        await loadDocuments();
      } catch (err) {
        setStatusBanner({
          type: 'error',
          text: err.message || 'Network error deleting document.',
        });
      } finally {
        setDeletingDocId(null);
      }
    },
    [deletingDocId, bulkDeleting, fetchWithAuth, loadDocuments]
  );

  /**
   * Deletes multiple selected documents (or all documents in a subject/category)
   * with a single confirmation prompt and state refresh.
   */
  const deleteMultipleDocuments = useCallback(
    async (docsToDelete, onSuccessClear) => {
      if (
        !Array.isArray(docsToDelete) ||
        docsToDelete.length === 0 ||
        bulkDeleting
      ) {
        return;
      }

      const confirmed = window.confirm(
        `Delete ${docsToDelete.length} file(s)? This action cannot be undone.`
      );
      if (!confirmed) return;

      setBulkDeleting(true);
      setStatusBanner({ type: '', text: '' });

      let deletedCount = 0;
      let lastError = '';

      try {
        for (const doc of docsToDelete) {
          const res = await fetchWithAuth(`/api/faculty-documents/${doc.id}`, {
            method: 'DELETE',
          });
          const { ok, error } = await resolveApiResponse(
            res,
            'Failed to delete document.'
          );

          if (ok) {
            deletedCount += 1;
            shareFileCacheRef.current.delete(doc.id);
          } else if (error) {
            lastError = error;
          }
        }

        if (deletedCount > 0) {
          if (typeof onSuccessClear === 'function') {
            onSuccessClear(docsToDelete.map((d) => d.id));
          }
          setStatusBanner({
            type: 'success',
            text: `Deleted ${deletedCount} of ${docsToDelete.length} file(s).`,
          });
          await loadDocuments();
        } else {
          setStatusBanner({
            type: 'error',
            text: lastError || 'Failed to delete selected files.',
          });
        }
      } catch (err) {
        setStatusBanner({
          type: 'error',
          text: err.message || 'Network error deleting selected files.',
        });
      } finally {
        setBulkDeleting(false);
      }
    },
    [bulkDeleting, fetchWithAuth, loadDocuments]
  );

  const handleSendBatchSmtpEmail = useCallback(
    async (docsToEmail, batchKey = 'BULK', attachFileToEmail = true) => {
      if (!docsToEmail || docsToEmail.length === 0) return;
      setSendingBatchKey(batchKey);
      setStatusBanner({ type: '', text: '' });

      let successDocs = 0;
      let totalRecipients = 0;
      let lastError = '';

      try {
        for (const doc of docsToEmail) {
          const res = await fetchWithAuth(
            `/api/faculty-documents/${doc.id}/send-email`,
            {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                course: doc.course,
                batch: doc.batch,
                customMessage: doc.description,
                attachFile: attachFileToEmail,
              }),
            }
          );
          const { ok, data, error } = await resolveApiResponse(
            res,
            'Failed to send files via email.'
          );
          if (ok) {
            successDocs += 1;
            totalRecipients += Number(data?.sentCount) || 0;
          } else if (error) {
            lastError = error;
          }
        }

        if (successDocs > 0) {
          setStatusBanner({
            type: 'success',
            text: `✓ Email Sent for ${successDocs} file(s) (${totalRecipients} total student email(s) delivered).`,
          });
          await loadDocuments();
        } else {
          setStatusBanner({
            type: 'error',
            text: lastError || 'Failed to send files via email.',
          });
        }
      } catch (err) {
        setStatusBanner({
          type: 'error',
          text: err.message || 'Error sending emails.',
        });
      } finally {
        setSendingBatchKey('');
      }
    },
    [fetchWithAuth, loadDocuments]
  );

  const handleShareSelectedToWhatsApp = useCallback(
    (docsToShare) => {
      if (!docsToShare || docsToShare.length === 0) return;
      setStatusBanner({ type: '', text: '' });

      const missingDocs = docsToShare.filter(
        (d) => !shareFileCacheRef.current.has(d.id)
      );
      if (missingDocs.length > 0) {
        prefetchDocumentFiles(missingDocs);
        setStatusBanner({
          type: 'error',
          text: 'Preparing files with titles & descriptions. Please click WhatsApp again in a moment.',
        });
        return;
      }

      const fileObjects = docsToShare.map((doc) =>
        shareFileCacheRef.current.get(doc.id)
      );
      const supportsFileShare =
        typeof navigator !== 'undefined' &&
        typeof navigator.share === 'function' &&
        typeof navigator.canShare === 'function' &&
        navigator.canShare({ files: fileObjects });

      if (supportsFileShare) {
        navigator
          .share({ files: fileObjects })
          .then(() => {
            recordWhatsAppSent(docsToShare.map((d) => d.id));
            setStatusBanner({
              type: 'success',
              text: `✓ WhatsApp Sent: Shared ${fileObjects.length} file(s) with title & description.`,
            });
          })
          .catch((err) => {
            if (err?.name !== 'AbortError') {
              setStatusBanner({
                type: 'error',
                text: `Share sheet error: ${err.message || err.name}`,
              });
            }
          });
        return;
      }

      setStatusBanner({
        type: 'error',
        text: 'This browser does not support OS file sharing on HTTP localhost.',
      });
    },
    [prefetchDocumentFiles, recordWhatsAppSent]
  );

  return {
    students,
    documents,
    loadingDocs,
    uploading,
    uploadingRowKey,
    deletingDocId,
    bulkDeleting,
    rowWarnings,
    sendingBatchKey,
    preparingFiles,
    statusBanner,
    setStatusBanner,
    whatsappSentCounts,
    uploadFileForRow,
    uploadMultipleFilesForRow,
    uploadFormDocument,
    deleteDocument,
    deleteMultipleDocuments,
    handleSendBatchSmtpEmail,
    handleShareSelectedToWhatsApp,
  };
}