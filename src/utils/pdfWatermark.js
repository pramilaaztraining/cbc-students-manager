/**
 * ============================================================================
 * @file src/utils/pdfWatermark.js
 * @description Fetches an existing PDF, stamps a diagonal semi-transparent
 *              "CHRIST BIBLE COLLEGE (CBC)" watermark across every page, and
 *              supports both in-browser viewing ("Read Online" / "View") and
 *              downloading. Also exports `applyJsPdfWatermark` for generated
 *              jsPDF reports.
 * ============================================================================
 */

import { PDFDocument, rgb, degrees, StandardFonts } from 'pdf-lib';

const WATERMARK_TEXT = 'CHRIST BIBLE COLLEGE (CBC)';

/**
 * Builds candidate URLs in case the PDF is stored under /documents/, /books/,
 * or the public root folder.
 */
function buildCandidateUrls(pdfUrl) {
  const candidates = [pdfUrl];
  const fileName = pdfUrl.split('/').pop();

  if (fileName) {
    const base = process.env.PUBLIC_URL || '';
    candidates.push(`${base}/books/${fileName}`);
    candidates.push(`${base}/documents/${fileName}`);
    candidates.push(`${base}/${fileName}`);
  }

  return Array.from(new Set(candidates));
}

/**
 * Fetches the first reachable valid PDF from candidate paths.
 * Returns null when no valid PDF is found instead of throwing.
 */
async function fetchValidPdfBuffer(pdfUrl) {
  const candidates = buildCandidateUrls(pdfUrl);

  for (const url of candidates) {
    try {
      const response = await fetch(url);
      if (!response.ok) continue;

      const buffer = await response.arrayBuffer();
      const header = new TextDecoder().decode(new Uint8Array(buffer.slice(0, 5)));
      if (header === '%PDF-') {
        return buffer;
      }
    } catch {
      // Try next candidate URL quietly
    }
  }

  return null;
}

/**
 * Stamps "CHRIST BIBLE COLLEGE (CBC)" diagonally across every page of a PDF
 * and returns a Blob URL ready for viewing or downloading.
 *
 * @param {string} pdfUrl - Relative or absolute URL to the source PDF
 * @returns {Promise<{ ok: boolean, blobUrl?: string, message?: string }>}
 */
async function createWatermarkedBlobUrl(pdfUrl) {
  const existingPdfBytes = await fetchValidPdfBuffer(pdfUrl);
  if (!existingPdfBytes) {
    return {
      ok: false,
      message:
        'This document is currently being updated by the CBC office. Please try again shortly or contact +91 8074852725.',
    };
  }

  const pdfDoc = await PDFDocument.load(existingPdfBytes);
  const boldFont = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const pages = pdfDoc.getPages();

  pages.forEach((page) => {
    const { width, height } = page.getSize();
    const fontSize = Math.max(22, Math.min(width, height) * 0.052);
    const textWidth = boldFont.widthOfTextAtSize(WATERMARK_TEXT, fontSize);

    const angleRad = (35 * Math.PI) / 180;
    const x = width / 2 - (textWidth / 2) * Math.cos(angleRad);
    const y = height / 2 - (textWidth / 2) * Math.sin(angleRad);

    page.drawText(WATERMARK_TEXT, {
      x,
      y,
      size: fontSize,
      font: boldFont,
      color: rgb(0.12, 0.23, 0.54),
      opacity: 0.14,
      rotate: degrees(35),
    });

    const footerText = 'Official Document • CHRIST BIBLE COLLEGE (CBC), Bangalore';
    const footerSize = 8.5;
    const footerWidth = boldFont.widthOfTextAtSize(footerText, footerSize);

    page.drawText(footerText, {
      x: (width - footerWidth) / 2,
      y: 16,
      size: footerSize,
      font: boldFont,
      color: rgb(0.35, 0.42, 0.52),
      opacity: 0.65,
    });
  });

  const watermarkedBytes = await pdfDoc.save();
  const blob = new Blob([watermarkedBytes], { type: 'application/pdf' });
  const blobUrl = URL.createObjectURL(blob);

  return { ok: true, blobUrl };
}

/**
 * Opens a watermarked PDF in a new browser tab ("Read Online" / "View").
 *
 * @param {string} pdfUrl - Relative or absolute URL to the source PDF
 * @returns {Promise<{ ok: boolean, message?: string }>}
 */
export async function openPdfWithWatermark(pdfUrl) {
  try {
    const result = await createWatermarkedBlobUrl(pdfUrl);
    if (!result.ok) {
      return result;
    }

    window.open(result.blobUrl, '_blank', 'noopener,noreferrer');
    setTimeout(() => URL.revokeObjectURL(result.blobUrl), 60000);
    return { ok: true };
  } catch {
    return {
      ok: false,
      message:
        'We could not open the watermarked copy right now. Please try again in a moment.',
    };
  }
}

/**
 * Stamps "CHRIST BIBLE COLLEGE (CBC)" diagonally across every page of a PDF
 * and triggers a browser file download.
 *
 * @param {string} pdfUrl - Relative or absolute URL to the source PDF
 * @param {string} [downloadFileName] - Suggested filename for the downloaded PDF
 * @returns {Promise<{ ok: boolean, message?: string }>}
 */
export async function downloadPdfWithWatermark(pdfUrl, downloadFileName) {
  try {
    const result = await createWatermarkedBlobUrl(pdfUrl);
    if (!result.ok) {
      return result;
    }

    const fallbackName = decodeURIComponent(pdfUrl.split('/').pop() || 'CBC_Document.pdf');
    const link = document.createElement('a');
    link.href = result.blobUrl;
    link.download = downloadFileName || fallbackName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    // Keep the object URL alive for 60s so slow system viewers can open or save it
    setTimeout(() => URL.revokeObjectURL(result.blobUrl), 60000);

    return { ok: true };
  } catch {
    return {
      ok: false,
      message:
        'We could not prepare the watermarked copy right now. Please try again in a moment.',
    };
  }
}

/**
 * Stamps the diagonal "CHRIST BIBLE COLLEGE (CBC)" watermark across all pages
 * of a jsPDF instance before saving.
 *
 * @param {import('jspdf').jsPDF} doc
 */
export function applyJsPdfWatermark(doc) {
  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i += 1) {
    doc.setPage(i);
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();

    doc.saveGraphicsState();
    doc.setGState(new doc.GState({ opacity: 0.11 }));
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(34);
    doc.setTextColor(30, 58, 138);
    doc.text(WATERMARK_TEXT, pageWidth / 2, pageHeight / 2, {
      align: 'center',
      angle: 35,
    });
    doc.restoreGraphicsState();
  }
}