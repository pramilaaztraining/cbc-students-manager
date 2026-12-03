import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import StudentSelectDropdown from '../CommonScreenComponents/StudentSelectDropdown';
import MorningDevotionSection from './MorningDevotionSection';
import CategorySubjectCard from './CategorySubjectCard';
import './AcademicEvaluationsScreen.css';
import { apiFetch, parseJsonSafely } from '../../utils/api';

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

  const [selectedStudentId, setSelectedStudentId] = useState(null);
  const [studentEvaluations, setStudentEvaluations] = useState({});
  const [morningDevotion, setMorningDevotion] = useState(DEFAULT_DEVOTION_STATE);

  // Year & Semester focus state
  const [selectedYearFilter, setSelectedYearFilter] = useState('ALL');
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
    if (isStaff && staffStudentsList.length > 0) return staffStudentsList;
    return Array.isArray(rows) ? rows : [];
  }, [isStaff, staffStudentsList, rows]);

  const activeStudent = useMemo(() => {
    if (!selectedStudentId) return null;
    return (
      effectiveStudents.find((r) => Number(r.id) === Number(selectedStudentId)) || null
    );
  }, [effectiveStudents, selectedStudentId]);

  // Resolve course row from `public.courses`
  const resolveCourse = useCallback(
    (courseName) => {
      if (!coursesList.length) {
        return { track_key: 'dth_bth', course_name: courseName || 'D.Th & B.Th' };
      }
      const norm = normalizeToken(courseName);
      if (!norm) return coursesList[0];

      const exact = coursesList.find(
        (c) =>
          normalizeToken(c.track_key) === norm ||
          normalizeToken(c.course_name) === norm ||
          (Array.isArray(c.course_aliases) &&
            c.course_aliases.some((alias) => normalizeToken(alias) === norm))
      );
      if (exact) return exact;

      const partial = coursesList.find(
        (c) =>
          norm.includes(normalizeToken(c.course_name)) ||
          (Array.isArray(c.course_aliases) &&
            c.course_aliases.some((alias) => norm.includes(normalizeToken(alias))))
      );
      return partial || coursesList[0];
    },
    [coursesList]
  );

  const activeCourseName = activeStudent?.course || formData?.course || 'D.Th & B.Th';
  const resolvedCourse = useMemo(
    () => resolveCourse(activeCourseName),
    [resolveCourse, activeCourseName]
  );

  // Sections for the resolved course from `public.course_sections`
  const courseSections = useMemo(
    () =>
      sectionsList
        .filter((sec) => sec.track_key === resolvedCourse.track_key)
        .sort((a, b) => (a.display_order || 0) - (b.display_order || 0)),
    [sectionsList, resolvedCourse.track_key]
  );

  // Subjects for the resolved course from `public.course_subjects`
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

  const visibleSections = useMemo(() => {
    if (selectedYearFilter === 'ALL') return courseSections;
    return courseSections.filter((sec) =>
      normalizeToken(sec.label).includes(normalizeToken(selectedYearFilter))
    );
  }, [courseSections, selectedYearFilter]);

  useEffect(() => {
    if (
      visibleSections.length > 0 &&
      !visibleSections.some((sec) => sec.section_key === activeSectionKey)
    ) {
      setActiveSectionKey(visibleSections[0].section_key);
    }
  }, [visibleSections, activeSectionKey]);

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

        hydrated[subId] = {
          subject_id: subId,
          subject_key: sub.subject_key,
          subject_label: sub.subject_name,
          exam: Boolean(matched.exam),
          notes: Boolean(matched.notes),
          classes: Boolean(matched.classes),
          permissions:
            matched.permissions !== undefined && matched.permissions !== null
              ? String(matched.permissions)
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
      if (!studentId) {
        setSelectedStudentId(null);
        setStudentEvaluations({});
        setMorningDevotion(DEFAULT_DEVOTION_STATE);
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
        }

        if (devRes.ok) {
          const devData = await parseJsonSafely(devRes);
          setMorningDevotion(
            devData && typeof devData === 'object'
              ? {
                  preaching: Boolean(devData.preaching),
                  hosting: Boolean(devData.hosting),
                  singing: Boolean(devData.singing),
                  attendance_score: Number(devData.attendance_score || 0),
                }
              : DEFAULT_DEVOTION_STATE
          );
        }
      } catch (err) {
        console.error('Error loading student evaluation details:', err);
      }
    },
    [buildEvaluationsMap, fetchWithAuth]
  );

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
          const map = {};
          if (Array.isArray(data)) {
            data.forEach((item) => {
              if (item?.subject_id !== undefined) map[item.subject_id] = item;
            });
          }
          setAllStudentsEvalsMap((prev) => ({ ...prev, [row.id]: map }));
        }

        if (devRes.ok) {
          const devData = await parseJsonSafely(devRes);
          if (devData) {
            setAllStudentsDevotionsMap((prev) => ({ ...prev, [row.id]: devData }));
          }
        }
      } catch (err) {
        console.error(`Error fetching summary for student ${row.id}:`, err);
      }
    });
  }, [effectiveStudents, fetchWithAuth]);

  const handleFieldChange = (subjectId, fieldName, value) => {
    if (!canEditEvaluations) return;
    if (fieldName === 'permissions') {
      const n = Number(value);
      if (!Number.isNaN(n)) value = String(Math.min(20, Math.max(0, n)));
    }
    setStudentEvaluations((prev) => ({
      ...prev,
      [subjectId]: {
        ...(prev[subjectId] || {}),
        subject_id: subjectId,
        [fieldName]: value,
      },
    }));
  };

  const handleDevotionChange = (field, value) => {
    if (!canEditEvaluations) return;
    if (field === 'attendance_score') {
      const n = Number(value);
      if (!Number.isNaN(n)) value = Math.min(20, Math.max(0, n));
    }
    setMorningDevotion((prev) => ({ ...prev, [field]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!canEditEvaluations || !selectedStudentId) return;

    const validIds = new Set(activeCourseSubjects.map((s) => Number(s.subject_id)));
    const payload = Object.values(studentEvaluations).filter((item) =>
      validIds.has(Number(item.subject_id))
    );

    setSaving(true);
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
          body: JSON.stringify(morningDevotion),
        }),
      ]);

      if (evalRes.ok && devRes.ok) {
        alert(`Saved evaluations and morning devotion for Student #${selectedStudentId}.`);
      } else {
        alert('Failed to save academic evaluations.');
      }
    } catch (err) {
      alert(err.message || 'Error saving evaluations.');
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

    return {
      category: {
        key: secObj.section_key,
        badge: secObj.badge_code,
        label: `${resolvedCourse.course_name} — ${secObj.label}`,
        teluguLabel: secObj.telugu_label || '',
      },
      subjects: filtered,
    };
  }, [
    courseSections,
    activeSectionKey,
    activeCourseSubjects,
    resolvedCourse.course_name,
    subjectKeywordFilter,
    studentEvaluations,
    subjectStatusFilter,
  ]);

  const availableBatches = useMemo(() => {
    const set = new Set();
    effectiveStudents.forEach((s) => {
      if (s.batch && String(s.batch).trim()) set.add(String(s.batch).trim());
    });
    return Array.from(set).sort();
  }, [effectiveStudents]);

  const searchedGridRows = useMemo(() => {
    const q = gridSearchTerm.trim().toLowerCase();
    return effectiveStudents.filter((row) => {
      if (q) {
        const name = `${row.title_prefix || ''} ${row.first_name || ''} ${
          row.last_name || ''
        }`.toLowerCase();
        const match =
          name.includes(q) ||
          (row.district || '').toLowerCase().includes(q) ||
          (row.phone || '').toLowerCase().includes(q) ||
          String(row.id).includes(q);
        if (!match) return false;
      }
      if (gridBatchFilter !== 'ALL' && String(row.batch || '').trim() !== gridBatchFilter) {
        return false;
      }
      if (
        gridCourseFilter !== 'ALL' &&
        resolveCourse(row.course).track_key !== resolveCourse(gridCourseFilter).track_key
      ) {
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
    gridBatchFilter,
    gridCourseFilter,
    gridEvalStatusFilter,
    resolveCourse,
    allStudentsEvalsMap,
    allStudentsDevotionsMap,
  ]);

  const renderYearSummaryJSX = (row, yearIndex) => {
    const evals = allStudentsEvalsMap[row.id] || {};
    const course = resolveCourse(row.course);
    const list = getSubjectsForTrack(course.track_key).filter((sub) => {
      if (course.track_key === 'btc') {
        return yearIndex === 1
          ? sub.assignedSemester === 'Semester 1' || sub.assignedSemester === 'Semester 2'
          : sub.assignedSemester === 'Semester 3' || sub.assignedSemester === 'Semester 4';
      }
      return yearIndex === 1
        ? String(sub.sectionKey).startsWith('y1_')
        : String(sub.sectionKey).startsWith('y2_');
    });

    if (!list.length) return <span className="no-data">No subjects</span>;

    return list.map((sub) => {
      const ev = evals[sub.subject_id] || {};
      return (
        <div key={sub.subject_id} className="sub-summary-item">
          <div className="sub-summary-title">{sub.subject_label}</div>
          <div className="sub-summary-prof">
            {sub.assignedSemester}
            {sub.teluguName ? ` • ${sub.teluguName}` : ''}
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
    });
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

      const fmtYear = (yrIdx) =>
        subs
          .filter((s) =>
            course.track_key === 'btc'
              ? yrIdx === 1
                ? ['Semester 1', 'Semester 2'].includes(s.assignedSemester)
                : ['Semester 3', 'Semester 4'].includes(s.assignedSemester)
              : yrIdx === 1
              ? String(s.sectionKey).startsWith('y1_')
              : String(s.sectionKey).startsWith('y2_')
          )
          .map((sub) => {
            const ev = evals[sub.subject_id] || {};
            return `[${sub.assignedSemester}] ${sub.subject_label}: Exam:[${
              ev.exam ? 'Yes' : 'No'
            }] Notes:[${ev.notes ? 'Yes' : 'No'}] Classes:[${
              ev.classes ? 'Yes' : 'No'
            }] Perm:${ev.permissions || '0'} File:${ev.video_file_name || 'None'}`;
          })
          .join('\n');

      return [
        row.id,
        `${row.first_name || ''} ${row.last_name || ''}`,
        `${row.batch || 'N/A'}\n${course.course_name}`,
        `Preach: ${dev.preaching ? 'Yes' : 'No'}\nHost: ${
          dev.hosting ? 'Yes' : 'No'
        }\nSing: ${dev.singing ? 'Yes' : 'No'}\nAttend: ${dev.attendance_score ?? 0}/20`,
        fmtYear(1) || 'No subjects',
        fmtYear(2) || 'No subjects',
      ];
    });

    autoTable(doc, {
      head: [
        [
          'ID',
          'Student Name',
          'Batch / Course',
          'Morning Devotion',
          'First Year',
          'Second Year',
        ],
      ],
      body: rowsPdf,
      startY: 18,
      theme: 'grid',
      styles: { fontSize: 7, cellPadding: 4 },
      headStyles: { fillColor: [37, 99, 235] },
    });

    doc.save('Academic_Records_Summary.pdf');
  };

  return (
    <div className="screen-section">
      <div className="section-intro-bar">
        <div className="section-intro">
          <h2>Section 2: Academic Evaluations</h2>
          <p className="subtitle">
            Subjects fetched directly from PostgreSQL organized by Year and Semester for{' '}
            {resolvedCourse.course_name}.
          </p>
        </div>
      </div>

      <form ref={formCardRef} onSubmit={handleSubmit} className="form-card">
        {isStaff && (
          <div className="input-group">
            <StudentSelectDropdown
              rows={effectiveStudents}
              selectedStudentId={selectedStudentId || ''}
              onStudentChange={handleStudentSelect}
            />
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
                    <span className="banner-id">(#{activeStudent.id})</span>
                  </span>
                </div>
                <div className="banner-item">
                  <span className="banner-label">Course &amp; Batch</span>
                  <span className="banner-value">
                    {resolvedCourse.course_name} • {activeStudent.batch || '—'}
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
            )}

            {resolvedCourse.track_key !== 'btc' && (
              <div className="topic-group-tabs" role="tablist">
                {['ALL', 'First Year', 'Second Year'].map((yr) => (
                  <button
                    key={yr}
                    type="button"
                    role="tab"
                    aria-selected={selectedYearFilter === yr}
                    className={`topic-group-tab ${selectedYearFilter === yr ? 'active' : ''}`}
                    onClick={() => setSelectedYearFilter(yr)}
                  >
                    <span>{yr === 'ALL' ? 'All Years' : yr}</span>
                  </button>
                ))}
              </div>
            )}

            <div className="topic-group-tabs" role="tablist">
              {visibleSections.map((sec) => {
                const count = activeCourseSubjects.filter(
                  (s) => s.sectionKey === sec.section_key
                ).length;
                return (
                  <button
                    key={sec.section_key}
                    type="button"
                    role="tab"
                    aria-selected={activeSectionKey === sec.section_key}
                    className={`topic-group-tab tab-ot ${
                      activeSectionKey === sec.section_key ? 'active' : ''
                    }`}
                    onClick={() => setActiveSectionKey(sec.section_key)}
                  >
                    <span className="topic-tab-badge">{sec.badge_code}</span>
                    <span>{sec.label}</span>
                    <span className="topic-tab-count">({count})</span>
                  </button>
                );
              })}
            </div>

            <div className="eval-filter-toolbar">
              <select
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

              <input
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

            {canEditEvaluations && (
              <div className="submit-eval-footer">
                <button type="submit" className="submit-eval-btn" disabled={saving}>
                  <span className="submit-btn-icon">✓</span>
                  <span>
                    {saving
                      ? 'Saving Evaluations...'
                      : `Save Academic Evaluations & Devotions (Student #${selectedStudentId})`}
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
            <input
              type="text"
              placeholder="Search name, district, phone, or ID..."
              value={gridSearchTerm}
              onChange={(e) => setGridSearchTerm(e.target.value)}
              className="grid-search-input"
            />
            <select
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
            <select
              value={gridCourseFilter}
              onChange={(e) => setGridCourseFilter(e.target.value)}
              className="grid-filter-select"
            >
              <option value="ALL">All Courses</option>
              {coursesList.map((c) => (
                <option key={c.track_key} value={c.course_name}>
                  {c.course_name}
                </option>
              ))}
            </select>
            <select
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
                  <th>ID</th>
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
                    return (
                      <tr key={row.id} className={isCurrent ? 'active-summary-row' : ''}>
                        <td className="id-cell">#{row.id}</td>
                        <td>
                          <div className="student-name-primary">
                            {[row.title_prefix, row.first_name, row.last_name]
                              .filter(Boolean)
                              .join(' ')}
                          </div>
                          <div className="student-meta-secondary">
                            {row.batch || 'No Batch'} •{' '}
                            {resolveCourse(row.course).course_name}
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
                            {isCurrent ? 'Selected' : canEditEvaluations ? 'Evaluate' : 'View'}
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
  );
}