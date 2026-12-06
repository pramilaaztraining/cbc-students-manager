/**
 * ============================================================================
 * @file LiveExamPortal.jsx
 * @description Student & Staff Live Examination Portal.
 *              Uses courseBatchUtils so batch tags and batch checks apply
 *              exclusively to BTC students/courses.
 * ============================================================================
 */

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  calculatePercentage,
  findScheduleForSubject,
  findSubmissionForSubject,
  findUnansweredQuestions,
  formatStudentFullName,
  getExamWindowStatus,
  getTodayDateString,
  resolveCourseTrackKey,
} from './ExaminationHelpers';
import {
  formatCourseAndBatch,
  isBtcCourse,
} from '../../utils/courseBatchUtils';
import { exportStudentAnswerSheetPdf } from './ExamAnswerSheetPdf';
import './LiveExamPortal.css';

const BTC_SECTIONS = [
  {
    key: 'OT',
    badge_code: 'OT',
    label: 'Old Testament',
    telugu_label: 'పాత నిబంధన',
    tone: 'amber',
  },
  {
    key: 'LIFE_OF_CHRIST',
    badge_code: 'LIFE OF CHRIST',
    label: 'Life of Christ',
    telugu_label: 'క్రీస్తు జీవిత చరిత్ర',
    tone: 'teal',
  },
  {
    key: 'NT',
    badge_code: 'NT',
    label: 'New Testament',
    telugu_label: 'కొత్త నిబంధన',
    tone: 'blue',
  },
];

const toCompactToken = (val) =>
  String(val || '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');

const resolveBtcSectionKey = (sub) => {
  const raw = `${sub?.subject_key || ''} ${sub?.subject_name || ''}`.toLowerCase();
  const compact = toCompactToken(raw);

  if (
    compact.includes('lifeofchrist') ||
    compact.includes('christlife') ||
    compact.includes('evangelism') ||
    (raw.includes('life') && raw.includes('christ'))
  ) {
    return 'LIFE_OF_CHRIST';
  }

  const otKeywords = [
    'pentateuch',
    'torah',
    'historical',
    'poetic',
    'poetry',
    'psalm',
    'proverb',
    'ecclesiastes',
    'songofsolomon',
    'majorprophet',
    'minorprophet',
    'isaiah',
    'jeremiah',
    'lamentation',
    'ezekiel',
    'daniel',
    'hosea',
    'joel',
    'amos',
    'obadiah',
    'jonah',
    'micah',
    'nahum',
    'habakkuk',
    'zephaniah',
    'haggai',
    'zechariah',
    'malachi',
  ];

  if (otKeywords.some((kw) => compact.includes(kw))) {
    return 'OT';
  }

  return 'NT';
};

export default function LiveExamPortal({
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
}) {
  const userRole = (
    currentUser?.role || (currentUser?.is_anonymous ? 'anonymous' : '')
  ).toLowerCase();
  const isStaff = ['admin', 'faculty'].includes(userRole);

  const [now, setNow] = useState(() => new Date());
  const [selectedSectionFilter, setSelectedSectionFilter] = useState('ALL');
  const [activeExamSubject, setActiveExamSubject] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [loadingQuestions, setLoadingQuestions] = useState(false);
  const [answers, setAnswers] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [examError, setExamError] = useState('');
  const [latestResult, setLatestResult] = useState(null);

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(timer);
  }, []);

  const todayDate = getTodayDateString();

  // Determine active track key (students are locked to their enrolled course track)
  const effectiveTrackKey = useMemo(() => {
    if (!isStaff && studentProfile?.course && courses.length > 0) {
      return resolveCourseTrackKey(studentProfile.course, courses);
    }
    if (selectedCourseTrack && selectedCourseTrack !== 'ALL') {
      return String(selectedCourseTrack).toLowerCase();
    }
    return String(courses[0]?.track_key || 'btc').toLowerCase();
  }, [isStaff, studentProfile?.course, courses, selectedCourseTrack]);

  const activeCourseObj = useMemo(() => {
    return (
      courses.find(
        (c) => String(c.track_key || '').toLowerCase() === effectiveTrackKey
      ) ||
      courses[0] ||
      null
    );
  }, [courses, effectiveTrackKey]);

  const isBtcProgram = useMemo(() => {
    if (!isStaff && studentProfile?.course) {
      return isBtcCourse(studentProfile.course);
    }
    return (
      isBtcCourse(effectiveTrackKey) ||
      isBtcCourse(activeCourseObj?.course_name)
    );
  }, [isStaff, studentProfile?.course, effectiveTrackKey, activeCourseObj?.course_name]);

  const studentBatch = useMemo(() => {
    if (!isBtcProgram) return 'ALL';
    return String(studentProfile?.batch || 'ALL').trim() || 'ALL';
  }, [isBtcProgram, studentProfile?.batch]);

  useEffect(() => {
    setSelectedSectionFilter('ALL');
  }, [effectiveTrackKey]);

  const studentSubmissions = useMemo(() => {
    if (isStaff) return submissions;
    return submissions.filter((sub) => {
      if (
        studentProfile?.id &&
        sub.student_id &&
        Number(sub.student_id) === Number(studentProfile.id)
      ) {
        return true;
      }
      const targetEmail = (
        studentProfile?.email ||
        currentUser?.email ||
        ''
      )
        .trim()
        .toLowerCase();
      if (
        targetEmail &&
        sub.email &&
        String(sub.email).trim().toLowerCase() === targetEmail
      ) {
        return true;
      }
      return false;
    });
  }, [isStaff, submissions, studentProfile, currentUser]);

  const trackSubjects = useMemo(() => {
    return Array.isArray(subjectsByTrack[effectiveTrackKey])
      ? subjectsByTrack[effectiveTrackKey]
      : [];
  }, [subjectsByTrack, effectiveTrackKey]);

  const trackSections = useMemo(() => {
    return Array.isArray(sectionsByTrack[effectiveTrackKey])
      ? sectionsByTrack[effectiveTrackKey]
      : [];
  }, [sectionsByTrack, effectiveTrackKey]);

  const groupedSubjectSections = useMemo(() => {
    if (isBtcProgram) {
      return BTC_SECTIONS.map((sec) => {
        const items = trackSubjects
          .filter((sub) => resolveBtcSectionKey(sub) === sec.key)
          .map((sub) => {
            const sched = findScheduleForSubject(
              schedules,
              sub,
              studentBatch,
              todayDate
            );
            const submission = findSubmissionForSubject(studentSubmissions, sub);
            const windowStatus = getExamWindowStatus(
              sched?.exam_date || todayDate,
              Boolean(sched?.is_enabled),
              now
            );
            return {
              ...sub,
              scheduleRow: sched,
              submissionRow: submission,
              windowStatus,
            };
          });

        return {
          key: sec.key,
          badge_code: sec.badge_code,
          label: sec.label,
          telugu_label: sec.telugu_label,
          tone: sec.tone,
          items,
        };
      }).filter((sec) => sec.items.length > 0);
    }

    const knownKeys = new Set(trackSections.map((s) => s.section_key));
    const mappedSections = trackSections
      .map((sec) => {
        const items = trackSubjects
          .filter((sub) => sub.section_key === sec.section_key)
          .map((sub) => {
            const sched = findScheduleForSubject(schedules, sub, 'ALL', todayDate);
            const submission = findSubmissionForSubject(studentSubmissions, sub);
            const windowStatus = getExamWindowStatus(
              sched?.exam_date || todayDate,
              Boolean(sched?.is_enabled),
              now
            );
            return {
              ...sub,
              scheduleRow: sched,
              submissionRow: submission,
              windowStatus,
            };
          });

        return {
          key: sec.section_key,
          badge_code: sec.badge_code || String(sec.section_key || 'SEC').toUpperCase(),
          label: sec.label || sec.section_key,
          telugu_label: sec.telugu_label || '',
          tone: 'blue',
          items,
        };
      })
      .filter((sec) => sec.items.length > 0);

    const remaining = trackSubjects
      .filter((sub) => !knownKeys.has(sub.section_key))
      .map((sub) => {
        const sched = findScheduleForSubject(schedules, sub, 'ALL', todayDate);
        const submission = findSubmissionForSubject(studentSubmissions, sub);
        const windowStatus = getExamWindowStatus(
          sched?.exam_date || todayDate,
          Boolean(sched?.is_enabled),
          now
        );
        return {
          ...sub,
          scheduleRow: sched,
          submissionRow: submission,
          windowStatus,
        };
      });

    if (remaining.length > 0) {
      mappedSections.push({
        key: 'general_subjects',
        badge_code: 'GEN',
        label: 'Course Subjects',
        telugu_label: '',
        tone: 'teal',
        items: remaining,
      });
    }

    return mappedSections;
  }, [
    isBtcProgram,
    trackSubjects,
    trackSections,
    schedules,
    studentBatch,
    todayDate,
    studentSubmissions,
    now,
  ]);

  const visibleSections = useMemo(() => {
    if (selectedSectionFilter === 'ALL') return groupedSubjectSections;
    return groupedSubjectSections.filter((s) => s.key === selectedSectionFilter);
  }, [groupedSubjectSections, selectedSectionFilter]);

  const handleStartExam = useCallback(
    async (subjectObj) => {
      setExamError('');
      setLatestResult(null);
      setAnswers({});
      setLoadingQuestions(true);
      setActiveExamSubject(subjectObj);

      try {
        const query = new URLSearchParams({
          subject: subjectObj.subject_name,
        });
        if (isBtcProgram && studentBatch !== 'ALL') {
          query.set('batch', studentBatch);
        }

        const res = await authorizedApiFetch(
          `/api/exams/questions?${query.toString()}`
        );
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(data.error || 'Failed to load exam questions.');
        }
        const loadedQuestions = Array.isArray(data)
          ? data
          : Array.isArray(data.questions)
            ? data.questions
            : [];
        setQuestions(loadedQuestions);
      } catch (err) {
        console.error('Error loading exam questions:', err);
        setExamError(err.message || 'Unable to load exam questions.');
      } finally {
        setLoadingQuestions(false);
      }
    },
    [authorizedApiFetch, isBtcProgram, studentBatch]
  );

  const handleSelectOption = (qKey, optionLetter) => {
    setExamError('');
    setAnswers((prev) => ({
      ...prev,
      [qKey]: optionLetter,
    }));
  };

  const handleSubmitExam = async (e) => {
    e.preventDefault();
    if (!activeExamSubject || submitting) return;

    const check = findUnansweredQuestions(questions, answers);
    if (!check.allAnswered) {
      setExamError(
        `Please answer all questions before submitting. Unanswered: Q${check.unansweredNumbers.join(
          ', Q'
        )}`
      );
      return;
    }

    setSubmitting(true);
    setExamError('');

    const candidateName =
      formatStudentFullName(studentProfile) ||
      currentUser?.full_name ||
      currentUser?.email ||
      'Student';

    const payload = {
      student_id: studentProfile?.id || null,
      student_name: candidateName,
      email: studentProfile?.email || currentUser?.email || '',
      course: studentProfile?.course || activeCourseObj?.course_name || '',
      batch: isBtcProgram ? studentBatch : '',
      subject: activeExamSubject.subject_name,
      exam_date: todayDate,
      answers,
    };

    try {
      const res = await authorizedApiFetch('/api/exams/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Failed to submit examination.');
      }

      setLatestResult(data.submission || data);
      setActiveExamSubject(null);
      setQuestions([]);
      setAnswers({});
      await onExamSubmitted?.();
    } catch (err) {
      console.error('Error submitting exam:', err);
      setExamError(err.message || 'Network error while submitting exam.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCloseExamRunner = () => {
    setActiveExamSubject(null);
    setQuestions([]);
    setAnswers({});
    setExamError('');
  };

  const headerCourseLabel = formatCourseAndBatch(
    studentProfile?.course || activeCourseObj?.course_name || 'Program',
    studentProfile?.batch
  );

  // Active Exam Runner View
  if (activeExamSubject) {
    const progress = findUnansweredQuestions(questions, answers);

    return (
      <div className="live-exam-portal-card">
        <div className="live-exam-runner-header">
          <div>
            <span className="live-exam-eyebrow">
              LIVE ASSESSMENT • {headerCourseLabel}
            </span>
            <h3>{activeExamSubject.subject_name}</h3>
            <p className="live-exam-subtext">
              Answered {progress.answeredCount} of {progress.totalQuestions} Questions
            </p>
          </div>

          <button
            type="button"
            className="live-exam-back-btn"
            onClick={handleCloseExamRunner}
            disabled={submitting}
          >
            ← Back to Subjects
          </button>
        </div>

        {examError && (
          <div className="exam-alert-error" role="alert">
            {examError}
          </div>
        )}

        {loadingQuestions ? (
          <div className="exam-empty-box">Loading question paper...</div>
        ) : questions.length === 0 ? (
          <div className="exam-empty-box">
            No questions have been configured for {activeExamSubject.subject_name} yet.
          </div>
        ) : (
          <form onSubmit={handleSubmitExam} className="live-exam-questions-form">
            {questions.map((q, idx) => {
              const qKey = q?.id ?? q?.question_number ?? idx;
              const selectedVal = answers[qKey] ?? answers[String(qKey)] ?? '';
              const options = [
                { key: 'A', text: q.option_a },
                { key: 'B', text: q.option_b },
                { key: 'C', text: q.option_c },
                { key: 'D', text: q.option_d },
              ].filter((opt) => opt.text !== undefined && opt.text !== null && String(opt.text).trim() !== '');

              return (
                <div key={qKey} className="live-exam-question-card">
                  <div className="live-exam-question-title">
                    <span className="live-exam-qnum">Q{idx + 1}.</span>
                    <span>{q.question_text || q.question}</span>
                  </div>

                  <div className="live-exam-options-grid">
                    {options.map((opt) => {
                      const isChecked = selectedVal === opt.key;
                      return (
                        <label
                          key={opt.key}
                          className={`live-exam-option-label ${isChecked ? 'selected' : ''
                            }`}
                        >
                          <input
                            type="radio"
                            name={`question_${qKey}`}
                            value={opt.key}
                            checked={isChecked}
                            onChange={() => handleSelectOption(qKey, opt.key)}
                          />
                          <span className="live-exam-opt-key">{opt.key}.</span>
                          <span className="live-exam-opt-text">{opt.text}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              );
            })}

            <div className="live-exam-submit-bar">
              <button
                type="button"
                className="live-exam-back-btn"
                onClick={handleCloseExamRunner}
                disabled={submitting}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="live-exam-submit-btn"
                disabled={submitting}
              >
                {submitting ? 'Submitting Answers...' : 'Submit Final Exam'}
              </button>
            </div>
          </form>
        )}
      </div>
    );
  }

  // Subject Lobby View
  return (
    <div className="live-exam-portal-card">
      <div className="live-exam-header">
        <div>
          <span className="live-exam-eyebrow">
            STUDENT EXAMINATION LOBBY • {headerCourseLabel}
          </span>
          <h3>Available Subject Examinations ({todayDate})</h3>
          <p className="live-exam-subtext">
            Exam links remain active between <strong>7:00 AM – 10:00 PM IST</strong> when enabled by the examiner.
          </p>
        </div>

        {isStaff && courses.length > 0 && (
          <div className="live-exam-staff-course-picker">
            <label htmlFor="portal-course-select">Preview Course:</label>
            <select
              id="portal-course-select"
              value={effectiveTrackKey}
              onChange={(e) => onCourseTrackChange?.(e.target.value)}
            >
              {courses.map((c) => (
                <option key={c.track_key} value={String(c.track_key).toLowerCase()}>
                  {c.course_name}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {latestResult && (
        <div className="live-exam-result-banner">
          <div>
            <strong>✓ Exam Submitted: {latestResult.subject}</strong>
            <span>
              {' '}
              — Score: {latestResult.score} / {latestResult.total_marks} (
              {calculatePercentage(latestResult.score, latestResult.total_marks)}%)
            </span>
          </div>
          <button
            type="button"
            className="live-exam-pdf-btn"
            onClick={() =>
              exportStudentAnswerSheetPdf({
                studentName:
                  latestResult.student_name ||
                  formatStudentFullName(studentProfile) ||
                  'Student',
                email: latestResult.email || studentProfile?.email || '',
                batch: isBtcProgram ? studentBatch : '',
                course:
                  studentProfile?.course || activeCourseObj?.course_name || '',
                subject: latestResult.subject,
                examDate: latestResult.exam_date || todayDate,
                score: latestResult.score,
                totalMarks: latestResult.total_marks,
                breakdown: Array.isArray(latestResult.answers_breakdown)
                  ? latestResult.answers_breakdown
                  : [],
              })
            }
          >
            📄 Download Answer Sheet PDF
          </button>
        </div>
      )}

      {/* Section Filter Pills */}
      {groupedSubjectSections.length > 1 && (
        <div className="live-exam-section-pills">
          <button
            type="button"
            className={`live-exam-pill ${selectedSectionFilter === 'ALL' ? 'active' : ''
              }`}
            onClick={() => setSelectedSectionFilter('ALL')}
          >
            All Sections ({trackSubjects.length})
          </button>
          {groupedSubjectSections.map((sec) => (
            <button
              key={sec.key}
              type="button"
              className={`live-exam-pill ${selectedSectionFilter === sec.key ? 'active' : ''
                }`}
              onClick={() => setSelectedSectionFilter(sec.key)}
            >
              {sec.label} ({sec.items.length})
            </button>
          ))}
        </div>
      )}

      {visibleSections.length === 0 ? (
        <div className="exam-empty-box">
          No subjects found for this academic program.
        </div>
      ) : (
        <div className="live-exam-sections-stack">
          {visibleSections.map((sec) => (
            <div key={sec.key} className="live-exam-section-block">
              <div className="live-exam-section-header">
                <span className={`live-exam-section-pill tone-${sec.tone}`}>
                  {sec.badge_code}
                </span>
                <h4>
                  {sec.label}
                  {sec.telugu_label ? ` (${sec.telugu_label})` : ''}
                </h4>
              </div>

              <div className="live-exam-subjects-grid">
                {sec.items.map((sub) => {
                  const subRec = sub.submissionRow;
                  const isCompleted = Boolean(subRec);
                  const canStart = !isCompleted && (sub.windowStatus.isOpen || isStaff);

                  return (
                    <div
                      key={sub.subject_key}
                      className={`live-exam-subject-card ${isCompleted
                          ? 'is-completed'
                          : sub.windowStatus.isOpen
                            ? 'is-open'
                            : 'is-locked'
                        }`}
                    >
                      <div className="live-exam-card-top">
                        <strong>{sub.subject_name}</strong>
                        {sub.credit_hours && (
                          <span className="live-exam-credit-tag">
                            {sub.credit_hours} Credits
                          </span>
                        )}
                      </div>

                      {isCompleted ? (
                        <div className="live-exam-completed-box">
                          <span className="live-exam-score-badge">
                            ✓ Completed: {subRec.score}/{subRec.total_marks} (
                            {calculatePercentage(subRec.score, subRec.total_marks)}%)
                          </span>
                          <button
                            type="button"
                            className="live-exam-pdf-btn"
                            onClick={() =>
                              exportStudentAnswerSheetPdf({
                                studentName:
                                  subRec.student_name ||
                                  formatStudentFullName(studentProfile) ||
                                  'Student',
                                email:
                                  subRec.email || studentProfile?.email || '',
                                batch: isBtcProgram ? studentBatch : '',
                                course:
                                  studentProfile?.course ||
                                  activeCourseObj?.course_name ||
                                  '',
                                subject: subRec.subject || sub.subject_name,
                                examDate: subRec.exam_date || todayDate,
                                score: subRec.score,
                                totalMarks: subRec.total_marks,
                                breakdown: Array.isArray(subRec.answers_breakdown)
                                  ? subRec.answers_breakdown
                                  : [],
                              })
                            }
                          >
                            📄 Answer Sheet PDF
                          </button>
                        </div>
                      ) : (
                        <div className="live-exam-action-box">
                          <span className="live-exam-window-badge">
                            {sub.windowStatus.badgeText}
                          </span>
                          <button
                            type="button"
                            disabled={!canStart}
                            className={`live-exam-start-btn ${canStart ? 'enabled' : 'disabled'
                              }`}
                            onClick={() => handleStartExam(sub)}
                          >
                            {isStaff && !sub.windowStatus.isOpen
                              ? 'Preview Exam (Staff)'
                              : sub.windowStatus.buttonText}
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}