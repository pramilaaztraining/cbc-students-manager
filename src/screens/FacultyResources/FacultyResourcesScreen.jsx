import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { apiFetch, parseJsonSafely } from '../../utils/api';
import { getYearSemesterHeading } from '../ExaminationScoreScreen/ExaminationHelpers';
import './FacultyResourcesScreen.css';

const MAX_FILE_SIZE_MB = 25;
const MAX_FILE_SIZE_BYTES = MAX_FILE_SIZE_MB * 1024 * 1024;

const COURSE_OPTIONS = ['ALL', 'BTC', 'D.Th', 'B.Th', 'M.Min / M.Div', 'M.Th'];

const YEAR_SEMESTER_OPTIONS = [
    'First Year — First Semester',
    'First Year — Second Semester',
    'Second Year — First Semester',
    'Second Year — Second Semester',
    'General / All Semesters',
];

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
    ppt: 'application/vnd.ms-powerpoint',
    pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
};

const resolveShareMimeType = (filename, blobType) => {
    const cleanBlobType = String(blobType || '').split(';')[0].trim().toLowerCase();
    if (cleanBlobType && cleanBlobType !== 'application/octet-stream') {
        return cleanBlobType;
    }
    const ext = String(filename || '').split('.').pop()?.toLowerCase() || '';
    return MIME_BY_EXT[ext] || 'application/pdf';
};

const isImageMimeType = (mimeType) => String(mimeType || '').startsWith('image/');

const normalizeCourseKey = (val) => {
    const compact = String(val || '')
        .trim()
        .toUpperCase()
        .replace(/\s+/g, '');
    if (['M.MIN', 'M.DIV', 'M.MIN/M.DIV'].includes(compact)) return 'M.MIN/M.DIV';
    return compact;
};

const formatBytes = (bytes) => {
    const n = Number(bytes) || 0;
    if (n < 1024) return `${n} B`;
    if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
    return `${(n / (1024 * 1024)).toFixed(2)} MB`;
};

const sanitizeFilenameSegment = (text) =>
    Array.from(String(text || '').replace(/[\u2013\u2014]/g, '-'))
        .filter((ch) => ch.charCodeAt(0) >= 32 && ch.charCodeAt(0) <= 126)
        .join('')
        .replace(/[<>:"/\\|?*]/g, '')
        .replace(/\s+/g, ' ')
        .trim();

const buildTitleAndDescriptionFilename = (doc) => {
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

    const finalBase = sanitizeFilenameSegment(labelParts.join(' ')).slice(0, 180) || 'Document';
    return `${finalBase}${ext}`;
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

// Pre-renders a clean Title + Description banner onto an image blob so WhatsApp shows
// the image's title & description visually even though WhatsApp strips image filenames.
const createLabeledImageFile = (blob, doc) =>
    new Promise((resolve) => {
        const titledFilename = buildTitleAndDescriptionFilename(doc);
        const baseName = titledFilename.replace(/\.[^.]+$/, '') || 'Image';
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

                const metaLineText = [
                    doc.course && doc.course !== 'ALL' ? `Course: ${doc.course}` : 'All Courses',
                    doc.year_semester || '',
                    doc.subject ? `Subject: ${doc.subject}` : '',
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

                // Draw original image on top
                ctx.fillStyle = '#ffffff';
                ctx.fillRect(0, 0, canvas.width, canvas.height);
                ctx.drawImage(img, 0, 0, width, imgHeight);

                // Draw crisp dark-slate caption bar at bottom of image
                ctx.fillStyle = '#0f172a';
                ctx.fillRect(0, imgHeight, width, bannerHeight);

                // Accent top border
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
                            resolve(
                                new File([labeledBlob], `${baseName}.jpg`, { type: 'image/jpeg' })
                            );
                        } else {
                            resolve(new File([blob], titledFilename, { type: 'image/jpeg' }));
                        }
                    },
                    'image/jpeg',
                    0.92
                );
            } catch {
                URL.revokeObjectURL(objectUrl);
                resolve(new File([blob], titledFilename, { type: 'image/jpeg' }));
            }
        };

        img.onerror = () => {
            URL.revokeObjectURL(objectUrl);
            resolve(new File([blob], titledFilename, { type: 'image/jpeg' }));
        };

        img.src = objectUrl;
    });

export default function FacultyResourcesScreen({
    rows = [],
    currentUser,
    authorizedApiFetch,
}) {
    const userRole = String(currentUser?.role || '').toLowerCase();
    const isFacultyAllowed = ['faculty', 'admin'].includes(userRole);

    const fetchWithAuth = useCallback(
        (endpoint, options = {}) => {
            if (typeof authorizedApiFetch === 'function') {
                return authorizedApiFetch(endpoint, options);
            }
            return apiFetch(endpoint, options);
        },
        [authorizedApiFetch]
    );

    const [students, setStudents] = useState(Array.isArray(rows) ? rows : []);
    const [subjects, setSubjects] = useState([]);
    const [documents, setDocuments] = useState([]);
    const [loadingDocs, setLoadingDocs] = useState(true);

    // Upload Form State
    const [title, setTitle] = useState('');
    const [course, setCourse] = useState('ALL');
    const [yearSemester, setYearSemester] = useState('First Year — First Semester');
    const [batch, setBatch] = useState('ALL');
    const [subject, setSubject] = useState('');
    const [description, setDescription] = useState('');
    const [selectedFile, setSelectedFile] = useState(null);
    const [fileSizeWarning, setFileSizeWarning] = useState('');
    const [attachFileToEmail, setAttachFileToEmail] = useState(true);

    // Selection & Action States
    const [selectedDocIds, setSelectedDocIds] = useState([]);
    const [uploading, setUploading] = useState(false);
    const [sendingEmailId, setSendingEmailId] = useState(null);
    const [preparingFiles, setPreparingFiles] = useState(false);
    const [deletingBulk, setDeletingBulk] = useState(false);
    const [statusBanner, setStatusBanner] = useState({ type: '', text: '' });

    // Pre-cached share-ready File objects keyed by document ID (images already have Title+Desc banner)
    const shareFileCacheRef = useRef(new Map());

    // Filters
    const [filterCourse, setFilterCourse] = useState('ALL');
    const [filterYearSem, setFilterYearSem] = useState('ALL');
    const [searchKeyword, setSearchKeyword] = useState('');

    useEffect(() => {
        if (!statusBanner.text || statusBanner.type !== 'success') return undefined;
        const timer = setTimeout(() => {
            setStatusBanner({ type: '', text: '' });
        }, 5000);
        return () => clearTimeout(timer);
    }, [statusBanner]);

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
            const uncachedDocs = docsList.filter((d) => !shareFileCacheRef.current.has(d.id));
            if (uncachedDocs.length === 0) return;

            setPreparingFiles(true);
            try {
                await Promise.all(
                    uncachedDocs.map(async (doc) => {
                        try {
                            const res = await fetchWithAuth(`/api/faculty-documents/${doc.id}/download`);
                            if (res.ok) {
                                const blob = await res.blob();
                                const readyFile = await prepareShareReadyFile(doc, blob);
                                shareFileCacheRef.current.set(doc.id, readyFile);
                            }
                        } catch {
                            // Ignore prefetch errors
                        }
                    })
                );
            } finally {
                setPreparingFiles(false);
            }
        },
        [fetchWithAuth, prepareShareReadyFile]
    );

    const loadDocuments = useCallback(async () => {
        setLoadingDocs(true);
        try {
            const res = await fetchWithAuth('/api/faculty-documents');
            if (res.ok) {
                const data = await parseJsonSafely(res);
                const list = Array.isArray(data?.documents) ? data.documents : [];
                setDocuments(list);
                prefetchDocumentFiles(list);
            }
        } catch (err) {
            console.error('Failed to load faculty documents:', err);
        } finally {
            setLoadingDocs(false);
        }
    }, [fetchWithAuth, prefetchDocumentFiles]);

    useEffect(() => {
        if (!isFacultyAllowed) return;
        loadDocuments();

        fetchWithAuth('/api/students')
            .then(async (res) => {
                if (res.ok) {
                    const data = await parseJsonSafely(res);
                    if (Array.isArray(data)) setStudents(data);
                }
            })
            .catch(() => { });

        fetchWithAuth('/api/curriculum')
            .then(async (res) => {
                if (res.ok) {
                    const data = await parseJsonSafely(res);
                    if (Array.isArray(data?.subjects)) setSubjects(data.subjects);
                }
            })
            .catch(() => { });
    }, [isFacultyAllowed, loadDocuments, fetchWithAuth]);

    const availableBatches = useMemo(() => {
        const set = new Set();
        students.forEach((s) => {
            if (s.batch && String(s.batch).trim()) {
                set.add(String(s.batch).trim());
            }
        });
        return Array.from(set).sort();
    }, [students]);

    const matchingRecipients = useMemo(() => {
        return students.filter((stu) => {
            const email = String(stu.email || '').trim();
            if (!email || !email.includes('@')) return false;

            if (course !== 'ALL') {
                if (normalizeCourseKey(stu.course) !== normalizeCourseKey(course)) return false;
            }
            if (batch !== 'ALL') {
                if (String(stu.batch || '').trim().toUpperCase() !== batch.toUpperCase()) {
                    return false;
                }
            }
            return true;
        });
    }, [students, course, batch]);

    const handleSubjectChange = (val) => {
        setSubject(val);
        if (statusBanner.text) setStatusBanner({ type: '', text: '' });
        const matchedSub = subjects.find(
            (s) => String(s.subject_name || '').trim().toLowerCase() === val.trim().toLowerCase()
        );
        if (matchedSub) {
            const resolvedSem = getYearSemesterHeading(matchedSub);
            if (YEAR_SEMESTER_OPTIONS.includes(resolvedSem)) {
                setYearSemester(resolvedSem);
            }
        }
    };

    const handleFileSelect = (e) => {
        const file = e.target.files?.[0] || null;
        if (!file) {
            setSelectedFile(null);
            setFileSizeWarning('');
            return;
        }

        if (file.size > MAX_FILE_SIZE_BYTES) {
            const msg = `"${file.name}" is ${formatBytes(
                file.size
            )}, which exceeds the ${MAX_FILE_SIZE_MB} MB limit. Please compress or choose a smaller file.`;
            setSelectedFile(null);
            setFileSizeWarning(msg);
            setStatusBanner({ type: 'error', text: msg });
            e.target.value = '';
            return;
        }

        setSelectedFile(file);
        setFileSizeWarning('');
        setStatusBanner({ type: '', text: '' });
    };

    const handleUploadSubmit = async (e) => {
        e.preventDefault();
        if (fileSizeWarning) {
            setStatusBanner({ type: 'error', text: fileSizeWarning });
            return;
        }
        if (!selectedFile) {
            setStatusBanner({
                type: 'error',
                text: 'Please select a valid file (max 25 MB) before uploading.',
            });
            return;
        }
        if (selectedFile.size > MAX_FILE_SIZE_BYTES) {
            const msg = `"${selectedFile.name}" (${formatBytes(
                selectedFile.size
            )}) exceeds the ${MAX_FILE_SIZE_MB} MB limit.`;
            setFileSizeWarning(msg);
            setStatusBanner({ type: 'error', text: msg });
            return;
        }

        setUploading(true);
        setStatusBanner({ type: '', text: '' });

        try {
            const formData = new FormData();
            formData.append('title', title.trim() || selectedFile.name);
            formData.append('course', course);
            formData.append('year_semester', yearSemester);
            formData.append('batch', batch);
            formData.append('subject', subject);
            formData.append('description', description);
            formData.append('file', selectedFile);

            const res = await fetchWithAuth('/api/faculty-documents', {
                method: 'POST',
                body: formData,
            });

            const data = await parseJsonSafely(res);
            if (!res.ok) {
                setStatusBanner({
                    type: 'error',
                    text: data?.error || 'Failed to upload document.',
                });
                return;
            }

            if (data?.document?.id) {
                const readyFile = await prepareShareReadyFile(data.document, selectedFile);
                shareFileCacheRef.current.set(data.document.id, readyFile);
            }

            setStatusBanner({
                type: 'success',
                text: `Uploaded "${data.document.title}" under ${data.document.course} • ${data.document.year_semester}.`,
            });
            setTitle('');
            setSubject('');
            setDescription('');
            setSelectedFile(null);
            setFileSizeWarning('');
            const fileInput = document.getElementById('faculty-doc-file-input');
            if (fileInput) fileInput.value = '';

            await loadDocuments();
        } catch (err) {
            setStatusBanner({
                type: 'error',
                text: err.message || 'Network error uploading document.',
            });
        } finally {
            setUploading(false);
        }
    };

    const handleSendSmtpEmail = async (doc) => {
        setSendingEmailId(doc.id);
        setStatusBanner({ type: '', text: '' });

        try {
            const res = await fetchWithAuth(`/api/faculty-documents/${doc.id}/send-email`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    course: doc.course,
                    batch: doc.batch,
                    customMessage: doc.description,
                    attachFile: attachFileToEmail,
                }),
            });

            const data = await parseJsonSafely(res);
            if (!res.ok) {
                setStatusBanner({
                    type: 'error',
                    text: data?.error || 'Failed to send email via SMTP.',
                });
                return;
            }

            setStatusBanner({
                type: 'success',
                text: data.message || `Email sent to ${data.sentCount} student(s).`,
            });
            await loadDocuments();
        } catch (err) {
            setStatusBanner({
                type: 'error',
                text: err.message || 'Error sending email.',
            });
        } finally {
            setSendingEmailId(null);
        }
    };

    // Synchronous onClick handler: shares pre-prepared files (images stamped with Title + Description,
    // documents named with Title + Description) with no summary text block.
    const handleShareSelectedToWhatsApp = (docsToShare) => {
        if (!docsToShare || docsToShare.length === 0) return;
        setStatusBanner({ type: '', text: '' });

        const missingDocs = docsToShare.filter((d) => !shareFileCacheRef.current.has(d.id));
        if (missingDocs.length > 0) {
            prefetchDocumentFiles(missingDocs);
            setStatusBanner({
                type: 'error',
                text: 'Preparing files with titles & descriptions. Please click Share Selected on WhatsApp again in a moment.',
            });
            return;
        }

        const fileObjects = docsToShare.map((doc) => shareFileCacheRef.current.get(doc.id));

        const supportsFileShare =
            typeof navigator !== 'undefined' &&
            typeof navigator.share === 'function' &&
            typeof navigator.canShare === 'function' &&
            navigator.canShare({ files: fileObjects });

        if (supportsFileShare) {
            navigator
                .share({ files: fileObjects })
                .then(() => {
                    setStatusBanner({
                        type: 'success',
                        text: `Shared ${fileObjects.length} file(s) with each item's own title & description.`,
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
    };

    const handleDeleteDoc = async (doc) => {
        if (!window.confirm(`Delete "${doc.title}"?`)) return;
        setStatusBanner({ type: '', text: '' });
        try {
            const res = await fetchWithAuth(`/api/faculty-documents/${doc.id}`, {
                method: 'DELETE',
            });
            if (!res.ok) {
                const data = await parseJsonSafely(res);
                setStatusBanner({
                    type: 'error',
                    text: data?.error || `Failed to delete "${doc.title}".`,
                });
                return;
            }
            shareFileCacheRef.current.delete(doc.id);
            setDocuments((prev) => prev.filter((d) => d.id !== doc.id));
            setSelectedDocIds((prev) => prev.filter((id) => id !== doc.id));
            setStatusBanner({
                type: 'success',
                text: `Deleted "${doc.title}".`,
            });
        } catch (err) {
            setStatusBanner({
                type: 'error',
                text: err.message || 'Error deleting document.',
            });
        }
    };

    const handleDeleteSelectedDocs = async (docsToDelete) => {
        if (!docsToDelete || docsToDelete.length === 0) return;

        const confirmMsg =
            docsToDelete.length === 1
                ? `Delete "${docsToDelete[0].title}"?`
                : `Are you sure you want to permanently delete all ${docsToDelete.length} selected documents?`;

        if (!window.confirm(confirmMsg)) return;

        setDeletingBulk(true);
        setStatusBanner({ type: '', text: '' });

        try {
            const deletedIds = [];
            let lastErrorMsg = '';
            for (const doc of docsToDelete) {
                const res = await fetchWithAuth(`/api/faculty-documents/${doc.id}`, {
                    method: 'DELETE',
                });
                if (res.ok) {
                    deletedIds.push(doc.id);
                    shareFileCacheRef.current.delete(doc.id);
                } else {
                    const data = await parseJsonSafely(res);
                    if (data?.error) lastErrorMsg = data.error;
                }
            }

            if (deletedIds.length > 0) {
                setDocuments((prev) => prev.filter((d) => !deletedIds.includes(d.id)));
                setSelectedDocIds((prev) => prev.filter((id) => !deletedIds.includes(id)));
                setStatusBanner({
                    type: 'success',
                    text: `Deleted ${deletedIds.length} document(s) successfully.`,
                });
            } else {
                setStatusBanner({
                    type: 'error',
                    text: lastErrorMsg || 'Failed to delete the selected documents.',
                });
            }
        } catch (err) {
            setStatusBanner({
                type: 'error',
                text: err.message || 'Error deleting selected documents.',
            });
        } finally {
            setDeletingBulk(false);
        }
    };

    const filteredDocuments = useMemo(() => {
        const q = searchKeyword.trim().toLowerCase();
        return documents.filter((d) => {
            if (filterCourse !== 'ALL' && d.course !== filterCourse) return false;
            const docSem = d.year_semester || 'General / All Semesters';
            if (filterYearSem !== 'ALL' && docSem !== filterYearSem) return false;
            if (q) {
                const hay = `${d.title} ${d.subject || ''} ${d.batch || ''} ${docSem} ${d.original_filename
                    }`.toLowerCase();
                if (!hay.includes(q)) return false;
            }
            return true;
        });
    }, [documents, filterCourse, filterYearSem, searchKeyword]);

    const groupedByCourseAndSem = useMemo(() => {
        const courseMap = new Map();

        filteredDocuments.forEach((doc) => {
            const courseKey = doc.course || 'ALL';
            const semKey = doc.year_semester || 'General / All Semesters';

            if (!courseMap.has(courseKey)) {
                courseMap.set(courseKey, new Map());
            }
            const semMap = courseMap.get(courseKey);
            if (!semMap.has(semKey)) {
                semMap.set(semKey, []);
            }
            semMap.get(semKey).push(doc);
        });

        const result = [];
        courseMap.forEach((semMap, courseName) => {
            const semesters = [];
            const orderedKeys = [
                ...YEAR_SEMESTER_OPTIONS,
                ...Array.from(semMap.keys()).filter((k) => !YEAR_SEMESTER_OPTIONS.includes(k)),
            ];

            orderedKeys.forEach((semName) => {
                if (semMap.has(semName)) {
                    semesters.push({
                        yearSemester: semName,
                        docs: semMap.get(semName),
                    });
                }
            });

            const allCourseDocs = semesters.flatMap((s) => s.docs);
            result.push({
                course: courseName,
                totalDocs: allCourseDocs.length,
                allDocs: allCourseDocs,
                semesters,
            });
        });

        return result;
    }, [filteredDocuments]);

    const toggleDocSelection = (docId) => {
        setSelectedDocIds((prev) =>
            prev.includes(docId) ? prev.filter((id) => id !== docId) : [...prev, docId]
        );
    };

    const toggleGroupSelection = (groupDocs) => {
        const groupIds = groupDocs.map((d) => d.id);
        const allSelected =
            groupIds.length > 0 && groupIds.every((id) => selectedDocIds.includes(id));

        if (allSelected) {
            setSelectedDocIds((prev) => prev.filter((id) => !groupIds.includes(id)));
        } else {
            setSelectedDocIds((prev) => Array.from(new Set([...prev, ...groupIds])));
        }
    };

    const allVisibleSelected =
        filteredDocuments.length > 0 &&
        filteredDocuments.every((d) => selectedDocIds.includes(d.id));

    const handleToggleSelectAllCourses = () => {
        toggleGroupSelection(filteredDocuments);
    };

    const orderedFilteredDocuments = useMemo(
        () =>
            groupedByCourseAndSem.flatMap((cg) =>
                cg.semesters.flatMap((sb) => sb.docs)
            ),
        [groupedByCourseAndSem]
    );

    const selectedDocObjects = useMemo(
        () => orderedFilteredDocuments.filter((d) => selectedDocIds.includes(d.id)),
        [orderedFilteredDocuments, selectedDocIds]
    );

    if (!isFacultyAllowed) {
        return (
            <div className="screen-section">
                <div className="fr-restricted-card">
                    <h3>Faculty Access Only</h3>
                    <p>
                        This section is restricted to Faculty and Administrators for sharing course
                        materials with students.
                    </p>
                </div>
            </div>
        );
    }

    return (
        <div className="screen-section">
            <div className="section-intro-bar">
                <div className="section-intro">
                    <h2>Section 6: Faculty Resources &amp; Student Distribution</h2>
                    <p className="subtitle">
                        Upload study materials organized by Course, Year &amp; Semester, check individual
                        files or use Select All Courses to share via WhatsApp, email, or delete them.
                    </p>
                </div>
            </div>

            {statusBanner.text && (
                <div
                    className={`fr-status-banner ${statusBanner.type === 'error' ? 'is-error' : 'is-success'
                        }`}
                    role="status"
                >
                    {statusBanner.text}
                </div>
            )}

            {/* Upload Form Card */}
            <form onSubmit={handleUploadSubmit} className="form-card fr-upload-card">
                <h3 className="fr-card-heading">Upload Study Material</h3>

                <div className="fr-form-grid">
                    <div className="fr-field">
                        <label htmlFor="fr-doc-title">Document Title *</label>
                        <input
                            id="fr-doc-title"
                            type="text"
                            placeholder="e.g. Pentateuch Unit 1 Notes"
                            value={title}
                            onChange={(e) => {
                                setTitle(e.target.value);
                                if (statusBanner.text) setStatusBanner({ type: '', text: '' });
                            }}
                            required
                        />
                    </div>

                    <div className="fr-field">
                        <label htmlFor="fr-doc-course">Course *</label>
                        <select
                            id="fr-doc-course"
                            value={course}
                            onChange={(e) => {
                                setCourse(e.target.value);
                                if (statusBanner.text) setStatusBanner({ type: '', text: '' });
                            }}
                        >
                            {COURSE_OPTIONS.map((c) => (
                                <option key={c} value={c}>
                                    {c === 'ALL' ? 'All Courses' : c}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div className="fr-field">
                        <label htmlFor="fr-doc-year-sem">Year &amp; Semester *</label>
                        <select
                            id="fr-doc-year-sem"
                            value={yearSemester}
                            onChange={(e) => {
                                setYearSemester(e.target.value);
                                if (statusBanner.text) setStatusBanner({ type: '', text: '' });
                            }}
                        >
                            {YEAR_SEMESTER_OPTIONS.map((ys) => (
                                <option key={ys} value={ys}>
                                    {ys}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div className="fr-field">
                        <label htmlFor="fr-doc-batch">Target Batch</label>
                        <select
                            id="fr-doc-batch"
                            value={batch}
                            onChange={(e) => {
                                setBatch(e.target.value);
                                if (statusBanner.text) setStatusBanner({ type: '', text: '' });
                            }}
                        >
                            <option value="ALL">All Batches</option>
                            {availableBatches.map((b) => (
                                <option key={b} value={b}>
                                    {b}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div className="fr-field">
                        <label htmlFor="fr-doc-subject">Subject (Optional)</label>
                        <input
                            id="fr-doc-subject"
                            list="fr-subjects-datalist"
                            placeholder="Select or type subject name"
                            value={subject}
                            onChange={(e) => handleSubjectChange(e.target.value)}
                        />
                        <datalist id="fr-subjects-datalist">
                            {subjects.map((sub) => (
                                <option key={sub.id} value={sub.subject_name} />
                            ))}
                        </datalist>
                    </div>

                    <div className="fr-field">
                        <label htmlFor="faculty-doc-file-input">
                            Select Document File (Max {MAX_FILE_SIZE_MB} MB) *
                        </label>
                        <input
                            id="faculty-doc-file-input"
                            type="file"
                            accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt,image/*"
                            className={fileSizeWarning ? 'fr-input-error' : ''}
                            onChange={handleFileSelect}
                            required
                        />
                        {fileSizeWarning && (
                            <span className="fr-field-warning" role="alert">
                                ⚠ {fileSizeWarning}
                            </span>
                        )}
                        {selectedFile && !fileSizeWarning && (
                            <span className="fr-field-ok">
                                ✓ Ready: {selectedFile.name} ({formatBytes(selectedFile.size)})
                            </span>
                        )}
                    </div>

                    <div className="fr-field fr-field-span2">
                        <label htmlFor="fr-doc-notes">Message / Instructions for Students</label>
                        <textarea
                            id="fr-doc-notes"
                            rows={2}
                            placeholder="Write instructions to include in the email and WhatsApp message..."
                            value={description}
                            onChange={(e) => {
                                setDescription(e.target.value);
                                if (statusBanner.text) setStatusBanner({ type: '', text: '' });
                            }}
                        />
                    </div>
                </div>

                <div className="fr-upload-footer">
                    <div className="fr-recipient-summary">
                        <span className="fr-recipient-pill">
                            Matching Student Emails: <strong>{matchingRecipients.length}</strong>
                        </span>
                        <label className="fr-attach-toggle">
                            <input
                                type="checkbox"
                                checked={attachFileToEmail}
                                onChange={(e) => setAttachFileToEmail(e.target.checked)}
                            />
                            <span>Attach file directly to SMTP emails</span>
                        </label>
                    </div>

                    <button
                        type="submit"
                        className="fr-primary-btn"
                        disabled={uploading || Boolean(fileSizeWarning)}
                    >
                        {uploading ? 'Uploading Document...' : 'Upload Document'}
                    </button>
                </div>
            </form>

            {/* Organized Document Directory (Course -> Year & Semester) */}
            <div className="summary-section">
                <div className="summary-header-wrapper">
                    <div>
                        <h3 className="summary-section-title">
                            Documents Organized by Course, Year &amp; Semester
                        </h3>
                        <p className="summary-section-sub">
                            Check individual documents, a whole course, or{' '}
                            <strong>Select All Courses</strong> below to share via WhatsApp or delete
                            selected documents.
                        </p>
                    </div>

                    <div className="fr-list-filters">
                        {filteredDocuments.length > 0 && (
                            <label className="fr-select-all-master">
                                <input
                                    type="checkbox"
                                    checked={allVisibleSelected}
                                    onChange={handleToggleSelectAllCourses}
                                />
                                <span>Select All Courses ({filteredDocuments.length})</span>
                            </label>
                        )}

                        <select
                            value={filterCourse}
                            onChange={(e) => setFilterCourse(e.target.value)}
                            className="grid-filter-select"
                            aria-label="Filter by Course"
                        >
                            {COURSE_OPTIONS.map((c) => (
                                <option key={c} value={c}>
                                    {c === 'ALL' ? 'All Courses' : c}
                                </option>
                            ))}
                        </select>

                        <select
                            value={filterYearSem}
                            onChange={(e) => setFilterYearSem(e.target.value)}
                            className="grid-filter-select"
                            aria-label="Filter by Year and Semester"
                        >
                            <option value="ALL">All Years &amp; Semesters</option>
                            {YEAR_SEMESTER_OPTIONS.map((ys) => (
                                <option key={ys} value={ys}>
                                    {ys}
                                </option>
                            ))}
                        </select>

                        <input
                            type="text"
                            placeholder="Search title, subject, file..."
                            value={searchKeyword}
                            onChange={(e) => setSearchKeyword(e.target.value)}
                            className="grid-search-input"
                        />
                    </div>
                </div>

                {/* Bulk Selection Action Bar */}
                {selectedDocObjects.length > 0 && (
                    <div className="fr-bulk-action-bar">
                        <div className="fr-bulk-info">
                            <strong>{selectedDocObjects.length}</strong> of{' '}
                            <strong>{filteredDocuments.length}</strong> document(s) selected
                        </div>
                        <div className="fr-bulk-buttons">
                            <button
                                type="button"
                                className="fr-btn fr-btn-clear"
                                disabled={deletingBulk}
                                onClick={() => setSelectedDocIds([])}
                            >
                                Clear Selection
                            </button>
                            <button
                                type="button"
                                className="fr-btn fr-btn-delete-bulk"
                                disabled={deletingBulk}
                                onClick={() => handleDeleteSelectedDocs(selectedDocObjects)}
                            >
                                {deletingBulk
                                    ? 'Deleting...'
                                    : `Delete Selected (${selectedDocObjects.length})`}
                            </button>
                            <button
                                type="button"
                                className="fr-btn fr-btn-whatsapp"
                                disabled={deletingBulk || preparingFiles}
                                onClick={() => handleShareSelectedToWhatsApp(selectedDocObjects)}
                            >
                                {preparingFiles
                                    ? 'Preparing...'
                                    : `Share Selected on WhatsApp (${selectedDocObjects.length})`}
                            </button>
                        </div>
                    </div>
                )}

                {loadingDocs ? (
                    <div className="fr-empty-box">Loading uploaded documents...</div>
                ) : groupedByCourseAndSem.length === 0 ? (
                    <div className="fr-empty-box">
                        No documents found matching the selected Course / Year &amp; Semester filter.
                    </div>
                ) : (
                    <div className="fr-course-groups">
                        {groupedByCourseAndSem.map((courseGroup) => {
                            const allInCourseChecked =
                                courseGroup.allDocs.length > 0 &&
                                courseGroup.allDocs.every((d) => selectedDocIds.includes(d.id));

                            return (
                                <section key={courseGroup.course} className="fr-course-section">
                                    <div className="fr-course-header">
                                        <div className="fr-course-title-row">
                                            <label className="fr-course-select-all">
                                                <input
                                                    type="checkbox"
                                                    checked={allInCourseChecked}
                                                    onChange={() => toggleGroupSelection(courseGroup.allDocs)}
                                                />
                                                <span className="fr-course-pill">
                                                    {courseGroup.course === 'ALL'
                                                        ? 'ALL COURSES'
                                                        : courseGroup.course}
                                                </span>
                                            </label>
                                            <span className="fr-course-count">
                                                {courseGroup.totalDocs} Document(s)
                                            </span>
                                        </div>
                                    </div>

                                    {courseGroup.semesters.map((semBlock) => {
                                        const allInSemChecked =
                                            semBlock.docs.length > 0 &&
                                            semBlock.docs.every((d) => selectedDocIds.includes(d.id));

                                        return (
                                            <div key={semBlock.yearSemester} className="fr-sem-block">
                                                <div className="fr-sem-header">
                                                    <label className="fr-sem-select-all">
                                                        <input
                                                            type="checkbox"
                                                            checked={allInSemChecked}
                                                            onChange={() => toggleGroupSelection(semBlock.docs)}
                                                        />
                                                        <h4 className="fr-sem-title">{semBlock.yearSemester}</h4>
                                                    </label>
                                                    <span className="fr-sem-count">
                                                        {semBlock.docs.length} file(s)
                                                    </span>
                                                </div>

                                                <div className="fr-doc-list">
                                                    {semBlock.docs.map((doc) => {
                                                        const isChecked = selectedDocIds.includes(doc.id);
                                                        return (
                                                            <div
                                                                key={doc.id}
                                                                className={`fr-doc-row ${isChecked ? 'is-selected' : ''}`}
                                                            >
                                                                <div className="fr-doc-row-left">
                                                                    <input
                                                                        type="checkbox"
                                                                        className="fr-doc-checkbox"
                                                                        checked={isChecked}
                                                                        onChange={() => toggleDocSelection(doc.id)}
                                                                        aria-label={`Select ${doc.title}`}
                                                                    />
                                                                    <div className="fr-doc-row-info">
                                                                        <div className="fr-doc-row-title-line">
                                                                            <span className="fr-doc-row-title">{doc.title}</span>
                                                                            {doc.subject && (
                                                                                <span className="fr-badge fr-badge-subject">
                                                                                    {doc.subject}
                                                                                </span>
                                                                            )}
                                                                            <span className="fr-badge fr-badge-batch">
                                                                                Batch: {doc.batch}
                                                                            </span>
                                                                            {Number(doc.emailed_count) > 0 && (
                                                                                <span className="fr-emailed-tag">
                                                                                    ✓ Emailed ({doc.emailed_count})
                                                                                </span>
                                                                            )}
                                                                        </div>

                                                                        <div className="fr-doc-row-sub">
                                                                            <span>
                                                                                📄 {doc.original_filename} (
                                                                                {formatBytes(doc.file_size)})
                                                                            </span>
                                                                            {doc.description && (
                                                                                <span className="fr-doc-row-note">
                                                                                    • {doc.description}
                                                                                </span>
                                                                            )}
                                                                        </div>
                                                                    </div>
                                                                </div>

                                                                <div className="fr-doc-row-actions">
                                                                    <a
                                                                        href={`/api/faculty-documents/${doc.id}/download`}
                                                                        target="_blank"
                                                                        rel="noreferrer"
                                                                        className="fr-btn fr-btn-download"
                                                                    >
                                                                        Download
                                                                    </a>

                                                                    <button
                                                                        type="button"
                                                                        className="fr-btn fr-btn-email"
                                                                        disabled={sendingEmailId === doc.id}
                                                                        onClick={() => handleSendSmtpEmail(doc)}
                                                                    >
                                                                        {sendingEmailId === doc.id
                                                                            ? 'Sending...'
                                                                            : 'Send Email'}
                                                                    </button>

                                                                    <button
                                                                        type="button"
                                                                        className="fr-btn fr-btn-whatsapp"
                                                                        disabled={preparingFiles}
                                                                        onClick={() => handleShareSelectedToWhatsApp([doc])}
                                                                    >
                                                                        WhatsApp
                                                                    </button>

                                                                    <button
                                                                        type="button"
                                                                        className="fr-btn fr-btn-delete-row"
                                                                        onClick={() => handleDeleteDoc(doc)}
                                                                        title="Delete document"
                                                                    >
                                                                        Delete
                                                                    </button>
                                                                </div>
                                                            </div>
                                                        );
                                                    })}
                                                </div>
                                            </div>
                                        );
                                    })}
                                </section>
                            );
                        })}
                    </div>
                )}
            </div>
        </div>
    );
}