import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import StudentSelectDropdown from '../CommonScreenComponents/StudentSelectDropdown';
import MorningDevotionSection from './MorningDevotionSection';
import ProfessorSubjectCard from './ProfessorSubjectCard';
import './AcademicEvaluationsScreen.css';
import { apiFetch, parseJsonSafely } from '../../utils/api';

// Default blank state for the Morning Devotion practical section
const DEFAULT_DEVOTION_STATE = {
  preaching: false,
  hosting: false,
  singing: false,
  attendance_score: 0,
};

export default function AcademicEvaluationsScreen({
  formData,
  rows = [],
  handleEdit,
  currentUser,
  authorizedApiFetch,
}) {
  // Normalize active role ('admin', 'faculty', 'student', 'anonymous')
  const userRole = (
    currentUser?.role || (currentUser?.is_anonymous ? 'anonymous' : '')
  ).toLowerCase();

  // Only Admin and Faculty can modify evaluations, devotions, or browse all students
  const canEditEvaluations = ['admin', 'faculty'].includes(userRole);

  // Use authenticated fetch wrapper when provided, falling back to standard apiFetch
  const fetchWithAuth = useCallback(
    (endpoint, options = {}) => {
      if (typeof authorizedApiFetch === 'function') {
        return authorizedApiFetch(endpoint, options);
      }
      return apiFetch(endpoint, options);
    },
    [authorizedApiFetch]
  );

  // Master professor & subject configuration loaded from backend
  const [professorsList, setProfessorsList] = useState([]);
  const [professorSubjects, setProfessorSubjects] = useState([]);

  // Active student being viewed or evaluated
  const [selectedStudentId, setSelectedStudentId] = useState(null);

  // Subject-by-subject evaluation state and Morning Devotion state for the active student
  const [studentEvaluations, setStudentEvaluations] = useState({});
  const [morningDevotion, setMorningDevotion] = useState(DEFAULT_DEVOTION_STATE);

  // Cached evaluations and devotions across students for the summary grid & PDF export
  const [allStudentsEvalsMap, setAllStudentsEvalsMap] = useState({});
  const [allStudentsDevotionsMap, setAllStudentsDevotionsMap] = useState({});
  const [gridSearchTerm, setGridSearchTerm] = useState('');

  // Track collapsed state for each lecturer accordion card (false = expanded by default)
  const [collapsedProfessors, setCollapsedProfessors] = useState({});
  const [saving, setSaving] = useState(false);

  const toggleProfessorCollapse = (profId) => {
    setCollapsedProfessors((prev) => ({
      ...prev,
      [profId]: !prev[profId],
    }));
  };

  // Load professors and their mapped subjects on mount
  useEffect(() => {
    let isMounted = true;
    Promise.all([
      fetchWithAuth('/api/professors').then(async (res) =>
        res.ok ? parseJsonSafely(res) : []
      ),
      fetchWithAuth('/api/professor-subjects').then(async (res) =>
        res.ok ? parseJsonSafely(res) : []
      ),
    ])
      .then(([profData, subData]) => {
        if (!isMounted) return;
        setProfessorsList(Array.isArray(profData) ? profData : []);
        setProfessorSubjects(Array.isArray(subData) ? subData : []);
      })
      .catch((err) => console.error('Error fetching professor/subject configuration:', err));

    return () => {
      isMounted = false;
    };
  }, [fetchWithAuth]);

  // Helper: filter subjects belonging to a specific professor
  const getSubjectsForProf = useCallback(
    (profId) =>
      professorSubjects.filter(
        (sub) => String(sub.professor_id) === String(profId)
      ),
    [professorSubjects]
  );

  // Load a specific student's evaluations and Morning Devotion record into the form
  const handleStudentSelect = useCallback(
    async (studentId) => {
      if (!studentId) {
        setSelectedStudentId(null);
        setStudentEvaluations({});
        setMorningDevotion(DEFAULT_DEVOTION_STATE);
        return;
      }

      setSelectedStudentId(studentId);

      // Initialize default entries for every configured subject
      const initialMap = {};
      professorSubjects.forEach((sub) => {
        initialMap[sub.subject_id] = {
          subject_id: sub.subject_id,
          professor_id: sub.professor_id,
          exam: false,
          notes: false,
          classes: false,
          permissions: '0',
          video_file_name: '',
        };
      });

      try {
        const res = await fetchWithAuth(`/api/evaluations/${studentId}`);
        if (res.ok) {
          const data = await parseJsonSafely(res);
          if (Array.isArray(data)) {
            data.forEach((item) => {
              initialMap[item.subject_id] = {
                ...initialMap[item.subject_id],
                ...item,
              };
            });
          }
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

      setStudentEvaluations(initialMap);
    },
    [professorSubjects, fetchWithAuth]
  );

  // Automatically select student when navigated via "Evaluate" button or logged in as a Student
  useEffect(() => {
    if (formData?.id && Number(formData.id) !== Number(selectedStudentId)) {
      handleStudentSelect(formData.id);
      return;
    }
    if (!canEditEvaluations && rows.length > 0 && !selectedStudentId) {
      handleStudentSelect(rows[0].id);
    }
  }, [formData?.id, canEditEvaluations, rows, selectedStudentId, handleStudentSelect]);

  // Fetch summary evaluation & devotion maps for all visible student rows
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
              evalsMap[item.subject_id] = item;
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

  // Update subject-level checkbox, permissions count (0-20), or uploaded video file name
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
        [fieldName]: value,
      },
    }));
  };

  // Update Morning Devotion checkboxes or attendance score (0-20)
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

  // Save evaluations and Morning Devotion records (Admin & Faculty only)
  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!canEditEvaluations) {
      alert('Only Admin and Faculty users can save or edit academic evaluations.');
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
        alert('Academic evaluations & Morning Devotion saved successfully!');

        // Refresh cached summary maps for the updated student
        const refreshedRes = await fetchWithAuth(`/api/evaluations/${selectedStudentId}`);
        if (refreshedRes.ok) {
          const freshData = await parseJsonSafely(refreshedRes);
          const evalsMap = {};
          if (Array.isArray(freshData)) {
            freshData.forEach((item) => {
              evalsMap[item.subject_id] = item;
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

  // Render compact subject summary inside the Academic & Devotion Summary table
  const renderProfSummaryJSX = (studentId, profId) => {
    const studentEvals = allStudentsEvalsMap[studentId] || {};
    const subjects = getSubjectsForProf(profId);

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
          <strong>{sub.subject_label}</strong>
          <br />
          Ex:
          <span
            style={{
              color: ex === 'Yes' ? '#16a34a' : '#dc2626',
              fontWeight: 'bold',
            }}
          >
            [{ex}]
          </span>{' '}
          N:
          <span
            style={{
              color: n === 'Yes' ? '#16a34a' : '#dc2626',
              fontWeight: 'bold',
            }}
          >
            [{n}]
          </span>{' '}
          Cl:
          <span
            style={{
              color: cl === 'Yes' ? '#16a34a' : '#dc2626',
              fontWeight: 'bold',
            }}
          >
            [{cl}]
          </span>{' '}
          P:{p}
          <br />
          <span
            style={{ color: ev.video_file_name ? '#16a34a' : '#94a3b8' }}
            title={vid}
          >
            Vid: {vid}
          </span>
        </div>
      );
    });
  };

  // Filter summary table rows (for students, rows already contains only their own record)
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

  // Export visible summary table to landscape PDF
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

              return `${sub.subject_label}: Ex:[${ex}] N:[${n}] Cl:[${cl}] P:${p} Vid:${vid}`;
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
      {/* Page Header & Active Role Badge */}
      <div className="section-intro-bar">
        <div className="section-intro">
          <h2>Section 2: Academic Evaluations</h2>
          <p className="subtitle">
            {canEditEvaluations
              ? 'Manage student subject evaluations, permissions limit (0-20), video uploads, and morning devotions.'
              : 'View your batch-admitted subject evaluations, permissions, and morning devotion records.'}
          </p>
        </div>
        <span className={`role-access-badge ${canEditEvaluations ? 'editable' : 'readonly'}`}>
          {canEditEvaluations
            ? `Access: ${userRole.toUpperCase()} (Edit Enabled)`
            : 'Admitted Student — Read-Only View'}
        </span>
      </div>

      {/* Main Evaluation & Morning Devotion Form */}
      <form onSubmit={handleSubmit} className="form-card">
        {canEditEvaluations && (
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
              {canEditEvaluations
                ? 'Please select a student above to evaluate.'
                : 'Your student profile is being loaded. Complete your profile in Section 1 if not yet created.'}
            </p>
          </div>
        ) : (
          <div className="eval-form-content">
            {/* Morning Devotion Practical Sub-Section */}
            <MorningDevotionSection
              devotion={morningDevotion}
              onChange={handleDevotionChange}
              readOnly={!canEditEvaluations}
            />

            {/* Reusable Professor & Subject Accordion Cards */}
            {professorsList.map((prof) => {
              const profSubjects = getSubjectsForProf(prof.professor_id);
              if (profSubjects.length === 0) return null;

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

            {canEditEvaluations && (
              <button type="submit" className="submit-eval-btn" disabled={saving}>
                {saving
                  ? 'Saving Academic Evaluations...'
                  : `Save Academic Evaluations & Devotions [ID: ${selectedStudentId}]`}
              </button>
            )}
          </div>
        )}
      </form>

      {/* Summary Table Grid & Search */}
      <div className="summary-section">
        <div className="summary-header-wrapper">
          <h3 style={{ margin: 0, color: '#1e293b', fontSize: '1.25rem' }}>
            {canEditEvaluations
              ? 'Academic & Devotion Summary'
              : 'Your Academic & Devotion Summary'}
          </h3>

          <div className="summary-controls-group">
            {canEditEvaluations && (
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
                    <th key={prof.professor_id}>{prof.lecturer_name}</th>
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
                    return (
                      <tr key={row.id}>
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
                            {renderProfSummaryJSX(row.id, prof.professor_id)}
                          </td>
                        ))}
                        <td style={{ textAlign: 'center' }}>
                          <button
                            type="button"
                            onClick={() => handleEdit(row, 'academics')}
                            className="evaluate-action-btn"
                          >
                            {canEditEvaluations ? 'Evaluate' : 'View Details'}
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