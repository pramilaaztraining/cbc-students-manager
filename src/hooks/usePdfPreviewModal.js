/**
 * ============================================================================
 * @file src/hooks/usePdfPreviewModal.js
 * @description Reusable React hook that manages watermarked PDF preview modal
 *              state, busy-action locking, clean-filename downloads, and
 *              automatic `blob:` URL revocation on replacement, close, or
 *              component unmount.
 *
 * Updates in this revision:
 *  - Tracked active `blobUrl` and busy state in refs so unmount cleanup only
 *    revokes the active Blob URL once and `openOrDownloadWatermarkedPdf` stays
 *    referentially stable.
 * ============================================================================
 */

import { useState, useEffect, useCallback, useRef } from 'react';
import {
  buildReadablePdfFileName,
  createWatermarkedPdfPreview,
  downloadPdfWithWatermark,
} from '../utils/pdfWatermark';

/**
 * Manages watermarked PDF preview modal state and clean-filename downloads.
 *
 * @returns {{
 *   previewModalData: object|null,
 *   busyActionKey: string,
 *   noticeMessage: string,
 *   dismissNotice: Function,
 *   closePreviewModal: Function,
 *   openOrDownloadWatermarkedPdf: Function
 * }}
 */
export default function usePdfPreviewModal() {
  const [previewModalData, setPreviewModalData] = useState(null);
  const [busyActionKey, setBusyActionKey] = useState('');
  const [noticeMessage, setNoticeMessage] = useState('');

  const activeBlobUrlRef = useRef('');
  const isBusyRef = useRef(false);

  useEffect(() => {
    activeBlobUrlRef.current = previewModalData?.blobUrl || '';
  }, [previewModalData]);

  // Revoke any active Blob URL only when the host component unmounts
  useEffect(() => {
    return () => {
      if (activeBlobUrlRef.current) {
        URL.revokeObjectURL(activeBlobUrlRef.current);
        activeBlobUrlRef.current = '';
      }
    };
  }, []);

  /** Clears the active status notification banner. */
  const dismissNotice = useCallback(() => {
    setNoticeMessage('');
  }, []);

  /** Closes the preview modal and revokes its temporary Blob URL. */
  const closePreviewModal = useCallback(() => {
    setPreviewModalData((current) => {
      if (current?.blobUrl) {
        URL.revokeObjectURL(current.blobUrl);
      }
      activeBlobUrlRef.current = '';
      return null;
    });
  }, []);

  /**
   * Opens a watermarked PDF inside the modal or downloads it directly with a
   * readable filename while preventing concurrent duplicate requests.
   *
   * @param {object} options
   * @param {string} options.actionKey - Unique key to guard duplicate clicks
   * @param {string} options.fileUrl - Relative or absolute PDF URL
   * @param {boolean} options.isDownload - True to download, false to preview
   * @param {string} options.modalTitle - Primary title shown in the modal header
   * @param {string} [options.teluguTitle] - Optional Telugu subtitle in modal
   * @param {string} [options.badgeLabel] - Optional uppercase badge in modal
   * @param {string} [options.fileNameSeed] - Source string for `.pdf` filename
   * @param {string} [options.fallbackBase] - Fallback filename base if empty
   */
  const openOrDownloadWatermarkedPdf = useCallback(
    async ({
      actionKey,
      fileUrl,
      isDownload,
      modalTitle,
      teluguTitle = '',
      badgeLabel = 'CHRIST BIBLE COLLEGE (CBC) • WATERMARKED READER',
      fileNameSeed = '',
      fallbackBase = 'CBC_Document',
    }) => {
      if (!fileUrl || isBusyRef.current) return;

      isBusyRef.current = true;
      setBusyActionKey(actionKey);
      setNoticeMessage('');

      try {
        const readableFileName = buildReadablePdfFileName(
          fileNameSeed || modalTitle,
          fallbackBase
        );

        if (isDownload) {
          const result = await downloadPdfWithWatermark(
            fileUrl,
            readableFileName
          );
          setNoticeMessage(
            result.ok
              ? `Downloaded "${readableFileName}" with the CHRIST BIBLE COLLEGE (CBC) watermark.`
              : result.message
          );
          return;
        }

        const result = await createWatermarkedPdfPreview(fileUrl, modalTitle);
        if (!result.ok) {
          setNoticeMessage(result.message);
          return;
        }

        setPreviewModalData((previous) => {
          if (previous?.blobUrl && previous.blobUrl !== result.blobUrl) {
            URL.revokeObjectURL(previous.blobUrl);
          }
          activeBlobUrlRef.current = result.blobUrl;
          return {
            badgeLabel,
            title: modalTitle,
            teluguTitle,
            fileName: readableFileName,
            blobUrl: result.blobUrl,
          };
        });
      } finally {
        isBusyRef.current = false;
        setBusyActionKey('');
      }
    },
    []
  );

  return {
    previewModalData,
    busyActionKey,
    noticeMessage,
    dismissNotice,
    closePreviewModal,
    openOrDownloadWatermarkedPdf,
  };
}