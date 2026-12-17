/**
 * ============================================================================
 * @file resourceShareUtils.js
 * @description Shared Faculty Resources utilities:
 *              - File size limits (`25 MB`), accent banner cycle, and
 *                miscellaneous category definitions
 *              - MIME type resolution, byte formatting, and section/scenario
 *                classification (`COURSE_SUBJECT` vs `MISCELLANEOUS`)
 *              - Safe ASCII filename sanitization and canvas image banner
 *                watermarking (`createLabeledImageFile`)
 *
 * Updates in this revision:
 *  - Added null checks on 2D canvas contexts (`mCtx` and `ctx`) in
 *    `createLabeledImageFile` to avoid runtime errors on headless/restricted
 *    canvas environments.
 * ============================================================================
 */

export const MAX_FILE_SIZE_MB = 25;
export const MAX_FILE_SIZE_BYTES = MAX_FILE_SIZE_MB * 1024 * 1024;
export const WHATSAPP_SENT_STORAGE_KEY = 'cbc_faculty_whatsapp_sent_counts';

export const ACCENT_CYCLE = [
  'accent-amber',
  'accent-teal',
  'accent-blue',
  'accent-purple',
];

export const MISC_CATEGORIES = [
  { key: 'Timetable & Academic Calendar', code: 'TIMETABLE', tag: 'Schedule' },
  { key: 'Exam Guidelines & Hall Tickets', code: 'EXAMS', tag: 'Examination' },
  { key: 'Circulars & Announcements', code: 'NOTICES', tag: 'Announcements' },
  { key: 'Morning Devotion & Chapel Roster', code: 'DEVOTION', tag: 'Practical' },
  { key: 'Forms, Brochures & Handbooks', code: 'HANDBOOKS', tag: 'Administration' },
  { key: 'General / Uncategorized', code: 'GENERAL', tag: 'General' },
];

export const MISC_SUBJECT_PREFIX = 'Misc: ';

const MIME_BY_EXT = {
  pdf: 'application/pdf',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  gif: 'image/gif',
  webp: 'image/webp',
  txt: 'text/plain',
  csv: 'text/csv',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xls: 'application/vnd.ms-excel',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  ppt: 'application/vnd.powerpoint',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
};

/**
 * Resolves a MIME type from a server blob type or file extension fallback.
 *
 * @param {string} filename - Original file name.
 * @param {string} blobType - Blob MIME type.
 * @returns {string}
 */
export const resolveShareMimeType = (filename, blobType) => {
  const cleanBlobType = String(blobType || '').split(';')[0].trim().toLowerCase();
  if (cleanBlobType && cleanBlobType !== 'application/octet-stream') {
    return cleanBlobType;
  }
  const ext = String(filename || '').split('.').pop()?.toLowerCase() || '';
  return MIME_BY_EXT[ext] || 'application/octet-stream';
};

/**
 * Checks whether a MIME type represents an image.
 *
 * @param {string} mimeType - MIME type string.
 * @returns {boolean}
 */
export const isImageMimeType = (mimeType) =>
  String(mimeType || '').toLowerCase().startsWith('image/');

/**
 * Checks whether an image MIME type can be re-encoded safely via HTML5 Canvas.
 *
 * @param {string} mimeType - MIME type string.
 * @returns {boolean}
 */
export const isStampableImageMimeType = (mimeType) => {
  const clean = String(mimeType || '').toLowerCase();
  return clean === 'image/jpeg' || clean === 'image/png' || clean === 'image/webp';
};

/**
 * Formats byte counts into human-readable `B`, `KB`, or `MB` strings.
 *
 * @param {number} bytes - File size in bytes.
 * @returns {string}
 */
export const formatBytes = (bytes) => {
  const n = Number(bytes);
  if (!Number.isFinite(n) || n < 0) return '0 B';
  if (n < 1024) return `${Math.round(n)} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(2)} MB`;
};

/**
 * Normalizes section/semester filter keys by lowercasing and stripping separators.
 *
 * @param {string} val - Raw section key or label.
 * @returns {string}
 */
export const normalizeSectionFilterKey = (val) =>
  String(val || '')
    .trim()
    .toLowerCase()
    .replace(/[\s_-]+/g, '');

/**
 * Normalizes subject names for case-insensitive comparison.
 *
 * @param {string} val - Raw subject name.
 * @returns {string}
 */
export const normalizeSubjectCompareKey = (val) =>
  String(val || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');

/**
 * Returns ONLY the documents in `groupDocs` that are currently checked in
 * `selectedDocIds`. Returns an empty array `[]` if none are selected.
 *
 * @param {Array<object>} groupDocs - Candidate documents.
 * @param {Array<number|string>} selectedDocIds - Selected document IDs.
 * @returns {Array<object>}
 */
export const resolveScopedDocsToSend = (groupDocs, selectedDocIds = []) => {
  if (!Array.isArray(groupDocs) || groupDocs.length === 0) return [];
  const selectedSet = new Set(Array.isArray(selectedDocIds) ? selectedDocIds : []);
  return groupDocs.filter((doc) => selectedSet.has(doc.id));
};

/**
 * Classifies an uploaded document into either `COURSE_SUBJECT` or `MISCELLANEOUS`.
 *
 * @param {object} doc - Document metadata object.
 * @returns {{ scenario: 'COURSE_SUBJECT'|'MISCELLANEOUS', miscCategory: string, subjectLabel: string }}
 */
export const classifyDocumentScenario = (doc = {}) => {
  const rawSub = String(doc.subject || '').trim();
  const rawCourse = String(doc.course || '').trim().toUpperCase();
  const lowerSub = rawSub.toLowerCase();
  const lowerPrefix = MISC_SUBJECT_PREFIX.toLowerCase();

  if (lowerSub.startsWith(lowerPrefix)) {
    const categoryPart = rawSub.slice(MISC_SUBJECT_PREFIX.length).trim();
    return {
      scenario: 'MISCELLANEOUS',
      miscCategory: categoryPart || 'General / Uncategorized',
      subjectLabel: '',
    };
  }

  if (!rawSub || rawCourse === 'ALL' || rawCourse === 'NONE') {
    return {
      scenario: 'MISCELLANEOUS',
      miscCategory: rawSub || 'General / Uncategorized',
      subjectLabel: rawSub,
    };
  }

  return {
    scenario: 'COURSE_SUBJECT',
    miscCategory: '',
    subjectLabel: rawSub,
  };
};

/**
 * Sanitizes text into a safe printable ASCII filename segment.
 *
 * @param {string} text - Input string.
 * @returns {string}
 */
export const sanitizeFilenameSegment = (text) =>
  Array.from(String(text || '').replace(/[\u2013\u2014]/g, '-'))
    .filter((ch) => ch.charCodeAt(0) >= 32 && ch.charCodeAt(0) <= 126)
    .join('')
    .replace(/[<>:"/\\|?*]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

/**
 * Builds a descriptive filename incorporating document title, notes, and metadata.
 *
 * @param {object} doc - Document metadata object.
 * @returns {string}
 */
export const buildTitleAndDescriptionFilename = (doc = {}) => {
  const origName = String(doc.original_filename || 'document').trim();
  const dotIdx = origName.lastIndexOf('.');
  const ext = dotIdx > 0 ? origName.slice(dotIdx) : '';

  const cleanTitle = sanitizeFilenameSegment(doc.title || 'Document');
  const cleanDesc = sanitizeFilenameSegment(doc.description || '');
  const metaParts = [
    doc.course && doc.course !== 'ALL' ? sanitizeFilenameSegment(doc.course) : '',
    doc.subject ? sanitizeFilenameSegment(doc.subject) : '',
  ].filter(Boolean);

  const labelParts = [
    cleanTitle,
    cleanDesc ? `(${cleanDesc.slice(0, 70)})` : '',
    metaParts.length > 0 ? `[${metaParts.join(' - ')}]` : '',
  ].filter(Boolean);

  const finalBase =
    sanitizeFilenameSegment(labelParts.join(' ')).slice(0, 180) || 'Document';
  return `${finalBase}${ext}`;
};

/**
 * Formats a WhatsApp/text share summary for one or more documents.
 *
 * @param {Array<object>} docsList - Documents to summarize.
 * @returns {string}
 */
export const buildShareSummaryText = (docsList) => {
  if (!Array.isArray(docsList) || docsList.length === 0) return '';

  const total = docsList.length;
  const header =
    total > 1
      ? `📚 *Christ Bible College (CBC) — Study Materials (${total} Files)*`
      : '📚 *Christ Bible College (CBC) — Study Material*';

  const items = docsList.map((doc, idx) => {
    const heading =
      total > 1
        ? `*${idx + 1}. ${doc.title || 'Untitled Document'}*`
        : `*Title:* ${doc.title || 'Untitled Document'}`;

    const lines = [
      heading,
      doc.course && doc.course !== 'ALL'
        ? `• *Course:* ${doc.course}`
        : '• *Course:* All Courses',
      doc.year_semester && doc.year_semester !== 'General / All Semesters'
        ? `• *Semester:* ${doc.year_semester}`
        : '',
      doc.subject ? `• *Subject:* ${doc.subject}` : '',
      doc.batch && doc.batch !== 'ALL' ? `• *Batch:* ${doc.batch}` : '',
      `• *File:* ${doc.original_filename || 'Document'} (${formatBytes(doc.file_size)})`,
      doc.description ? `• *Instructions:* ${doc.description}` : '',
    ].filter(Boolean);

    return lines.join('\n');
  });

  return `${header}\n\n${items.join('\n\n')}`;
};

const wrapCanvasLines = (ctx, text, maxWidth) => {
  const words = String(text || '').split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines = [];
  let current = words[0];

  for (let i = 1; i < words.length; i += 1) {
    const candidate = `${current} ${words[i]}`;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      current = words[i];
    }
  }
  lines.push(current);
  return lines;
};

/**
 * Stamps a footer banner containing the document title, course/subject metadata,
 * and instructions onto an image `Blob` and returns a JPEG `File`.
 *
 * @param {Blob} blob - Source image blob.
 * @param {object} doc - Document metadata object.
 * @returns {Promise<File>}
 */
export const createLabeledImageFile = (blob, doc = {}) =>
  new Promise((resolve) => {
    const titledFilename = buildTitleAndDescriptionFilename(doc);
    const baseName = titledFilename.replace(/\.[^.]+$/, '') || 'Image';

    if (typeof document === 'undefined' || typeof Image === 'undefined') {
      resolve(new File([blob], titledFilename, { type: blob.type || 'image/jpeg' }));
      return;
    }

    const objectUrl = URL.createObjectURL(blob);
    const img = new Image();

    img.onload = () => {
      try {
        const width = Math.max(img.naturalWidth || 800, 640);
        const scale = width / (img.naturalWidth || width);
        const imgHeight = Math.round((img.naturalHeight || 480) * scale);

        const padX = Math.max(20, Math.round(width * 0.03));
        const padY = Math.max(14, Math.round(width * 0.02));
        const titleFontSize = Math.max(22, Math.round(width * 0.032));
        const metaFontSize = Math.max(15, Math.round(width * 0.02));
        const descFontSize = Math.max(17, Math.round(width * 0.023));

        const measureCanvas = document.createElement('canvas');
        const mCtx = measureCanvas.getContext('2d');
        const maxTextWidth = width - padX * 2;

        if (!mCtx) {
          URL.revokeObjectURL(objectUrl);
          resolve(new File([blob], titledFilename, { type: blob.type || 'image/jpeg' }));
          return;
        }

        const metaLineText = [
          doc.course && doc.course !== 'ALL' ? `Course: ${doc.course}` : 'All Courses',
          doc.year_semester && doc.year_semester !== 'General / All Semesters'
            ? doc.year_semester
            : '',
          doc.subject ? `Subject: ${doc.subject}` : '',
          doc.batch && doc.batch !== 'ALL' ? `Batch: ${doc.batch}` : '',
          `File: ${doc.original_filename || 'Image'} (${formatBytes(doc.file_size)})`,
        ]
          .filter(Boolean)
          .join('  •  ');

        mCtx.font = `700 ${titleFontSize}px system-ui, -apple-system, Segoe UI, Roboto, sans-serif`;
        const titleLines = wrapCanvasLines(mCtx, doc.title || 'Study Material', maxTextWidth);

        mCtx.font = `600 ${metaFontSize}px system-ui, -apple-system, Segoe UI, Roboto, sans-serif`;
        const metaLines = wrapCanvasLines(mCtx, metaLineText, maxTextWidth);

        mCtx.font = `400 ${descFontSize}px system-ui, -apple-system, Segoe UI, Roboto, sans-serif`;
        const descLines = doc.description
          ? wrapCanvasLines(mCtx, doc.description, maxTextWidth)
          : [];

        const titleLineH = Math.round(titleFontSize * 1.28);
        const metaLineH = Math.round(metaFontSize * 1.3);
        const descLineH = Math.round(descFontSize * 1.32);

        const bannerHeight =
          padY * 2 +
          titleLines.length * titleLineH +
          (metaLines.length > 0 ? 6 + metaLines.length * metaLineH : 0) +
          (descLines.length > 0 ? 8 + descLines.length * descLineH : 0);

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = imgHeight + bannerHeight;
        const ctx = canvas.getContext('2d');

        if (!ctx) {
          URL.revokeObjectURL(objectUrl);
          resolve(new File([blob], titledFilename, { type: blob.type || 'image/jpeg' }));
          return;
        }

        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, width, imgHeight);

        ctx.fillStyle = '#0f172a';
        ctx.fillRect(0, imgHeight, width, bannerHeight);

        ctx.fillStyle = '#22c55e';
        ctx.fillRect(0, imgHeight, width, Math.max(4, Math.round(width * 0.005)));

        let cursorY = imgHeight + padY;

        ctx.fillStyle = '#ffffff';
        ctx.font = `700 ${titleFontSize}px system-ui, -apple-system, Segoe UI, Roboto, sans-serif`;
        ctx.textBaseline = 'top';
        titleLines.forEach((line) => {
          ctx.fillText(line, padX, cursorY);
          cursorY += titleLineH;
        });

        if (metaLines.length > 0) {
          cursorY += 6;
          ctx.fillStyle = '#38bdf8';
          ctx.font = `600 ${metaFontSize}px system-ui, -apple-system, Segoe UI, Roboto, sans-serif`;
          metaLines.forEach((line) => {
            ctx.fillText(line, padX, cursorY);
            cursorY += metaLineH;
          });
        }

        if (descLines.length > 0) {
          cursorY += 8;
          ctx.fillStyle = '#e2e8f0';
          ctx.font = `400 ${descFontSize}px system-ui, -apple-system, Segoe UI, Roboto, sans-serif`;
          descLines.forEach((line) => {
            ctx.fillText(line, padX, cursorY);
            cursorY += descLineH;
          });
        }

        canvas.toBlob(
          (labeledBlob) => {
            URL.revokeObjectURL(objectUrl);
            if (labeledBlob) {
              resolve(new File([labeledBlob], `${baseName}.jpg`, { type: 'image/jpeg' }));
            } else {
              resolve(new File([blob], titledFilename, { type: blob.type || 'image/jpeg' }));
            }
          },
          'image/jpeg',
          0.92
        );
      } catch {
        URL.revokeObjectURL(objectUrl);
        resolve(new File([blob], titledFilename, { type: blob.type || 'image/jpeg' }));
      }
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(new File([blob], titledFilename, { type: blob.type || 'image/jpeg' }));
    };

    img.src = objectUrl;
  });