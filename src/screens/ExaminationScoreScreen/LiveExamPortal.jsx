/**
 * @file LiveExamPortal.jsx
 * @description Student & Staff Live Exam Portal grouped by Course -> Category/Section -> Subject.
 * Includes automatic fallback grouping so all active subjects render even if a section_key is unmapped.
 * Uses `LiveExamPortal.css` and `ExaminerBatchSchedule.css` exclusively (zero inline CSS).
 */

import React, { useState, useMemo } from 'react';
import {
  findScheduleForSubject,
  findSubmissionForSubject,
  formatStudentFullName,
  getTodayDateString,
} from './ExaminationHelpers';
import './LiveExamPortal.css';

const LiveExamPortal = ({
  currentUser,
  studentProfile,
  courses = [],
  sectionsByTrack = {},
  subjectsByTrack = {},
  selectedCourseTrack = 'ALL',
  onCourseTrackChange,
  schedules = [],
  submissions = [],
  authorizedApiFetch,
  onExamSubmitted,
}) => {
  const [activeSubject, setActiveSubject] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [answers, setAnswers] = useState({});
  const [showMissingHighlight, setShowMissingHighlight] = useState(false);
  const [loadingQuestions, setLoadingQuestions] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [portalMessage, setPortalMessage] = useState('');
  const [lastResult, setLastResult] = useState(null);

  const studentBatch = studentProfile?.batch || 'ALL';
  const todayDate = getTodayDateString();

  // Group by Course -> Category/Section -> Subject (with fallback for unmapped section_keys)
  const groupedCourses = useMemo(() => {
    const coursesToRender =
      selectedCourseTrack === 'ALL'
        ? courses
        : courses.filter((c) => c.track_key === selectedCourseTrack);

    return coursesToRender
      .map((course) => {
        const trackSections = sectionsByTrack[course.track_key] || [];
        const trackSubjects = subjectsByTrack[course.track_key] || [];
        const knownSectionKeys = new Set(trackSections.map((s) => s.section_key));

        const groupedSections = trackSections
          .map((sec) => ({
            ...sec,
            items: trackSubjects.filter((sub) => sub.section_key === sec.section_key),
          }))
          .filter((sec) => sec.items.length > 0);

        const unmappedSubjects = trackSubjects.filter(
          (sub) => !knownSectionKeys.has(sub.section_key)
        );

        if (unmappedSubjects.length > 0) {
          groupedSections.push({
            section_key: 'general_other',
            badge_code: 'GEN',
            label: 'General / Additional Subjects',
            telugu_label: '',
            items: unmappedSubjects,
          });
        }

        const totalCourseExams = groupedSections.reduce(
          (sum, sec) => sum + sec.items.length,
          0
        );

        return {
          ...course,
          sections: groupedSections,
          totalCourseExams,
        };
      })
      .filter((cg) => cg.sections.length > 0);
  }, [courses, sectionsByTrack, subjectsByTrack, selectedCourseTrack]);

  const handleStartExam = async (subjectRecord) => {
    setPortalMessage('');
    setLastResult(null);
    setShowMissingHighlight(false);
    setLoadingQuestions(true);

    try {
      const params = new URLSearchParams({
        subject: subjectRecord.subject_name,
        batch: studentBatch,
      });
      if (studentProfile?.id) params.set('studentId', String(studentProfile.id));
      if (currentUser?.email) params.set('email', currentUser.email);

      const res = await authorizedApiFetch(`/api/exams/questions?${params.toString()}`);
      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        setPortalMessage(data.error || 'Unable to load exam questions.');
        return;
      }

      if (!Array.isArray(data.questions) || data.questions.length === 0) {
        setPortalMessage(
          `No active questions configured in PostgreSQL for "${subjectRecord.subject_name}" yet.`
        );
        return;
      }

      setActiveSubject(subjectRecord);
      setQuestions(data.questions);
      setAnswers({});
    } catch (err) {
      console.error('Error loading exam questions:', err);
      setPortalMessage(err.message || 'Error starting exam.');
    } finally {
      setLoadingQuestions(false);
    }
  };

  const handleSelectOption = (questionId, optionLetter) => {
    setAnswers((prev) => ({
      ...prev,
      [questionId]: optionLetter,
    }));
  };

  const handleSubmitExam = async (e) => {
    e.preventDefault();
    if (!activeSubject) return;

    const unansweredCount = questions.filter((q) => !answers[q.id]).length;
    if (unansweredCount > 0) {
      setShowMissingHighlight(true);
      setPortalMessage(
        `Please answer all ${questions.length} questions (${unansweredCount} remaining).`
      );
      return;
    }

    setSubmitting(true);
    setPortalMessage('');

    try {
      const res = await authorizedApiFetch('/api/exams/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          studentName: formatStudentFullName(studentProfile) || currentUser?.full_name || '',
          studentId: studentProfile?.id || '',
          email: currentUser?.email || studentProfile?.email || '',
          subject: activeSubject.subject_name,
          answers,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setPortalMessage(data.error || 'Exam submission failed.');
        return;
      }

      setLastResult({
        subject: activeSubject.subject_name,
        score: data.score,
        totalMarks: data.totalMarks,
      });
      setActiveSubject(null);
      setQuestions([]);
      setAnswers({});
      setShowMissingHighlight(false);
      await onExamSubmitted();
    } catch (err) {
      console.error('Error submitting exam:', err);
      setPortalMessage(err.message || 'Error submitting exam.');
    } finally {
      setSubmitting(false);
    }
  };

  // Active Exam Taking Screen
  if (activeSubject) {
    const answeredCount = questions.filter((q) => Boolean(answers[q.id])).length;
    const remainingCount = questions.length - answeredCount;

    return (
      <div className="live-exam-portal-card">
        <div className="live-exam-header">
          <div>
            <span className="live-exam-eyebrow">LIVE EXAMINATION IN PROGRESS</span>
            <h3>{activeSubject.subject_name}</h3>
          </div>

          <div className="examiner-schedule-filters-row">
            <span className="live-exam-progress-pill">
              Answered: <strong>{answeredCount}</strong> / {questions.length}
            </span>

            <button
              type="button"
              className="exam-toggle-btn exam-toggle-btn--disable"
              onClick={() => {
                if (window.confirm('Exit this exam without submitting?')) {
                  setActiveSubject(null);
                  setQuestions([]);
                  setAnswers({});
                  setPortalMessage('');
                }
              }}
            >
              Cancel &amp; Exit
            </button>
          </div>
        </div>

        <div className="exam-student-meta-grid">
          <div className="exam-field">
            <label>Student Name</label>
            <input
              type="text"
              readOnly
              className="exam-input-locked"
              value={formatStudentFullName(studentProfile) || currentUser?.full_name || 'Student'}
            />
          </div>
          <div className="exam-field">
            <label>Batch</label>
            <input type="text" readOnly className="exam-input-locked" value={studentBatch} />
          </div>
          <div className="exam-field">
            <label>Semester / Term</label>
            <input
              type="text"
              readOnly
              className="exam-input-locked"
              value={activeSubject.semester}
            />
          </div>
          <div className="exam-field">
            <label>Exam Date</label>
            <input type="text" readOnly className="exam-input-locked" value={todayDate} />
          </div>
        </div>

        {portalMessage && <div className="exam-alert-error">{portalMessage}</div>}

        <form onSubmit={handleSubmitExam}>
          <div className="exam-questions-list">
            {questions.map((q, index) => {
              const isUnanswered = showMissingHighlight && !answers[q.id];
              return (
                <div
                  key={q.id}
                  className={`exam-question-card ${
                    isUnanswered ? 'exam-question-card--unanswered' : ''
                  }`}
                >
                  <div className="exam-question-top">
                    <span className="exam-q-number">Q{index + 1}.</span>
                    <p className="exam-q-text">{q.question_text}</p>
                    <span className="exam-q-marks">
                      {q.marks || 1} mark{Number(q.marks) === 1 ? '' : 's'}
                    </span>
                  </div>

                  <div className="exam-options-grid">
                    {['A', 'B', 'C', 'D'].map((optKey) => {
                      const optionText = q[`option_${optKey.toLowerCase()}`];
                      if (!optionText) return null;
                      const isChecked = answers[q.id] === optKey;

                      return (
                        <label
                          key={optKey}
                          className={`exam-option-item ${
                            isChecked ? 'exam-option-item--selected' : ''
                          }`}
                        >
                          <input
                            type="radio"
                            name={`question_${q.id}`}
                            value={optKey}
                            checked={isChecked}
                            onChange={() => handleSelectOption(q.id, optKey)}
                          />
                          <span className="exam-option-key">{optKey}.</span>
                          <span>{optionText}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="exam-submit-bar">
            {remainingCount > 0 && (
              <span className="exam-remaining-note">
                {remainingCount} question{remainingCount === 1 ? '' : 's'} remaining
              </span>
            )}
            <button type="submit" disabled={submitting} className="exam-submit-btn">
              {submitting ? 'Submitting Answers...' : 'Submit Exam & Grade Now'}
            </button>
          </div>
        </form>
      </div>
    );
  }

  // Subject Selection View grouped by Course -> Category/Section
  return (
    <div className="live-exam-portal-card">
      <div className="live-exam-header">
        <div>
          <span className="live-exam-eyebrow">STUDENT LIVE EXAMINATION PORTAL</span>
          <h3>
            Available Exams for Today ({todayDate}) • Batch: {studentBatch}
          </h3>
        </div>

        <div className="exam-schedule-batch-picker">
          <label htmlFor="portal-course-filter">Course:</label>
          <select
            id="portal-course-filter"
            value={selectedCourseTrack}
            onChange={(e) => onCourseTrackChange?.(e.target.value)}
          >
            <option value="ALL">ALL COURSES</option>
            {courses.map((c) => (
              <option key={c.track_key} value={c.track_key}>
                {c.course_name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {lastResult && (
        <div className="exam-result-card">
          <span className="exam-result-badge">✓ EXAM SUBMITTED &amp; GRADED</span>
          <h4>{lastResult.subject}</h4>
          <div className="exam-result-score">
            {lastResult.score} <span>/ {lastResult.totalMarks}</span>
          </div>
          <p className="exam-result-detail">
            Your score has been recorded on the Master Score Sheet.
          </p>
        </div>
      )}

      {portalMessage && <div className="exam-alert-error">{portalMessage}</div>}

      <div className="exam-course-groups-wrapper">
        {groupedCourses.map((courseGroup) => (
          <div
            key={courseGroup.track_key}
            className={`exam-course-group-box track-${courseGroup.track_key}`}
          >
            <div className="exam-course-group-header">
              <div className="exam-course-header-left">
                <span className="exam-course-pill">{courseGroup.course_name}</span>
                <span className="exam-course-sub">
                  {courseGroup.subtitle || courseGroup.title}
                </span>
              </div>
              <span className="exam-course-total-pill">
                {courseGroup.totalCourseExams}{' '}
                {courseGroup.totalCourseExams === 1 ? 'Subject' : 'Subjects'}
              </span>
            </div>

            <div className="exam-sections-boxes-grid">
              {courseGroup.sections.map((sec) => (
                <div
                  key={sec.section_key}
                  className={`exam-year-sem-box sem-${sec.section_key}`}
                >
                  <div className="exam-year-sem-box-header">
                    <div className="exam-year-sem-title-left">
                      <span className="exam-year-sem-badge">{sec.badge_code}</span>
                      <div>
                        <h4>{sec.label}</h4>
                        {sec.telugu_label && (
                          <span className="exam-year-sem-telugu">{sec.telugu_label}</span>
                        )}
                      </div>
                    </div>

                    <span className="exam-year-sem-count">
                      {sec.items.length} {sec.items.length === 1 ? 'Exam' : 'Exams'}
                    </span>
                  </div>

                  <div className="exam-schedule-list">
                    {sec.items.map((sub) => {
                      const sched = findScheduleForSubject(schedules, sub, studentBatch);
                      const isEnabledToday = Boolean(sched?.is_enabled);
                      const priorSubmission = findSubmissionForSubject(submissions, sub);

                      return (
                        <div
                          key={sub.subject_key}
                          className={`exam-schedule-row ${
                            isEnabledToday && !priorSubmission ? 'exam-schedule-row--enabled' : ''
                          }`}
                        >
                          <div>
                            <div className="exam-subject-title-line">
                              <strong>{String(sub.subject_name || '').toUpperCase()}</strong>
                              <span className="exam-inline-tag">{sub.semester}</span>
                              {sub.credit_hours && (
                                <span className="exam-inline-tag">
                                  {sub.credit_hours} Credits
                                </span>
                              )}
                            </div>
                            <span className="exam-schedule-meta">
                              Course: <strong>{courseGroup.course_name}</strong> • Category:{' '}
                              <strong>{sec.label}</strong> • Batch: <strong>{studentBatch}</strong>
                            </span>
                          </div>

                          <div className="exam-schedule-actions">
                            {priorSubmission ? (
                              <span className="exam-status-chip exam-status-chip--open">
                                ✓ Completed: {priorSubmission.score}/{priorSubmission.total_marks}
                              </span>
                            ) : isEnabledToday ? (
                              <>
                                <span className="exam-status-chip exam-status-chip--open">
                                  ✓ Enabled Today
                                </span>
                                <button
                                  type="button"
                                  disabled={loadingQuestions}
                                  className="exam-toggle-btn exam-toggle-btn--enable"
                                  onClick={() => handleStartExam(sub)}
                                >
                                  {loadingQuestions ? 'Loading...' : 'Start Exam'}
                                </button>
                              </>
                            ) : (
                              <span className="exam-status-chip exam-status-chip--locked">
                                🔒 Not Enabled Today
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default LiveExamPortal;