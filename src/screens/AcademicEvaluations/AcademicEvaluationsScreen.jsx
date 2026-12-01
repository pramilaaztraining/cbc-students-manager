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
 * Fetches professors from `public.professors` and subject mappings from
 * `public.professor_subjects` + `public.subjects` in PostgreSQL, displays them
 * per student, and lets Admin, Faculty, and Batch-Admitted Students edit and
 * submit notes, exam written status, class attendance, permissions (0-20),
 * videos, and morning devotions.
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
  // Admin, Faculty, and Batch-Admitted Students can edit and submit evaluations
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

  const [professorsList, setProfessorsList] = useState([]);
  const [professorSubjects, setProfessorSubjects] = useState([]);
  const [configError, setConfigError] = useState('');
  const [loadingConfig, setLoadingConfig] = useState(true);

  const [selectedStudentId, setSelectedStudentId] = useState(null);
  const [studentEvaluations, setStudentEvaluations] = useState({});
  const [morningDevotion, setMorningDevotion] = useState(DEFAULT_DEVOTION_STATE);

  const [allStudentsEvalsMap, setAllStudentsEvalsMap] = useState({});
  const [allStudentsDevotionsMap, setAllStudentsDevotionsMap] = useState({});
  const [gridSearchTerm, setGridSearchTerm] = useState('');

  const [collapsedProfessors, setCollapsedProfessors] = useState({});
  const [saving, setSaving] = useState(false);

  const toggleProfessorCollapse = (profId) => {
    setCollapsedProfessors((prev) => ({
      ...prev,
      [profId]: !prev[profId],
    }));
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
          setConfigError((prev) =>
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
    if (!isStaff && rows.length > 0 && !selectedStudentId) {
      handleStudentSelect(rows[0].id);
    }
  }, [formData?.id, isStaff, rows, selectedStudentId, handleStudentSelect]);

  // Re-hydrate subject entries when professorSubjects finishes loading after student selection
  useEffect(() => {
    if (selectedStudentId && professorSubjects.length > 0) {
      setStudentEvaluations((prev) => {
        const existingArray = Object.values(prev);
        return buildEvaluationsMap(existingArray);
      });
    }
  }, [selectedStudentId, professorSubjects, buildEvaluationsMap]);

  // Fetch summary evaluations & devotions across visible students
  useEffect(() => {
    if (!rows || rows.length === 0) return;

    rows.forEach(async (row) => {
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
  }, [rows, fetchWithAuth]);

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
        alert(`Academic evaluations and Morning Devotion saved for Student #${selectedStudentId}.`);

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
          <strong>{sub.subject_label}</strong>
          <div className="sub-summary-prof">Prof: {prof.lecturer_name}</div>
          Exam:
          <span
            style={{
              color: ex === 'Yes' ? '#16a34a' : '#dc2626',
              fontWeight: 'bold',
            }}
          >
            [{ex}]
          </span>{' '}
          Notes:
          <span
            style={{
              color: n === 'Yes' ? '#16a34a' : '#dc2626',
              fontWeight: 'bold',
            }}
          >
            [{n}]
          </span>{' '}
          Classes:
          <span
            style={{
              color: cl === 'Yes' ? '#16a34a' : '#dc2626',
              fontWeight: 'bold',
            }}
          >
            [{cl}]
          </span>{' '}
          Perm:{p}
          <br />
          <span
            style={{ color: ev.video_file_name ? '#16a34a' : '#94a3b8' }}
            title={vid}
          >
            Video: {vid}
          </span>
        </div>
      );
    });
  };

  const searchedGridRows = useMemo(() => {
    const query = gridSearchTerm.trim().toLowerCase();
    return (rows || []).filter((row) => {
      if (!query) return true;
      const fullName = `${row.first_name || ''} ${row.last_name || ''}`.toLowerCase();
      const district = (row.district || '').toLowerCase();
      return (
        fullName.includes(query) ||
        district.includes(query) ||
        String(row.id).includes(query)
      );
    });
  }, [rows, gridSearchTerm]);

  const activeStudent = useMemo(() => {
    if (!selectedStudentId) return null;
    return rows.find((r) => Number(r.id) === Number(selectedStudentId)) || null;
  }, [rows, selectedStudentId]);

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
      'District',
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
        row.district || 'N/A',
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
              ? 'View professor and subject details per student, submit notes & exam written status, track permissions (0-20) and videos, and record morning devotions.'
              : 'Update and submit your exam written status, notes submitted, class attendance, permissions (0-20), video submissions, and morning devotion records.'}
          </p>
        </div>
        <span
          className={`role-access-badge ${
            canEditEvaluations ? 'editable' : 'readonly'
          }`}
        >
          {isStaff
            ? `Access: ${userRole.toUpperCase()} (Submission Enabled)`
            : canEditEvaluations
            ? 'Admitted Student — Submission Enabled'
            : 'Guest — Read-Only View'}
        </span>
      </div>

      {/* Per-Student Evaluation & Devotion Form */}
      <form ref={formCardRef} onSubmit={handleSubmit} className="form-card">
        {isStaff && (
          <div className="input-group">
            <StudentSelectDropdown
              rows={rows}
              selectedStudentId={selectedStudentId || ''}
              onStudentChange={handleStudentSelect}
            />
          </div>
        )}

        {!selectedStudentId ? (
          <div className="locked-card">
            <h4>Academic Evaluations Locked</h4>
            <p>
              {isStaff
                ? 'Please select a student above (or click Evaluate in the summary table below) to view professor and subject details.'
                : 'Your student profile is being loaded. Complete your profile in Section 1 if not yet created.'}
            </p>
          </div>
        ) : (
          <div className="eval-form-content">
            {/* Active Student Summary Strip */}
            {activeStudent && (
              <div className="active-student-banner">
                <div>
                  <strong>Student:</strong>{' '}
                  {[
                    activeStudent.title_prefix,
                    activeStudent.first_name,
                    activeStudent.last_name,
                  ]
                    .filter(Boolean)
                    .join(' ')}{' '}
                  (#{activeStudent.id})
                </div>
                <div>
                  <strong>Course / Batch:</strong> {activeStudent.course || '—'} •{' '}
                  {activeStudent.batch || '—'}
                </div>
                <div>
                  <strong>District:</strong> {activeStudent.district || '—'}
                </div>
              </div>
            )}

            {/* Practical Sub-Section: Morning Devotion */}
            <MorningDevotionSection
              devotion={morningDevotion}
              onChange={handleDevotionChange}
              readOnly={!canEditEvaluations}
            />

            {/* Diagnostic notice if /api/professors returned an error or empty list */}
            {configError && (
              <div className="locked-card" style={{ borderColor: '#fca5a5', color: '#b91c1c' }}>
                <strong>Database Configuration Error:</strong> {configError}
              </div>
            )}

            {!loadingConfig && !configError && professorsList.length === 0 && (
              <div className="locked-card">
                <strong>No Professors Found</strong>
                <p>
                  <code>/api/professors</code> returned 0 records. Verify that{' '}
                  <code>server.js</code> exposes <code>GET /api/professors</code> and{' '}
                  <code>public.professors</code> contains rows.
                </p>
              </div>
            )}

            {/* Render every professor from public.professors */}
            {professorsList.map((prof) => {
              const profSubjects = getSubjectsForProf(prof.professor_id);
              return (
                <ProfessorSubjectCard
                  key={prof.professor_id}
                  prof={prof}
                  subjects={profSubjects}
                  evaluationsMap={studentEvaluations}
                  onChange={handleFieldChange}
                  isCollapsed={!!collapsedProfessors[prof.professor_id]}
                  onToggle={toggleProfessorCollapse}
                  readOnly={!canEditEvaluations}
                />
              );
            })}

            {canEditEvaluations && professorsList.length > 0 && (
              <button
                type="submit"
                className="submit-eval-btn"
                disabled={saving}
              >
                {saving
                  ? 'Submitting Evaluations...'
                  : `Submit Academic Evaluations & Devotions [Student ID: ${selectedStudentId}]`}
              </button>
            )}
          </div>
        )}
      </form>

      {/* Summary Grid Across Students */}
      <div className="summary-section">
        <div className="summary-header-wrapper">
          <h3 style={{ margin: 0, color: '#1e293b', fontSize: '1.25rem' }}>
            {isStaff
              ? 'Student-Wise Professor, Subject & Devotion Summary'
              : 'Your Professor, Subject & Devotion Summary'}
          </h3>

          <div className="summary-controls-group">
            {isStaff && (
              <input
                type="text"
                placeholder="Search by name, district, ID..."
                value={gridSearchTerm}
                onChange={(e) => setGridSearchTerm(e.target.value)}
                className="grid-search-input"
              />
            )}

            <span className="records-count-badge">
              Records: {searchedGridRows.length}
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

        <div className="summary-table-container">
          <div className="table-wrapper">
            <table className="summary-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Student Name</th>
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
                      No student records found matching your search.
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
                        <td>#{row.id}</td>
                        <td style={{ fontWeight: '600' }}>
                          {row.first_name} {row.last_name}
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
                          <div>
                            Score:{' '}
                            <strong style={{ color: '#2563eb' }}>
                              {dev.attendance_score ?? 0}/20
                            </strong>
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
                            className="evaluate-action-btn"
                          >
                            {canEditEvaluations ? 'Evaluate' : 'View'}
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