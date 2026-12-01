import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import StudentSelectDropdown from '../CommonScreenComponents/StudentSelectDropdown';
import MorningDevotionSection from './MorningDevotionSection';
import ProfessorSubjectCard from './ProfessorSubjectCard';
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
 * - Fetches professors (`public.professors`) and subject mappings (`public.professor_subjects` + `public.subjects`)
 * - Automatically loads ALL students when logged in as `admin` or `faculty`
 * - Provides multi-criteria filtering for both professor/subject cards and the student summary table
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

  // Professors and subjects catalog from PostgreSQL
  const [professorsList, setProfessorsList] = useState([]);
  const [professorSubjects, setProfessorSubjects] = useState([]);
  const [configError, setConfigError] = useState('');
  const [loadingConfig, setLoadingConfig] = useState(true);

  // Active student selection & evaluation form state
  const [selectedStudentId, setSelectedStudentId] = useState(null);
  const [studentEvaluations, setStudentEvaluations] = useState({});
  const [morningDevotion, setMorningDevotion] = useState(DEFAULT_DEVOTION_STATE);

  // Form-level professor & subject filters
  const [selectedProfFilter, setSelectedProfFilter] = useState('ALL');
  const [subjectStatusFilter, setSubjectStatusFilter] = useState('ALL');
  const [subjectKeywordFilter, setSubjectKeywordFilter] = useState('');

  // Summary table cached records & filters
  const [allStudentsEvalsMap, setAllStudentsEvalsMap] = useState({});
  const [allStudentsDevotionsMap, setAllStudentsDevotionsMap] = useState({});
  const [gridSearchTerm, setGridSearchTerm] = useState('');
  const [gridBatchFilter, setGridBatchFilter] = useState('ALL');
  const [gridCourseFilter, setGridCourseFilter] = useState('ALL');
  const [gridEvalStatusFilter, setGridEvalStatusFilter] = useState('ALL');

  const [collapsedProfessors, setCollapsedProfessors] = useState({});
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

  const toggleProfessorCollapse = (profId) => {
    setCollapsedProfessors((prev) => ({
      ...prev,
      [profId]: !prev[profId],
    }));
  };

  const setAllProfessorsCollapsed = (collapsedState) => {
    const next = {};
    professorsList.forEach((p) => {
      next[p.professor_id] = collapsedState;
    });
    setCollapsedProfessors(next);
  };

  // Load professors and professor-subject mappings from PostgreSQL
  useEffect(() => {
    let isMounted = true;
    setLoadingConfig(true);
    setConfigError('');

    Promise.all([
      fetchWithAuth('/api/professors'),
      fetchWithAuth('/api/professor-subjects'),
    ])
      .then(async ([profRes, subRes]) => {
        if (!isMounted) return;

        if (!profRes.ok) {
          const errBody = await parseJsonSafely(profRes).catch(() => ({}));
          setConfigError(
            errBody.error || `Failed to load professors (HTTP ${profRes.status})`
          );
          setProfessorsList([]);
        } else {
          const profData = await parseJsonSafely(profRes);
          setProfessorsList(Array.isArray(profData) ? profData : []);
        }

        if (!subRes.ok) {
          const errBody = await parseJsonSafely(subRes).catch(() => ({}));
          setConfigError(
            (prev) =>
              prev ||
              errBody.error ||
              `Failed to load professor subjects (HTTP ${subRes.status})`
          );
          setProfessorSubjects([]);
        } else {
          const subData = await parseJsonSafely(subRes);
          setProfessorSubjects(Array.isArray(subData) ? subData : []);
        }
      })
      .catch((err) => {
        if (!isMounted) return;
        console.error('Error loading professors and subjects:', err);
        setConfigError(err.message || 'Network error loading professors & subjects.');
      })
      .finally(() => {
        if (isMounted) setLoadingConfig(false);
      });

    return () => {
      isMounted = false;
    };
  }, [fetchWithAuth]);

  // Filter subjects mapped to a specific professor_id
  const getSubjectsForProf = useCallback(
    (profId) =>
      professorSubjects.filter(
        (sub) => Number(sub.professor_id) === Number(profId)
      ),
    [professorSubjects]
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
      professorSubjects.forEach((sub) => {
        const matched =
          mapById[Number(sub.subject_id)] ||
          (sub.subject_key ? mapByKey[String(sub.subject_key)] : null) ||
          {};

        hydratedMap[sub.subject_id] = {
          subject_id: sub.subject_id,
          subject_key: sub.subject_key,
          subject_label: sub.subject_label,
          professor_id: sub.professor_id,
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
    [professorSubjects]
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

  // Re-hydrate subject entries when professorSubjects finishes loading after student selection
  useEffect(() => {
    if (selectedStudentId && professorSubjects.length > 0) {
      setStudentEvaluations((prev) => {
        const existingArray = Object.values(prev);
        return buildEvaluationsMap(existingArray);
      });
    }
  }, [selectedStudentId, professorSubjects, buildEvaluationsMap]);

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

  // Filtered professors & subjects inside the active evaluation form
  const filteredProfessorSections = useMemo(() => {
    const keyword = subjectKeywordFilter.trim().toLowerCase();

    return professorsList
      .filter(
        (prof) =>
          selectedProfFilter === 'ALL' ||
          String(prof.professor_id) === String(selectedProfFilter)
      )
      .map((prof) => {
        const allProfSubs = getSubjectsForProf(prof.professor_id);
        const filteredSubs = allProfSubs.filter((sub) => {
          const ev = studentEvaluations[sub.subject_id] || {};

          if (keyword) {
            const labelMatch = (sub.subject_label || '').toLowerCase().includes(keyword);
            const keyMatch = (sub.subject_key || '').toLowerCase().includes(keyword);
            if (!labelMatch && !keyMatch) return false;
          }

          if (subjectStatusFilter === 'EXAM_YES' && !ev.exam) return false;
          if (subjectStatusFilter === 'EXAM_NO' && ev.exam) return false;
          if (subjectStatusFilter === 'NOTES_YES' && !ev.notes) return false;
          if (subjectStatusFilter === 'NOTES_NO' && ev.notes) return false;
          if (subjectStatusFilter === 'VIDEO_YES' && !ev.video_file_name) return false;

          return true;
        });

        return {
          prof,
          allSubjectsCount: allProfSubs.length,
          subjects: filteredSubs,
        };
      })
      .filter((section) => {
        if (subjectKeywordFilter.trim() || subjectStatusFilter !== 'ALL') {
          return section.subjects.length > 0;
        }
        return true;
      });
  }, [
    professorsList,
    selectedProfFilter,
    subjectKeywordFilter,
    subjectStatusFilter,
    getSubjectsForProf,
    studentEvaluations,
  ]);

  // Distinct batches and courses for summary table filter dropdowns
  const availableBatches = useMemo(() => {
    const set = new Set();
    effectiveStudents.forEach((s) => {
      if (s.batch && String(s.batch).trim()) set.add(String(s.batch).trim());
    });
    return Array.from(set).sort();
  }, [effectiveStudents]);

  const availableCourses = useMemo(() => {
    const set = new Set();
    effectiveStudents.forEach((s) => {
      if (s.course && String(s.course).trim()) set.add(String(s.course).trim());
    });
    return Array.from(set).sort();
  }, [effectiveStudents]);

  // Filtered rows for the Student Summary Table
  const searchedGridRows = useMemo(() => {
    const query = gridSearchTerm.trim().toLowerCase();

    return effectiveStudents.filter((row) => {
      if (query) {
        const fullName = `${row.title_prefix || ''} ${row.first_name || ''} ${
          row.last_name || ''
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

  const renderProfSummaryJSX = (studentId, prof) => {
    const studentEvals = allStudentsEvalsMap[studentId] || {};
    const subjects = getSubjectsForProf(prof.professor_id);

    if (subjects.length === 0) return <span className="no-data">No subjects mapped</span>;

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
          <div className="sub-summary-prof">Prof: {prof.lecturer_name}</div>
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
            Video: {vid}
          </div>
        </div>
      );
    });
  };

  const activeStudent = useMemo(() => {
    if (!selectedStudentId) return null;
    return (
      effectiveStudents.find((r) => Number(r.id) === Number(selectedStudentId)) || null
    );
  }, [effectiveStudents, selectedStudentId]);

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
      ...professorsList.map((p) => p.lecturer_name),
    ];

    const tableRows = searchedGridRows.map((row) => {
      const dev = allStudentsDevotionsMap[row.id] || {};
      const devString = `Preach: ${dev.preaching ? 'Yes' : 'No'}\nHost: ${
        dev.hosting ? 'Yes' : 'No'
      }\nSing: ${dev.singing ? 'Yes' : 'No'}\nAttend: ${dev.attendance_score ?? 0}/20`;

      return [
        row.id,
        `${row.first_name || ''} ${row.last_name || ''}`,
        `${row.batch || 'N/A'}\n${row.course || 'N/A'}`,
        devString,
        ...professorsList.map((prof) => {
          const studentEvals = allStudentsEvalsMap[row.id] || {};
          const subjects = getSubjectsForProf(prof.professor_id);

          if (subjects.length === 0) return 'No subjects';

          return subjects
            .map((sub) => {
              const ev = studentEvals[sub.subject_id] || {};
              const ex = ev.exam ? 'Yes' : 'No';
              const n = ev.notes ? 'Yes' : 'No';
              const cl = ev.classes ? 'Yes' : 'No';
              const p = ev.permissions || '0';
              const vid = ev.video_file_name || 'None';

              return `${sub.subject_label}: Exam:[${ex}] Notes:[${n}] Classes:[${cl}] Perm:${p} Video:${vid}`;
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
              ? 'Manage evaluations across all students: filter by professor, subject status, batch, or course, and record exam, notes, attendance, permissions, videos, and morning devotions.'
              : 'Update and submit your exam written status, notes submitted, class attendance, permissions (0-20), video submissions, and morning devotion records.'}
          </p>
        </div>
        <div className="intro-badges-cluster">
          {isStaff && (
            <span className="staff-total-badge">
              Total Students: {effectiveStudents.length}
            </span>
          )}
          <span
            className={`role-access-badge ${
              canEditEvaluations ? 'editable' : 'readonly'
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

            {/* Practical Sub-Section: Morning Devotion */}
            <MorningDevotionSection
              devotion={morningDevotion}
              onChange={handleDevotionChange}
              readOnly={!canEditEvaluations}
            />

            {/* Single-Line Filter & Collapse Bar for Professors & Subjects */}
            <div className="eval-filter-toolbar">
              <select
                className="filter-select"
                value={selectedProfFilter}
                onChange={(e) => setSelectedProfFilter(e.target.value)}
                aria-label="Filter by Professor"
              >
                <option value="ALL">All Professors ({professorsList.length})</option>
                {professorsList.map((p) => (
                  <option key={p.professor_id} value={p.professor_id}>
                    {p.lecturer_name}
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
                <option value="VIDEO_YES">Video Uploaded</option>
              </select>

              <input
                type="text"
                className="filter-search-input"
                placeholder="Filter subjects (e.g., Pentateuch, Homiletics)..."
                value={subjectKeywordFilter}
                onChange={(e) => setSubjectKeywordFilter(e.target.value)}
              />

              <div className="toolbar-collapse-actions">
                <button
                  type="button"
                  className="secondary-mini-btn"
                  onClick={() => setAllProfessorsCollapsed(false)}
                >
                  Expand All
                </button>
                <button
                  type="button"
                  className="secondary-mini-btn"
                  onClick={() => setAllProfessorsCollapsed(true)}
                >
                  Collapse All
                </button>
              </div>
            </div>

            {/* Diagnostic notice if /api/professors returned an error or empty list */}
            {configError && (
              <div className="locked-card error-card">
                <strong>Database Configuration Error:</strong> {configError}
              </div>
            )}

            {!loadingConfig && !configError && professorsList.length === 0 && (
              <div className="locked-card">
                <strong>No Professors Found</strong>
                <p>
                  <code>/api/professors</code> returned 0 records. Verify that{' '}
                  <code>public.professors</code> contains rows in PostgreSQL.
                </p>
              </div>
            )}

            {!loadingConfig &&
              professorsList.length > 0 &&
              filteredProfessorSections.length === 0 && (
                <div className="locked-card">
                  <strong>No Matching Subjects</strong>
                  <p>No professor subjects match your active filter criteria.</p>
                </div>
              )}

            {/* Render Filtered Professors & Subjects */}
            {filteredProfessorSections.map(({ prof, subjects }) => (
              <ProfessorSubjectCard
                key={prof.professor_id}
                prof={prof}
                subjects={subjects}
                evaluationsMap={studentEvaluations}
                onChange={handleFieldChange}
                isCollapsed={!!collapsedProfessors[prof.professor_id]}
                onToggle={toggleProfessorCollapse}
                readOnly={!canEditEvaluations}
              />
            ))}

            {canEditEvaluations && professorsList.length > 0 && (
              <button
                type="submit"
                className="submit-eval-btn"
                disabled={saving}
              >
                {saving
                  ? 'Saving Evaluations...'
                  : `Save Academic Evaluations & Devotions [Student ID: ${selectedStudentId}]`}
              </button>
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
                ? 'All Students — Professor, Subject & Devotion Directory'
                : 'Your Professor, Subject & Devotion Summary'}
            </h3>
            <p className="summary-section-sub">
              {isStaff
                ? 'Showing all registered students. Use filters to narrow by batch, course, or evaluation completion.'
                : 'Overview of your subject evaluations and morning devotion status.'}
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
                  {professorsList.map((prof) => (
                    <th key={prof.professor_id}>
                      <div>{prof.lecturer_name}</div>
                      {prof.lecturer_key && (
                        <div className="th-subtext">({prof.lecturer_key})</div>
                      )}
                    </th>
                  ))}
                  <th style={{ textAlign: 'center' }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {searchedGridRows.length === 0 ? (
                  <tr>
                    <td colSpan={professorsList.length + 4} className="no-data">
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
                        {professorsList.map((prof) => (
                          <td key={prof.professor_id}>
                            {renderProfSummaryJSX(row.id, prof)}
                          </td>
                        ))}
                        <td style={{ textAlign: 'center' }}>
                          <button
                            type="button"
                            onClick={() => handleSelectStudentFromTable(row)}
                            className={`evaluate-action-btn ${
                              isCurrentRow ? 'selected' : ''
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