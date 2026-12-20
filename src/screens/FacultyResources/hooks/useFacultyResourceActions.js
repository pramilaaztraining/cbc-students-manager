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
 *
 * Updates in this revision:
 *  - Changed WhatsApp prefetch status banner from `error` to `info` so
 *    normal file preparation does not appear as a failure.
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

async function resolveBlobResponse(
  res,
  fallbackError = 'Failed to download file.'
) {
  if (!res) {
    throw new Error(fallbackError);
  }
  if (res instanceof Blob) {
    return res;
  }
  if (typeof res.ok === 'boolean') {
    if (!res.ok) {
      const errData = await parseJsonSafely(res).catch(() => ({}));
      throw new Error(errData?.error || errData?.message || fallbackError);
    }
    if (typeof res.blob === 'function') {
      return await res.blob();
    }
  }
  if (res.blob instanceof Blob) {
    return res.blob;
  }
  throw new Error(fallbackError);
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

  const fetchBinaryBlob = useCallback(
    async (endpoint) => {
      if (typeof authorizedApiFetch === 'function') {
        const res = await authorizedApiFetch(endpoint, {
          responseType: 'blob',
        });
        return resolveBlobResponse(res);
      }
      const blob = await apiFetchBlob(endpoint);
      return resolveBlobResponse(blob);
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
      if (typeof localStorage === 'undefined') return {};
      const raw = localStorage.getItem(WHATSAPP_SENT_STORAGE_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  });

  const shareFileCacheRef = useRef(new Map());
  const deletingDocIdRef = useRef(null);
  const bulkDeletingRef = useRef(false);
  const mountedRef = useRef(true);

  useEffect(() => {
    deletingDocIdRef.current = deletingDocId;
  }, [deletingDocId]);

  useEffect(() => {
    bulkDeletingRef.current = bulkDeleting;
  }, [bulkDeleting]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (!statusBanner.text || statusBanner.type !== 'success') {
      return undefined;
    }
    const currentText = statusBanner.text;
    const timer = setTimeout(() => {
      if (mountedRef.current) {
        setStatusBanner((prev) =>
          prev.type === 'success' && prev.text === currentText
            ? { type: '', text: '' }
            : prev
        );
      }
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
        if (typeof localStorage !== 'undefined') {
          localStorage.setItem(WHATSAPP_SENT_STORAGE_KEY, JSON.stringify(next));
        }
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

  const prefetchDocumentFiles = useCallback(
    async (docsList) => {
      const uncachedDocs = (Array.isArray(docsList) ? docsList : []).filter(
        (d) => d?.id && !shareFileCacheRef.current.has(d.id)
      );
      if (uncachedDocs.length === 0) return;

      if (mountedRef.current) setPreparingFiles(true);
      try {
        await Promise.all(
          uncachedDocs.map(async (doc) => {
            try {
              const blob = await fetchBinaryBlob(
                `/api/faculty-documents/${doc.id}/download`
              );
              const readyFile = await prepareShareReadyFile(doc, blob);
              shareFileCacheRef.current.set(doc.id, readyFile);
            } catch {
              // Ignore individual fetch failures during prefetch
            }
          })
        );
      } finally {
        if (mountedRef.current) setPreparingFiles(false);
      }
    },
    [fetchBinaryBlob, prepareShareReadyFile]
  );

  const loadDocuments = useCallback(async () => {
    if (mountedRef.current) setLoadingDocs(true);
    try {
      const res = await fetchWithAuth('/api/faculty-documents');
      const { ok, data } = await resolveApiResponse(
        res,
        'Failed to load faculty documents.'
      );
      if (ok && mountedRef.current) {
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
      if (mountedRef.current) setLoadingDocs(false);
    }
  }, [fetchWithAuth]);

  useEffect(() => {
    if (!isFacultyAllowed) {
      if (mountedRef.current) setLoadingDocs(false);
      return;
    }
    loadDocuments();

    fetchWithAuth('/api/students')
      .then(async (res) => {
        const { ok, data } = await resolveApiResponse(res);
        if (ok && Array.isArray(data) && mountedRef.current) {
          setStudents(data);
        }
      })
      .catch(() => { });
  }, [isFacultyAllowed, loadDocuments, fetchWithAuth]);

  const uploadMultipleFilesForRow = useCallback(
    async (
      filesInput,
      rowKey,
      targetMeta = {},
      onSuccessExpand,
      inputEl = null
    ) => {
      const fileList = Array.isArray(filesInput)
        ? filesInput.filter(Boolean)
        : filesInput
          ? [filesInput]
          : [];

      if (fileList.length === 0) return;
      if (mountedRef.current) setStatusBanner({ type: '', text: '' });

      const validFiles = [];
      const oversizedNames = [];

      fileList.forEach((f) => {
        if (f.size > MAX_FILE_SIZE_BYTES) {
          oversizedNames.push(`${f.name} (${formatBytes(f.size)})`);
        } else {
          validFiles.push(f);
        }
      });

      if (mountedRef.current) {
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
      }

      if (validFiles.length === 0) {
        if (inputEl) inputEl.value = '';
        return;
      }

      if (mountedRef.current) setUploadingRowKey(rowKey);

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
          const autoTitle = file.name.replace(/\.[^.]+$/, '') || file.name;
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

        if (!mountedRef.current) return;

        if (uploadedCount > 0) {
          const destinationLabel = isCourseSub
            ? `${effectiveCourse} • ${effectiveSubject}`
            : targetMeta.targetMiscCat;
          const failedCount = validFiles.length - uploadedCount;

          setStatusBanner({
            type: 'success',
            text:
              uploadedCount === 1 && failedCount === 0
                ? `Uploaded "${lastTitle}" under ${destinationLabel}.`
                : failedCount > 0
                  ? `Uploaded ${uploadedCount} of ${validFiles.length} files under ${destinationLabel} (${failedCount} failed: ${lastError || 'error'}).`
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
        if (mountedRef.current) {
          setStatusBanner({
            type: 'error',
            text: err.message || 'Network error uploading files.',
          });
        }
      } finally {
        if (mountedRef.current) setUploadingRowKey(null);
        if (inputEl) inputEl.value = '';
      }
    },
    [fetchWithAuth, loadDocuments, prepareShareReadyFile]
  );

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
      if (mountedRef.current) {
        setUploading(true);
        setStatusBanner({ type: '', text: '' });
      }

      try {
        const res = await fetchWithAuth('/api/faculty-documents', {
          method: 'POST',
          body: formData,
        });
        const { ok, data, error } = await resolveApiResponse(
          res,
          'Failed to upload document.'
        );

        if (!mountedRef.current) return;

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
        if (mountedRef.current) {
          setStatusBanner({
            type: 'error',
            text: err.message || 'Network error uploading document.',
          });
        }
      } finally {
        if (mountedRef.current) setUploading(false);
      }
    },
    [fetchWithAuth, loadDocuments, prepareShareReadyFile]
  );

  const deleteDocument = useCallback(
    async (doc) => {
      if (
        !doc?.id ||
        deletingDocIdRef.current === doc.id ||
        bulkDeletingRef.current
      ) {
        return;
      }
      const confirmed = window.confirm(
        `Delete "${doc.title || doc.original_filename}"? This action cannot be undone.`
      );
      if (!confirmed) return;

      deletingDocIdRef.current = doc.id;
      if (mountedRef.current) {
        setDeletingDocId(doc.id);
        setStatusBanner({ type: '', text: '' });
      }

      try {
        const res = await fetchWithAuth(`/api/faculty-documents/${doc.id}`, {
          method: 'DELETE',
        });
        const { ok, error } = await resolveApiResponse(
          res,
          'Failed to delete document.'
        );

        if (!mountedRef.current) return;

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
        if (mountedRef.current) {
          setStatusBanner({
            type: 'error',
            text: err.message || 'Network error deleting document.',
          });
        }
      } finally {
        deletingDocIdRef.current = null;
        if (mountedRef.current) setDeletingDocId(null);
      }
    },
    [fetchWithAuth, loadDocuments]
  );

  const deleteMultipleDocuments = useCallback(
    async (docsToDelete, onSuccessClear) => {
      if (
        !Array.isArray(docsToDelete) ||
        docsToDelete.length === 0 ||
        bulkDeletingRef.current
      ) {
        return;
      }

      const confirmed = window.confirm(
        `Delete ${docsToDelete.length} file(s)? This action cannot be undone.`
      );
      if (!confirmed) return;

      bulkDeletingRef.current = true;
      if (mountedRef.current) {
        setBulkDeleting(true);
        setStatusBanner({ type: '', text: '' });
      }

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

        if (!mountedRef.current) return;

        if (deletedCount > 0) {
          if (typeof onSuccessClear === 'function') {
            onSuccessClear(docsToDelete.map((d) => d.id));
          }
          const failedCount = docsToDelete.length - deletedCount;
          setStatusBanner({
            type: 'success',
            text:
              failedCount > 0
                ? `Deleted ${deletedCount} of ${docsToDelete.length} file(s) (${failedCount} failed: ${lastError || 'error'}).`
                : `Deleted ${deletedCount} of ${docsToDelete.length} file(s).`,
          });
          await loadDocuments();
        } else {
          setStatusBanner({
            type: 'error',
            text: lastError || 'Failed to delete selected files.',
          });
        }
      } catch (err) {
        if (mountedRef.current) {
          setStatusBanner({
            type: 'error',
            text: err.message || 'Network error deleting selected files.',
          });
        }
      } finally {
        bulkDeletingRef.current = false;
        if (mountedRef.current) setBulkDeleting(false);
      }
    },
    [fetchWithAuth, loadDocuments]
  );

  const handleSendBatchSmtpEmail = useCallback(
    async (docsToEmail, batchKey = 'BULK', attachFileToEmail = true) => {
      if (!docsToEmail || docsToEmail.length === 0) return;
      if (mountedRef.current) {
        setSendingBatchKey(batchKey);
        setStatusBanner({ type: '', text: '' });
      }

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

        if (!mountedRef.current) return;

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
        if (mountedRef.current) {
          setStatusBanner({
            type: 'error',
            text: err.message || 'Error sending emails.',
          });
        }
      } finally {
        if (mountedRef.current) setSendingBatchKey('');
      }
    },
    [fetchWithAuth, loadDocuments]
  );

  const handleShareSelectedToWhatsApp = useCallback(
    (docsToShare) => {
      if (!docsToShare || docsToShare.length === 0) return;
      if (mountedRef.current) setStatusBanner({ type: '', text: '' });

      const missingDocs = docsToShare.filter(
        (d) => d?.id && !shareFileCacheRef.current.has(d.id)
      );
      if (missingDocs.length > 0) {
        prefetchDocumentFiles(missingDocs);
        if (mountedRef.current) {
          setStatusBanner({
            type: 'info',
            text: 'Preparing files with titles & descriptions. Please click WhatsApp again in a moment.',
          });
        }
        return;
      }

      const fileObjects = docsToShare
        .map((doc) => shareFileCacheRef.current.get(doc.id))
        .filter(Boolean);

      if (fileObjects.length === 0) return;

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
            if (mountedRef.current) {
              setStatusBanner({
                type: 'success',
                text: `✓ WhatsApp Sent: Shared ${fileObjects.length} file(s) with title & description.`,
              });
            }
          })
          .catch((err) => {
            if (err?.name !== 'AbortError' && mountedRef.current) {
              setStatusBanner({
                type: 'error',
                text: `Share sheet error: ${err.message || err.name}`,
              });
            }
          });
        return;
      }

      if (mountedRef.current) {
        setStatusBanner({
          type: 'error',
          text: 'This browser does not support OS file sharing in this context.',
        });
      }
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
    fetchBinaryBlob,
  };
}