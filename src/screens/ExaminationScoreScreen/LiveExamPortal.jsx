import React, { useState, useEffect, useCallback, useMemo } from 'react';
import axios from 'axios';
import { API_BASE_URL } from '../../utils/api';
import { getAuthConfig, normalizeSubjectKey, shuffleArray } from './ExaminationHelpers';
import './LiveExamPortal.css';

const LiveExamPortal = ({
  studentName,
  studentId,
  studentBatch,
  studentCourse,
  loggedEmail,
  userRole,
  isExaminer,
  todayLocalISO,
  portalSubjectOptions,
  examSubject,
  onSubjectChange,
  enabledTodayMap,
  attemptedSubjectsMap,
  loadingAttempts,
  loadingSchedule,
  studentProfileWarning,
  onExamSubmitted,
}) => {
  const [questions, setQuestions] = useState([]);
  const [answers, setAnswers] = useState({});
  const [loadingQuestions, setLoadingQuestions] = useState(false);
  const [submittingExam, setSubmittingExam] = useState(false);
  const [examError, setExamError] = useState('');
  const [examResult, setExamResult] = useState(null);
  const [showUnansweredHighlight, setShowUnansweredHighlight] = useState(false);

  const unattemptedSubjects = useMemo(() => {
    return portalSubjectOptions.filter(
      (subj) => !attemptedSubjectsMap[normalizeSubjectKey(subj)]
    );
  }, [portalSubjectOptions, attemptedSubjectsMap]);

  const enabledUnattemptedSubjects = useMemo(() => {
    return unattemptedSubjects.filter(
      (subj) => enabledTodayMap[normalizeSubjectKey(subj)] === true
    );
  }, [unattemptedSubjects, enabledTodayMap]);

  const normSelectedSubject = normalizeSubjectKey(examSubject);
  const currentSubjectAttempt = attemptedSubjectsMap[normSelectedSubject] || null;
  const isCurrentSubjectEnabledToday = enabledTodayMap[normSelectedSubject] === true;

  const fetchExamQuestions = useCallback(
    async (selectedSubject) => {
      setExamError('');
      setAnswers({});
      setExamResult(null);
      setShowUnansweredHighlight(false);

      const norm = normalizeSubjectKey(selectedSubject);
      if (attemptedSubjectsMap[norm] || enabledTodayMap[norm] !== true) {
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
            email: loggedEmail,
          },
          ...getAuthConfig(),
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
    if (!loadingAttempts && !loadingSchedule) {
      fetchExamQuestions(examSubject);
    }
  }, [examSubject, loadingAttempts, loadingSchedule, fetchExamQuestions]);

  const handleSelectNextAvailableSubject = () => {
    const candidateList =
      enabledUnattemptedSubjects.length > 0 ? enabledUnattemptedSubjects : unattemptedSubjects;
    const nextSubj =
      candidateList.find((subj) => normalizeSubjectKey(subj) !== normSelectedSubject) ||
      candidateList[0];

    if (nextSubj) {
      setExamResult(null);
      setExamError('');
      onSubjectChange(nextSubj);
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
      const res = await axios.post(
        `${API_BASE_URL}/api/exams/submit`,
        {
          studentName: studentName.trim(),
          studentId: studentId.trim(),
          email: loggedEmail,
          subject: examSubject,
          examDate: todayLocalISO,
          answers,
        },
        getAuthConfig()
      );

      setShowUnansweredHighlight(false);

      const submissionRecord = res.data.submission || {
        subject: examSubject,
        score: res.data.score,
        total_marks: res.data.totalMarks,
        exam_date: todayLocalISO,
      };

      setExamResult({
        studentName: studentName.trim(),
        studentId: studentId.trim(),
        subject: examSubject,
        examDate: todayLocalISO,
        score: res.data.score,
        totalMarks: res.data.totalMarks,
      });

      onExamSubmitted?.(normSelectedSubject, submissionRecord, false);
    } catch (err) {
      console.error('Error submitting exam:', err);
      if (err.response?.status === 409 && err.response?.data?.existingSubmission) {
        onExamSubmitted?.(normSelectedSubject, err.response.data.existingSubmission, true);
      }
      setExamError(
        err.response?.data?.error || 'Failed to submit exam. Please try again.'
      );
    } finally {
      setSubmittingExam(false);
    }
  };

  const answeredCount = Object.keys(answers).length;
  const allQuestionsAnswered = questions.length > 0 && answeredCount === questions.length;
  const remainingEnabledUnattempted = enabledUnattemptedSubjects.filter(
    (s) => normalizeSubjectKey(s) !== normSelectedSubject
  );

  return (
    <div className="live-exam-portal-card">
      <div className="live-exam-header">
        <div>
          <span className="live-exam-eyebrow">ONLINE EXAMINATION PORTAL</span>
          <h3>Student Examination Sheet</h3>
        </div>
        <div className="live-exam-progress-pill">
          Open Today ({studentBatch}): <strong>{enabledUnattemptedSubjects.length}</strong> ·
          Unattempted: <strong>{unattemptedSubjects.length}</strong> /{' '}
          {portalSubjectOptions.length}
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
        <div className="exam-student-meta-grid">
          <div className="exam-field">
            <label htmlFor="exam-student-name">Student Full Name * (Auto-filled)</label>
            <input
              id="exam-student-name"
              type="text"
              value={studentName}
              placeholder="Fetching logged-in user..."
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
              value={studentId || (isExaminer ? userRole.toUpperCase() : '')}
              placeholder="Auto ID"
              readOnly
              disabled
              className="exam-input-locked"
            />
          </div>

          <div className="exam-field">
            <label htmlFor="exam-student-batch">Batch No * (Auto-filled)</label>
            <input
              id="exam-student-batch"
              type="text"
              value={studentBatch || 'ALL'}
              placeholder="Auto Batch"
              readOnly
              disabled
              className="exam-input-locked"
            />
          </div>

          <div className="exam-field">
            <label htmlFor="exam-student-course">Course * (Auto-filled)</label>
            <input
              id="exam-student-course"
              type="text"
              value={studentCourse || 'Not Assigned'}
              placeholder="Auto Course"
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
              onChange={(e) => onSubjectChange(e.target.value)}
            >
              {portalSubjectOptions.map((subj) => {
                const norm = normalizeSubjectKey(subj);
                const past = attemptedSubjectsMap[norm];
                const enabledForToday = enabledTodayMap[norm] === true;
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
              value={todayLocalISO}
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

        {examResult ? (
          <div className="exam-result-card">
            <span className="exam-result-badge">✅ EXAM SUBMITTED &amp; SCORE SAVED</span>
            <h4>Your Examination Score</h4>
            <div className="exam-result-score">
              {examResult.score} <span>/ {examResult.totalMarks}</span>
            </div>
            <p className="exam-result-detail">
              <strong>Student Name:</strong> {examResult.studentName} &nbsp;|&nbsp;{' '}
              <strong>Student ID:</strong> {examResult.studentId} &nbsp;|&nbsp;{' '}
              <strong>Batch No:</strong> {studentBatch} &nbsp;|&nbsp;{' '}
              <strong>Course:</strong> {studentCourse || 'Not Assigned'}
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
                No other unattempted subjects are enabled for batch{' '}
                <strong>{studentBatch}</strong> today ({todayLocalISO}). Please check back when
                your examiner enables the next exam.
              </p>
            ) : (
              <p className="exam-all-done-note">
                🎉 You have completed all available subject examinations!
              </p>
            )}
          </div>
        ) : currentSubjectAttempt ? (
          <div className="exam-attempted-card">
            <span className="exam-attempted-badge">🔒 EXAM ALREADY COMPLETED</span>
            <h4>You have already attempted {examSubject}</h4>
            <div className="exam-result-score">
              {currentSubjectAttempt.score} <span>/ {currentSubjectAttempt.total_marks}</span>
            </div>
            <p className="exam-result-detail">
              <strong>Student Name:</strong> {studentName} &nbsp;|&nbsp;{' '}
              <strong>Student ID:</strong> {studentId} &nbsp;|&nbsp;{' '}
              <strong>Batch No:</strong> {studentBatch} &nbsp;|&nbsp;{' '}
              <strong>Course:</strong> {studentCourse || 'Not Assigned'}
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
          <>
            <div className="exam-questions-list">
              {questions.map((q, idx) => {
                const isUnanswered = !answers[q.id];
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
  );
};

export default LiveExamPortal;