/**
 * ============================================================================
 * @file AcademicEvaluationsScreen.jsx
 * @description Academic Evaluations management screen matching the centered
 *              card & gradient header design of Screen 1. Displays PostgreSQL
 *              curriculum subjects by Year/Semester, Morning Devotion scoring,
 *              and a searchable summary table & watermarked PDF export with
 *              formatted Roll Numbers (BTC_<BATCH>_<SEQ> or CBC_<COURSE>_<YEAR>_<SEQ>).
 * ============================================================================
 */

import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import StudentSearchSelect from '../../components/common/StudentSearchSelect';
import MorningDevotionSection from './MorningDevotionSection';
import CategorySubjectCard from './CategorySubjectCard';
import './AcademicEvaluationsScreen.css';

import { apiFetch, parseJsonSafely } from '../../utils/api';
import { applyJsPdfWatermark } from '../../utils/pdfWatermark';

const DEFAULT_DEVOTION_STATE = {
  preaching: false,
  hosting: false,
  singing: false,
  attendance_score: 0,
};

const normalizeToken = (val) =>
  String(val || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');

const normalizeCourseKey = (val) => {
  const compact = String(val || '')
    .trim()
    .toUpperCase()
    .replace(/\s+/g, '');
  if (compact === 'M.MIN' || compact === 'M.DIV' || compact === 'M.MIN/M.DIV') {
    return 'M.MIN/M.DIV';
  }
  return compact;
};

// Returns true only when the course is BTC (batches apply exclusively to BTC)
const isBtcCourse = (courseVal) => normalizeCourseKey(courseVal) === 'BTC';

// Formats Roll Number: BTC_<BATCH>_<SEQ> for BTC; CBC_<COURSE>_<YEAR>_<SEQ> otherwise
const formatStudentRollNo = (student = {}) => {
  if (student.roll_no && String(student.roll_no).trim()) {
    return String(student.roll_no).trim();
  }
  const course = String(student.course || '').trim().toUpperCase().replace(/\s+/g, '');
  const seq = String(student.id ?? '').padStart(2, '0');
  if (!seq) return '—';

  if (course === 'BTC') {
    const batchNum = String(student.batch || '').replace(/\D+/g, '').padStart(2, '0');
    return batchNum ? `BTC_${batchNum}_${seq}` : `BTC_${seq}`;
  }

  const courseCode =
    course === 'D.TH' || course === 'DTH'
      ? 'DTH'
      : course === 'B.TH' || course === 'BTH'
        ? 'BTH'
        : course.includes('M.MIN') || course.includes('M.DIV')
          ? 'MMIN'
          : course === 'M.TH' || course === 'MTH'
            ? 'MTH'
            : course.replace(/[^A-Z0-9]/g, '') || 'GEN';

  const year = student.created_at
    ? new Date(student.created_at).getFullYear()
    : new Date().getFullYear();

  return `CBC_${courseCode}_${year}_${seq}`;
};

// Resolves a student record's formatted Roll Number
const resolveDisplayRollNo = (student = {}) => formatStudentRollNo(student) || '—';

const clampScore = (val) => {
  const n = Number(val);
  if (Number.isNaN(n)) return 0;
  return Math.min(20, Math.max(0, Math.round(n)));
};

export default function AcademicEvaluationsScreen({
  formData,
  rows = [],
  handleEdit,
  currentUser,
  authorizedApiFetch,
}) {
  const userRole = (
    currentUser?.role || (currentUser?.is_anonymous ? 'anonymous' : '')
  ).toLowerCase();

  const isStaff = ['admin', 'faculty'].includes(userRole);
  const canEditEvaluations = ['admin', 'faculty', 'student'].includes(userRole);

  const roleBadgeLabel =
    userRole === 'admin'
      ? 'ACCESS: ADMIN'
      : userRole === 'faculty'
        ? 'ACCESS: FACULTY'
        : 'ACCESS: STUDENT';

  const formCardRef = useRef(null);
  const loadedSummaryIdsRef = useRef(new Set());

  const fetchWithAuth = useCallback(
    (endpoint, options = {}) => {
      if (typeof authorizedApiFetch === 'function') {
        return authorizedApiFetch(endpoint, options);
      }
      return apiFetch(endpoint, options);
    },
    [authorizedApiFetch]
  );

  // Database Curriculum state (`courses`, `course_sections`, `course_subjects`)
  const [coursesList, setCoursesList] = useState([]);
  const [sectionsList, setSectionsList] = useState([]);
  const [subjectsList, setSubjectsList] = useState([]);
  const [loadingCurriculum, setLoadingCurriculum] = useState(true);
  const [curriculumError, setCurriculumError] = useState('');

  const [staffStudentsList, setStaffStudentsList] = useState([]);
  const [loadingStudents, setLoadingStudents] = useState(false);

  const [pickerCourseFilter, setPickerCourseFilter] = useState('ALL');
  const [pickerBatchFilter, setPickerBatchFilter] = useState('ALL');

  const [selectedStudentId, setSelectedStudentId] = useState(null);
  const [studentEvaluations, setStudentEvaluations] = useState({});
  const [morningDevotion, setMorningDevotion] = useState(DEFAULT_DEVOTION_STATE);

  // Active Year/Semester section key
  const [activeSectionKey, setActiveSectionKey] = useState('');
  const [subjectStatusFilter, setSubjectStatusFilter] = useState('ALL');
  const [subjectKeywordFilter, setSubjectKeywordFilter] = useState('');

  const [allStudentsEvalsMap, setAllStudentsEvalsMap] = useState({});
  const [allStudentsDevotionsMap, setAllStudentsDevotionsMap] = useState({});
  const [gridSearchTerm, setGridSearchTerm] = useState('');
  const [gridBatchFilter, setGridBatchFilter] = useState('ALL');
  const [gridCourseFilter, setGridCourseFilter] = useState('ALL');
  const [gridEvalStatusFilter, setGridEvalStatusFilter] = useState('ALL');

  const [collapsedSections, setCollapsedSections] = useState({});
  const [saving, setSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState({ type: '', text: '' });

  // Batch filters are visible only when BTC is explicitly selected
  const showPickerBatchFilter = isBtcCourse(pickerCourseFilter);
  const showGridBatchFilter = isBtcCourse(gridCourseFilter);

  const indexEvaluationsByIdAndKey = useCallback((items) => {
    const indexed = {};
    if (Array.isArray(items)) {
      items.forEach((item) => {
        if (!item) return;
        const normalizedItem = {
          ...item,
          exam: Boolean(item.exam || item.exam_locked),
          exam_locked: Boolean(item.exam_locked),
        };
        if (item.subject_id !== undefined && item.subject_id !== null) {
          indexed[Number(item.subject_id)] = normalizedItem;
        }
        if (item.subject_key) {
          indexed[normalizeToken(item.subject_key)] = normalizedItem;
        }
      });
    }
    return indexed;
  }, []);

  const normalizeDevotionPayload = useCallback((devData) => {
    if (!devData || typeof devData !== 'object') {
      return { ...DEFAULT_DEVOTION_STATE };
    }
    return {
      preaching: Boolean(devData.preaching),
      hosting: Boolean(devData.hosting),
      singing: Boolean(devData.singing),
      attendance_score: clampScore(devData.attendance_score),
    };
  }, []);

  // 1. Fetch Courses, Sections & Subjects directly from PostgreSQL (`GET /api/curriculum`)
  useEffect(() => {
    let active = true;
    setLoadingCurriculum(true);
    setCurriculumError('');

    fetchWithAuth('/api/curriculum')
      .then(async (res) => {
        if (!active) return;
        if (!res.ok) {
          const errBody = await parseJsonSafely(res).catch(() => ({}));
          setCurriculumError(
            errBody.error || `Failed to load curriculum (HTTP ${res.status})`
          );
          return;
        }
        const data = await parseJsonSafely(res);
        setCoursesList(Array.isArray(data?.courses) ? data.courses : []);
        setSectionsList(Array.isArray(data?.sections) ? data.sections : []);
        setSubjectsList(Array.isArray(data?.subjects) ? data.subjects : []);
      })
      .catch((err) => {
        if (!active) return;
        setCurriculumError(err.message || 'Network error loading curriculum.');
      })
      .finally(() => {
        if (active) setLoadingCurriculum(false);
      });

    return () => {
      active = false;
    };
  }, [fetchWithAuth]);

  // 2. Fetch Students list for Staff
  useEffect(() => {
    let active = true;
    if (!isStaff) {
      setStaffStudentsList([]);
      return;
    }

    setLoadingStudents(true);
    fetchWithAuth('/api/students')
      .then(async (res) => {
        if (!active) return;
        if (res.ok) {
          const data = await parseJsonSafely(res);
          if (Array.isArray(data)) {
            setStaffStudentsList(data);
          }
        }
      })
      .catch((err) => {
        console.error('Error loading full student list for staff:', err);
      })
      .finally(() => {
        if (active) setLoadingStudents(false);
      });

    return () => {
      active = false;
    };
  }, [isStaff, fetchWithAuth]);

  const effectiveStudents = useMemo(() => {
    const base =
      isStaff && staffStudentsList.length > 0
        ? staffStudentsList
        : Array.isArray(rows)
          ? rows
          : [];
    return base.map((s) => ({
      ...s,
      roll_no: resolveDisplayRollNo(s),
    }));
  }, [isStaff, staffStudentsList, rows]);

  const activeStudent = useMemo(() => {
    if (!selectedStudentId) return null;
    return (
      effectiveStudents.find((r) => Number(r.id) === Number(selectedStudentId)) || null
    );
  }, [effectiveStudents, selectedStudentId]);

  // Individual course options (BTC, D.Th, B.Th, M.Min / M.Div, M.Th) plus any extra DB courses
  const filterCourseOptions = useMemo(() => {
    const standard = ['BTC', 'D.Th', 'B.Th', 'M.Min / M.Div', 'M.Th'];
    const map = new Map();
    standard.forEach((name) => {
      map.set(normalizeCourseKey(name), {
        key: normalizeCourseKey(name),
        label: name,
      });
    });

    coursesList.forEach((c) => {
      const rawName = String(c.course_name || '').trim();
      const k = normalizeCourseKey(rawName);
      if (!k || k.includes('&')) return;
      if (!map.has(k)) {
        map.set(k, { key: k, label: rawName });
      }
    });

    effectiveStudents.forEach((s) => {
      const rawName = String(s.course || '').trim();
      const k = normalizeCourseKey(rawName);
      if (k && !map.has(k)) {
        map.set(k, { key: k, label: rawName });
      }
    });

    return Array.from(map.values());
  }, [coursesList, effectiveStudents]);

  const resolveCourse = useCallback(
    (courseName) => {
      const key = normalizeCourseKey(courseName);
      const norm = normalizeToken(courseName);

      if (!coursesList.length) {
        if (key === 'BTC') return { track_key: 'btc', course_name: 'BTC' };
        if (key === 'M.MIN/M.DIV' || key === 'M.TH' || key === 'MTH') {
          return { track_key: 'mdiv_mth', course_name: courseName || 'M.Min / M.Div' };
        }
        return { track_key: 'dth_bth', course_name: courseName || 'D.Th' };
      }

      if (!norm) return coursesList[0];

      if (key === 'BTC') {
        return (
          coursesList.find(
            (c) =>
              normalizeCourseKey(c.track_key) === 'BTC' ||
              normalizeCourseKey(c.course_name) === 'BTC'
          ) || coursesList[0]
        );
      }

      if (key === 'M.MIN/M.DIV' || key === 'M.TH' || key === 'MTH') {
        return (
          coursesList.find((c) => {
            const tk = normalizeToken(c.track_key);
            const cn = normalizeToken(c.course_name);
            return (
              tk.includes('mdiv') ||
              cn.includes('m.div') ||
              cn.includes('m.min') ||
              cn.includes('m.th')
            );
          }) || coursesList[0]
        );
      }

      if (key === 'D.TH' || key === 'DTH' || key === 'B.TH' || key === 'BTH') {
        return (
          coursesList.find((c) => {
            const tk = normalizeToken(c.track_key);
            const cn = normalizeToken(c.course_name);
            return tk.includes('dth') || cn.includes('d.th') || cn.includes('b.th');
          }) || coursesList[0]
        );
      }

      const exact = coursesList.find(
        (c) =>
          normalizeToken(c.track_key) === norm ||
          normalizeToken(c.course_name) === norm ||
          (Array.isArray(c.course_aliases) &&
            c.course_aliases.some((alias) => normalizeToken(alias) === norm))
      );
      if (exact) return exact;

      return coursesList[0];
    },
    [coursesList]
  );

  const matchesCourseFilter = useCallback((studentCourse, filterVal) => {
    if (!filterVal || filterVal === 'ALL') return true;
    return normalizeCourseKey(studentCourse) === normalizeCourseKey(filterVal);
  }, []);

  // Reset batch filters whenever course filter is not BTC
  useEffect(() => {
    if (!showPickerBatchFilter && pickerBatchFilter !== 'ALL') {
      setPickerBatchFilter('ALL');
    }
  }, [showPickerBatchFilter, pickerBatchFilter]);

  useEffect(() => {
    if (!showGridBatchFilter && gridBatchFilter !== 'ALL') {
      setGridBatchFilter('ALL');
    }
  }, [showGridBatchFilter, gridBatchFilter]);

  const pickerAvailableBatches = useMemo(() => {
    if (!showPickerBatchFilter) return [];
    const set = new Set();
    effectiveStudents.forEach((s) => {
      if (isBtcCourse(s.course) && s.batch && String(s.batch).trim()) {
        set.add(String(s.batch).trim());
      }
    });
    return Array.from(set).sort();
  }, [effectiveStudents, showPickerBatchFilter]);

  const pickerFilteredStudents = useMemo(() => {
    return effectiveStudents.filter((s) => {
      if (!matchesCourseFilter(s.course, pickerCourseFilter)) {
        return false;
      }
      if (
        showPickerBatchFilter &&
        pickerBatchFilter !== 'ALL' &&
        String(s.batch || '').trim() !== pickerBatchFilter
      ) {
        return false;
      }
      return true;
    });
  }, [
    effectiveStudents,
    pickerCourseFilter,
    showPickerBatchFilter,
    pickerBatchFilter,
    matchesCourseFilter,
  ]);

  const activeCourseName = activeStudent?.course || formData?.course || 'BTC';
  const resolvedCourse = useMemo(
    () => resolveCourse(activeCourseName),
    [resolveCourse, activeCourseName]
  );

  const courseSections = useMemo(
    () =>
      sectionsList
        .filter((sec) => sec.track_key === resolvedCourse.track_key)
        .sort((a, b) => (a.display_order || 0) - (b.display_order || 0)),
    [sectionsList, resolvedCourse.track_key]
  );

  const getSubjectsForTrack = useCallback(
    (trackKey) =>
      subjectsList
        .filter((sub) => sub.track_key === trackKey)
        .sort((a, b) => (a.display_order || 0) - (b.display_order || 0))
        .map((sub) => ({
          subject_id: sub.id,
          subject_key: sub.subject_key,
          subject_label: sub.subject_name,
          sectionKey: sub.section_key,
          assignedSemester: sub.semester,
          creditHours: sub.credit_hours,
          teluguName: sub.credit_hours ? `${sub.credit_hours} CH` : '',
        })),
    [subjectsList]
  );

  const activeCourseSubjects = useMemo(
    () => getSubjectsForTrack(resolvedCourse.track_key),
    [getSubjectsForTrack, resolvedCourse.track_key]
  );

  useEffect(() => {
    if (
      courseSections.length > 0 &&
      !courseSections.some((sec) => sec.section_key === activeSectionKey)
    ) {
      setActiveSectionKey(courseSections[0].section_key);
    }
  }, [courseSections, activeSectionKey]);

  const buildEvaluationsMap = useCallback(
    (savedItems) => {
      const mapById = {};
      const mapByKey = {};

      if (Array.isArray(savedItems)) {
        savedItems.forEach((item) => {
          if (item?.subject_id !== undefined && item?.subject_id !== null) {
            mapById[Number(item.subject_id)] = item;
          }
          if (item?.subject_key) {
            mapByKey[normalizeToken(item.subject_key)] = item;
          }
        });
      }

      const hydrated = {};
      subjectsList.forEach((sub) => {
        const subId = Number(sub.id);
        const keyNorm = normalizeToken(sub.subject_key);
        const matched = mapById[subId] || (keyNorm ? mapByKey[keyNorm] : null) || {};
        const examLocked = Boolean(matched.exam_locked);

        hydrated[subId] = {
          subject_id: subId,
          subject_key: sub.subject_key,
          subject_label: sub.subject_name,
          exam: Boolean(matched.exam || examLocked),
          exam_locked: examLocked,
          notes: Boolean(matched.notes),
          classes: Boolean(matched.classes),
          permissions:
            matched.permissions !== undefined && matched.permissions !== null
              ? String(clampScore(matched.permissions))
              : '0',
          video_file_name: matched.video_file_name || '',
        };
      });

      return hydrated;
    },
    [subjectsList]
  );

  const handleStudentSelect = useCallback(
    async (studentId) => {
      setStatusMessage({ type: '', text: '' });

      if (!studentId) {
        setSelectedStudentId(null);
        setStudentEvaluations({});
        setMorningDevotion({ ...DEFAULT_DEVOTION_STATE });
        return;
      }

      setSelectedStudentId(studentId);
      setStudentEvaluations(buildEvaluationsMap([]));

      try {
        const [evalRes, devRes] = await Promise.all([
          fetchWithAuth(`/api/evaluations/${studentId}`),
          fetchWithAuth(`/api/student-devotions/${studentId}`),
        ]);

        if (evalRes.ok) {
          const evalData = await parseJsonSafely(evalRes);
          setStudentEvaluations(buildEvaluationsMap(evalData));
          setAllStudentsEvalsMap((prev) => ({
            ...prev,
            [studentId]: indexEvaluationsByIdAndKey(evalData),
          }));
        }

        if (devRes.ok) {
          const devData = await parseJsonSafely(devRes);
          const normalizedDev = normalizeDevotionPayload(devData);
          setMorningDevotion(normalizedDev);
          setAllStudentsDevotionsMap((prev) => ({
            ...prev,
            [studentId]: normalizedDev,
          }));
        }
      } catch (err) {
        console.error('Error loading student evaluation details:', err);
      }
    },
    [buildEvaluationsMap, fetchWithAuth, indexEvaluationsByIdAndKey, normalizeDevotionPayload]
  );

  useEffect(() => {
    if (!pickerBatchFilter || pickerBatchFilter === 'ALL') return;
    if (!pickerAvailableBatches.includes(pickerBatchFilter)) {
      setPickerBatchFilter('ALL');
    }
  }, [pickerAvailableBatches, pickerBatchFilter]);

  useEffect(() => {
    if (!selectedStudentId) return;
    const stillInFilteredList = pickerFilteredStudents.some(
      (s) => Number(s.id) === Number(selectedStudentId)
    );
    if (!stillInFilteredList) {
      handleStudentSelect(null);
    }
  }, [pickerFilteredStudents, selectedStudentId, handleStudentSelect]);

  useEffect(() => {
    if (formData?.id && Number(formData.id) !== Number(selectedStudentId)) {
      handleStudentSelect(formData.id);
      return;
    }
    if (!isStaff && effectiveStudents.length > 0 && !selectedStudentId) {
      handleStudentSelect(effectiveStudents[0].id);
    }
  }, [formData?.id, isStaff, effectiveStudents, selectedStudentId, handleStudentSelect]);

  useEffect(() => {
    if (selectedStudentId && subjectsList.length > 0) {
      setStudentEvaluations((prev) => buildEvaluationsMap(Object.values(prev)));
    }
  }, [selectedStudentId, subjectsList, buildEvaluationsMap]);

  useEffect(() => {
    if (!effectiveStudents.length) return;
    const pending = effectiveStudents.filter(
      (r) => !loadedSummaryIdsRef.current.has(Number(r.id))
    );
    if (!pending.length) return;

    pending.forEach((r) => loadedSummaryIdsRef.current.add(Number(r.id)));

    pending.forEach(async (row) => {
      try {
        const [evalRes, devRes] = await Promise.all([
          fetchWithAuth(`/api/evaluations/${row.id}`),
          fetchWithAuth(`/api/student-devotions/${row.id}`),
        ]);

        if (evalRes.ok) {
          const data = await parseJsonSafely(evalRes);
          setAllStudentsEvalsMap((prev) => ({
            ...prev,
            [row.id]: indexEvaluationsByIdAndKey(data),
          }));
        }

        if (devRes.ok) {
          const devData = await parseJsonSafely(devRes);
          setAllStudentsDevotionsMap((prev) => ({
            ...prev,
            [row.id]: normalizeDevotionPayload(devData),
          }));
        }
      } catch (err) {
        console.error(`Error fetching summary for student ${row.id}:`, err);
      }
    });
  }, [effectiveStudents, fetchWithAuth, indexEvaluationsByIdAndKey, normalizeDevotionPayload]);

  const handleFieldChange = (subjectId, fieldName, value) => {
    if (!canEditEvaluations) return;
    if (fieldName === 'exam' && studentEvaluations?.[subjectId]?.exam_locked) {
      return;
    }
    setStatusMessage({ type: '', text: '' });

    const nextValue =
      fieldName === 'permissions' && value !== ''
        ? String(clampScore(value))
        : value;

    setStudentEvaluations((prev) => ({
      ...prev,
      [subjectId]: {
        ...(prev[subjectId] || {}),
        subject_id: subjectId,
        [fieldName]: nextValue,
      },
    }));
  };

  const handleDevotionChange = (field, value) => {
    if (!canEditEvaluations) return;
    setStatusMessage({ type: '', text: '' });

    const nextValue = field === 'attendance_score' ? clampScore(value) : value;
    setMorningDevotion((prev) => ({ ...prev, [field]: nextValue }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!canEditEvaluations || !selectedStudentId) return;

    const validIds = new Set(activeCourseSubjects.map((s) => Number(s.subject_id)));
    const payload = Object.values(studentEvaluations)
      .filter((item) => validIds.has(Number(item.subject_id)))
      .map((item) => ({
        ...item,
        exam: Boolean(item.exam || item.exam_locked),
        permissions: String(clampScore(item.permissions)),
      }));

    const devotionToSave = normalizeDevotionPayload(morningDevotion);

    setSaving(true);
    setStatusMessage({ type: '', text: '' });

    try {
      const [evalRes, devRes] = await Promise.all([
        fetchWithAuth(`/api/evaluations/${selectedStudentId}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ evaluations: payload }),
        }),
        fetchWithAuth(`/api/student-devotions/${selectedStudentId}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(devotionToSave),
        }),
      ]);

      if (evalRes.ok && devRes.ok) {
        const evalBody = await parseJsonSafely(evalRes).catch(() => ({}));
        const savedEvaluations = Array.isArray(evalBody?.evaluations)
          ? evalBody.evaluations
          : payload;

        setStudentEvaluations(buildEvaluationsMap(savedEvaluations));
        setMorningDevotion(devotionToSave);
        setAllStudentsEvalsMap((prev) => ({
          ...prev,
          [selectedStudentId]: indexEvaluationsByIdAndKey(savedEvaluations),
        }));
        setAllStudentsDevotionsMap((prev) => ({
          ...prev,
          [selectedStudentId]: devotionToSave,
        }));
        const savedRollNo = activeStudent?.roll_no || `#${selectedStudentId}`;
        setStatusMessage({
          type: 'success',
          text: `Saved evaluations and morning devotion for Student ${savedRollNo}.`,
        });
      } else {
        setStatusMessage({
          type: 'error',
          text: 'Failed to save academic evaluations.',
        });
      }
    } catch (err) {
      setStatusMessage({
        type: 'error',
        text: err.message || 'Error saving evaluations.',
      });
    } finally {
      setSaving(false);
    }
  };

  const activeSectionCard = useMemo(() => {
    const secObj =
      courseSections.find((s) => s.section_key === activeSectionKey) ||
      courseSections[0];

    if (!secObj) {
      return {
        category: { key: 'none', badge: 'N/A', label: 'No Subjects', teluguLabel: '' },
        subjects: [],
      };
    }

    const q = subjectKeywordFilter.trim().toLowerCase();
    const filtered = activeCourseSubjects
      .filter((sub) => sub.sectionKey === secObj.section_key)
      .filter((sub) => {
        const ev = studentEvaluations[sub.subject_id] || {};
        if (q) {
          const match =
            (sub.subject_label || '').toLowerCase().includes(q) ||
            (sub.teluguName || '').toLowerCase().includes(q) ||
            (sub.assignedSemester || '').toLowerCase().includes(q);
          if (!match) return false;
        }
        if (subjectStatusFilter === 'EXAM_YES' && !ev.exam) return false;
        if (subjectStatusFilter === 'EXAM_NO' && ev.exam) return false;
        if (subjectStatusFilter === 'NOTES_YES' && !ev.notes) return false;
        if (subjectStatusFilter === 'NOTES_NO' && ev.notes) return false;
        if (subjectStatusFilter === 'VIDEO_YES' && !ev.video_file_name) return false;
        return true;
      });

    const displayCourseLabel = activeStudent?.course || resolvedCourse.course_name;

    return {
      category: {
        key: secObj.section_key,
        badge: secObj.badge_code,
        label: `${displayCourseLabel} — ${secObj.label}`,
        teluguLabel: secObj.telugu_label || '',
      },
      subjects: filtered,
    };
  }, [
    courseSections,
    activeSectionKey,
    activeCourseSubjects,
    activeStudent?.course,
    resolvedCourse.course_name,
    subjectKeywordFilter,
    studentEvaluations,
    subjectStatusFilter,
  ]);

  const availableBatches = useMemo(() => {
    if (!showGridBatchFilter) return [];
    const set = new Set();
    effectiveStudents.forEach((s) => {
      if (isBtcCourse(s.course) && s.batch && String(s.batch).trim()) {
        set.add(String(s.batch).trim());
      }
    });
    return Array.from(set).sort();
  }, [effectiveStudents, showGridBatchFilter]);

  const searchedGridRows = useMemo(() => {
    const q = gridSearchTerm.trim().toLowerCase();
    return effectiveStudents.filter((row) => {
      if (q) {
        const name = `${row.title_prefix || ''} ${row.first_name || ''} ${
          row.last_name || ''
        }`.toLowerCase();
        const match =
          name.includes(q) ||
          (row.roll_no || '').toLowerCase().includes(q) ||
          (row.district || '').toLowerCase().includes(q) ||
          (row.phone || '').toLowerCase().includes(q) ||
          String(row.id).includes(q);
        if (!match) return false;
      }
      if (
        showGridBatchFilter &&
        gridBatchFilter !== 'ALL' &&
        String(row.batch || '').trim() !== gridBatchFilter
      ) {
        return false;
      }
      if (!matchesCourseFilter(row.course, gridCourseFilter)) {
        return false;
      }
      if (gridEvalStatusFilter !== 'ALL') {
        const evalList = Object.values(allStudentsEvalsMap[row.id] || {});
        const dev = allStudentsDevotionsMap[row.id] || {};
        if (gridEvalStatusFilter === 'EXAM_COMPLETED' && !evalList.some((e) => e.exam))
          return false;
        if (gridEvalStatusFilter === 'EXAM_PENDING' && evalList.some((e) => e.exam))
          return false;
        if (gridEvalStatusFilter === 'NOTES_COMPLETED' && !evalList.some((e) => e.notes))
          return false;
        if (
          gridEvalStatusFilter === 'DEVOTION_RECORDED' &&
          !(dev.preaching || dev.hosting || dev.singing || Number(dev.attendance_score) > 0)
        ) {
          return false;
        }
      }
      return true;
    });
  }, [
    effectiveStudents,
    gridSearchTerm,
    showGridBatchFilter,
    gridBatchFilter,
    gridCourseFilter,
    gridEvalStatusFilter,
    matchesCourseFilter,
    allStudentsEvalsMap,
    allStudentsDevotionsMap,
  ]);

  const renderYearSummaryJSX = (row, yearIndex) => {
    const evals = allStudentsEvalsMap[row.id] || {};
    const course = resolveCourse(row.course);
    const allSubs = getSubjectsForTrack(course.track_key);

    const semesterGroups =
      course.track_key === 'btc'
        ? yearIndex === 1
          ? [
              {
                title: 'First Year — First Semester',
                items: allSubs.filter((s) => s.assignedSemester === 'Semester 1'),
              },
              {
                title: 'First Year — Second Semester',
                items: allSubs.filter((s) => s.assignedSemester === 'Semester 2'),
              },
            ]
          : [
              {
                title: 'Second Year — First Semester',
                items: allSubs.filter((s) => s.assignedSemester === 'Semester 3'),
              },
              {
                title: 'Second Year — Second Semester',
                items: allSubs.filter((s) => s.assignedSemester === 'Semester 4'),
              },
            ]
        : yearIndex === 1
          ? [
              {
                title: 'First Year — First Semester',
                items: allSubs.filter((s) => s.sectionKey === 'y1_s1'),
              },
              {
                title: 'First Year — Second Semester',
                items: allSubs.filter((s) => s.sectionKey === 'y1_s2'),
              },
            ]
          : [
              {
                title: 'Second Year — First Semester',
                items: allSubs.filter((s) => s.sectionKey === 'y2_s1'),
              },
              {
                title: 'Second Year — Second Semester',
                items: allSubs.filter((s) => s.sectionKey === 'y2_s2'),
              },
            ];

    const nonEmptyGroups = semesterGroups.filter((g) => g.items.length > 0);
    if (!nonEmptyGroups.length) return <span className="no-data">No subjects</span>;

    return (
      <div className="year-sem-groups-stack">
        {nonEmptyGroups.map((group) => (
          <div key={group.title} className="sem-summary-card">
            <div className="sem-summary-header">
              <span>{group.title}</span>
              <span>{group.items.length} Subjects</span>
            </div>

            {group.items.map((sub, idx) => {
              const ev =
                evals[sub.subject_id] || evals[normalizeToken(sub.subject_key)] || {};
              const isLast = idx === group.items.length - 1;
              return (
                <div
                  key={sub.subject_id}
                  className={`sub-summary-item ${isLast ? 'is-last' : ''}`}
                >
                  <div className="sub-summary-title">
                    {idx + 1}. {sub.subject_label}
                    {sub.teluguName ? ` (${sub.teluguName})` : ''}
                  </div>
                  <div className="sub-summary-pills">
                    <span className={`status-pill ${ev.exam ? 'yes' : 'no'}`}>
                      Exam: {ev.exam ? 'Yes' : 'No'}
                    </span>
                    <span className={`status-pill ${ev.notes ? 'yes' : 'no'}`}>
                      Notes: {ev.notes ? 'Yes' : 'No'}
                    </span>
                    <span className={`status-pill ${ev.classes ? 'yes' : 'no'}`}>
                      Classes: {ev.classes ? 'Yes' : 'No'}
                    </span>
                    <span className="status-pill neutral">Perm: {ev.permissions || '0'}</span>
                  </div>
                  <div
                    className={`sub-summary-video ${ev.video_file_name ? 'has-video' : ''}`}
                    title={ev.video_file_name || 'None'}
                  >
                    File: {ev.video_file_name || 'None'}
                  </div>
                </div>
              );
            })}
          </div>
        ))}
      </div>
    );
  };

  const exportSectionToPDF = () => {
    const doc = new jsPDF('landscape');
    doc.setFontSize(14);
    doc.text('CBC Management - Year & Semester Academic Summary', 14, 12);

    const rowsPdf = searchedGridRows.map((row) => {
      const dev = allStudentsDevotionsMap[row.id] || {};
      const evals = allStudentsEvalsMap[row.id] || {};
      const course = resolveCourse(row.course);
      const subs = getSubjectsForTrack(course.track_key);
      const rowIsBtc = isBtcCourse(row.course);

      const fmtSemesterBlock = (title, items) => {
        if (!items.length) return '';
        const lines = items.map((sub, i) => {
          const ev =
            evals[sub.subject_id] || evals[normalizeToken(sub.subject_key)] || {};
          return `  ${i + 1}. ${sub.subject_label}: Exam:[${ev.exam ? 'Yes' : 'No'}] Notes:[${
            ev.notes ? 'Yes' : 'No'
          }] Classes:[${ev.classes ? 'Yes' : 'No'}] Perm:${ev.permissions || '0'} File:${
            ev.video_file_name || 'None'
          }`;
        });
        return `${title}\n${lines.join('\n')}`;
      };

      const fmtYear = (yrIdx) => {
        if (course.track_key === 'btc') {
          return yrIdx === 1
            ? [
                fmtSemesterBlock(
                  'FIRST YEAR — FIRST SEMESTER',
                  subs.filter((s) => s.assignedSemester === 'Semester 1')
                ),
                fmtSemesterBlock(
                  'FIRST YEAR — SECOND SEMESTER',
                  subs.filter((s) => s.assignedSemester === 'Semester 2')
                ),
              ]
                .filter(Boolean)
                .join('\n\n')
            : [
                fmtSemesterBlock(
                  'SECOND YEAR — FIRST SEMESTER',
                  subs.filter((s) => s.assignedSemester === 'Semester 3')
                ),
                fmtSemesterBlock(
                  'SECOND YEAR — SECOND SEMESTER',
                  subs.filter((s) => s.assignedSemester === 'Semester 4')
                ),
              ]
                .filter(Boolean)
                .join('\n\n');
        }

        return yrIdx === 1
          ? [
              fmtSemesterBlock(
                'FIRST YEAR — FIRST SEMESTER',
                subs.filter((s) => s.sectionKey === 'y1_s1')
              ),
              fmtSemesterBlock(
                'FIRST YEAR — SECOND SEMESTER',
                subs.filter((s) => s.sectionKey === 'y1_s2')
              ),
            ]
              .filter(Boolean)
              .join('\n\n')
          : [
              fmtSemesterBlock(
                'SECOND YEAR — FIRST SEMESTER',
                subs.filter((s) => s.sectionKey === 'y2_s1')
              ),
              fmtSemesterBlock(
                'SECOND YEAR — SECOND SEMESTER',
                subs.filter((s) => s.sectionKey === 'y2_s2')
              ),
            ]
              .filter(Boolean)
              .join('\n\n');
      };

      const courseColumnText = rowIsBtc
        ? `${row.course || course.course_name}${row.batch ? `\n${row.batch}` : ''}`
        : row.course || course.course_name;

      return [
        row.roll_no,
        `${row.first_name || ''} ${row.last_name || ''}`.trim(),
        courseColumnText,
        `Preach: ${dev.preaching ? 'Yes' : 'No'}\nHost: ${dev.hosting ? 'Yes' : 'No'}\nSing: ${
          dev.singing ? 'Yes' : 'No'
        }\nAttend: ${dev.attendance_score ?? 0}/20`,
        fmtYear(1) || 'No subjects',
        fmtYear(2) || 'No subjects',
      ];
    });

    autoTable(doc, {
      head: [
        [
          'Roll No',
          'Student Name',
          'Course / Batch',
          'Morning Devotion',
          'First Year (Sem 1 & 2)',
          'Second Year (Sem 1 & 2)',
        ],
      ],
      body: rowsPdf,
      startY: 18,
      theme: 'grid',
      styles: { fontSize: 7, cellPadding: 4 },
      headStyles: { fillColor: [37, 99, 235] },
    });

    applyJsPdfWatermark(doc);
    doc.save('Academic_Records_Summary.pdf');
  };

  const activeStudentIsBtc = isBtcCourse(
    activeStudent?.course || resolvedCourse.course_name
  );

  return (
    <div className="ae-centered-page">
      <div className="ae-main-shell-card">
        {/* Top Blue Accent Bar + Gradient Header matching Screen 1 */}
        <div className="ae-hero-header">
          <div>
            <h2 className="ae-hero-title">Academic Evaluations &amp; Devotions</h2>
            <p className="ae-hero-subtitle">
              Subjects fetched directly from PostgreSQL organized by Year and Semester for{' '}
              {activeStudent?.course || resolvedCourse.course_name}.
            </p>
          </div>
          <span className="ae-access-badge">{roleBadgeLabel}</span>
        </div>

        <form ref={formCardRef} onSubmit={handleSubmit} className="form-card ae-inner-form">
          {isStaff && (
            <div className="input-group student-select-group">
              <div className="student-picker-card">
                <div className="student-picker-single-row">
                  <div className="student-picker-col student-picker-col--course">
                    <label htmlFor="picker-course-filter" className="student-select-label">
                      Course
                    </label>
                    <select
                      id="picker-course-filter"
                      value={pickerCourseFilter}
                      onChange={(e) => setPickerCourseFilter(e.target.value)}
                      className="student-picker-select"
                    >
                      <option value="ALL">All Courses</option>
                      {filterCourseOptions.map((opt) => (
                        <option key={opt.key} value={opt.label}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Show Batch filter only when BTC is selected */}
                  {showPickerBatchFilter && (
                    <div className="student-picker-col student-picker-col--batch">
                      <label htmlFor="picker-batch-filter" className="student-select-label">
                        Batch
                      </label>
                      <select
                        id="picker-batch-filter"
                        value={pickerBatchFilter}
                        onChange={(e) => setPickerBatchFilter(e.target.value)}
                        className="student-picker-select"
                      >
                        <option value="ALL">All Batches</option>
                        {pickerAvailableBatches.map((b) => (
                          <option key={b} value={b}>
                            {b}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  <div className="student-picker-col student-picker-col--student">
                    <StudentSearchSelect
                      inputId="academic-student-select"
                      label={
                        <span className="student-select-label">
                          Select Student{' '}
                          <span className="telugu-label">
                            జాబితా నుండి విద్యార్థిని ఎంచుకోండి
                          </span>
                        </span>
                      }
                      placeholder="-- Choose student or search Roll No / name --"
                      searchPlaceholder="Search Roll No, student name, or district..."
                      students={pickerFilteredStudents}
                      selectedStudentId={selectedStudentId || ''}
                      onSelectStudent={(id) => handleStudentSelect(id)}
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {!selectedStudentId ? (
            <div className="locked-card">
              <h4>
                {loadingStudents ? 'Loading Student Directory...' : 'Select a Student'}
              </h4>
            </div>
          ) : (
            <div className="eval-form-content">
              {activeStudent && (
                <>
                  <div className="ae-record-title-row">
                    <h3 className="ae-record-heading">
                      Academic Record (Roll No: {activeStudent.roll_no})
                    </h3>
                    <span className="ae-record-status-pill">Active Student Record</span>
                  </div>

                  <div className="active-student-banner">
                    <div className="banner-item">
                      <span className="banner-label">Student</span>
                      <span className="banner-value">
                        {[
                          activeStudent.title_prefix,
                          activeStudent.first_name,
                          activeStudent.last_name,
                        ]
                          .filter(Boolean)
                          .join(' ')}{' '}
                        <span className="banner-id">({activeStudent.roll_no})</span>
                      </span>
                    </div>
                    <div className="banner-item">
                      <span className="banner-label">
                        {activeStudentIsBtc ? 'Course & Batch' : 'Course'}
                      </span>
                      <span className="banner-value">
                        {activeStudent.course || resolvedCourse.course_name}
                        {activeStudentIsBtc && activeStudent.batch
                          ? ` • ${activeStudent.batch}`
                          : ''}
                      </span>
                    </div>
                    <div className="banner-item">
                      <span className="banner-label">District</span>
                      <span className="banner-value">{activeStudent.district || '—'}</span>
                    </div>
                    <div className="banner-item">
                      <span className="banner-label">Phone</span>
                      <span className="banner-value">{activeStudent.phone || '—'}</span>
                    </div>
                  </div>
                </>
              )}

              {/* Single-line Year & Semester selector tabs */}
              <div className="topic-group-tabs single-line-tabs" role="tablist">
                {courseSections.map((sec) => {
                  const count = activeCourseSubjects.filter(
                    (s) => s.sectionKey === sec.section_key
                  ).length;
                  const compactLabel = sec.label
                    .replace('First Year — First Semester', 'Year 1 • Sem 1')
                    .replace('First Year — Second Semester', 'Year 1 • Sem 2')
                    .replace('Second Year — First Semester', 'Year 2 • Sem 1')
                    .replace('Second Year — Second Semester', 'Year 2 • Sem 2');

                  return (
                    <button
                      key={sec.section_key}
                      type="button"
                      role="tab"
                      aria-selected={activeSectionKey === sec.section_key}
                      className={`topic-group-tab tab-ot single-line-tab-btn ${
                        activeSectionKey === sec.section_key ? 'active' : ''
                      }`}
                      onClick={() => setActiveSectionKey(sec.section_key)}
                    >
                      <span className="topic-tab-badge">{sec.badge_code}</span>
                      <span>{compactLabel}</span>
                      <span className="topic-tab-count">({count})</span>
                    </button>
                  );
                })}
              </div>

              <div className="eval-filter-toolbar">
                <label htmlFor="eval-subject-status-filter" className="sr-only">
                  Filter subject status
                </label>
                <select
                  id="eval-subject-status-filter"
                  className="filter-select"
                  value={subjectStatusFilter}
                  onChange={(e) => setSubjectStatusFilter(e.target.value)}
                >
                  <option value="ALL">All Subject Statuses</option>
                  <option value="EXAM_YES">Exam Written: Yes</option>
                  <option value="EXAM_NO">Exam Written: Pending</option>
                  <option value="NOTES_YES">Notes Submitted: Yes</option>
                  <option value="NOTES_NO">Notes Submitted: Pending</option>
                  <option value="VIDEO_YES">PDF / Video Uploaded</option>
                </select>

                <label htmlFor="eval-subject-keyword-filter" className="sr-only">
                  Filter subjects by keyword
                </label>
                <input
                  id="eval-subject-keyword-filter"
                  type="text"
                  className="filter-search-input"
                  placeholder={`Filter ${activeSectionCard.category.label} subjects...`}
                  value={subjectKeywordFilter}
                  onChange={(e) => setSubjectKeywordFilter(e.target.value)}
                />
              </div>

              {curriculumError && (
                <div className="locked-card error-card">
                  <strong>Database Error:</strong> {curriculumError}
                </div>
              )}

              {!loadingCurriculum && (
                <CategorySubjectCard
                  key={activeSectionCard.category.key}
                  category={activeSectionCard.category}
                  subjects={activeSectionCard.subjects}
                  evaluationsMap={studentEvaluations}
                  onChange={handleFieldChange}
                  isCollapsed={!!collapsedSections[activeSectionCard.category.key]}
                  onToggle={(k) =>
                    setCollapsedSections((prev) => ({ ...prev, [k]: !prev[k] }))
                  }
                  readOnly={!canEditEvaluations}
                />
              )}

              <MorningDevotionSection
                devotion={morningDevotion}
                onChange={handleDevotionChange}
                readOnly={!canEditEvaluations}
              />

              {statusMessage.text && (
                <div
                  className={`eval-status-banner ${
                    statusMessage.type === 'error' ? 'is-error' : 'is-success'
                  }`}
                  role="status"
                >
                  {statusMessage.text}
                </div>
              )}

              {canEditEvaluations && (
                <div className="submit-eval-footer">
                  <button type="submit" className="submit-eval-btn" disabled={saving}>
                    <span className="submit-btn-icon">✓</span>
                    <span>
                      {saving
                        ? 'Saving Evaluations...'
                        : `Save Academic Evaluations & Devotions (${
                            activeStudent?.roll_no || `#${selectedStudentId}`
                          })`}
                    </span>
                  </button>
                </div>
              )}
            </div>
          )}
        </form>

        <div className="summary-section">
          <div className="summary-header-wrapper">
            <div>
              <h3 className="summary-section-title">
                Year, Semester &amp; Devotion Summary
              </h3>
              <p className="summary-section-sub">
                Pulled from PostgreSQL `courses`, `course_sections`, and `course_subjects`.
              </p>
            </div>
            <div className="summary-controls-group">
              <span className="records-count-badge">
                Showing {searchedGridRows.length} of {effectiveStudents.length}
              </span>
              <button
                type="button"
                onClick={exportSectionToPDF}
                className="pdf-download-btn"
              >
                Download PDF
              </button>
            </div>
          </div>

          {isStaff && (
            <div className="grid-filter-bar">
              <label htmlFor="grid-student-search" className="sr-only">
                Search students
              </label>
              <input
                id="grid-student-search"
                type="text"
                placeholder="Search Roll No, name, district, or phone..."
                value={gridSearchTerm}
                onChange={(e) => setGridSearchTerm(e.target.value)}
                className="grid-search-input"
              />
              <label htmlFor="grid-course-filter" className="sr-only">
                Filter by course
              </label>
              <select
                id="grid-course-filter"
                value={gridCourseFilter}
                onChange={(e) => setGridCourseFilter(e.target.value)}
                className="grid-filter-select"
              >
                <option value="ALL">All Courses</option>
                {filterCourseOptions.map((opt) => (
                  <option key={opt.key} value={opt.label}>
                    {opt.label}
                  </option>
                ))}
              </select>

              {/* Show Batch filter only when BTC is selected */}
              {showGridBatchFilter && (
                <>
                  <label htmlFor="grid-batch-filter" className="sr-only">
                    Filter by batch
                  </label>
                  <select
                    id="grid-batch-filter"
                    value={gridBatchFilter}
                    onChange={(e) => setGridBatchFilter(e.target.value)}
                    className="grid-filter-select"
                  >
                    <option value="ALL">All Batches</option>
                    {availableBatches.map((b) => (
                      <option key={b} value={b}>
                        {b}
                      </option>
                    ))}
                  </select>
                </>
              )}

              <label htmlFor="grid-status-filter" className="sr-only">
                Filter by progress status
              </label>
              <select
                id="grid-status-filter"
                value={gridEvalStatusFilter}
                onChange={(e) => setGridEvalStatusFilter(e.target.value)}
                className="grid-filter-select"
              >
                <option value="ALL">All Progress Statuses</option>
                <option value="EXAM_COMPLETED">Has Exam Written</option>
                <option value="EXAM_PENDING">No Exam Written Yet</option>
                <option value="NOTES_COMPLETED">Has Notes Submitted</option>
                <option value="DEVOTION_RECORDED">Has Morning Devotion</option>
              </select>
            </div>
          )}

          <div className="summary-table-container">
            <div className="table-wrapper">
              <table className="summary-table">
                <thead>
                  <tr>
                    <th>Roll No</th>
                    <th>Student Details</th>
                    <th>Morning Devotion</th>
                    <th>First Year</th>
                    <th>Second Year</th>
                    <th className="text-center-cell">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {searchedGridRows.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="no-data">
                        {loadingStudents
                          ? 'Loading student records...'
                          : 'No matching student records.'}
                      </td>
                    </tr>
                  ) : (
                    searchedGridRows.map((row) => {
                      const dev = allStudentsDevotionsMap[row.id] || {};
                      const isCurrent = Number(selectedStudentId) === Number(row.id);
                      const rowIsBtc = isBtcCourse(row.course);
                      const courseLabel =
                        row.course || resolveCourse(row.course).course_name;

                      return (
                        <tr key={row.id} className={isCurrent ? 'active-summary-row' : ''}>
                          <td className="id-cell">{row.roll_no}</td>
                          <td>
                            <div className="student-name-primary">
                              {[row.title_prefix, row.first_name, row.last_name]
                                .filter(Boolean)
                                .join(' ')}
                            </div>
                            <div className="student-meta-secondary">
                              {rowIsBtc && row.batch
                                ? `${row.batch} • ${courseLabel}`
                                : courseLabel}
                            </div>
                          </td>
                          <td className="devotion-summary-cell">
                            <div>
                              Preach: <strong>{dev.preaching ? 'Yes' : 'No'}</strong>
                            </div>
                            <div>
                              Host: <strong>{dev.hosting ? 'Yes' : 'No'}</strong>
                            </div>
                            <div>
                              Sing: <strong>{dev.singing ? 'Yes' : 'No'}</strong>
                            </div>
                            <div className="devotion-score-pill">
                              Score: {dev.attendance_score ?? 0}/20
                            </div>
                          </td>
                          <td>{renderYearSummaryJSX(row, 1)}</td>
                          <td>{renderYearSummaryJSX(row, 2)}</td>
                          <td className="text-center-cell">
                            <button
                              type="button"
                              onClick={() => {
                                handleStudentSelect(row.id);
                                if (typeof handleEdit === 'function')
                                  handleEdit(row, 'academics');
                                formCardRef.current?.scrollIntoView({
                                  behavior: 'smooth',
                                  block: 'start',
                                });
                              }}
                              className={`evaluate-action-btn ${
                                isCurrent ? 'selected' : ''
                              }`}
                            >
                              {isCurrent
                                ? 'Selected'
                                : canEditEvaluations
                                  ? 'Evaluate'
                                  : 'View'}
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}