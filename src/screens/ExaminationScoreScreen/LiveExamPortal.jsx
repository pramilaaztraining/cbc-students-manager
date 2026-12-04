/**
 * @file LiveExamPortal.jsx
 * @description Student & Staff Live Exam Portal grouped by Course -> Category/Section -> Subject.
 * Expands grouped tracks into individual courses (BTC, D.Th, B.Th, M.Min / M.Div, M.Th)
 * and enforces the 7:00 AM – 10:00 PM active exam window.
 * Uses `LiveExamPortal.css` and `ExaminerBatchSchedule.css` exclusively (zero inline CSS).
 */

import React, { useState, useMemo, useEffect } from 'react';
import {
  findScheduleForSubject,
  findSubmissionForSubject,
  formatStudentFullName,
  getExamWindowStatus,
  getTodayDateString,
} from './ExaminationHelpers';
import './LiveExamPortal.css';

const isRedundantSemesterLabel = (semesterLabel, sectionLabel) => {
  if (!semesterLabel || !sectionLabel) return false;
  const normSem = semesterLabel.toLowerCase().replace(/[•—–-]/g, ' ').replace(/\s+/g, ' ').trim();
  const normSec = sectionLabel.toLowerCase().replace(/[•—–-]/g, ' ').replace(/\s+/g, ' ').trim();
  return normSem === normSec || normSec.includes(normSem);
};

const expandIndividualCourses = (courses = []) => {
  const expanded = [];
  courses.forEach((c) => {
    const upperName = String(c.course_name || '').toUpperCase();
    if (c.track_key === 'DTH_BTH' || upperName.includes('D.TH & B.TH')) {
      expanded.push(
        { ...c, ui_key: 'D.Th', course_name: 'D.Th' },
        { ...c, ui_key: 'B.Th', course_name: 'B.Th' }
      );
    } else if (
      c.track_key === 'MDIV_MTH' ||
      upperName.includes('M.DIV & M.TH') ||
      upperName.includes('M.MIN & M.TH')
    ) {
      expanded.push(
        { ...c, ui_key: 'M.Min / M.Div', course_name: 'M.Min / M.Div' },
        { ...c, ui_key: 'M.Th', course_name: 'M.Th' }
      );
    } else {
      expanded.push({ ...c, ui_key: c.course_name || c.track_key });
    }
  });
  return expanded;
};

const mapTrackOrCourseToUiKey = (value) => {
  if (!value || value === 'ALL') return 'ALL';
  const norm = String(value).trim().toUpperCase().replace(/\s+/g, '');
  if (norm === 'DTH_BTH' || norm === 'D.TH' || norm === 'DTH') return 'D.Th';
  if (norm === 'B.TH' || norm === 'BTH') return 'B.Th';
  if (
    norm === 'MDIV_MTH' ||
    norm === 'M.MIN' ||
    norm === 'M.DIV' ||
    norm === 'M.MIN/M.DIV'
  ) {
    return 'M.Min / M.Div';
  }
  if (norm === 'M.TH' || norm === 'MTH') return 'M.Th';
  return value;
};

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
  const [now, setNow] = useState(() => new Date());

  // Tick every 30s so exam links automatically disable at 10:00 PM without page reload
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(timer);
  }, []);

  const studentBatch = studentProfile?.batch || 'ALL';
  const batchDisplayLabel =
    studentBatch === 'ALL' ? 'ALL BATCHES' : studentBatch;
  const todayDate = getTodayDateString();

  const individualCourses = useMemo(
    () => expandIndividualCourses(courses),
    [courses]
  );

  const selectedCourseUiKey = useMemo(
    () => mapTrackOrCourseToUiKey(selectedCourseTrack),
    [selectedCourseTrack]
  );

  const groupedCourses = useMemo(() => {
    const coursesToRender =
      selectedCourseUiKey === 'ALL'
        ? individualCourses
        : individualCourses.filter((c) => c.ui_key === selectedCourseUiKey);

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
  }, [individualCourses, sectionsByTrack, subjectsByTrack, selectedCourseUiKey]);

  const handleStartExam = async (subjectRecord, windowStatus) => {
    if (!windowStatus?.isOpen) {
      setPortalMessage(
        'Exams are only open between 7:00 AM and 10:00 PM on the scheduled date.'
      );
      return;
    }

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

    const currentWindow = getExamWindowStatus(todayDate, true, new Date());
    if (!currentWindow.isOpen) {
      setPortalMessage(
        'The 7:00 AM – 10:00 PM exam window has closed. Submissions are no longer accepted.'
      );
      return;
    }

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

  if (activeSubject) {
    const answeredCount = questions.filter((q) => Boolean(answers[q.id])).length;
    const remainingCount = questions.length - answeredCount;
    const activeWindow = getExamWindowStatus(todayDate, true, now);

    return (
      <div className="live-exam-portal-card">
        <div className="live-exam-header">
          <div>
            <span className="live-exam-eyebrow">LIVE EXAMINATION IN PROGRESS</span>
            <h3>{activeSubject.subject_name}</h3>
          </div>

          <div className="examiner-schedule-filters-row">
            <span className="live-exam-progress-pill">
              Window: <strong>7:00 AM – 10:00 PM</strong>
            </span>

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
            <input type="text" readOnly className="exam-input-locked" value={batchDisplayLabel} />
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
            <label>Exam Date &amp; Hours</label>
            <input
              type="text"
              readOnly
              className="exam-input-locked"
              value={`${todayDate} (7:00 AM – 10:00 PM)`}
            />
          </div>
        </div>

        {!activeWindow.isOpen && (
          <div className="exam-alert-error">
            The 7:00 AM – 10:00 PM exam window has ended. This exam link is now closed.
          </div>
        )}

        {portalMessage && <div className="exam-alert-error">{portalMessage}</div>}

        <form onSubmit={handleSubmitExam}>
          <div className="exam-questions-list">
            {questions.map((q, index) => {
              const isUnanswered = showMissingHighlight && !answers[q.id];
              return (
                <div
                  key={q.id}
                  className={`exam-question-card ${isUnanswered ? 'exam-question-card--unanswered' : ''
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
                          className={`exam-option-item ${isChecked ? 'exam-option-item--selected' : ''
                            }`}
                        >
                          <input
                            type="radio"
                            name={`question_${q.id}`}
                            value={optKey}
                            checked={isChecked}
                            disabled={!activeWindow.isOpen}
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
            <button
              type="submit"
              disabled={submitting || !activeWindow.isOpen}
              className="exam-submit-btn"
            >
              {submitting ? 'Submitting Answers...' : 'Submit Exam & Grade Now'}
            </button>
          </div>
        </form>
      </div>
    );
  }

  return (
    <div className="live-exam-portal-card">
      <div className="live-exam-header">
        <div>
          <span className="live-exam-eyebrow">STUDENT LIVE EXAMINATION PORTAL</span>
          <h3>
            Available Exams for Today ({todayDate}) • {batchDisplayLabel}
          </h3>
          <p className="exam-window-subnote">
            Exam links are active daily from <strong>7:00 AM to 10:00 PM</strong> (automatically disabled from 10:00 PM to 7:00 AM).
          </p>
        </div>

        <div className="exam-schedule-batch-picker">
          <label htmlFor="portal-course-filter">Course:</label>
          <select
            id="portal-course-filter"
            value={selectedCourseUiKey}
            onChange={(e) => onCourseTrackChange?.(e.target.value)}
          >
            <option value="ALL">ALL COURSES</option>
            {individualCourses.map((c) => (
              <option key={c.ui_key} value={c.ui_key}>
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
            key={courseGroup.ui_key}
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
                  key={`${courseGroup.ui_key}-${sec.section_key}`}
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
                      {sec.items.length} {sec.items.length === 1 ? 'Exam' : 'Exams'} •{' '}
                      {batchDisplayLabel} • {todayDate}
                    </span>
                  </div>

                  <div className="exam-schedule-list">
                    {sec.items.map((sub) => {
                      const sched = findScheduleForSubject(schedules, sub, studentBatch);
                      const isEnabledSchedule = Boolean(sched?.is_enabled);
                      const windowStatus = getExamWindowStatus(
                        sched?.exam_date || todayDate,
                        isEnabledSchedule,
                        now
                      );
                      const priorSubmission = findSubmissionForSubject(submissions, sub);
                      const showSemesterPill =
                        sub.semester &&
                        !isRedundantSemesterLabel(sub.semester, sec.label);

                      return (
                        <div
                          key={`${courseGroup.ui_key}-${sub.subject_key}`}
                          className={`exam-schedule-row ${windowStatus.isOpen && !priorSubmission
                              ? 'exam-schedule-row--enabled'
                              : ''
                            }`}
                        >
                          <div className="exam-subject-title-line">
                            <strong>{String(sub.subject_name || '').toUpperCase()}</strong>
                            {showSemesterPill && (
                              <span className="exam-inline-tag">{sub.semester}</span>
                            )}
                            {sub.credit_hours && (
                              <span className="exam-inline-tag">
                                {sub.credit_hours} Credits
                              </span>
                            )}
                          </div>

                          <div className="exam-schedule-actions">
                            {priorSubmission ? (
                              <span className="exam-status-chip exam-status-chip--open">
                                ✓ Completed: {priorSubmission.score}/{priorSubmission.total_marks}
                              </span>
                            ) : windowStatus.isOpen ? (
                              <>
                                <span className="exam-status-chip exam-status-chip--open">
                                  {windowStatus.badgeText}
                                </span>
                                <button
                                  type="button"
                                  disabled={loadingQuestions}
                                  className="exam-toggle-btn exam-toggle-btn--enable"
                                  onClick={() => handleStartExam(sub, windowStatus)}
                                >
                                  {loadingQuestions ? 'Loading...' : windowStatus.buttonText}
                                </button>
                              </>
                            ) : isEnabledSchedule ? (
                              <>
                                <span className="exam-status-chip exam-status-chip--expired">
                                  {windowStatus.badgeText}
                                </span>
                                <button
                                  type="button"
                                  disabled
                                  className="exam-toggle-btn exam-toggle-btn--closed-link"
                                >
                                  {windowStatus.buttonText}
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