/**
 * ============================================================================
 * @file ExaminationScoreScreen.jsx
 * @description Section 3: Examination Portal & Score Management screen.
 *              Auto-populates and locks the course to studentProfile.course
 *              for students while allowing staff to switch courses.
 * ============================================================================
 */

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import LiveExamPortal from './LiveExamPortal';
import MasterScoreSheet from './MasterScoreSheet';
import EnableExamsControl from './EnableExamsControl';
import ExamQuestionManager from './ExamQuestionManager';
import {
  buildCurriculumIndex,
  formatStudentFullName,
  getTodayDateString,
  resolveCourseTrackKey,
} from './ExaminationHelpers';
import { formatCourseAndBatch } from '../../utils/courseBatchUtils';
import './ExaminationScoreScreen.css';

export default function ExaminationScoreScreen({
  currentUser,
  studentProfile,
  authorizedApiFetch = fetch,
  courses: externalCourses,
  sectionsByTrack: externalSectionsByTrack,
  subjectsByTrack: externalSubjectsByTrack,
  schedules: externalSchedules = [],
  submissions: externalSubmissions = [],
  students: externalStudents = [],
  batches: externalBatches,
  targetBatch: externalTargetBatch = 'ALL',
  onBatchChange: externalOnBatchChange,
  onToggleExam: externalOnToggleExam,
  onRefreshAll,
}) {
  const userRole = (
    currentUser?.role || (currentUser?.is_anonymous ? 'anonymous' : '')
  ).toLowerCase();
  const isStaff = ['admin', 'faculty'].includes(userRole);

  const [activeView, setActiveView] = useState('lobby');

  const [curriculum, setCurriculum] = useState({
    courses: externalCourses || [],
    sectionsByTrack: externalSectionsByTrack || {},
    subjectsByTrack: externalSubjectsByTrack || {},
    subjects: [],
  });
  const [schedules, setSchedules] = useState(externalSchedules);
  const [submissions, setSubmissions] = useState(externalSubmissions);
  const [students, setStudents] = useState(externalStudents);
  const [selectedCourseTrack, setSelectedCourseTrack] = useState('');
  const [localTargetBatch, setLocalTargetBatch] = useState(externalTargetBatch || 'ALL');
  const [loadingData, setLoadingData] = useState(false);
  const [loadError, setLoadError] = useState('');

  useEffect(() => {
    if (Array.isArray(externalSchedules)) setSchedules(externalSchedules);
  }, [externalSchedules]);

  useEffect(() => {
    if (Array.isArray(externalSubmissions)) setSubmissions(externalSubmissions);
  }, [externalSubmissions]);

  useEffect(() => {
    if (Array.isArray(externalStudents)) setStudents(externalStudents);
  }, [externalStudents]);

  useEffect(() => {
    if (externalTargetBatch) setLocalTargetBatch(externalTargetBatch);
  }, [externalTargetBatch]);

  const fetchExamPortalData = useCallback(async () => {
    setLoadingData(true);
    setLoadError('');
    try {
      const [currRes, schedRes, subRes] = await Promise.allSettled([
        authorizedApiFetch('/api/curriculum'),
        authorizedApiFetch('/api/exams/schedules'),
        authorizedApiFetch('/api/exams/submissions'),
      ]);

      if (currRes.status === 'fulfilled' && currRes.value.ok) {
        const currJson = await currRes.value.json().catch(() => ({}));
        const built = buildCurriculumIndex(currJson);
        setCurriculum(built);
      }

      if (schedRes.status === 'fulfilled' && schedRes.value.ok) {
        const schedJson = await schedRes.value.json().catch(() => ({}));
        setSchedules(
          Array.isArray(schedJson)
            ? schedJson
            : Array.isArray(schedJson.schedules)
              ? schedJson.schedules
              : []
        );
      }

      if (subRes.status === 'fulfilled' && subRes.value.ok) {
        const subJson = await subRes.value.json().catch(() => ({}));
        setSubmissions(
          Array.isArray(subJson)
            ? subJson
            : Array.isArray(subJson.submissions)
              ? subJson.submissions
              : []
        );
      }

      if (isStaff) {
        const stuRes = await authorizedApiFetch('/api/students').catch(() => null);
        if (stuRes && stuRes.ok) {
          const stuJson = await stuRes.json().catch(() => ({}));
          setStudents(
            Array.isArray(stuJson)
              ? stuJson
              : Array.isArray(stuJson.students)
                ? stuJson.students
                : []
          );
        }
      }
    } catch (err) {
      console.error('Failed to load examination portal data:', err);
      setLoadError(err.message || 'Unable to load examination data.');
    } finally {
      setLoadingData(false);
    }
  }, [authorizedApiFetch, isStaff]);

  useEffect(() => {
    fetchExamPortalData();
  }, [fetchExamPortalData]);

  const effectiveCourses = useMemo(() => {
    if (Array.isArray(externalCourses) && externalCourses.length > 0) {
      return externalCourses;
    }
    return curriculum.courses || [];
  }, [externalCourses, curriculum.courses]);

  const effectiveSectionsByTrack = useMemo(() => {
    if (
      externalSectionsByTrack &&
      Object.keys(externalSectionsByTrack).length > 0
    ) {
      return externalSectionsByTrack;
    }
    return curriculum.sectionsByTrack || {};
  }, [externalSectionsByTrack, curriculum.sectionsByTrack]);

  const effectiveSubjectsByTrack = useMemo(() => {
    if (
      externalSubjectsByTrack &&
      Object.keys(externalSubjectsByTrack).length > 0
    ) {
      return externalSubjectsByTrack;
    }
    return curriculum.subjectsByTrack || {};
  }, [externalSubjectsByTrack, curriculum.subjectsByTrack]);

  // Students are always bound to their enrolled profile course; staff can switch courses
  const studentProfileTrackKey = useMemo(() => {
    if (!studentProfile?.course || effectiveCourses.length === 0) return '';
    return resolveCourseTrackKey(studentProfile.course, effectiveCourses);
  }, [studentProfile?.course, effectiveCourses]);

  useEffect(() => {
    if (!isStaff && studentProfileTrackKey) {
      setSelectedCourseTrack(studentProfileTrackKey);
    }
  }, [isStaff, studentProfileTrackKey]);

  const resolvedTrackKey = useMemo(() => {
    if (!isStaff) {
      if (studentProfileTrackKey) return studentProfileTrackKey;
      return String(effectiveCourses[0]?.track_key || 'btc').toLowerCase();
    }
    if (selectedCourseTrack) {
      return String(selectedCourseTrack).toLowerCase();
    }
    return String(effectiveCourses[0]?.track_key || 'btc').toLowerCase();
  }, [isStaff, studentProfileTrackKey, effectiveCourses, selectedCourseTrack]);

  const activeCourseObj = useMemo(() => {
    return (
      effectiveCourses.find(
        (c) => String(c.track_key || '').toLowerCase() === resolvedTrackKey
      ) ||
      effectiveCourses[0] ||
      null
    );
  }, [effectiveCourses, resolvedTrackKey]);

  const lockedCourseDisplayName = useMemo(() => {
    return (
      studentProfile?.course ||
      activeCourseObj?.course_name ||
      resolvedTrackKey.toUpperCase()
    );
  }, [studentProfile?.course, activeCourseObj?.course_name, resolvedTrackKey]);

  const activeTrackSubjects = useMemo(() => {
    return Array.isArray(effectiveSubjectsByTrack[resolvedTrackKey])
      ? effectiveSubjectsByTrack[resolvedTrackKey]
      : [];
  }, [effectiveSubjectsByTrack, resolvedTrackKey]);

  const totalCredits = useMemo(() => {
    return activeTrackSubjects.reduce(
      (sum, s) => sum + (Number(s.credit_hours) || 0),
      0
    );
  }, [activeTrackSubjects]);

  const completedCount = useMemo(() => {
    const subjectSet = new Set(
      activeTrackSubjects.map((s) =>
        String(s.subject_name || '').trim().toLowerCase()
      )
    );
    const matchingSubs = isStaff
      ? submissions
      : submissions.filter((sub) => {
          const matchesId =
            studentProfile?.id &&
            sub.student_id &&
            Number(sub.student_id) === Number(studentProfile.id);
          const targetEmail = (
            studentProfile?.email ||
            currentUser?.email ||
            ''
          )
            .trim()
            .toLowerCase();
          const matchesEmail =
            targetEmail &&
            sub.email &&
            String(sub.email).trim().toLowerCase() === targetEmail;
          return matchesId || matchesEmail;
        });

    const uniqueCompleted = new Set(
      matchingSubs
        .map((sub) => String(sub.subject || '').trim().toLowerCase())
        .filter((subj) => subjectSet.has(subj))
    );
    return uniqueCompleted.size;
  }, [activeTrackSubjects, submissions, isStaff, studentProfile, currentUser]);

  const enabledTodayCount = useMemo(() => {
    const todayDate = getTodayDateString();
    const subjectSet = new Set(
      activeTrackSubjects.map((s) =>
        String(s.subject_name || '').trim().toLowerCase()
      )
    );
    const enabledSet = new Set(
      (schedules || [])
        .filter(
          (sc) =>
            Boolean(sc.is_enabled) &&
            (!sc.exam_date || String(sc.exam_date).slice(0, 10) === todayDate) &&
            subjectSet.has(String(sc.subject || '').trim().toLowerCase())
        )
        .map((sc) => String(sc.subject || '').trim().toLowerCase())
    );
    return enabledSet.size;
  }, [activeTrackSubjects, schedules]);

  const allSubjectNames = useMemo(() => {
    const names = new Set();
    Object.values(effectiveSubjectsByTrack).forEach((list) => {
      if (Array.isArray(list)) {
        list.forEach((s) => {
          if (s?.subject_name) names.add(s.subject_name);
        });
      }
    });
    return Array.from(names);
  }, [effectiveSubjectsByTrack]);

  const handleBatchChange = useCallback(
    (nextBatch) => {
      setLocalTargetBatch(nextBatch);
      externalOnBatchChange?.(nextBatch);
    },
    [externalOnBatchChange]
  );

  const handleToggleExam = useCallback(
    async (examObj, courseLabel) => {
      if (externalOnToggleExam) {
        await externalOnToggleExam(examObj, courseLabel);
        await fetchExamPortalData();
        return;
      }

      const todayDate = getTodayDateString();
      const nextEnabled = !examObj.isEnabled;
      try {
        const res = await authorizedApiFetch('/api/exams/schedules/toggle', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            subject: examObj.subject_key || examObj.title,
            batch: localTargetBatch || 'ALL',
            exam_date: todayDate,
            is_enabled: nextEnabled,
          }),
        });
        if (res.ok) {
          await fetchExamPortalData();
        }
      } catch (err) {
        console.error('Failed to toggle exam schedule:', err);
      }
    },
    [externalOnToggleExam, fetchExamPortalData, authorizedApiFetch, localTargetBatch]
  );

  const handleExamSubmitted = useCallback(async () => {
    await fetchExamPortalData();
    await onRefreshAll?.();
  }, [fetchExamPortalData, onRefreshAll]);

  const userDisplayName =
    formatStudentFullName(studentProfile) ||
    currentUser?.full_name ||
    currentUser?.email ||
    'CBC College';

  const userCourseBatchLabel = formatCourseAndBatch(
    studentProfile?.course ||
      (isStaff ? (userRole || 'Staff').toUpperCase() : 'Student'),
    studentProfile?.batch
  );

  const accessBadgeText = `ACCESS: ${(userRole || 'STUDENT').toUpperCase()}`;

  return (
    <div className="exam-score-container">
      <div className="exam-unified-shell">
        <div className="exam-banner-header">
          <div className="exam-banner-left">
            <h2>Examination Portal &amp; Score Management</h2>
            <p className="exam-banner-subtitle">
              Take live assessments (7:00 AM – 10:00 PM IST), review scores, and download answer sheets.
            </p>
            <div className="exam-banner-meta">
              <span>{userDisplayName}</span>
              <span>•</span>
              <span>{userCourseBatchLabel}</span>
            </div>
          </div>

          <div className="exam-banner-right">
            <span className="exam-access-pill">{accessBadgeText}</span>

            {isStaff ? (
              effectiveCourses.length > 0 && (
                <div className="exam-top-course-control">
                  <label htmlFor="exam-header-course-select">Course</label>
                  <select
                    id="exam-header-course-select"
                    value={resolvedTrackKey}
                    onChange={(e) => setSelectedCourseTrack(e.target.value)}
                  >
                    {effectiveCourses.map((course) => {
                      const tk = String(course.track_key || '').toLowerCase();
                      return (
                        <option key={tk || course.course_name} value={tk}>
                          {course.course_name}
                        </option>
                      );
                    })}
                  </select>
                </div>
              )
            ) : (
              <div
                className="exam-locked-course-badge"
                title="Course is automatically assigned from your student profile"
              >
                <span className="exam-locked-course-label">Course:</span>
                <strong>{lockedCourseDisplayName}</strong>
              </div>
            )}
          </div>
        </div>

        <div className="exam-stats-grid">
          <div className="exam-stat-card accent-slate">
            <span className="exam-stat-label">Total Subjects</span>
            <strong className="exam-stat-value">{activeTrackSubjects.length}</strong>
            <span className="exam-stat-sub">
              {lockedCourseDisplayName}
              {totalCredits > 0 ? ` • ${totalCredits} Credits` : ''}
            </span>
          </div>

          <div className="exam-stat-card accent-blue">
            <span className="exam-stat-label">Completed Exams</span>
            <strong className="exam-stat-value">{completedCount}</strong>
            <span className="exam-stat-sub">
              {activeTrackSubjects.length - completedCount} remaining
            </span>
          </div>

          <div className="exam-stat-card accent-amber">
            <span className="exam-stat-label">Enabled Today</span>
            <strong className="exam-stat-value">{enabledTodayCount}</strong>
            <span className="exam-stat-sub">{getTodayDateString()}</span>
          </div>

          <div className="exam-stat-card accent-green">
            <span className="exam-stat-label">Active Window</span>
            <strong className="exam-stat-value exam-stat-value--sm">
              7 AM – 10 PM
            </strong>
            <span className="exam-stat-sub">IST Daily Schedule</span>
          </div>
        </div>

        <div className="exam-pill-toolbar">
          <div className="exam-pill-tabs" role="tablist" aria-label="Examination Views">
            <button
              type="button"
              role="tab"
              aria-selected={activeView === 'lobby'}
              className={`exam-pill-tab ${activeView === 'lobby' ? 'active' : ''}`}
              onClick={() => setActiveView('lobby')}
            >
              Live Exam Portal
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeView === 'scores'}
              className={`exam-pill-tab ${activeView === 'scores' ? 'active' : ''}`}
              onClick={() => setActiveView('scores')}
            >
              My Exam Scores
            </button>

            {isStaff && (
              <>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeView === 'schedule'}
                  className={`exam-pill-tab ${activeView === 'schedule' ? 'active' : ''}`}
                  onClick={() => setActiveView('schedule')}
                >
                  Exam Schedule
                </button>

                <button
                  type="button"
                  role="tab"
                  aria-selected={activeView === 'questions'}
                  className={`exam-pill-tab ${activeView === 'questions' ? 'active' : ''}`}
                  onClick={() => setActiveView('questions')}
                >
                  Question Bank
                </button>
              </>
            )}
          </div>
        </div>

        {loadError && (
          <div className="exam-alert-error" role="alert">
            <div>{loadError}</div>
            <button
              type="button"
              className="exam-retry-btn"
              onClick={fetchExamPortalData}
            >
              Retry Loading
            </button>
          </div>
        )}

        {loadingData && schedules.length === 0 && submissions.length === 0 ? (
          <div className="exam-empty-box">Loading examination portal...</div>
        ) : activeView === 'scores' ? (
          <MasterScoreSheet
            currentUser={currentUser}
            studentProfile={studentProfile}
            courses={effectiveCourses}
            sectionsByTrack={effectiveSectionsByTrack}
            subjectsByTrack={effectiveSubjectsByTrack}
            submissions={submissions}
            students={students}
            selectedCourseTrack={resolvedTrackKey}
            onRefresh={fetchExamPortalData}
          />
        ) : activeView === 'schedule' && isStaff ? (
          <EnableExamsControl
            courses={effectiveCourses}
            examsList={schedules}
            batches={externalBatches}
            targetBatch={localTargetBatch}
            onBatchChange={handleBatchChange}
            onToggleExam={handleToggleExam}
          />
        ) : activeView === 'questions' && isStaff ? (
          <ExamQuestionManager
            subjects={allSubjectNames.length > 0 ? allSubjectNames : ['PENTATEUCH']}
            authorizedApiFetch={authorizedApiFetch}
          />
        ) : (
          <LiveExamPortal
            currentUser={currentUser}
            studentProfile={studentProfile}
            courses={effectiveCourses}
            sectionsByTrack={effectiveSectionsByTrack}
            subjectsByTrack={effectiveSubjectsByTrack}
            selectedCourseTrack={resolvedTrackKey}
            onCourseTrackChange={isStaff ? setSelectedCourseTrack : undefined}
            schedules={schedules}
            submissions={submissions}
            authorizedApiFetch={authorizedApiFetch}
            onExamSubmitted={handleExamSubmitted}
          />
        )}
      </div>
    </div>
  );
}