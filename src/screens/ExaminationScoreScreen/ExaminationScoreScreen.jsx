import React, { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import './ExaminationScoreScreen.css';

const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:5000';

// Helper to get today's local date in YYYY-MM-DD format (avoids UTC timezone shift)
function getTodayLocalDate() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

// Helper to read logged-in user from prop or localStorage
function getLoggedInEmail(currentUser) {
  if (currentUser?.email) return currentUser.email;
  try {
    const storedUser = JSON.parse(localStorage.getItem('user') || localStorage.getItem('cbc_user') || 'null');
    if (storedUser?.email) return storedUser.email;
  } catch (e) {
    // ignore storage parse errors
  }
  return localStorage.getItem('userEmail') || localStorage.getItem('email') || '';
}

// Fisher-Yates shuffle so questions randomize on every page load / subject switch
function shuffleArray(list) {
  const arr = [...list];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

const ExaminationScoreScreen = ({ currentUser }) => {
  const [students, setStudents] = useState([]);
  const [allScoresMap, setAllScoresMap] = useState({});
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(false);
  const [viewMode, setViewMode] = useState('sheet'); // 'sheet' or 'exam'

  const subjectsList = [
    { id: 'pentateuch', label: 'PENTATECH' },
    { id: 'synoptic_gospel', label: 'SYNOPTIC GOSPEL' },
    { id: 'historical_books', label: 'HISTORICAL BOOKS' },
    { id: 'life_of_christ', label: 'LIFFE OF CHRIST' },
    { id: 'acts_letters', label: 'ACTS & letters' },
    { id: 'poetic_books', label: 'POETIC BOOKS' },
    { id: 'general_epistles', label: 'GENERAL EPISTLES & REVELATION' },
    { id: 'evangelism_mission', label: 'EVANGELISM MINISTRY AND MISSIOON' },
    { id: 'homiletics', label: 'HOMILETICS' },
    { id: 'major_prophets', label: 'MAJOR PROPHETS' }
  ];

  const examSubjectOptions = [
    'SCIENCE QUIZ',
    'PENTATEUCH',
    'SYNOPTIC GOSPEL',
    'HISTORICAL BOOKS',
    'LIFE OF CHRIST',
    'ACTS & LETTERS',
    'POETIC BOOKS',
    'GENERAL EPISTLES & REVELATION',
    'EVANGELISM MINISTRY AND MISSION',
    'HOMILETICS',
    'MAJOR PROPHETS'
  ];

  // Logged-in Student Profile from Database (Read-Only) & Locked Current Date
  const todayLocalISO = getTodayLocalDate();
  const [studentName, setStudentName] = useState('');
  const [studentId, setStudentId] = useState('');
  const [studentProfileWarning, setStudentProfileWarning] = useState('');
  const [examSubject, setExamSubject] = useState(examSubjectOptions[0]);
  const [examDate] = useState(todayLocalISO); // Fixed to current date; cannot be changed by student

  const [questions, setQuestions] = useState([]);
  const [answers, setAnswers] = useState({});
  const [loadingQuestions, setLoadingQuestions] = useState(false);
  const [submittingExam, setSubmittingExam] = useState(false);
  const [examError, setExamError] = useState('');
  const [examResult, setExamResult] = useState(null);

  useEffect(() => {
    fetchAllData();
  }, []);

  const fetchAllData = async () => {
    setLoading(true);
    try {
      const [studentsRes, scoresRes] = await Promise.all([
        axios.get(`${API_BASE_URL}/api/students`),
        axios.get(`${API_BASE_URL}/api/exam-scores/all`).catch(() => ({ data: [] }))
      ]);

      const fetchedStudents = studentsRes.data || [];
      setStudents(fetchedStudents);

      // Match logged-in student from database by email
      const loggedEmail = getLoggedInEmail(currentUser).trim().toLowerCase();
      if (loggedEmail) {
        const matched = fetchedStudents.find(
          (s) => (s.email || '').trim().toLowerCase() === loggedEmail
        );
        if (matched) {
          const fullName = [matched.title_prefix, matched.first_name, matched.last_name]
            .filter(Boolean)
            .join(' ')
            .trim();
          setStudentName(fullName);
          setStudentId(String(matched.id));
          setStudentProfileWarning('');
        } else {
          setStudentProfileWarning(
            `No student record in database matched your login email (${loggedEmail}). Please ensure your student profile is created in Section 1.`
          );
        }
      } else if (currentUser?.id && currentUser?.name) {
        setStudentName(currentUser.name);
        setStudentId(String(currentUser.id));
      }

      const scoreMap = {};
      (scoresRes.data || []).forEach(item => {
        if (!scoreMap[item.student_id]) {
          scoreMap[item.student_id] = {};
        }
        scoreMap[item.student_id][item.subject_id] = item.score ?? item.examStatus ?? '';
      });
      setAllScoresMap(scoreMap);
    } catch (error) {
      console.error('Error fetching exam score sheet:', error);
    } finally {
      setLoading(false);
    }
  };

  // Fetch & shuffle questions from database whenever Live Exam Portal opens or subject changes
  const fetchExamQuestions = useCallback(async (selectedSubject) => {
    setLoadingQuestions(true);
    setExamError('');
    setAnswers({});
    setExamResult(null);

    try {
      const res = await axios.get(`${API_BASE_URL}/api/exams/questions`, {
        params: { subject: selectedSubject }
      });
      const fetched = res.data?.questions || [];
      setQuestions(shuffleArray(fetched));
    } catch (err) {
      console.error('Error loading exam questions:', err);
      setExamError(
        err.response?.data?.error || 'Failed to load questions from database.'
      );
      setQuestions([]);
    } finally {
      setLoadingQuestions(false);
    }
  }, []);

  useEffect(() => {
    if (viewMode === 'exam') {
      fetchExamQuestions(examSubject);
    }
  }, [viewMode, examSubject, fetchExamQuestions]);

  const handleSelectOption = (questionId, optionKey) => {
    setAnswers(prev => ({
      ...prev,
      [questionId]: optionKey
    }));
  };

  const handleSubmitExam = async (e) => {
    e.preventDefault();
    setExamError('');

    if (!studentName.trim() || !studentId.trim()) {
      setExamError(
        'Logged-in student Name and ID could not be loaded from the database. Please check your student record in Section 1.'
      );
      return;
    }

    if (questions.length === 0) {
      setExamError('No questions available to submit for this subject.');
      return;
    }

    const unanswered = questions.filter(q => !answers[q.id]).length;
    if (unanswered > 0) {
      const proceed = window.confirm(
        `You have ${unanswered} unanswered question(s). Do you still want to submit?`
      );
      if (!proceed) return;
    }

    setSubmittingExam(true);
    try {
      const res = await axios.post(`${API_BASE_URL}/api/exams/submit`, {
        studentName: studentName.trim(),
        studentId: studentId.trim(),
        subject: examSubject,
        examDate: todayLocalISO,
        answers
      });

      setExamResult({
        studentName: studentName.trim(),
        studentId: studentId.trim(),
        subject: examSubject,
        examDate: todayLocalISO,
        score: res.data.score,
        totalMarks: res.data.totalMarks
      });

      fetchAllData();
    } catch (err) {
      console.error('Error submitting exam:', err);
      setExamError(
        err.response?.data?.error || 'Failed to submit exam. Please try again.'
      );
    } finally {
      setSubmittingExam(false);
    }
  };

  const handleScoreChange = (studentIdKey, subjectId, value) => {
    setAllScoresMap(prev => ({
      ...prev,
      [studentIdKey]: {
        ...(prev[studentIdKey] || {}),
        [subjectId]: value
      }
    }));
  };

  const handleSaveStudent = async (studentIdKey) => {
    try {
      const studentScores = allScoresMap[studentIdKey] || {};
      const evaluationsArray = Object.entries(studentScores).map(([subId, score]) => ({
        subject_id: subId,
        score: score
      }));

      await axios.put(`${API_BASE_URL}/api/exam-scores/${studentIdKey}`, {
        evaluations: evaluationsArray
      });
      alert(`Scores saved successfully for Student #${studentIdKey}!`);
    } catch (error) {
      console.error('Error saving scores:', error);
      alert('Failed to save scores.');
    }
  };

  const exportToPDF = () => {
    window.print();
  };

  const filteredStudents = students.filter(student => {
    const fullName = `${student.first_name || ''} ${student.last_name || ''}`.toLowerCase();
    const place = (student.district || student.place || '').toLowerCase();
    const query = searchTerm.toLowerCase();
    return fullName.includes(query) || place.includes(query) || String(student.id).includes(query);
  });

  const answeredCount = Object.keys(answers).length;

  return (
    <div className="exam-score-container">
      <div className="section-intro">
        <h2>Section 4: Examination Score</h2>
        <p className="subtitle">
          Manage student examination scores across all theological subjects or take the online examination.
        </p>
      </div>

      {/* Sub-Section View Toggle Tabs */}
      <div className="exam-view-toggle">
        <button
          type="button"
          onClick={() => setViewMode('sheet')}
          className={`toggle-tab-btn ${viewMode === 'sheet' ? 'active' : ''}`}
        >
          📊 Master Score Sheet
        </button>
        <button
          type="button"
          onClick={() => setViewMode('exam')}
          className={`toggle-tab-btn ${viewMode === 'exam' ? 'active' : ''}`}
        >
          📝 Live Exam Portal
        </button>
      </div>

      {viewMode === 'exam' ? (
        <div className="live-exam-portal-card">
          <div className="live-exam-header">
            <div>
              <span className="live-exam-eyebrow">ONLINE EXAMINATION PORTAL</span>
              <h3>Student Examination Sheet</h3>
            </div>
            <div className="live-exam-progress-pill">
              Answered: <strong>{answeredCount}</strong> / {questions.length}
            </div>
          </div>

          <form onSubmit={handleSubmitExam}>
            {/* Auto-populated & Locked Student Details + Current Date */}
            <div className="exam-student-meta-grid">
              <div className="exam-field">
                <label htmlFor="exam-student-name">Student Full Name * (Auto-filled)</label>
                <input
                  id="exam-student-name"
                  type="text"
                  value={studentName}
                  placeholder="Fetching logged-in student..."
                  readOnly
                  disabled
                  className="exam-input-locked"
                />
              </div>

              <div className="exam-field">
                <label htmlFor="exam-student-id">Student ID * (Auto-filled)</label>
                <input
                  id="exam-student-id"
                  type="text"
                  value={studentId}
                  placeholder="Auto ID"
                  readOnly
                  disabled
                  className="exam-input-locked"
                />
              </div>

              <div className="exam-field">
                <label htmlFor="exam-subject">Exam Subject *</label>
                <select
                  id="exam-subject"
                  value={examSubject}
                  onChange={(e) => setExamSubject(e.target.value)}
                >
                  {examSubjectOptions.map((subj) => (
                    <option key={subj} value={subj}>
                      {subj}
                    </option>
                  ))}
                </select>
              </div>

              <div className="exam-field">
                <label htmlFor="exam-date">Exam Date * (Today)</label>
                <input
                  id="exam-date"
                  type="date"
                  value={examDate}
                  readOnly
                  disabled
                  className="exam-input-locked"
                />
              </div>
            </div>

            {studentProfileWarning && (
              <div className="exam-alert-error">{studentProfileWarning}</div>
            )}

            {examError && <div className="exam-alert-error">{examError}</div>}

            {/* Score Card Shown Immediately After Submission */}
            {examResult ? (
              <div className="exam-result-card">
                <span className="exam-result-badge">✅ EXAM SUBMITTED &amp; SCORE SAVED</span>
                <h4>Your Examination Score</h4>
                <div className="exam-result-score">
                  {examResult.score} <span>/ {examResult.totalMarks}</span>
                </div>
                <p className="exam-result-detail">
                  <strong>Student Name:</strong> {examResult.studentName} &nbsp;|&nbsp;{' '}
                  <strong>Student ID:</strong> {examResult.studentId}
                </p>
                <p className="exam-result-detail">
                  <strong>Subject:</strong> {examResult.subject} &nbsp;|&nbsp;{' '}
                  <strong>Date:</strong> {examResult.examDate}
                </p>
                <button
                  type="button"
                  className="exam-retry-btn"
                  onClick={() => fetchExamQuestions(examSubject)}
                >
                  Take Another Exam / Shuffle Questions
                </button>
              </div>
            ) : loadingQuestions ? (
              <p className="loading-text">Loading shuffled questions from database...</p>
            ) : questions.length === 0 ? (
              <div className="exam-empty-box">
                No questions found in the database for <strong>{examSubject}</strong>.
              </div>
            ) : (
              <>
                <div className="exam-questions-list">
                  {questions.map((q, idx) => {
                    const options = [
                      { key: 'A', text: q.option_a },
                      { key: 'B', text: q.option_b },
                      { key: 'C', text: q.option_c },
                      { key: 'D', text: q.option_d }
                    ].filter(
                      (opt) =>
                        opt.text !== null &&
                        opt.text !== undefined &&
                        String(opt.text).trim() !== ''
                    );

                    return (
                      <div key={q.id} className="exam-question-card">
                        <div className="exam-question-top">
                          <span className="exam-q-number">Q{idx + 1}.</span>
                          <p className="exam-q-text">{q.question_text}</p>
                          <span className="exam-q-marks">
                            {q.marks || 1} {Number(q.marks) === 1 ? 'Point' : 'Points'}
                          </span>
                        </div>

                        <div className="exam-options-grid">
                          {options.map((opt) => {
                            const isSelected = answers[q.id] === opt.key;
                            return (
                              <label
                                key={opt.key}
                                className={`exam-option-item ${
                                  isSelected ? 'exam-option-item--selected' : ''
                                }`}
                              >
                                <input
                                  type="radio"
                                  name={`question-${q.id}`}
                                  value={opt.key}
                                  checked={isSelected}
                                  onChange={() => handleSelectOption(q.id, opt.key)}
                                />
                                <span className="exam-option-key">{opt.key}.</span>
                                <span>{opt.text}</span>
                              </label>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="exam-submit-bar">
                  <button
                    type="submit"
                    className="exam-submit-btn"
                    disabled={submittingExam || !studentId}
                  >
                    {submittingExam ? 'Submitting Exam...' : 'Submit Exam & View Score'}
                  </button>
                </div>
              </>
            )}
          </form>
        </div>
      ) : (
        <div className="summary-section">
          <div className="summary-header-wrapper">
            <h3 className="summary-section-title">Examination Score Sheet</h3>

            <div className="summary-controls-group">
              <input
                type="text"
                placeholder="Search by name, district, ID..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="grid-search-input"
              />
              <span className="records-count-badge">Records: {filteredStudents.length}</span>
              <button type="button" onClick={exportToPDF} className="pdf-download-btn">
                📥 Download PDF
              </button>
            </div>
          </div>

          {loading ? (
            <p className="loading-text">Loading examination score sheet...</p>
          ) : (
            <div className="summary-table-container">
              <div className="table-wrapper">
                <table className="summary-table spreadsheet-layout">
                  <thead>
                    <tr>
                      <th className="yellow-header" style={{ width: '50px', textAlign: 'center' }}>Sno</th>
                      <th className="yellow-header" style={{ width: '180px' }}>Name / District</th>
                      {subjectsList.map(sub => (
                        <th key={sub.id} className="yellow-header subject-th">
                          {sub.label}
                        </th>
                      ))}
                      <th className="yellow-header" style={{ textAlign: 'center', width: '80px' }}>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredStudents.length > 0 ? (
                      filteredStudents.map((student, index) => {
                        const studentScores = allScoresMap[student.id] || {};
                        const fullName = `${student.first_name || ''} ${student.last_name || ''}`.toUpperCase();
                        const placeName = student.district || student.place || 'NELLORE';

                        return (
                          <tr key={student.id}>
                            <td style={{ textAlign: 'center', fontWeight: '600' }}>{index + 1}</td>
                            <td style={{ fontWeight: '600' }}>
                              {fullName} ({placeName})
                            </td>
                            {subjectsList.map(sub => {
                              const val = studentScores[sub.id] ?? '';
                              const isAbsent = String(val).toUpperCase() === 'AB';

                              return (
                                <td key={sub.id} style={{ textAlign: 'center' }}>
                                  <input
                                    type="text"
                                    value={val}
                                    onChange={(e) => handleScoreChange(student.id, sub.id, e.target.value)}
                                    className={`spreadsheet-input ${isAbsent ? 'absent-text' : ''}`}
                                  />
                                </td>
                              );
                            })}
                            <td style={{ textAlign: 'center' }}>
                              <button
                                type="button"
                                onClick={() => handleSaveStudent(student.id)}
                                className="evaluate-action-btn"
                              >
                                Save
                              </button>
                            </td>
                          </tr>
                        );
                      })
                    ) : (
                      <tr>
                        <td colSpan={subjectsList.length + 3} className="no-data">
                          No student records found matching your search.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              <div className="summary-footer-banner">
                <span className="footer-banner-label">
                  👥 Total Evaluated Students:
                </span>
                <span className="footer-banner-badge">
                  ✨ {filteredStudents.length} Students
                </span>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default ExaminationScoreScreen;