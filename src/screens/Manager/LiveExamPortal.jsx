/**
 * ============================================================================
 * @file src/components/LiveExamPortal.jsx
 * @description Online Examination Portal allowing students to select an exam
 *              subject, answer shuffled MCQs fetched from PostgreSQL, and
 *              submit their exam to record and display their final score.
 * ============================================================================
 */

import React, { useState, useEffect, useCallback } from 'react';
import './LiveExamPortal.css';
import { apiFetch } from '../utils/api';

const EXAM_SUBJECTS = [
  'SYNOPTIC GOSPEL',
  'Life of Christ from History',
  'Acts & 13 letters of Paul',
  '8 General Letters & Revelation',
  'Apologetics',
  'PENTATEUCH',
  'HISTORICAL BOOKS',
  'POETIC BOOKS',
  'MAJOR PROPHETS',
  'MINOR PROPHETS',
  'Missions & Digital Evangelism',
  'Homiletics',
];

function getLocalTodayISO() {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

// Client-side Fisher-Yates shuffle so questions randomize on every load/refresh
function shuffleArray(list) {
  const arr = [...list];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

async function parseResponseSafely(res) {
  if (!res || typeof res.headers?.get !== 'function') {
    return res || {};
  }
  const contentType = res.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    return res.json();
  }
  const text = await res.text();
  return { error: text || `Request failed with status ${res.status}` };
}

export default function LiveExamPortal({
  currentUser,
  onScoreSaved,
  authorizedApiFetch = null,
}) {
  const runApiFetch = useCallback(
    (url, options = {}) => {
      if (typeof authorizedApiFetch === 'function') {
        return authorizedApiFetch(url, options);
      }
      return apiFetch(url, options);
    },
    [authorizedApiFetch]
  );

  const [studentName, setStudentName] = useState(
    currentUser?.full_name || currentUser?.name || ''
  );
  const [studentId, setStudentId] = useState(
    currentUser?.roll_number || currentUser?.studentId || ''
  );
  const [subject, setSubject] = useState(EXAM_SUBJECTS[0]);
  const [examDate, setExamDate] = useState(getLocalTodayISO);

  const [questions, setQuestions] = useState([]);
  const [answers, setAnswers] = useState({});
  const [loadingQuestions, setLoadingQuestions] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [resultSummary, setResultSummary] = useState(null);

  useEffect(() => {
    const resolvedName = currentUser?.full_name || currentUser?.name || '';
    const resolvedId =
      currentUser?.roll_number ||
      (currentUser?.studentId ? String(currentUser.studentId) : '');

    if (resolvedName) {
      setStudentName(resolvedName);
    }
    if (resolvedId) {
      setStudentId(resolvedId);
    }
  }, [
    currentUser?.full_name,
    currentUser?.name,
    currentUser?.roll_number,
    currentUser?.studentId,
  ]);

  const loadQuestionsForSubject = useCallback(
    async (selectedSubject) => {
      setLoadingQuestions(true);
      setErrorMsg('');
      setAnswers({});
      setResultSummary(null);

      try {
        const res = await runApiFetch(
          `/api/exams/questions?subject=${encodeURIComponent(selectedSubject)}`
        );
        const data = await parseResponseSafely(res);

        if (res && typeof res.ok === 'boolean' && !res.ok) {
          throw new Error(
            data.error || 'Failed to load questions from database.'
          );
        }

        const fetched = Array.isArray(data) ? data : data.questions || [];
        setQuestions(shuffleArray(fetched));
      } catch (err) {
        setErrorMsg(err.message || 'Unable to connect to the exam server.');
        setQuestions([]);
      } finally {
        setLoadingQuestions(false);
      }
    },
    [runApiFetch]
  );

  // Re-fetch & shuffle automatically every time page loads or subject changes
  useEffect(() => {
    loadQuestionsForSubject(subject);
  }, [subject, loadQuestionsForSubject]);

  const handleSelectOption = (questionId, optionKey) => {
    setAnswers((prev) => ({
      ...prev,
      [questionId]: optionKey,
    }));
  };

  const handleSubmitExam = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    const trimmedName = String(studentName || '').trim();
    const trimmedId = String(studentId || '').trim();

    if (!trimmedName || !trimmedId || !subject || !examDate) {
      setErrorMsg(
        'Please fill in Student Name, Student ID, Subject, and Exam Date.'
      );
      return;
    }

    if (questions.length === 0) {
      setErrorMsg('No questions available to submit for this subject.');
      return;
    }

    const unansweredCount = questions.filter((q) => !answers[q.id]).length;
    if (unansweredCount > 0 && typeof window !== 'undefined') {
      const confirmSubmit = window.confirm(
        `You still have ${unansweredCount} unanswered question(s). Do you want to submit anyway?`
      );
      if (!confirmSubmit) return;
    }

    setSubmitting(true);
    try {
      const res = await runApiFetch('/api/exams/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          studentName: trimmedName,
          studentId: trimmedId,
          subject,
          examDate,
          answers,
        }),
      });

      const response = await parseResponseSafely(res);
      if (res && typeof res.ok === 'boolean' && !res.ok) {
        throw new Error(response.error || 'Failed to submit exam.');
      }

      setResultSummary({
        studentName: trimmedName,
        studentId: trimmedId,
        subject,
        examDate,
        score: response.score,
        totalMarks: response.totalMarks,
      });

      if (typeof onScoreSaved === 'function') {
        onScoreSaved(response);
      }
    } catch (err) {
      setErrorMsg(err.message || 'Failed to submit exam. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const answeredCount = Object.keys(answers).length;

  return (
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
        {/* Student Details & Subject Selector */}
        <div className="exam-student-meta-grid">
          <div className="exam-field">
            <label htmlFor="exam-student-name">Student Full Name *</label>
            <input
              id="exam-student-name"
              type="text"
              placeholder="Enter your full name"
              value={studentName}
              onChange={(e) => setStudentName(e.target.value)}
              required
            />
          </div>

          <div className="exam-field">
            <label htmlFor="exam-student-id">Student ID / Roll No *</label>
            <input
              id="exam-student-id"
              type="text"
              placeholder="e.g., CBC-2026-014"
              value={studentId}
              onChange={(e) => setStudentId(e.target.value)}
              required
            />
          </div>

          <div className="exam-field">
            <label htmlFor="exam-subject">Exam Subject *</label>
            <select
              id="exam-subject"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
            >
              {EXAM_SUBJECTS.map((subj) => (
                <option key={subj} value={subj}>
                  {subj}
                </option>
              ))}
            </select>
          </div>

          <div className="exam-field">
            <label htmlFor="exam-date">Exam Date *</label>
            <input
              id="exam-date"
              type="date"
              value={examDate}
              onChange={(e) => setExamDate(e.target.value)}
              required
            />
          </div>
        </div>

        {errorMsg && (
          <div className="exam-alert exam-alert--error" role="alert">
            {errorMsg}
          </div>
        )}

        {/* Result Card After Submission */}
        {resultSummary ? (
          <div className="exam-result-card">
            <span className="exam-result-badge">
              ✅ EXAM SUBMITTED &amp; SAVED
            </span>
            <h4>Examination Score Summary</h4>
            <div className="exam-result-score">
              {resultSummary.score} <span>/ {resultSummary.totalMarks}</span>
            </div>
            <p>
              <strong>Student:</strong> {resultSummary.studentName} (
              {resultSummary.studentId})
            </p>
            <p>
              <strong>Subject:</strong> {resultSummary.subject} ·{' '}
              <strong>Date:</strong> {resultSummary.examDate}
            </p>
            <button
              type="button"
              className="exam-btn exam-btn--secondary"
              onClick={() => loadQuestionsForSubject(subject)}
            >
              Take Another Exam / Refresh Questions
            </button>
          </div>
        ) : loadingQuestions ? (
          <div className="exam-loading-box">
            Loading shuffled questions from database...
          </div>
        ) : questions.length === 0 ? (
          <div className="exam-empty-box">
            No questions found in the database for <strong>{subject}</strong>{' '}
            yet.
          </div>
        ) : (
          <>
            <div className="exam-questions-list">
              {questions.map((q, idx) => {
                // Supports 2-option (True/False), 3-option, and 4-option questions
                const options = [
                  { key: 'A', text: q.option_a },
                  { key: 'B', text: q.option_b },
                  { key: 'C', text: q.option_c },
                  { key: 'D', text: q.option_d },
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
                        {q.marks || 1}{' '}
                        {Number(q.marks) === 1 ? 'Mark' : 'Marks'}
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
                className="exam-btn exam-btn--primary"
                disabled={submitting}
              >
                {submitting
                  ? 'Submitting Exam...'
                  : 'Submit Exam & Save Score'}
              </button>
            </div>
          </>
        )}
      </form>
    </div>
  );
}