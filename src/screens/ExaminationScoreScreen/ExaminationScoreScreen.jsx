import React, { useState, useEffect, useCallback, useMemo } from 'react';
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

// Helper to read logged-in user object from prop or localStorage
function getLoggedInUser(currentUser) {
  if (currentUser && (currentUser.email || currentUser.role)) {
    return currentUser;
  }
  try {
    const stored = JSON.parse(
      localStorage.getItem('user') || localStorage.getItem('cbc_user') || 'null'
    );
    if (stored) return stored;
  } catch (e) {
    // ignore storage parse errors
  }
  const fallbackEmail = localStorage.getItem('userEmail') || localStorage.getItem('email') || '';
  const fallbackRole = localStorage.getItem('userRole') || localStorage.getItem('role') || '';
  return { email: fallbackEmail, role: fallbackRole };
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

const EXAM_SUBJECT_OPTIONS = [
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

const ExaminationScoreScreen = ({ currentUser }) => {
  const effectiveUser = useMemo(() => getLoggedInUser(currentUser), [currentUser]);
  const loggedEmail = (effectiveUser?.email || '').trim();
  const userRole = (effectiveUser?.role || 'student').trim().toLowerCase();
  const isExaminer = userRole === 'admin' || userRole === 'faculty';

  const [students, setStudents] = useState([]);
  const [allScoresMap, setAllScoresMap] = useState({});
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(false);
  const [viewMode, setViewMode] = useState('sheet'); // 'sheet' | 'exam' | 'schedule'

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

  // Logged-in Student Profile from Database (Read-Only) & Locked Current Date
  const todayLocalISO = getTodayLocalDate();
  const [studentName, setStudentName] = useState('');
  const [studentId, setStudentId] = useState('');
  const [studentBatch, setStudentBatch] = useState('ALL');
  const [studentProfileWarning, setStudentProfileWarning] = useState('');
  const [examSubject, setExamSubject] = useState(EXAM_SUBJECT_OPTIONS[0]);
  const [examDate] = useState(todayLocalISO); // Fixed to current date; cannot be changed by student

  // Batch schedule map for today: { 'SCIENCE QUIZ': true, ... }
  const [enabledTodayMap, setEnabledTodayMap] = useState({});
  const [loadingSchedule, setLoadingSchedule] = useState(false);

  // Examiner schedule controls (selected batch + schedule map for that batch)
  const [examinerBatch, setExaminerBatch] = useState('ALL');
  const [examinerScheduleMap, setExaminerScheduleMap] = useState({});
  const [togglingSubject, setTogglingSubject] = useState('');
  const [scheduleMessage, setScheduleMessage] = useState('');

  // Map of already attempted subjects for the logged-in student: { 'SCIENCE QUIZ': submissionObj, ... }
  const [attemptedSubjectsMap, setAttemptedSubjectsMap] = useState({});
  const [loadingAttempts, setLoadingAttempts] = useState(false);

  const [questions, setQuestions] = useState([]);
  const [answers, setAnswers] = useState({});
  const [loadingQuestions, setLoadingQuestions] = useState(false);
  const [submittingExam, setSubmittingExam] = useState(false);
  const [examError, setExamError] = useState('');
  const [examResult, setExamResult] = useState(null);
  const [showUnansweredHighlight, setShowUnansweredHighlight] = useState(false);

  // Distinct batches from students table for examiner selection
  const availableBatches = useMemo(() => {
    const set = new Set(['ALL']);
    students.forEach((s) => {
      if (s.batch && String(s.batch).trim() !== '') {
        set.add(String(s.batch).trim());
      }
    });
    return Array.from(set);
  }, [students]);

  // Fetch schedule for a given batch on today's date
  const fetchScheduleForBatch = useCallback(async (batchName, isStudentView = true) => {
    if (isStudentView) {
      setLoadingSchedule(true);
    }
    try {
      const res = await axios.get(`${API_BASE_URL}/api/exams/schedule`, {
        params: { date: todayLocalISO, batch: batchName || 'ALL' }
      });
      const map = {};
      (res.data?.schedules || []).forEach((item) => {
        const key = (item.subject || '').trim().toUpperCase();
        if (key) {
          map[key] = Boolean(item.is_enabled);
        }
      });
      if (isStudentView) {
        setEnabledTodayMap(map);
      } else {
        setExaminerScheduleMap(map);
      }
      return map;
    } catch (err) {
      console.error('Error fetching exam schedule:', err);
      return {};
    } finally {
      if (isStudentView) {
        setLoadingSchedule(false);
      }
    }
  }, [todayLocalISO]);

  // Fetch past exam submissions for the logged-in student
  const fetchStudentAttempts = useCallback(async (sid, batchName, autoSelectSubject = false) => {
    if (!sid) return {};
    setLoadingAttempts(true);
    try {
      const [subRes, schedMap] = await Promise.all([
        axios.get(`${API_BASE_URL}/api/exams/submissions`, { params: { studentId: sid } }),
        fetchScheduleForBatch(batchName || 'ALL', true)
      ]);

      const attemptMap = {};
      (subRes.data || []).forEach((sub) => {
        const key = (sub.subject || '').trim().toUpperCase();
        if (key) {
          attemptMap[key] = sub;
        }
      });
      setAttemptedSubjectsMap(attemptMap);

      if (autoSelectSubject) {
        // Prefer an unattempted subject that is enabled today for this batch
        const enabledUnattempted = EXAM_SUBJECT_OPTIONS.find((subj) => {
          const upper = subj.trim().toUpperCase();
          return !attemptMap[upper] && schedMap[upper] === true;
        });
        if (enabledUnattempted) {
          setExamSubject(enabledUnattempted);
        } else {
          const anyUnattempted = EXAM_SUBJECT_OPTIONS.find(
            (subj) => !attemptMap[subj.trim().toUpperCase()]
          );
          if (anyUnattempted) {
            setExamSubject(anyUnattempted);
          }
        }
      }

      return attemptMap;
    } catch (err) {
      console.error('Error fetching student attempts:', err);
      return {};
    } finally {
      setLoadingAttempts(false);
    }
  }, [fetchScheduleForBatch]);

  const fetchAllData = useCallback(async () => {
    setLoading(true);
    try {
      const [studentsRes, scoresRes] = await Promise.all([
        axios.get(`${API_BASE_URL}/api/students`),
        axios.get(`${API_BASE_URL}/api/exam-scores/all`).catch(() => ({ data: [] }))
      ]);

      const fetchedStudents = studentsRes.data || [];
      setStudents(fetchedStudents);

      // Match logged-in student from database by email
      let resolvedId = '';
      let resolvedBatch = 'ALL';

      if (loggedEmail) {
        const matched = fetchedStudents.find(
          (s) => (s.email || '').trim().toLowerCase() === loggedEmail.toLowerCase()
        );
        if (matched) {
          const fullName = [matched.title_prefix, matched.first_name, matched.last_name]
            .filter(Boolean)
            .join(' ')
            .trim();
          resolvedId = String(matched.id);
          resolvedBatch = (matched.batch && String(matched.batch).trim()) || 'ALL';
          setStudentName(fullName);
          setStudentId(resolvedId);
          setStudentBatch(resolvedBatch);
          setStudentProfileWarning('');
        } else {
          try {
            const byEmailRes = await axios.get(`${API_BASE_URL}/api/students/by-email`, {
              params: { email: loggedEmail }
            });
            resolvedId = String(byEmailRes.data.id);
            resolvedBatch = (byEmailRes.data.batch && String(byEmailRes.data.batch).trim()) || 'ALL';
            setStudentName(byEmailRes.data.full_name);
            setStudentId(resolvedId);
            setStudentBatch(resolvedBatch);
            setStudentProfileWarning('');
          } catch (lookupErr) {
            if (!isExaminer) {
              setStudentProfileWarning(
                `No student record in database matched your login email (${loggedEmail}). Please ensure your student profile is created in Section 1.`
              );
            }
          }
        }
      } else if (effectiveUser?.id && effectiveUser?.name) {
        resolvedId = String(effectiveUser.id);
        resolvedBatch = (effectiveUser.batch && String(effectiveUser.batch).trim()) || 'ALL';
        setStudentName(effectiveUser.name);
        setStudentId(resolvedId);
        setStudentBatch(resolvedBatch);
      }

      if (resolvedId) {
        await fetchStudentAttempts(resolvedId, resolvedBatch, true);
      } else {
        await fetchScheduleForBatch('ALL', true);
      }

      const scoreMap = {};
      (scoresRes.data || []).forEach((item) => {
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
  }, [loggedEmail, isExaminer, effectiveUser, fetchStudentAttempts, fetchScheduleForBatch]);

  useEffect(() => {
    fetchAllData();
  }, [fetchAllData]);

  // Load examiner schedule list whenever Examiner Schedule tab opens or examinerBatch changes
  useEffect(() => {
    if (viewMode === 'schedule' && isExaminer) {
      setScheduleMessage('');
      fetchScheduleForBatch(examinerBatch, false);
    }
  }, [viewMode, isExaminer, examinerBatch, fetchScheduleForBatch]);

  const handleToggleSubjectForBatch = async (subj, nextEnabled) => {
    setTogglingSubject(subj);
    setScheduleMessage('');
    try {
      await axios.post(`${API_BASE_URL}/api/exams/schedule/toggle`, {
        batch: examinerBatch,
        subject: subj,
        examDate: todayLocalISO,
        isEnabled: nextEnabled,
        enabledBy: loggedEmail || null
      });
      setExaminerScheduleMap((prev) => ({
        ...prev,
        [subj.trim().toUpperCase()]: nextEnabled
      }));
      // Refresh student view schedule too if it applies to studentBatch
      if (
        examinerBatch.trim().toUpperCase() === 'ALL' ||
        examinerBatch.trim().toLowerCase() === studentBatch.trim().toLowerCase()
      ) {
        await fetchScheduleForBatch(studentBatch, true);
      }
      setScheduleMessage(
        `${nextEnabled ? 'Enabled' : 'Disabled'} "${subj}" for batch "${examinerBatch}" on ${todayLocalISO}.`
      );
    } catch (err) {
      console.error('Error toggling schedule:', err);
      setScheduleMessage(
        err.response?.data?.error || 'Failed to update exam schedule for batch.'
      );
    } finally {
      setTogglingSubject('');
    }
  };

  // Unattempted subjects available for this student
  const unattemptedSubjects = useMemo(() => {
    return EXAM_SUBJECT_OPTIONS.filter(
      (subj) => !attemptedSubjectsMap[subj.trim().toUpperCase()]
    );
  }, [attemptedSubjectsMap]);

  // Unattempted subjects that are ALSO enabled for today for this student's batch
  const enabledUnattemptedSubjects = useMemo(() => {
    return unattemptedSubjects.filter(
      (subj) => enabledTodayMap[subj.trim().toUpperCase()] === true
    );
  }, [unattemptedSubjects, enabledTodayMap]);

  const upperSelectedSubject = examSubject.trim().toUpperCase();
  const currentSubjectAttempt = attemptedSubjectsMap[upperSelectedSubject] || null;
  const isCurrentSubjectEnabledToday = enabledTodayMap[upperSelectedSubject] === true;

  // Fetch & shuffle questions only when subject is unattempted AND enabled today for student's batch
  const fetchExamQuestions = useCallback(
    async (selectedSubject) => {
      setExamError('');
      setAnswers({});
      setExamResult(null);
      setShowUnansweredHighlight(false);

      const upper = selectedSubject.trim().toUpperCase();
      if (attemptedSubjectsMap[upper] || enabledTodayMap[upper] !== true) {
        setQuestions([]);
        return;
      }

      setLoadingQuestions(true);
      try {
        const res = await axios.get(`${API_BASE_URL}/api/exams/questions`, {
          params: {
            subject: selectedSubject,
            batch: studentBatch,
            studentId,
            email: loggedEmail
          }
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
    },
    [attemptedSubjectsMap, enabledTodayMap, studentBatch, studentId, loggedEmail]
  );

  useEffect(() => {
    if (viewMode === 'exam' && !loadingAttempts && !loadingSchedule) {
      fetchExamQuestions(examSubject);
    }
  }, [viewMode, examSubject, loadingAttempts, loadingSchedule, fetchExamQuestions]);

  const handleSelectNextAvailableSubject = () => {
    const candidateList =
      enabledUnattemptedSubjects.length > 0 ? enabledUnattemptedSubjects : unattemptedSubjects;
    const nextSubj =
      candidateList.find((subj) => subj.trim().toUpperCase() !== upperSelectedSubject) ||
      candidateList[0];

    if (nextSubj) {
      setExamResult(null);
      setExamError('');
      setExamSubject(nextSubj);
    }
  };

  const handleSelectOption = (questionId, optionKey) => {
    setAnswers((prev) => {
      const updated = { ...prev, [questionId]: optionKey };
      if (questions.every((q) => updated[q.id])) {
        setExamError('');
        setShowUnansweredHighlight(false);
      }
      return updated;
    });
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

    if (currentSubjectAttempt) {
      setExamError(
        `You have already completed "${examSubject}". Please select an unattempted subject.`
      );
      return;
    }

    if (!isCurrentSubjectEnabledToday) {
      setExamError(
        `"${examSubject}" is not enabled for your batch (${studentBatch}) today (${todayLocalISO}).`
      );
      return;
    }

    if (questions.length === 0) {
      setExamError('No questions available to submit for this subject.');
      return;
    }

    // Strictly prevent accidental submission before ALL questions are answered
    const unansweredQuestions = questions
      .map((q, idx) => ({ id: q.id, number: idx + 1 }))
      .filter((item) => !answers[item.id]);

    if (unansweredQuestions.length > 0) {
      setShowUnansweredHighlight(true);
      const missingNumbers = unansweredQuestions.map((item) => `Q${item.number}`).join(', ');
      setExamError(
        `Please answer all ${questions.length} questions before submitting. Unanswered: ${missingNumbers}`
      );

      const firstMissingEl = document.getElementById(`exam-q-card-${unansweredQuestions[0].id}`);
      if (firstMissingEl) {
        firstMissingEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      return;
    }

    setSubmittingExam(true);
    try {
      const res = await axios.post(`${API_BASE_URL}/api/exams/submit`, {
        studentName: studentName.trim(),
        studentId: studentId.trim(),
        email: loggedEmail,
        subject: examSubject,
        examDate: todayLocalISO,
        answers
      });

      setShowUnansweredHighlight(false);

      // Mark this subject as attempted immediately in state
      setAttemptedSubjectsMap((prev) => ({
        ...prev,
        [upperSelectedSubject]: res.data.submission || {
          subject: examSubject,
          score: res.data.score,
          total_marks: res.data.totalMarks,
          exam_date: todayLocalISO
        }
      }));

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
      if (err.response?.status === 409 && err.response?.data?.existingSubmission) {
        await fetchStudentAttempts(studentId, studentBatch, false);
      }
      setExamError(
        err.response?.data?.error || 'Failed to submit exam. Please try again.'
      );
    } finally {
      setSubmittingExam(false);
    }
  };

  const handleScoreChange = (studentIdKey, subjectId, value) => {
    setAllScoresMap((prev) => ({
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

  const filteredStudents = students.filter((student) => {
    const fullName = `${student.first_name || ''} ${student.last_name || ''}`.toLowerCase();
    const place = (student.district || student.place || '').toLowerCase();
    const query = searchTerm.toLowerCase();
    return fullName.includes(query) || place.includes(query) || String(student.id).includes(query);
  });

  const answeredCount = Object.keys(answers).length;
  const allQuestionsAnswered = questions.length > 0 && answeredCount === questions.length;
  const remainingEnabledUnattempted = enabledUnattemptedSubjects.filter(
    (s) => s.trim().toUpperCase() !== upperSelectedSubject
  );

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
        {isExaminer && (
          <button
            type="button"
            onClick={() => setViewMode('schedule')}
            className={`toggle-tab-btn ${viewMode === 'schedule' ? 'active' : ''}`}
          >
            📅 Enable Exams (By Batch)
          </button>
        )}
      </div>

      {viewMode === 'schedule' && isExaminer ? (
        /* Examiner Batch Schedule Manager */
        <div className="live-exam-portal-card">
          <div className="live-exam-header">
            <div>
              <span className="live-exam-eyebrow">EXAMINER BATCH SCHEDULE CONTROL</span>
              <h3>Enable / Disable Exams for Today ({todayLocalISO})</h3>
            </div>
            <div className="exam-schedule-batch-picker">
              <label htmlFor="examiner-batch-select">Target Batch:</label>
              <select
                id="examiner-batch-select"
                value={examinerBatch}
                onChange={(e) => setExaminerBatch(e.target.value)}
              >
                {availableBatches.map((b) => (
                  <option key={b} value={b}>
                    {b === 'ALL' ? 'ALL BATCHES' : b}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {scheduleMessage && <div className="exam-schedule-notice">{scheduleMessage}</div>}

          <div className="exam-schedule-list">
            {EXAM_SUBJECT_OPTIONS.map((subj) => {
              const isEnabled = examinerScheduleMap[subj.trim().toUpperCase()] === true;
              const isBusy = togglingSubject === subj;
              return (
                <div key={subj} className="exam-schedule-row">
                  <div>
                    <strong>{subj}</strong>
                    <span className="exam-schedule-meta">
                      Batch: <strong>{examinerBatch}</strong> · Date: <strong>{todayLocalISO}</strong>
                    </span>
                  </div>
                  <div className="exam-schedule-actions">
                    <span
                      className={`exam-status-chip ${
                        isEnabled ? 'exam-status-chip--open' : 'exam-status-chip--locked'
                      }`}
                    >
                      {isEnabled ? '🟢 Enabled Today' : '🔒 Not Enabled Today'}
                    </span>
                    <button
                      type="button"
                      disabled={isBusy}
                      className={`exam-toggle-btn ${
                        isEnabled ? 'exam-toggle-btn--disable' : 'exam-toggle-btn--enable'
                      }`}
                      onClick={() => handleToggleSubjectForBatch(subj, !isEnabled)}
                    >
                      {isBusy ? 'Updating...' : isEnabled ? 'Disable for Today' : 'Enable for Today'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : viewMode === 'exam' ? (
        /* Student Live Exam Portal */
        <div className="live-exam-portal-card">
          <div className="live-exam-header">
            <div>
              <span className="live-exam-eyebrow">ONLINE EXAMINATION PORTAL</span>
              <h3>Student Examination Sheet</h3>
            </div>
            <div className="live-exam-progress-pill">
              Open Today ({studentBatch}): <strong>{enabledUnattemptedSubjects.length}</strong> ·
              Unattempted: <strong>{unattemptedSubjects.length}</strong> /{' '}
              {EXAM_SUBJECT_OPTIONS.length}
              {!currentSubjectAttempt &&
                isCurrentSubjectEnabledToday &&
                !examResult &&
                questions.length > 0 && (
                  <>
                    {' '}
                    &nbsp;|&nbsp; Answered: <strong>{answeredCount}</strong> / {questions.length}
                  </>
                )}
            </div>
          </div>

          <form onSubmit={handleSubmitExam}>
            {/* Auto-populated & Locked Student Details + Subject Selector + Current Date */}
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
                <label htmlFor="exam-subject">Exam Subject * (Batch: {studentBatch})</label>
                <select
                  id="exam-subject"
                  value={examSubject}
                  onChange={(e) => setExamSubject(e.target.value)}
                >
                  {EXAM_SUBJECT_OPTIONS.map((subj) => {
                    const upper = subj.trim().toUpperCase();
                    const past = attemptedSubjectsMap[upper];
                    const enabledForToday = enabledTodayMap[upper] === true;
                    let label = `${subj} (🔒 Not Enabled Today)`;
                    if (past) {
                      label = `${subj} (✓ Completed - Score: ${past.score}/${past.total_marks})`;
                    } else if (enabledForToday) {
                      label = `${subj} (🟢 Open Today)`;
                    }
                    return (
                      <option key={subj} value={subj}>
                        {label}
                      </option>
                    );
                  })}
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

            {/* 1. Just Submitted Result Card */}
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

                {remainingEnabledUnattempted.length > 0 ? (
                  <button
                    type="button"
                    className="exam-retry-btn"
                    onClick={handleSelectNextAvailableSubject}
                  >
                    Take Next Enabled Exam ({remainingEnabledUnattempted[0]})
                  </button>
                ) : unattemptedSubjects.length > 0 ? (
                  <p className="exam-attempted-subtext">
                    No other unattempted subjects are enabled for batch <strong>{studentBatch}</strong>{' '}
                    today ({todayLocalISO}). Please check back when your examiner enables the next
                    exam.
                  </p>
                ) : (
                  <p className="exam-all-done-note">
                    🎉 You have completed all available subject examinations!
                  </p>
                )}
              </div>
            ) : currentSubjectAttempt ? (
              /* 2. Selected Subject Was Already Attempted Previously — Block Re-attempt */
              <div className="exam-attempted-card">
                <span className="exam-attempted-badge">🔒 EXAM ALREADY COMPLETED</span>
                <h4>You have already attempted {examSubject}</h4>
                <div className="exam-result-score">
                  {currentSubjectAttempt.score} <span>/ {currentSubjectAttempt.total_marks}</span>
                </div>
                <p className="exam-result-detail">
                  <strong>Student Name:</strong> {studentName} &nbsp;|&nbsp;{' '}
                  <strong>Student ID:</strong> {studentId}
                </p>
                <p className="exam-result-detail">
                  <strong>Attempted Date:</strong>{' '}
                  {String(currentSubjectAttempt.exam_date || '').split('T')[0]}
                </p>
                <p className="exam-attempted-subtext">
                  Re-taking the same subject exam is not permitted. Please choose an unattempted
                  subject enabled for today.
                </p>

                {remainingEnabledUnattempted.length > 0 && (
                  <button
                    type="button"
                    className="exam-retry-btn"
                    onClick={handleSelectNextAvailableSubject}
                  >
                    Go to Next Enabled Unattempted Subject ({remainingEnabledUnattempted[0]})
                  </button>
                )}
              </div>
            ) : loadingAttempts || loadingSchedule ? (
              <p className="loading-text">Checking batch exam schedule for today...</p>
            ) : !isCurrentSubjectEnabledToday ? (
              /* 3. Subject Not Enabled by Examiner for This Batch Today */
              <div className="exam-attempted-card">
                <span className="exam-attempted-badge">🔒 NOT ENABLED FOR TODAY</span>
                <h4>
                  {examSubject} is not enabled for batch &ldquo;{studentBatch}&rdquo; today (
                  {todayLocalISO})
                </h4>
                <p className="exam-attempted-subtext">
                  An unattempted exam can only be written when the examiner enables it for your batch
                  on that date.
                </p>
                {remainingEnabledUnattempted.length > 0 && (
                  <button
                    type="button"
                    className="exam-retry-btn"
                    onClick={handleSelectNextAvailableSubject}
                  >
                    Switch to Enabled Exam ({remainingEnabledUnattempted[0]})
                  </button>
                )}
              </div>
            ) : loadingQuestions ? (
              <p className="loading-text">Loading shuffled questions from database...</p>
            ) : questions.length === 0 ? (
              <div className="exam-empty-box">
                No questions found in the database for <strong>{examSubject}</strong>.
              </div>
            ) : (
              /* 4. Enabled & Unattempted Subject — Show Shuffled Questions */
              <>
                <div className="exam-questions-list">
                  {questions.map((q, idx) => {
                    const isUnanswered = !answers[q.id];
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
                      <div
                        key={q.id}
                        id={`exam-q-card-${q.id}`}
                        className={`exam-question-card ${
                          showUnansweredHighlight && isUnanswered
                            ? 'exam-question-card--unanswered'
                            : ''
                        }`}
                      >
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
                  {!allQuestionsAnswered && (
                    <span className="exam-remaining-note">
                      Answer all questions to unlock submit ({questions.length - answeredCount}{' '}
                      remaining)
                    </span>
                  )}
                  <button
                    type="submit"
                    className="exam-submit-btn"
                    disabled={submittingExam || !studentId || !allQuestionsAnswered}
                  >
                    {submittingExam ? 'Submitting Exam...' : 'Submit Exam & View Score'}
                  </button>
                </div>
              </>
            )}
          </form>
        </div>
      ) : (
        /* Master Score Sheet */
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
                      <th className="yellow-header" style={{ width: '50px', textAlign: 'center' }}>
                        Sno
                      </th>
                      <th className="yellow-header" style={{ width: '180px' }}>
                        Name / District
                      </th>
                      {subjectsList.map((sub) => (
                        <th key={sub.id} className="yellow-header subject-th">
                          {sub.label}
                        </th>
                      ))}
                      <th className="yellow-header" style={{ textAlign: 'center', width: '80px' }}>
                        Action
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredStudents.length > 0 ? (
                      filteredStudents.map((student, index) => {
                        const studentScores = allScoresMap[student.id] || {};
                        const fullName = `${student.first_name || ''} ${
                          student.last_name || ''
                        }`.toUpperCase();
                        const placeName = student.district || student.place || 'NELLORE';

                        return (
                          <tr key={student.id}>
                            <td style={{ textAlign: 'center', fontWeight: '600' }}>{index + 1}</td>
                            <td style={{ fontWeight: '600' }}>
                              {fullName} ({placeName})
                            </td>
                            {subjectsList.map((sub) => {
                              const val = studentScores[sub.id] ?? '';
                              const isAbsent = String(val).toUpperCase() === 'AB';

                              return (
                                <td key={sub.id} style={{ textAlign: 'center' }}>
                                  <input
                                    type="text"
                                    value={val}
                                    onChange={(e) =>
                                      handleScoreChange(student.id, sub.id, e.target.value)
                                    }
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
                <span className="footer-banner-label">👥 Total Evaluated Students:</span>
                <span className="footer-banner-badge">✨ {filteredStudents.length} Students</span>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default ExaminationScoreScreen;