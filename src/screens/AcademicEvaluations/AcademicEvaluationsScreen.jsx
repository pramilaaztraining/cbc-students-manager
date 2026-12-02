import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import StudentSelectDropdown from '../CommonScreenComponents/StudentSelectDropdown';
import MorningDevotionSection from './MorningDevotionSection';
import CategorySubjectCard from './CategorySubjectCard';
import {
  SUBJECT_CATEGORIES,
  STUDENT_COURSES,
  resolveSubjectCategory,
  resolveSubjectTeluguName,
  getSemestersForCourse,
  resolveSubjectSemester,
} from './SubjectCategories';
import './AcademicEvaluationsScreen.css';
import { apiFetch, parseJsonSafely } from '../../utils/api';

const DEFAULT_DEVOTION_STATE = {
  preaching: false,
  hosting: false,
  singing: false,
  attendance_score: 0,
};

/**
 * Section 2: Academic Evaluations Screen
 * - Organizes subjects strictly by Bible Category (Old Testament, New Testament, Life of Christ)
 *   and Course-based Semester with Telugu subject names
 * - Syncs Course Filter dropdown with actual student creation course options
 * - Supports PDF & Video file uploads per subject
 * - Displays Practical - Morning Devotion below the subject category cards
 * - Automatically loads ALL students when logged in as `admin` or `faculty`
 */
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

  const fetchWithAuth = useCallback(
    (endpoint, options = {}) => {
      if (typeof authorizedApiFetch === 'function') {
        return authorizedApiFetch(endpoint, options);
      }
      return apiFetch(endpoint, options);
    },
    [authorizedApiFetch]
  );

  // Full student roster (ensures Admin & Faculty always see all students from PostgreSQL)
  const [staffStudentsList, setStaffStudentsList] = useState([]);
  const [loadingStudents, setLoadingStudents] = useState(false);

  // Subjects catalog from PostgreSQL
  const [subjectsCatalog, setSubjectsCatalog] = useState([]);
  const [configError, setConfigError] = useState('');
  const [loadingConfig, setLoadingConfig] = useState(true);

  // Active student selection & evaluation form state
  const [selectedStudentId, setSelectedStudentId] = useState(null);
  const [studentEvaluations, setStudentEvaluations] = useState({});
  const [morningDevotion, setMorningDevotion] = useState(DEFAULT_DEVOTION_STATE);

  // Form-level Category, Semester & Subject Status filters
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState('ALL');
  const [selectedSemesterFilter, setSelectedSemesterFilter] = useState('ALL');
  const [subjectStatusFilter, setSubjectStatusFilter] = useState('ALL');
  const [subjectKeywordFilter, setSubjectKeywordFilter] = useState('');

  // Summary table cached records & filters
  const [allStudentsEvalsMap, setAllStudentsEvalsMap] = useState({});
  const [allStudentsDevotionsMap, setAllStudentsDevotionsMap] = useState({});
  const [gridSearchTerm, setGridSearchTerm] = useState('');
  const [gridBatchFilter, setGridBatchFilter] = useState('ALL');
  const [gridCourseFilter, setGridCourseFilter] = useState('ALL');
  const [gridEvalStatusFilter, setGridEvalStatusFilter] = useState('ALL');

  const [collapsedCategories, setCollapsedCategories] = useState({});
  const [saving, setSaving] = useState(false);

  // Load ALL students directly from /api/students when user is Admin or Faculty
  useEffect(() => {
    let isMounted = true;

    if (!isStaff) {
      setStaffStudentsList([]);
      return;
    }

    setLoadingStudents(true);
    fetchWithAuth('/api/students')
      .then(async (res) => {
        if (!isMounted) return;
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
        if (isMounted) setLoadingStudents(false);
      });

    return () => {
      isMounted = false;
    };
  }, [isStaff, fetchWithAuth]);

  // Effective student list: all students for Admin/Faculty, or own student row for Student
  const effectiveStudents = useMemo(() => {
    if (isStaff) {
      if (staffStudentsList.length > 0) return staffStudentsList;
      return Array.isArray(rows) ? rows : [];
    }
    return Array.isArray(rows) ? rows : [];
  }, [isStaff, staffStudentsList, rows]);

  const activeStudent = useMemo(() => {
    if (!selectedStudentId) return null;
    return (
      effectiveStudents.find((r) => Number(r.id) === Number(selectedStudentId)) || null
    );
  }, [effectiveStudents, selectedStudentId]);

  const activeCourseName = activeStudent?.course || formData?.course || 'BTC';

  const availableSemestersForActiveCourse = useMemo(
    () => getSemestersForCourse(activeCourseName),
    [activeCourseName]
  );

  // Reset semester filter if the newly selected student's course has fewer semesters
  useEffect(() => {
    if (
      selectedSemesterFilter !== 'ALL' &&
      !availableSemestersForActiveCourse.includes(selectedSemesterFilter)
    ) {
      setSelectedSemesterFilter('ALL');
    }
  }, [availableSemestersForActiveCourse, selectedSemesterFilter]);

  const toggleCategoryCollapse = (categoryKey) => {
    setCollapsedCategories((prev) => ({
      ...prev,
      [categoryKey]: !prev[categoryKey],
    }));
  };

  const setAllCategoriesCollapsed = (collapsedState) => {
    const next = {};
    SUBJECT_CATEGORIES.forEach((cat) => {
      next[cat.key] = collapsedState;
    });
    setCollapsedCategories(next);
  };

  // Load subjects catalog from PostgreSQL (`/api/professor-subjects`)
  useEffect(() => {
    let isMounted = true;
    setLoadingConfig(true);
    setConfigError('');

    fetchWithAuth('/api/professor-subjects')
      .then(async (subRes) => {
        if (!isMounted) return;

        if (!subRes.ok) {
          const errBody = await parseJsonSafely(subRes).catch(() => ({}));
          setConfigError(
            errBody.error || `Failed to load subjects (HTTP ${subRes.status})`
          );
          setSubjectsCatalog([]);
        } else {
          const subData = await parseJsonSafely(subRes);
          const uniqueMap = new Map();
          if (Array.isArray(subData)) {
            subData.forEach((item) => {
              if (
                item?.subject_id !== undefined &&
                !uniqueMap.has(Number(item.subject_id))
              ) {
                uniqueMap.set(Number(item.subject_id), item);
              }
            });
          }
          setSubjectsCatalog(Array.from(uniqueMap.values()));
        }
      })
      .catch((err) => {
        if (!isMounted) return;
        console.error('Error loading subjects:', err);
        setConfigError(err.message || 'Network error loading subjects.');
      })
      .finally(() => {
        if (isMounted) setLoadingConfig(false);
      });

    return () => {
      isMounted = false;
    };
  }, [fetchWithAuth]);

  // Enrich subjects with Bible Category, Telugu Name & Course-based Semester
  const enrichedSubjectsForCourse = useCallback(
    (courseName) => {
      const categoryCounts = {};
      return subjectsCatalog.map((sub) => {
        const category = resolveSubjectCategory(sub);
        const idx = categoryCounts[category.key] || 0;
        categoryCounts[category.key] = idx + 1;

        const assignedSemester = resolveSubjectSemester(sub, courseName, idx);
        return {
          ...sub,
          teluguName: resolveSubjectTeluguName(sub),
          categoryKey: category.key,
          categoryLabel: category.label,
          assignedSemester,
        };
      });
    },
    [subjectsCatalog]
  );

  // Merge saved student evaluation array with full subject catalog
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
            mapByKey[String(item.subject_key)] = item;
          }
        });
      }

      const hydratedMap = {};
      subjectsCatalog.forEach((sub) => {
        const matched =
          mapById[Number(sub.subject_id)] ||
          (sub.subject_key ? mapByKey[String(sub.subject_key)] : null) ||
          {};

        hydratedMap[sub.subject_id] = {
          subject_id: sub.subject_id,
          subject_key: sub.subject_key,
          subject_label: sub.subject_label,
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

      return hydratedMap;
    },
    [subjectsCatalog]
  );

  // Fetch evaluations & devotion for the selected student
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
        const res = await fetchWithAuth(`/api/evaluations/${studentId}`);
        if (res.ok) {
          const data = await parseJsonSafely(res);
          setStudentEvaluations(buildEvaluationsMap(data));
        }

        const devRes = await fetchWithAuth(`/api/student-devotions/${studentId}`);
        if (devRes.ok) {
          const devData = await parseJsonSafely(devRes);
          if (devData && typeof devData === 'object') {
            setMorningDevotion({
              preaching: Boolean(devData.preaching),
              hosting: Boolean(devData.hosting),
              singing: Boolean(devData.singing),
              attendance_score: Number(devData.attendance_score || 0),
            });
          } else {
            setMorningDevotion(DEFAULT_DEVOTION_STATE);
          }
        }
      } catch (err) {
        console.error('Error fetching student evaluation details:', err);
      }
    },
    [buildEvaluationsMap, fetchWithAuth]
  );

  // Auto-select student when navigated via Edit/Evaluate or logged in as Student
  useEffect(() => {
    if (formData?.id && Number(formData.id) !== Number(selectedStudentId)) {
      handleStudentSelect(formData.id);
      return;
    }
    if (!isStaff && effectiveStudents.length > 0 && !selectedStudentId) {
      handleStudentSelect(effectiveStudents[0].id);
    }
  }, [
    formData?.id,
    isStaff,
    effectiveStudents,
    selectedStudentId,
    handleStudentSelect,
  ]);

  // Re-hydrate subject entries when subjectsCatalog finishes loading after student selection
  useEffect(() => {
    if (selectedStudentId && subjectsCatalog.length > 0) {
      setStudentEvaluations((prev) => {
        const existingArray = Object.values(prev);
        return buildEvaluationsMap(existingArray);
      });
    }
  }, [selectedStudentId, subjectsCatalog, buildEvaluationsMap]);

  // Fetch summary evaluations & devotions across all effective students
  useEffect(() => {
    if (!effectiveStudents || effectiveStudents.length === 0) return;

    effectiveStudents.forEach(async (row) => {
      try {
        const res = await fetchWithAuth(`/api/evaluations/${row.id}`);
        if (res.ok) {
          const data = await parseJsonSafely(res);
          const evalsMap = {};
          if (Array.isArray(data)) {
            data.forEach((item) => {
              if (item?.subject_id !== undefined) {
                evalsMap[item.subject_id] = item;
              }
            });
          }
          setAllStudentsEvalsMap((prev) => ({ ...prev, [row.id]: evalsMap }));
        }

        const devRes = await fetchWithAuth(`/api/student-devotions/${row.id}`);
        if (devRes.ok) {
          const devData = await parseJsonSafely(devRes);
          if (devData) {
            setAllStudentsDevotionsMap((prev) => ({ ...prev, [row.id]: devData }));
          }
        }
      } catch (err) {
        console.error(`Error fetching summary records for student ID ${row.id}:`, err);
      }
    });
  }, [effectiveStudents, fetchWithAuth]);

  const handleFieldChange = (subjectId, fieldName, value) => {
    if (!canEditEvaluations) return;

    if (fieldName === 'permissions') {
      const numVal = Number(value);
      if (!Number.isNaN(numVal)) {
        if (numVal < 0) value = '0';
        if (numVal > 20) value = '20';
      }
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
      const numVal = Number(value);
      if (!Number.isNaN(numVal)) {
        if (numVal < 0) value = 0;
        if (numVal > 20) value = 20;
      }
    }
    setMorningDevotion((prev) => ({ ...prev, [field]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!canEditEvaluations) {
      alert('Only Admin, Faculty, or Batch-Admitted Students can submit academic evaluations.');
      return;
    }
    if (!selectedStudentId) return;

    const evaluationsArray = Object.values(studentEvaluations);
    setSaving(true);

    try {
      const res = await fetchWithAuth(`/api/evaluations/${selectedStudentId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ evaluations: evaluationsArray }),
      });

      const devRes = await fetchWithAuth(`/api/student-devotions/${selectedStudentId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(morningDevotion),
      });

      if (res.ok && devRes.ok) {
        alert(
          `Academic evaluations and Morning Devotion saved for Student #${selectedStudentId}.`
        );

        const refreshedRes = await fetchWithAuth(`/api/evaluations/${selectedStudentId}`);
        if (refreshedRes.ok) {
          const freshData = await parseJsonSafely(refreshedRes);
          const evalsMap = {};
          if (Array.isArray(freshData)) {
            freshData.forEach((item) => {
              if (item?.subject_id !== undefined) {
                evalsMap[item.subject_id] = item;
              }
            });
          }
          setAllStudentsEvalsMap((prev) => ({ ...prev, [selectedStudentId]: evalsMap }));
        }

        const refreshedDevRes = await fetchWithAuth(
          `/api/student-devotions/${selectedStudentId}`
        );
        if (refreshedDevRes.ok) {
          const freshDevData = await parseJsonSafely(refreshedDevRes);
          setAllStudentsDevotionsMap((prev) => ({
            ...prev,
            [selectedStudentId]: freshDevData,
          }));
        }
      } else {
        const errEval = !res.ok ? await parseJsonSafely(res).catch(() => ({})) : {};
        const errDev = !devRes.ok ? await parseJsonSafely(devRes).catch(() => ({})) : {};
        alert(errEval.error || errDev.error || 'Failed to save academic details.');
      }
    } catch (err) {
      console.error('Error saving evaluations:', err);
      alert(err.message || 'Error saving academic evaluations.');
    } finally {
      setSaving(false);
    }
  };

  // Filtered Bible Categories & Semester-assigned Subjects inside the active evaluation form
  const filteredCategorySections = useMemo(() => {
    const keyword = subjectKeywordFilter.trim().toLowerCase();
    const enrichedList = enrichedSubjectsForCourse(activeCourseName);

    return SUBJECT_CATEGORIES.filter(
      (cat) =>
        selectedCategoryFilter === 'ALL' || cat.key === selectedCategoryFilter
    )
      .map((cat) => {
        const categorySubjects = enrichedList.filter(
          (sub) => sub.categoryKey === cat.key
        );

        const filteredSubs = categorySubjects.filter((sub) => {
          const ev = studentEvaluations[sub.subject_id] || {};

          if (
            selectedSemesterFilter !== 'ALL' &&
            sub.assignedSemester !== selectedSemesterFilter
          ) {
            return false;
          }

          if (keyword) {
            const labelMatch = (sub.subject_label || '').toLowerCase().includes(keyword);
            const teluguMatch = (sub.teluguName || '').toLowerCase().includes(keyword);
            const keyMatch = (sub.subject_key || '').toLowerCase().includes(keyword);
            const semMatch = (sub.assignedSemester || '').toLowerCase().includes(keyword);
            if (!labelMatch && !teluguMatch && !keyMatch && !semMatch) return false;
          }

          if (subjectStatusFilter === 'EXAM_YES' && !ev.exam) return false;
          if (subjectStatusFilter === 'EXAM_NO' && ev.exam) return false;
          if (subjectStatusFilter === 'NOTES_YES' && !ev.notes) return false;
          if (subjectStatusFilter === 'NOTES_NO' && ev.notes) return false;
          if (subjectStatusFilter === 'VIDEO_YES' && !ev.video_file_name) return false;

          return true;
        });

        return {
          category: cat,
          subjects: filteredSubs,
        };
      })
      .filter((section) => {
        if (
          subjectKeywordFilter.trim() ||
          subjectStatusFilter !== 'ALL' ||
          selectedSemesterFilter !== 'ALL'
        ) {
          return section.subjects.length > 0;
        }
        return true;
      });
  }, [
    enrichedSubjectsForCourse,
    activeCourseName,
    selectedCategoryFilter,
    selectedSemesterFilter,
    subjectKeywordFilter,
    subjectStatusFilter,
    studentEvaluations,
  ]);

  // Distinct batches for summary table filter dropdown
  const availableBatches = useMemo(() => {
    const set = new Set();
    effectiveStudents.forEach((s) => {
      if (s.batch && String(s.batch).trim()) set.add(String(s.batch).trim());
    });
    return Array.from(set).sort();
  }, [effectiveStudents]);

  // Courses synced with actual student creation course options + any DB records
  const availableCourses = useMemo(() => {
    const courseSet = new Set(STUDENT_COURSES);
    effectiveStudents.forEach((s) => {
      if (s.course && String(s.course).trim()) {
        courseSet.add(String(s.course).trim());
      }
    });
    return Array.from(courseSet);
  }, [effectiveStudents]);

  // Filtered rows for the Student Summary Table
  const searchedGridRows = useMemo(() => {
    const query = gridSearchTerm.trim().toLowerCase();

    return effectiveStudents.filter((row) => {
      if (query) {
        const fullName = `${row.title_prefix || ''} ${row.first_name || ''} ${row.last_name || ''
          }`.toLowerCase();
        const district = (row.district || '').toLowerCase();
        const phone = (row.phone || '').toLowerCase();
        const matchesText =
          fullName.includes(query) ||
          district.includes(query) ||
          phone.includes(query) ||
          String(row.id).includes(query);
        if (!matchesText) return false;
      }

      if (gridBatchFilter !== 'ALL' && String(row.batch || '').trim() !== gridBatchFilter) {
        return false;
      }

      if (
        gridCourseFilter !== 'ALL' &&
        String(row.course || '').trim() !== gridCourseFilter
      ) {
        return false;
      }

      if (gridEvalStatusFilter !== 'ALL') {
        const evalMap = allStudentsEvalsMap[row.id] || {};
        const evalList = Object.values(evalMap);
        const hasAnyExam = evalList.some((ev) => Boolean(ev.exam));
        const hasAnyNotes = evalList.some((ev) => Boolean(ev.notes));
        const dev = allStudentsDevotionsMap[row.id] || {};
        const hasDevotion =
          Boolean(dev.preaching || dev.hosting || dev.singing) ||
          Number(dev.attendance_score || 0) > 0;

        if (gridEvalStatusFilter === 'EXAM_COMPLETED' && !hasAnyExam) return false;
        if (gridEvalStatusFilter === 'EXAM_PENDING' && hasAnyExam) return false;
        if (gridEvalStatusFilter === 'NOTES_COMPLETED' && !hasAnyNotes) return false;
        if (gridEvalStatusFilter === 'DEVOTION_RECORDED' && !hasDevotion) return false;
      }

      return true;
    });
  }, [
    effectiveStudents,
    gridSearchTerm,
    gridBatchFilter,
    gridCourseFilter,
    gridEvalStatusFilter,
    allStudentsEvalsMap,
    allStudentsDevotionsMap,
  ]);

  const resetGridFilters = () => {
    setGridSearchTerm('');
    setGridBatchFilter('ALL');
    setGridCourseFilter('ALL');
    setGridEvalStatusFilter('ALL');
  };

  const renderCategorySummaryJSX = (row, category) => {
    const studentEvals = allStudentsEvalsMap[row.id] || {};
    const enrichedList = enrichedSubjectsForCourse(row.course);
    const subjects = enrichedList.filter(
      (sub) => sub.categoryKey === category.key
    );

    if (subjects.length === 0) return <span className="no-data">No subjects</span>;

    return subjects.map((sub) => {
      const ev = studentEvals[sub.subject_id] || {};
      const ex = ev.exam ? 'Yes' : 'No';
      const n = ev.notes ? 'Yes' : 'No';
      const cl = ev.classes ? 'Yes' : 'No';
      const p = ev.permissions || '0';
      const vid = ev.video_file_name ? ev.video_file_name : 'None';

      return (
        <div key={sub.subject_id} className="sub-summary-item">
          <div className="sub-summary-title">{sub.subject_label}</div>
          <div className="sub-summary-prof">
            {sub.teluguName ? `${sub.teluguName} • ` : ''}
            {sub.assignedSemester}
          </div>
          <div className="sub-summary-pills">
            <span className={`status-pill ${ev.exam ? 'yes' : 'no'}`}>
              Exam: {ex}
            </span>
            <span className={`status-pill ${ev.notes ? 'yes' : 'no'}`}>
              Notes: {n}
            </span>
            <span className={`status-pill ${ev.classes ? 'yes' : 'no'}`}>
              Classes: {cl}
            </span>
            <span className="status-pill neutral">Perm: {p}</span>
          </div>
          <div
            className={`sub-summary-video ${ev.video_file_name ? 'has-video' : ''}`}
            title={vid}
          >
            File: {vid}
          </div>
        </div>
      );
    });
  };

  const handleSelectStudentFromTable = (row) => {
    handleStudentSelect(row.id);
    if (typeof handleEdit === 'function') {
      handleEdit(row, 'academics');
    }
    formCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const exportSectionToPDF = () => {
    const doc = new jsPDF('landscape');
    doc.setFontSize(14);
    doc.text('CBC Management - Academic Records & Devotion Summary', 14, 12);

    const tableColumns = [
      'ID',
      'Student Name',
      'Batch / Course',
      'Morning Devotion',
      ...SUBJECT_CATEGORIES.map((c) => c.label),
    ];

    const tableRows = searchedGridRows.map((row) => {
      const dev = allStudentsDevotionsMap[row.id] || {};
      const devString = `Preach: ${dev.preaching ? 'Yes' : 'No'}\nHost: ${dev.hosting ? 'Yes' : 'No'
        }\nSing: ${dev.singing ? 'Yes' : 'No'}\nAttend: ${dev.attendance_score ?? 0}/20`;

      const enrichedList = enrichedSubjectsForCourse(row.course);

      return [
        row.id,
        `${row.first_name || ''} ${row.last_name || ''}`,
        `${row.batch || 'N/A'}\n${row.course || 'N/A'}`,
        devString,
        ...SUBJECT_CATEGORIES.map((cat) => {
          const studentEvals = allStudentsEvalsMap[row.id] || {};
          const subjects = enrichedList.filter(
            (sub) => sub.categoryKey === cat.key
          );

          if (subjects.length === 0) return 'No subjects';

          return subjects
            .map((sub) => {
              const ev = studentEvals[sub.subject_id] || {};
              const ex = ev.exam ? 'Yes' : 'No';
              const n = ev.notes ? 'Yes' : 'No';
              const cl = ev.classes ? 'Yes' : 'No';
              const p = ev.permissions || '0';
              const vid = ev.video_file_name || 'None';

              return `[${sub.assignedSemester}] ${sub.subject_label}: Exam:[${ex}] Notes:[${n}] Classes:[${cl}] Perm:${p} File:${vid}`;
            })
            .join('\n\n');
        }),
      ];
    });

    autoTable(doc, {
      head: [tableColumns],
      body: tableRows,
      startY: 18,
      theme: 'grid',
      styles: { fontSize: 7, cellPadding: 4 },
      headStyles: { fillColor: [37, 99, 235] },
    });

    doc.save('Academic_Records_Summary.pdf');
  };

  return (
    <div className="screen-section">
      {/* Header & Role Access Indicator */}
      <div className="section-intro-bar">
        <div className="section-intro">
          <h2>Section 2: Academic Evaluations</h2>
          <p className="subtitle">
            {isStaff
              ? 'Manage evaluations across all students organized by Subject Category (Old Testament, New Testament, Life of Christ) and course-wise semester.'
              : 'Update and submit your exam written status, notes submitted, class attendance, permissions (0-20), PDF/video submissions, and morning devotion records.'}
          </p>
        </div>
        <div className="intro-badges-cluster">
          {isStaff && (
            <span className="staff-total-badge">
              Total Students: {effectiveStudents.length}
            </span>
          )}
          <span
            className={`role-access-badge ${canEditEvaluations ? 'editable' : 'readonly'
              }`}
          >
            {isStaff
              ? `Access: ${userRole.toUpperCase()} (All Students)`
              : canEditEvaluations
                ? 'Admitted Student — Submission Enabled'
                : 'Guest — Read-Only View'}
          </span>
        </div>
      </div>

      {/* Per-Student Evaluation & Devotion Form */}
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
              {loadingStudents
                ? 'Loading Student Directory...'
                : 'Select a Student to Evaluate'}
            </h4>
            <p>
              {isStaff
                ? 'Choose any student from the dropdown above or click Evaluate on any row in the summary directory below.'
                : 'Your student profile is being loaded. Complete your profile in Section 1 if not yet created.'}
            </p>
          </div>
        ) : (
          <div className="eval-form-content">
            {/* Active Student Summary Strip */}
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
                    {activeStudent.course || '—'} • {activeStudent.batch || '—'}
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

            {/* Single-Line Filter & Collapse Bar for Subject Category, Semester & Status */}
            <div className="eval-filter-toolbar">
              <select
                className="filter-select"
                value={selectedCategoryFilter}
                onChange={(e) => setSelectedCategoryFilter(e.target.value)}
                aria-label="Filter by Subject Category"
              >
                <option value="ALL">All Categories ({SUBJECT_CATEGORIES.length})</option>
                {SUBJECT_CATEGORIES.map((cat) => (
                  <option key={cat.key} value={cat.key}>
                    {cat.label}
                  </option>
                ))}
              </select>

              <select
                className="filter-select"
                value={selectedSemesterFilter}
                onChange={(e) => setSelectedSemesterFilter(e.target.value)}
                aria-label="Filter by Semester"
              >
                <option value="ALL">
                  All Semesters ({activeCourseName})
                </option>
                {availableSemestersForActiveCourse.map((sem) => (
                  <option key={sem} value={sem}>
                    {sem}
                  </option>
                ))}
              </select>

              <select
                className="filter-select"
                value={subjectStatusFilter}
                onChange={(e) => setSubjectStatusFilter(e.target.value)}
                aria-label="Filter by Subject Status"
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
                placeholder="Filter subjects (English or Telugu)..."
                value={subjectKeywordFilter}
                onChange={(e) => setSubjectKeywordFilter(e.target.value)}
              />

              <div className="toolbar-collapse-actions">
                <button
                  type="button"
                  className="secondary-mini-btn"
                  onClick={() => setAllCategoriesCollapsed(false)}
                >
                  Expand All
                </button>
                <button
                  type="button"
                  className="secondary-mini-btn"
                  onClick={() => setAllCategoriesCollapsed(true)}
                >
                  Collapse All
                </button>
              </div>
            </div>

            {/* Diagnostic notice if subjects endpoint returned an error or empty list */}
            {configError && (
              <div className="locked-card error-card">
                <strong>Database Configuration Error:</strong> {configError}
              </div>
            )}

            {!loadingConfig && !configError && subjectsCatalog.length === 0 && (
              <div className="locked-card">
                <strong>No Subjects Found</strong>
                <p>
                  <code>/api/professor-subjects</code> returned 0 records. Verify that{' '}
                  <code>public.subjects</code> contains rows in PostgreSQL.
                </p>
              </div>
            )}

            {!loadingConfig &&
              subjectsCatalog.length > 0 &&
              filteredCategorySections.length === 0 && (
                <div className="locked-card">
                  <strong>No Matching Subjects</strong>
                  <p>No subjects match your active category, semester, or status filter.</p>
                </div>
              )}

            {/* Render Filtered Subject Categories */}
            {filteredCategorySections.map(({ category, subjects }) => (
              <CategorySubjectCard
                key={category.key}
                category={category}
                subjects={subjects}
                evaluationsMap={studentEvaluations}
                onChange={handleFieldChange}
                isCollapsed={!!collapsedCategories[category.key]}
                onToggle={toggleCategoryCollapse}
                readOnly={!canEditEvaluations}
              />
            ))}

            {/* Practical Sub-Section: Morning Devotion (Placed after Subject Categories) */}
            <MorningDevotionSection
              devotion={morningDevotion}
              onChange={handleDevotionChange}
              readOnly={!canEditEvaluations}
            />

            {canEditEvaluations && subjectsCatalog.length > 0 && (
              <div className="submit-eval-footer">
                <button
                  type="submit"
                  className="submit-eval-btn"
                  disabled={saving}
                >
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

      {/* Summary Grid Across All Students */}
      <div className="summary-section">
        <div className="summary-header-wrapper">
          <div>
            <h3 className="summary-section-title">
              {isStaff
                ? 'All Students — Subject Category, Semester & Devotion Directory'
                : 'Your Subject Category, Semester & Devotion Summary'}
            </h3>
            <p className="summary-section-sub">
              {isStaff
                ? 'Showing all registered students grouped by Bible subject categories and course semesters.'
                : 'Overview of your subject evaluations by category, semester, and morning devotion status.'}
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

        {/* Multi-Criteria Filter Bar for Staff Summary Directory */}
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
              aria-label="Filter by Batch"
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
              aria-label="Filter by Course"
            >
              <option value="ALL">All Courses</option>
              {availableCourses.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            <select
              value={gridEvalStatusFilter}
              onChange={(e) => setGridEvalStatusFilter(e.target.value)}
              className="grid-filter-select"
              aria-label="Filter by Evaluation Progress"
            >
              <option value="ALL">All Progress Statuses</option>
              <option value="EXAM_COMPLETED">Has Exam Written</option>
              <option value="EXAM_PENDING">No Exam Written Yet</option>
              <option value="NOTES_COMPLETED">Has Notes Submitted</option>
              <option value="DEVOTION_RECORDED">Has Morning Devotion</option>
            </select>

            {(gridSearchTerm ||
              gridBatchFilter !== 'ALL' ||
              gridCourseFilter !== 'ALL' ||
              gridEvalStatusFilter !== 'ALL') && (
                <button
                  type="button"
                  onClick={resetGridFilters}
                  className="reset-filters-btn"
                >
                  Reset Filters
                </button>
              )}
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
                  {SUBJECT_CATEGORIES.map((cat) => (
                    <th key={cat.key}>
                      <div>{cat.label}</div>
                      {cat.teluguLabel && (
                        <div className="th-subtext">({cat.teluguLabel})</div>
                      )}
                    </th>
                  ))}
                  <th style={{ textAlign: 'center' }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {searchedGridRows.length === 0 ? (
                  <tr>
                    <td colSpan={SUBJECT_CATEGORIES.length + 4} className="no-data">
                      {loadingStudents
                        ? 'Loading student records...'
                        : 'No student records found matching your filter criteria.'}
                    </td>
                  </tr>
                ) : (
                  searchedGridRows.map((row) => {
                    const dev = allStudentsDevotionsMap[row.id] || {};
                    const isCurrentRow =
                      Number(selectedStudentId) === Number(row.id);

                    return (
                      <tr
                        key={row.id}
                        className={isCurrentRow ? 'active-summary-row' : ''}
                      >
                        <td className="id-cell">#{row.id}</td>
                        <td>
                          <div className="student-name-primary">
                            {[row.title_prefix, row.first_name, row.last_name]
                              .filter(Boolean)
                              .join(' ')}
                          </div>
                          <div className="student-meta-secondary">
                            {row.batch || 'No Batch'} • {row.course || 'No Course'}
                          </div>
                          {row.district && (
                            <div className="student-meta-tertiary">
                              {row.district}
                            </div>
                          )}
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
                        {SUBJECT_CATEGORIES.map((cat) => (
                          <td key={cat.key}>
                            {renderCategorySummaryJSX(row, cat)}
                          </td>
                        ))}
                        <td style={{ textAlign: 'center' }}>
                          <button
                            type="button"
                            onClick={() => handleSelectStudentFromTable(row)}
                            className={`evaluate-action-btn ${isCurrentRow ? 'selected' : ''
                              }`}
                          >
                            {isCurrentRow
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
  );
}