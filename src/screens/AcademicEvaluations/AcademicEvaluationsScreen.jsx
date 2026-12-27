/**
 * ============================================================================
 * @file src/screens/AcademicEvaluations/AcademicEvaluationsScreen.jsx
 * @description Academic Evaluations & Devotions Coordinator Screen
 *              - Manages PostgreSQL curriculum catalog, ascending course/batch/
 *                student dropdowns, and evaluation/devotion API state.
 *              - Filters out blank or "To Be Assigned" batch placeholders
 *                while keeping database-provided batches as the source of truth.
 *              - Syncs top Course, Batch, and Select Student dropdowns whenever
 *                a student row or "Evaluate" button is clicked in the bottom
 *                StudentsDirectoryGrid.
 *              - Delegates subject evaluation columns & devotion form to
 *                `SubjectEvaluationsForm` and the independent bottom student
 *                directory table to `StudentsDirectoryGrid`.
 *              - Uploads PDF notes proofs via multipart object-storage endpoint
 *                and strips base64 / proof_files from PUT /api/evaluations.
 * ============================================================================
 */

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useCurriculum } from '../../context/CurriculumContext';
import {
  isBtcCourse,
  matchesCourseFilter,
  matchesBatchFilter,
  extractBtcBatches,
} from '../../utils/courseBatchUtils';
import { fetchNormalizedCurriculum } from '../../utils/curriculumHelper';
import { getStudentBasicDetails } from '../../utils/studentIdentityUtils';
import {
  compareAscending,
  clampPermissions,
  normalizeProofFiles,
  validatePdfProofFile,
  isUnassignedBatchValue,
  filterAssignedBatches,
  buildAscendingCourseOptions,
  buildCourseSectionsFromDb,
} from './academicEvaluationHelpers';
import SubjectEvaluationsForm from './SubjectEvaluationsForm';
import StudentsDirectoryGrid from './StudentsDirectoryGrid';
import './AcademicEvaluationsScreen.css';

// Safely parses JSON responses from Fetch-like wrappers or plain objects
async function safeReadJson(res) {
  if (!res) return {};
  if (typeof res.json === 'function') {
    return await res.json().catch(() => ({}));
  }
  return res;
}

export default function AcademicEvaluationsScreen({
  rows = [],
  ownStudentRecord = null,
  currentUser = null,
  authorizedApiFetch,
}) {
  const curriculum = useCurriculum() || {};

  // Determine staff vs. student role access
  const userRole = String(
    currentUser?.role || (currentUser?.is_anonymous ? 'anonymous' : '')
  ).toLowerCase();
  const isStaff = userRole === 'admin' || userRole === 'faculty';

  // Top filter and student selection state
  const [selectedCourse, setSelectedCourse] = useState('ALL');
  const [selectedBatch, setSelectedBatch] = useState('ALL');
  const [selectedStudentId, setSelectedStudentId] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [subjectSearchText, setSubjectSearchText] = useState('');

  // Curriculum catalog state backed by PostgreSQL
  const [catalog, setCatalog] = useState(() => ({
    courses: Array.isArray(curriculum.courses) ? curriculum.courses : [],
    sections: Array.isArray(curriculum.sections) ? curriculum.sections : [],
    subjects: Array.isArray(curriculum.subjects) ? curriculum.subjects : [],
    batches: Array.isArray(curriculum.btcBatches) ? curriculum.btcBatches : [],
  }));
  const [dbError, setDbError] = useState('');

  // Per-subject evaluation entries keyed by subject_key
  const [evalBySubjectKey, setEvalBySubjectKey] = useState({});

  // Practical morning devotion record state
  const [devotionState, setDevotionState] = useState({
    preaching: false,
    hosting: false,
    singing: false,
    attendance_score: 0,
  });

  const [loadingEval, setLoadingEval] = useState(false);
  const [savingEval, setSavingEval] = useState(false);
  const [saveMessage, setSaveMessage] = useState({ type: '', text: '' });

  // Fetch normalized courses, sections, subjects, and batches from PostgreSQL
  useEffect(() => {
    let active = true;
    fetchNormalizedCurriculum(authorizedApiFetch)
      .then((normalized) => {
        if (!active) return;
        setCatalog({
          courses: Array.isArray(normalized.courses) ? normalized.courses : [],
          sections: Array.isArray(normalized.sections) ? normalized.sections : [],
          subjects: Array.isArray(normalized.subjects) ? normalized.subjects : [],
          batches: Array.isArray(normalized.batches) ? normalized.batches : [],
        });
        setDbError('');
      })
      .catch((err) => {
        if (active) {
          setDbError(
            err?.message || 'Unable to load courses and subjects from PostgreSQL.'
          );
        }
      });

    return () => {
      active = false;
    };
  }, [authorizedApiFetch]);

  const courseOptions = useMemo(
    () => buildAscendingCourseOptions(catalog.courses),
    [catalog.courses]
  );

  // Batch dropdown only applies when filtering on BTC
  const showBatchDropdown = useMemo(
    () => isBtcCourse(selectedCourse),
    [selectedCourse]
  );

  const batchOptions = useMemo(() => {
    if (!showBatchDropdown) return [];
    const extracted = extractBtcBatches(rows, catalog.batches);
    return ['ALL', ...filterAssignedBatches(extracted)];
  }, [showBatchDropdown, rows, catalog.batches]);

  // Enrich and sort all student rows for the directory and student dropdown
  const allDirectoryStudents = useMemo(() => {
    return (Array.isArray(rows) ? rows : [])
      .map((stu) => {
        let evalArr = [];
        if (Array.isArray(stu.evaluations)) {
          evalArr = stu.evaluations;
        } else if (typeof stu.evaluations === 'string' && stu.evaluations.trim()) {
          try {
            evalArr = JSON.parse(stu.evaluations);
          } catch {
            evalArr = [];
          }
        }
        const completedSubjectsCount = evalArr.filter(
          (item) => item?.notes && item?.classes && item?.exam
        ).length;
        const examWrittenCount = evalArr.filter((item) => item?.exam).length;

        const details = getStudentBasicDetails(stu);
        const cleanBatch = isUnassignedBatchValue(details.batch)
          ? ''
          : details.batch;
        const cleanCourseAndBatch = cleanBatch
          ? `${details.course} · ${cleanBatch}`
          : details.course;

        return {
          raw: stu,
          ...details,
          batch: cleanBatch,
          courseAndBatch: cleanCourseAndBatch,
          completedSubjectsCount,
          examWrittenCount,
        };
      })
      .sort((a, b) => {
        const rollDiff = compareAscending(a.rollNumber, b.rollNumber);
        if (rollDiff !== 0) return rollDiff;
        return compareAscending(a.fullName, b.fullName);
      });
  }, [rows]);

  // Filter students by selected course and active batch (excluding unassigned rows)
  const filteredStudents = useMemo(() => {
    return allDirectoryStudents.filter((stu) => {
      if (!matchesCourseFilter(stu.raw.course, selectedCourse)) return false;

      if (selectedBatch !== 'ALL') {
        if (isUnassignedBatchValue(stu.raw.batch)) return false;
        if (!matchesBatchFilter(stu.raw.course, stu.raw.batch, selectedBatch)) {
          return false;
        }
      }

      return true;
    });
  }, [allDirectoryStudents, selectedCourse, selectedBatch]);

  // Resolve the student record currently open in the evaluation form
  const selectedStudentRecord = useMemo(() => {
    if (!isStaff) {
      return (
        ownStudentRecord ||
        (Array.isArray(rows) && rows.length > 0 ? rows[0] : null)
      );
    }
    return (
      filteredStudents.find(
        (s) => String(s.id) === String(selectedStudentId)
      )?.raw ||
      rows.find((r) => String(r.id) === String(selectedStudentId)) ||
      null
    );
  }, [isStaff, ownStudentRecord, filteredStudents, rows, selectedStudentId]);

  const activeStudentDetails = useMemo(() => {
    if (!selectedStudentRecord) return null;
    const details = getStudentBasicDetails(selectedStudentRecord);
    const cleanBatch = isUnassignedBatchValue(details.batch)
      ? ''
      : details.batch;
    return {
      ...details,
      batch: cleanBatch,
    };
  }, [selectedStudentRecord]);

  const targetCourseName = useMemo(() => {
    if (activeStudentDetails?.course && activeStudentDetails.course !== '—') {
      return activeStudentDetails.course;
    }
    return selectedCourse !== 'ALL' ? selectedCourse : 'BTC';
  }, [activeStudentDetails, selectedCourse]);

  // Load saved subject evaluations and devotion scores when active student changes
  useEffect(() => {
    const studentId = selectedStudentRecord?.id;
    if (!studentId || !authorizedApiFetch) {
      setEvalBySubjectKey({});
      setDevotionState({
        preaching: false,
        hosting: false,
        singing: false,
        attendance_score: 0,
      });
      setSaveMessage({ type: '', text: '' });
      setDbError('');
      return;
    }

    let cancelled = false;
    setLoadingEval(true);
    setSaveMessage({ type: '', text: '' });
    setDbError('');

    Promise.all([
      authorizedApiFetch(`/api/evaluations/${encodeURIComponent(studentId)}`),
      authorizedApiFetch(
        `/api/student-devotions/${encodeURIComponent(studentId)}`
      ),
    ])
      .then(async ([evalRes, devRes]) => {
        const evalData = await safeReadJson(evalRes);
        const devData = await safeReadJson(devRes);
        if (cancelled) return;

        if (evalRes?.ok === false && evalData?.error) {
          setDbError(evalData.error);
          return;
        }
        if (devRes?.ok === false && devData?.error) {
          setDbError(devData.error);
          return;
        }

        const list = Array.isArray(evalData)
          ? evalData
          : Array.isArray(evalData?.evaluations)
            ? evalData.evaluations
            : [];

        const nextMap = {};
        list.forEach((item) => {
          const key = String(item?.subject_key || '').trim();
          if (!key) return;
          const files = normalizeProofFiles(item);
          nextMap[key] = {
            subject_id: item.subject_id ?? null,
            subject_key: key,
            subject_label: item.subject_label || '',
            notes: Boolean(item.notes),
            notes_submitted: Boolean(item.notes_submitted ?? item.notes),
            classes: Boolean(item.classes),
            exam: Boolean(item.exam),
            exam_locked: Boolean(item.exam_locked),
            permissions: clampPermissions(item.permissions),
            proof_files: files,
            video_file_name: files.map((f) => f.name).join(', '),
            proof_file_url: files[0]?.url || '',
          };
        });

        setEvalBySubjectKey(nextMap);
        setDevotionState({
          preaching: Boolean(devData?.preaching),
          hosting: Boolean(devData?.hosting),
          singing: Boolean(devData?.singing),
          attendance_score: Number(devData?.attendance_score ?? 0) || 0,
        });
      })
      .catch((err) => {
        if (!cancelled) {
          setDbError(
            err?.message || 'Failed to load academic evaluations from PostgreSQL.'
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingEval(false);
      });

    return () => {
      cancelled = true;
    };
  }, [selectedStudentRecord?.id, authorizedApiFetch]);

  // Apply subject status and search filters across sections for the active course
  const structuredSections = useMemo(() => {
    if (!activeStudentDetails && selectedCourse === 'ALL') return [];

    const dbSections = buildCourseSectionsFromDb(
      catalog,
      targetCourseName,
      catalog.courses
    );
    const statusQuery = statusFilter.toUpperCase();
    const textQuery = subjectSearchText.trim().toLowerCase();

    return dbSections
      .map((sec) => {
        const visibleSubjects = sec.subjects.filter((sub) => {
          const subKey = String(sub.subject_key || sub.subject_name).trim();
          const entry = evalBySubjectKey[subKey] || {};
          const files = normalizeProofFiles(entry);
          const isCompleted = Boolean(
            entry.notes && entry.classes && entry.exam
          );

          if (statusQuery === 'COMPLETED' && !isCompleted) return false;
          if (statusQuery === 'EXAM_WRITTEN' && !entry.exam) return false;
          if (statusQuery === 'PROOF_UPLOADED' && files.length === 0) {
            return false;
          }
          if (statusQuery === 'PENDING' && isCompleted) return false;

          if (textQuery) {
            const nameMatch = String(sub.subject_name || '')
              .toLowerCase()
              .includes(textQuery);
            const keyMatch = subKey.toLowerCase().includes(textQuery);
            if (!nameMatch && !keyMatch) return false;
          }
          return true;
        });

        return {
          ...sec,
          subjects: visibleSubjects,
        };
      })
      .filter((sec) => sec.subjects.length > 0);
  }, [
    activeStudentDetails,
    selectedCourse,
    catalog,
    targetCourseName,
    statusFilter,
    subjectSearchText,
    evalBySubjectKey,
  ]);

  const totalDisplayedSubjects = useMemo(
    () =>
      structuredSections.reduce(
        (sum, sec) => sum + (sec.subjects?.length || 0),
        0
      ),
    [structuredSections]
  );

  const handleCourseChange = (nextCourse) => {
    setSelectedCourse(nextCourse);
    if (!isBtcCourse(nextCourse)) {
      setSelectedBatch('ALL');
    }
    setSelectedStudentId('');
  };

  const handleBatchChange = (nextBatch) => {
    setSelectedBatch(
      isUnassignedBatchValue(nextBatch) ? 'ALL' : nextBatch
    );
    setSelectedStudentId('');
  };

  // Synchronizes filter controls and scrolls to top when a grid student is chosen
  const handleSelectStudentFromGrid = (studentRow) => {
    const targetStu = studentRow?.raw || studentRow;
    if (!targetStu?.id) return;

    const stuCourse = String(targetStu.course || '').trim();
    if (stuCourse) {
      setSelectedCourse(stuCourse);
    }

    if (isBtcCourse(stuCourse)) {
      const stuBatch = String(targetStu.batch || '').trim();
      setSelectedBatch(isUnassignedBatchValue(stuBatch) ? 'ALL' : stuBatch);
    } else {
      setSelectedBatch('ALL');
    }

    setSelectedStudentId(String(targetStu.id));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Updates an individual field (notes, classes, exam, permissions) for a subject
  const updateSubjectEvaluation = useCallback((sub, field, value) => {
    const subKey = String(sub.subject_key || sub.subject_name).trim();
    setEvalBySubjectKey((prev) => {
      const existing = prev[subKey] || {
        subject_id: sub.id ?? null,
        subject_key: subKey,
        subject_label: sub.subject_name,
        notes: false,
        notes_submitted: false,
        classes: false,
        exam: false,
        exam_locked: false,
        permissions: '0',
        proof_files: [],
        video_file_name: '',
        proof_file_url: '',
      };

      if (field === 'exam' && existing.exam_locked) return prev;

      const nextValue =
        field === 'permissions' ? clampPermissions(value) : value;

      return {
        ...prev,
        [subKey]: {
          ...existing,
          subject_id: sub.id ?? existing.subject_id,
          subject_key: subKey,
          subject_label: sub.subject_name,
          [field]: nextValue,
          ...(field === 'notes' ? { notes_submitted: Boolean(nextValue) } : {}),
        },
      };
    });
  }, []);

  // Validates PDF notes files (<= 25 MB, application/pdf, %PDF-) and uploads to
  // object storage via multipart POST instead of reading base64 data URLs
  const handleProofFilesUpload = useCallback(
    async (sub, fileList) => {
      const studentId = selectedStudentRecord?.id;
      if (!studentId || !authorizedApiFetch) return;

      const selectedFiles = Array.from(fileList || []);
      if (selectedFiles.length === 0) return;

      const errors = [];
      const validFiles = [];
      for (const file of selectedFiles) {
        const check = await validatePdfProofFile(file);
        if (check.ok) {
          validFiles.push(file);
        } else {
          errors.push(check.reason);
        }
      }

      if (errors.length > 0) {
        setSaveMessage({ type: 'error', text: errors.join(' | ') });
      }
      if (validFiles.length === 0) return;

      const subKey = String(sub.subject_key || sub.subject_name).trim();
      const formData = new FormData();
      formData.append('subject_key', subKey);
      if (sub.id != null) {
        formData.append('subject_id', String(sub.id));
      }
      validFiles.forEach((file) => {
        formData.append('files', file);
      });

      setSavingEval(true);
      setSaveMessage({ type: '', text: '' });

      try {
        const res = await authorizedApiFetch(
          `/api/evaluations/${encodeURIComponent(studentId)}/proofs`,
          {
            method: 'POST',
            body: formData,
          }
        );
        const data = await safeReadJson(res);
        if (res?.ok === false) {
          throw new Error(data?.error || 'Failed to upload PDF notes proof.');
        }

        const uploadedProofs = Array.isArray(data?.proofs) ? data.proofs : [];
        setEvalBySubjectKey((prev) => {
          const existing = prev[subKey] || {
            subject_id: sub.id ?? null,
            subject_key: subKey,
            subject_label: sub.subject_name,
            notes: true,
            notes_submitted: true,
            classes: false,
            exam: false,
            exam_locked: false,
            permissions: '0',
            proof_files: [],
          };

          const currentFiles = normalizeProofFiles(existing);
          const mergedFiles = normalizeProofFiles({
            proof_files: [...currentFiles, ...uploadedProofs],
          });

          return {
            ...prev,
            [subKey]: {
              ...existing,
              subject_id: sub.id ?? existing.subject_id,
              subject_key: subKey,
              subject_label: sub.subject_name,
              notes: true,
              notes_submitted: true,
              proof_files: mergedFiles,
              video_file_name: mergedFiles.map((f) => f.name).join(', '),
              proof_file_url: mergedFiles[0]?.url || '',
            },
          };
        });

        setSaveMessage({
          type: 'success',
          text: `Uploaded ${validFiles.length} PDF notes proof file(s) for ${sub.subject_name}.`,
        });
      } catch (err) {
        setSaveMessage({
          type: 'error',
          text: err?.message || 'Unable to upload PDF notes proof.',
        });
      } finally {
        setSavingEval(false);
      }
    },
    [selectedStudentRecord?.id, authorizedApiFetch]
  );

  // Removes a single attached proof file by index while keeping remaining files
  const handleRemoveSingleProofFile = useCallback((sub, fileIndex) => {
    const subKey = String(sub.subject_key || sub.subject_name).trim();
    setEvalBySubjectKey((prev) => {
      const existing = prev[subKey];
      if (!existing) return prev;
      const updatedFiles = normalizeProofFiles(existing).filter(
        (_, idx) => idx !== fileIndex
      );
      return {
        ...prev,
        [subKey]: {
          ...existing,
          proof_files: updatedFiles,
          video_file_name: updatedFiles.map((f) => f.name).join(', '),
          proof_file_url: updatedFiles[0]?.url || '',
        },
      };
    });
  }, []);

  const handleChangeDevotion = useCallback((field, value) => {
    setDevotionState((prev) => ({ ...prev, [field]: value }));
  }, []);

  // Persists lightweight subject evaluation metadata (no base64/proof_files)
  // and morning devotion records to PostgreSQL
  const handleSaveAll = async (e) => {
    e.preventDefault();
    const studentId = selectedStudentRecord?.id;
    if (!studentId || !authorizedApiFetch) return;

    setSavingEval(true);
    setSaveMessage({ type: '', text: '' });
    setDbError('');

    try {
      const allCourseSections = buildCourseSectionsFromDb(
        catalog,
        targetCourseName,
        catalog.courses
      );

      const courseSubjectKeys = new Set();
      const mergedByKey = {};

      allCourseSections.forEach((sec) => {
        sec.subjects.forEach((sub) => {
          const key = String(sub.subject_key || sub.subject_name).trim();
          courseSubjectKeys.add(key);
          mergedByKey[key] = evalBySubjectKey[key] || {
            subject_id: sub.id ?? null,
            subject_key: key,
            subject_label: sub.subject_name,
            notes: false,
            notes_submitted: false,
            classes: false,
            exam: false,
            exam_locked: false,
            permissions: '0',
            proof_files: [],
            video_file_name: '',
            proof_file_url: '',
          };
        });
      });

      Object.entries(evalBySubjectKey).forEach(([key, val]) => {
        if (courseSubjectKeys.has(key)) {
          mergedByKey[key] = val;
        }
      });

      const evaluationsArray = Object.values(mergedByKey).map((item) => {
        const files = normalizeProofFiles(item);
        const {
          proof_files: _ignoredProofFiles,
          proof_file_url: _ignoredProofUrl,
          ...cleanItem
        } = item;
        return {
          ...cleanItem,
          permissions: clampPermissions(item.permissions),
          notes_submitted: Boolean(item.notes || files.length > 0),
          proof_file_name: files.map((f) => f.name).join(', '),
          proof_count: files.length,
        };
      });

      const [evalRes, devRes] = await Promise.all([
        authorizedApiFetch(
          `/api/evaluations/${encodeURIComponent(studentId)}`,
          {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ evaluations: evaluationsArray }),
          }
        ),
        authorizedApiFetch(
          `/api/student-devotions/${encodeURIComponent(studentId)}`,
          {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              preaching: Boolean(devotionState.preaching),
              hosting: Boolean(devotionState.hosting),
              singing: Boolean(devotionState.singing),
              attendance_score: Number(devotionState.attendance_score) || 0,
            }),
          }
        ),
      ]);

      const evalData = await safeReadJson(evalRes);
      const devData = await safeReadJson(devRes);

      if (evalRes?.ok === false) {
        throw new Error(
          evalData?.error || 'Failed to save academic evaluations.'
        );
      }
      if (devRes?.ok === false) {
        throw new Error(
          devData?.error || 'Failed to save morning devotion record.'
        );
      }

      const returnedList = Array.isArray(evalData)
        ? evalData
        : Array.isArray(evalData?.evaluations)
          ? evalData.evaluations
          : null;

      if (returnedList) {
        const refreshedMap = {};
        returnedList.forEach((item) => {
          const key = String(item?.subject_key || '').trim();
          if (key) {
            const files = normalizeProofFiles(item);
            refreshedMap[key] = {
              ...item,
              permissions: clampPermissions(item.permissions),
              proof_files: files,
              video_file_name: files.map((f) => f.name).join(', '),
              proof_file_url: files[0]?.url || '',
            };
          }
        });
        setEvalBySubjectKey(refreshedMap);
      }

      const studentTag =
        activeStudentDetails?.rollNumber && activeStudentDetails.rollNumber !== '—'
          ? activeStudentDetails.rollNumber
          : activeStudentDetails?.fullName || 'Student';

      setSaveMessage({
        type: 'success',
        text: `Saved Academic Evaluations & Devotions (${studentTag}).`,
      });
    } catch (err) {
      setSaveMessage({
        type: 'error',
        text: err?.message || 'Unable to save academic evaluations.',
      });
    } finally {
      setSavingEval(false);
    }
  };

  const isBtcActive = isBtcCourse(targetCourseName);

  return (
    <div className="ae-hub-card">
      <header className="ae-hero-header">
        <div>
          <h2 className="ae-hero-title">
            Academic Evaluations &amp; Devotions
          </h2>
          <p className="ae-hero-subtitle">
            {isBtcActive
              ? 'BTC subjects organized side-by-side by Old Testament, New Testament, and Life of Christ.'
              : `Subjects organized by Year and Semester columns for ${targetCourseName}.`}
          </p>
        </div>

        <span className="ae-access-pill">
          ACCESS: {isStaff ? 'FACULTY' : 'STUDENT'}
        </span>
      </header>

      <div className="ae-main-body">
        {/* Staff Course, Batch, and Student Selector Controls */}
        {isStaff && (
          <section
            className="ae-filter-box"
            aria-label="Course, Batch, and Student filters"
          >
            <div
              className={`ae-filter-grid ${
                showBatchDropdown ? 'has-batch' : 'no-batch'
              }`}
            >
              <div className="ae-field">
                <label htmlFor="ae-course-filter">Course</label>
                <select
                  id="ae-course-filter"
                  value={selectedCourse}
                  onChange={(e) => handleCourseChange(e.target.value)}
                >
                  <option value="ALL">All Courses</option>
                  {courseOptions.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              {showBatchDropdown && (
                <div className="ae-field">
                  <label htmlFor="ae-batch-filter">Batch</label>
                  <select
                    id="ae-batch-filter"
                    value={selectedBatch}
                    onChange={(e) => handleBatchChange(e.target.value)}
                  >
                    {batchOptions.map((b) => (
                      <option key={b} value={b}>
                        {b === 'ALL' ? 'All Batches' : b}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="ae-field">
                <label htmlFor="ae-student-filter">
                  Select Student{' '}
                  <span className="ae-te-hint">
                    జాబితా నుండి విద్యార్థిని ఎంచుకోండి
                  </span>
                </label>
                <div className="ae-student-select-wrap">
                  <select
                    id="ae-student-filter"
                    value={selectedStudentId}
                    onChange={(e) => setSelectedStudentId(e.target.value)}
                  >
                    <option value="">
                      -- Choose student or click a row in the Student Grid below --
                    </option>
                    {filteredStudents.map((stu) => (
                      <option key={stu.id} value={stu.id}>
                        {stu.rollNumber !== '—' ? `${stu.rollNumber} — ` : ''}
                        {stu.fullName}
                        {stu.district && stu.district !== '—'
                          ? ` (${stu.district})`
                          : ''}
                      </option>
                    ))}
                  </select>
                  {selectedStudentId && (
                    <button
                      type="button"
                      className="ae-clear-student-btn"
                      title="Clear selected student"
                      onClick={() => setSelectedStudentId('')}
                    >
                      ×
                    </button>
                  )}
                </div>
              </div>
            </div>
          </section>
        )}

        {/* Active Student Metadata Summary Banner */}
        {activeStudentDetails && (
          <section className="ae-record-section">
            <div className="ae-record-heading-row">
              <h3>
                Academic Record (Roll No: {activeStudentDetails.rollNumber})
              </h3>
              <span className="ae-active-record-pill">
                Active Student Record
              </span>
            </div>

            <div className="ae-record-meta-strip">
              <div className="ae-meta-item">
                <span className="ae-meta-label">STUDENT</span>
                <span className="ae-meta-value">
                  <strong>{activeStudentDetails.fullName}</strong>{' '}
                  <span className="ae-meta-roll-link">
                    ({activeStudentDetails.rollNumber})
                  </span>
                </span>
              </div>

              <div className="ae-meta-item">
                <span className="ae-meta-label">
                  {activeStudentDetails.isBtc && activeStudentDetails.batch
                    ? 'COURSE & BATCH'
                    : 'COURSE'}
                </span>
                <span className="ae-meta-value">
                  <strong>
                    {activeStudentDetails.isBtc && activeStudentDetails.batch
                      ? `${activeStudentDetails.course} · ${activeStudentDetails.batch}`
                      : activeStudentDetails.course}
                  </strong>
                </span>
              </div>

              <div className="ae-meta-item">
                <span className="ae-meta-label">DISTRICT</span>
                <span className="ae-meta-value">
                  <strong>{activeStudentDetails.district}</strong>
                </span>
              </div>

              <div className="ae-meta-item">
                <span className="ae-meta-label">PHONE</span>
                <span className="ae-meta-value">
                  <strong>{activeStudentDetails.phone}</strong>
                </span>
              </div>
            </div>
          </section>
        )}

        {/* Subject Status & Keyword Filter Toolbar */}
        {activeStudentDetails && (
          <div className="ae-subject-toolbar">
            <select
              aria-label="Filter by subject status"
              className="ae-status-select"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="ALL">All Subject Statuses</option>
              <option value="COMPLETED">
                Completed (Notes + Classes + Exam)
              </option>
              <option value="EXAM_WRITTEN">Exam Written</option>
              <option value="PROOF_UPLOADED">Notes PDF Proof Uploaded</option>
              <option value="PENDING">Pending Evaluation</option>
            </select>

            <input
              type="search"
              className="ae-subject-search"
              placeholder={`Filter ${targetCourseName} subjects...`}
              value={subjectSearchText}
              onChange={(e) => setSubjectSearchText(e.target.value)}
            />
          </div>
        )}

        {dbError && (
          <div className="ae-error-banner" role="alert">
            Database Error: {dbError}
          </div>
        )}

        {saveMessage.text && (
          <div
            role={saveMessage.type === 'error' ? 'alert' : 'status'}
            className={
              saveMessage.type === 'error'
                ? 'ae-error-banner'
                : 'ae-success-banner'
            }
          >
            {saveMessage.text}
          </div>
        )}

        {/* Evaluation Form or Prompt to Pick a Student */}
        {!activeStudentDetails ? (
          <div className="ae-empty-box">
            Choose a student from the dropdown or click any student row in the
            grid below to view subjects and record Academic Evaluations &amp;
            Devotions.
          </div>
        ) : loadingEval ? (
          <div className="ae-empty-box">
            Loading subjects and evaluation records from PostgreSQL...
          </div>
        ) : (
          <SubjectEvaluationsForm
            activeStudentDetails={activeStudentDetails}
            targetCourseName={targetCourseName}
            isBtcActive={isBtcActive}
            structuredSections={structuredSections}
            totalDisplayedSubjects={totalDisplayedSubjects}
            evalBySubjectKey={evalBySubjectKey}
            devotionState={devotionState}
            savingEval={savingEval}
            onUpdateSubject={updateSubjectEvaluation}
            onUploadProofFiles={handleProofFilesUpload}
            onRemoveProofFile={handleRemoveSingleProofFile}
            onChangeDevotion={handleChangeDevotion}
            onSubmitForm={handleSaveAll}
          />
        )}

        {/* Staff Directory Grid for Quick Student Selection */}
        {isStaff && (
          <StudentsDirectoryGrid
            students={allDirectoryStudents}
            catalogCourses={catalog.courses}
            selectedStudentId={selectedStudentId}
            onSelectStudent={handleSelectStudentFromGrid}
          />
        )}
      </div>
    </div>
  );
}