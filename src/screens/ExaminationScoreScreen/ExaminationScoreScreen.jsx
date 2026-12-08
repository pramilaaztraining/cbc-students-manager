/**
 * ============================================================================
 * @file ExaminationScoreScreen.jsx
 * @description Section 3: Examination Portal & Score Management screen.
 *              - Auto-populates and locks the course to `studentProfile.course`
 *                for students while allowing staff (Admin/Faculty) to switch
 *                between individual courses (`BTC`, `D.Th`, `B.Th`,
 *                `M.Min / M.Div`, `M.Th`).
 *              - Displays live summary metrics (Total Subjects, Completed Exams,
 *                Enabled Today, Active Window) and routes between Live Exam
 *                Portal, My Exam Scores, Exam Schedule, and Question Bank.
 * ============================================================================
 */

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import LiveExamPortal from './LiveExamPortal';
import MasterScoreSheet from './MasterScoreSheet';
import ExaminerBatchSchedule from './ExaminerBatchSchedule';
import ExamQuestionManager from './ExamQuestionManager';
import {
  buildCurriculumIndex,
  formatStudentFullName,
  getTodayDateString,
  resolveCourseTrackKey,
} from './ExaminationHelpers';
import { formatCourseAndBatch } from '../../utils/courseBatchUtils';
import './ExaminationScoreScreen.css';

/**
 * Expands combined curriculum tracks (`dth_bth`, `mdiv_mth`) into individual
 * selectable course options (`D.Th`, `B.Th`, `M.Min / M.Div`, `M.Th`) while
 * preserving the underlying `track_key` for curriculum and schedule queries.
 *
 * @param {Array<Object>} courses - Raw curriculum course records
 * @returns {Array<Object>} Expanded course options for dropdowns and headers
 */
const expandCourseDropdownOptions = (courses = []) => {
  const options = [];

  courses.forEach((c) => {
    const tk = String(c.track_key || '').toLowerCase();
    const upperName = String(c.course_name || '').toUpperCase();

    if (tk === 'dth_bth' || upperName.includes('D.TH & B.TH')) {
      options.push(
        {
          ...c,
          option_key: 'dth_bth::D.Th',
          track_key: tk,
          course_name: 'D.Th',
          subtitle: 'First Year & Second Year (First & Second Semester)',
        },
        {
          ...c,
          option_key: 'dth_bth::B.Th',
          track_key: tk,
          course_name: 'B.Th',
          subtitle: 'First Year & Second Year (First & Second Semester)',
        }
      );
    } else if (
      tk === 'mdiv_mth' ||
      upperName.includes('M.DIV & M.TH') ||
      upperName.includes('M.MIN & M.TH')
    ) {
      options.push(
        {
          ...c,
          option_key: 'mdiv_mth::M.Min / M.Div',
          track_key: tk,
          course_name: 'M.Min / M.Div',
          subtitle: 'Master of Divinity / Master of Ministry Curriculum',
        },
        {
          ...c,
          option_key: 'mdiv_mth::M.Th',
          track_key: tk,
          course_name: 'M.Th',
          subtitle: 'Master of Theology Curriculum',
        }
      );
    } else {
      options.push({
        ...c,
        option_key: `${tk}::${c.course_name || tk.toUpperCase()}`,
        track_key: tk,
        course_name: c.course_name || tk.toUpperCase(),
      });
    }
  });

  return options;
};

export default function ExaminationScoreScreen({
  currentUser,
  studentProfile: externalStudentProfile,
  ownStudentRecord,
  rows,
  authorizedApiFetch = fetch,
  courses: externalCourses,
  sectionsByTrack: externalSectionsByTrack,
  subjectsByTrack: externalSubjectsByTrack,
  schedules: externalSchedules,
  submissions: externalSubmissions,
  students: externalStudents,
  batches: externalBatches,
  targetBatch: externalTargetBatch = 'ALL',
  onBatchChange: externalOnBatchChange,
  onRefreshAll,
}) {
  const userRole = (
    currentUser?.role || (currentUser?.is_anonymous ? 'anonymous' : '')
  ).toLowerCase();
  const isStaff = ['admin', 'faculty'].includes(userRole);

  // Active sub-tab: 'lobby' | 'scores' | 'schedule' | 'questions'
  const [activeView, setActiveView] = useState('lobby');

  const [curriculum, setCurriculum] = useState({
    courses: externalCourses || [],
    sectionsByTrack: externalSectionsByTrack || {},
    subjectsByTrack: externalSubjectsByTrack || {},
    subjects: [],
  });
  const [schedules, setSchedules] = useState(() =>
    Array.isArray(externalSchedules) ? externalSchedules : []
  );
  const [submissions, setSubmissions] = useState(() =>
    Array.isArray(externalSubmissions) ? externalSubmissions : []
  );
  const [students, setStudents] = useState(() =>
    Array.isArray(externalStudents)
      ? externalStudents
      : Array.isArray(rows)
        ? rows
        : []
  );
  const [selectedOptionKey, setSelectedOptionKey] = useState('');
  const [selectedScheduleDate, setSelectedScheduleDate] = useState(() =>
    getTodayDateString()
  );
  const [localTargetBatch, setLocalTargetBatch] = useState(
    externalTargetBatch || 'ALL'
  );
  const [loadingData, setLoadingData] = useState(false);
  const [loadError, setLoadError] = useState('');

  // Resolve active student profile from explicit prop, ownStudentRecord, or rows
  const studentProfile = useMemo(() => {
    if (externalStudentProfile) return externalStudentProfile;
    if (ownStudentRecord) return ownStudentRecord;
    if (!isStaff && Array.isArray(rows) && rows.length > 0) {
      const userEmail = String(currentUser?.email || '')
        .trim()
        .toLowerCase();
      return (
        rows.find(
          (r) => String(r?.email || '').trim().toLowerCase() === userEmail
        ) || rows[0]
      );
    }
    return null;
  }, [externalStudentProfile, ownStudentRecord, isStaff, rows, currentUser?.email]);

  // Safely sync external props ONLY when valid arrays are explicitly passed
  useEffect(() => {
    if (Array.isArray(externalSchedules)) {
      setSchedules(externalSchedules);
    }
  }, [externalSchedules]);

  useEffect(() => {
    if (Array.isArray(externalSubmissions)) {
      setSubmissions(externalSubmissions);
    }
  }, [externalSubmissions]);

  useEffect(() => {
    if (Array.isArray(externalStudents)) {
      setStudents(externalStudents);
    } else if (Array.isArray(rows) && rows.length > 0) {
      setStudents(rows);
    }
  }, [externalStudents, rows]);

  useEffect(() => {
    if (externalTargetBatch) {
      setLocalTargetBatch((prev) =>
        prev === externalTargetBatch ? prev : externalTargetBatch
      );
    }
  }, [externalTargetBatch]);

  /**
   * Loads curriculum hierarchy, exam schedules, student submissions, and
   * (for staff) student directory records from PostgreSQL APIs.
   */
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
        const stuRes = await authorizedApiFetch('/api/students').catch(
          () => null
        );
        if (stuRes && stuRes.ok) {
          const stuJson = await stuRes.json().catch(() => ({}));
          const fetchedStudents = Array.isArray(stuJson)
            ? stuJson
            : Array.isArray(stuJson.students)
              ? stuJson.students
              : [];
          if (fetchedStudents.length > 0) {
            setStudents(fetchedStudents);
          }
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

  // Prefer external props when passed, falling back to fetched curriculum state
  const effectiveCourses = useMemo(() => {
    if (Array.isArray(externalCourses) && externalCourses.length > 0) {
      return externalCourses;
    }
    return curriculum.courses || [];
  }, [externalCourses, curriculum.courses]);

  const expandedCourseOptions = useMemo(
    () => expandCourseDropdownOptions(effectiveCourses),
    [effectiveCourses]
  );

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

  // Resolve student's enrolled profile course track
  const studentProfileTrackKey = useMemo(() => {
    if (!studentProfile?.course || effectiveCourses.length === 0) return '';
    return resolveCourseTrackKey(studentProfile.course, effectiveCourses);
  }, [studentProfile?.course, effectiveCourses]);

  // Determine the active course option (locked for students, switchable for staff)
  const activeCourseOption = useMemo(() => {
    if (!expandedCourseOptions.length) return null;

    if (!isStaff) {
      const targetCourse = String(studentProfile?.course || '')
        .trim()
        .toLowerCase();
      return (
        expandedCourseOptions.find(
          (opt) => opt.course_name.toLowerCase() === targetCourse
        ) ||
        expandedCourseOptions.find(
          (opt) => opt.track_key === studentProfileTrackKey
        ) ||
        expandedCourseOptions[0]
      );
    }

    if (selectedOptionKey) {
      const matched = expandedCourseOptions.find(
        (opt) => opt.option_key === selectedOptionKey
      );
      if (matched) return matched;
    }

    return expandedCourseOptions[0];
  }, [
    expandedCourseOptions,
    isStaff,
    studentProfile?.course,
    studentProfileTrackKey,
    selectedOptionKey,
  ]);

  const resolvedTrackKey = useMemo(() => {
    if (activeCourseOption?.track_key) {
      return String(activeCourseOption.track_key).toLowerCase();
    }
    return String(effectiveCourses[0]?.track_key || 'btc').toLowerCase();
  }, [activeCourseOption, effectiveCourses]);

  const lockedCourseDisplayName = useMemo(() => {
    return (
      (!isStaff && studentProfile?.course) ||
      activeCourseOption?.course_name ||
      resolvedTrackKey.toUpperCase()
    );
  }, [
    isStaff,
    studentProfile?.course,
    activeCourseOption?.course_name,
    resolvedTrackKey,
  ]);

  // Inject the selected course label and subtitle into the track metadata passed to child views
  const customizedCoursesForPortal = useMemo(() => {
    if (!effectiveCourses.length) return [];
    return effectiveCourses.map((c) => {
      if (
        String(c.track_key || '').toLowerCase() === resolvedTrackKey &&
        activeCourseOption
      ) {
        return {
          ...c,
          course_name: activeCourseOption.course_name,
          subtitle: activeCourseOption.subtitle || c.subtitle,
        };
      }
      return c;
    });
  }, [effectiveCourses, resolvedTrackKey, activeCourseOption]);

  // Subjects belonging to the currently active curriculum track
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

  // Count completed exams for the current student (or across students for staff)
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

  // Count subjects enabled for today's IST exam date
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

  // Flat list of all subject names across tracks for Question Bank management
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

  // Extract distinct BTC batches from student directory for schedule filtering
  const availableBatches = useMemo(() => {
    const set = new Set(
      Array.isArray(externalBatches) ? externalBatches : ['ALL']
    );
    students.forEach((s) => {
      if (s?.batch && String(s.batch).trim()) {
        set.add(String(s.batch).trim());
      }
    });
    return Array.from(set);
  }, [externalBatches, students]);

  const handleBatchChange = useCallback(
    (nextBatch) => {
      setLocalTargetBatch(nextBatch);
      externalOnBatchChange?.(nextBatch);
    },
    [externalOnBatchChange]
  );

  const handleExamSubmitted = useCallback(async () => {
    await fetchExamPortalData();
    await onRefreshAll?.();
  }, [fetchExamPortalData, onRefreshAll]);

  // Synchronizes course selection when changed from LiveExamPortal's filter bar
  const handlePortalTrackChange = useCallback(
    (nextTrackKey) => {
      if (!isStaff) return;
      const matched = expandedCourseOptions.find(
        (opt) => opt.track_key === String(nextTrackKey || '').toLowerCase()
      );
      if (matched) {
        setSelectedOptionKey(matched.option_key);
      }
    },
    [isStaff, expandedCourseOptions]
  );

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
        {/* Top Banner Header */}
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
              expandedCourseOptions.length > 0 && (
                <div className="exam-top-course-control">
                  <label htmlFor="exam-header-course-select">Course</label>
                  <select
                    id="exam-header-course-select"
                    value={activeCourseOption?.option_key || ''}
                    onChange={(e) => setSelectedOptionKey(e.target.value)}
                  >
                    {expandedCourseOptions.map((opt) => (
                      <option key={opt.option_key} value={opt.option_key}>
                        {opt.course_name}
                      </option>
                    ))}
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

        {/* 4 Summary Metric Cards */}
        <div className="exam-stats-grid">
          <div className="exam-stat-card accent-slate">
            <span className="exam-stat-label">Total Subjects</span>
            <strong className="exam-stat-value">
              {activeTrackSubjects.length}
            </strong>
            <span className="exam-stat-sub">
              {lockedCourseDisplayName}
              {totalCredits > 0 ? ` • ${totalCredits} Credits` : ''}
            </span>
          </div>

          <div className="exam-stat-card accent-blue">
            <span className="exam-stat-label">Completed Exams</span>
            <strong className="exam-stat-value">{completedCount}</strong>
            <span className="exam-stat-sub">
              {Math.max(0, activeTrackSubjects.length - completedCount)} remaining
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

        {/* Navigation Pill Tabs */}
        <div className="exam-pill-toolbar">
          <div
            className="exam-pill-tabs"
            role="tablist"
            aria-label="Examination Views"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeView === 'lobby'}
              className={`exam-pill-tab ${
                activeView === 'lobby' ? 'active' : ''
              }`}
              onClick={() => setActiveView('lobby')}
            >
              Live Exam Portal
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeView === 'scores'}
              className={`exam-pill-tab ${
                activeView === 'scores' ? 'active' : ''
              }`}
              onClick={() => setActiveView('scores')}
            >
              {isStaff ? 'Student Exam Scores' : 'My Exam Scores'}
            </button>

            {isStaff && (
              <>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeView === 'schedule'}
                  className={`exam-pill-tab ${
                    activeView === 'schedule' ? 'active' : ''
                  }`}
                  onClick={() => setActiveView('schedule')}
                >
                  Exam Schedule
                </button>

                <button
                  type="button"
                  role="tab"
                  aria-selected={activeView === 'questions'}
                  className={`exam-pill-tab ${
                    activeView === 'questions' ? 'active' : ''
                  }`}
                  onClick={() => setActiveView('questions')}
                >
                  Question Bank
                </button>
              </>
            )}
          </div>
        </div>

        {/* Error Alert */}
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

        {/* Active View Content */}
        {loadingData && schedules.length === 0 && submissions.length === 0 ? (
          <div className="exam-empty-box">Loading examination portal...</div>
        ) : activeView === 'scores' ? (
          <MasterScoreSheet
            currentUser={currentUser}
            studentProfile={studentProfile}
            courses={customizedCoursesForPortal}
            sectionsByTrack={effectiveSectionsByTrack}
            subjectsByTrack={effectiveSubjectsByTrack}
            submissions={submissions}
            students={students}
            selectedCourseTrack={resolvedTrackKey}
            onRefresh={fetchExamPortalData}
          />
        ) : activeView === 'schedule' && isStaff ? (
          <ExaminerBatchSchedule
            currentUser={currentUser}
            courses={effectiveCourses}
            sectionsByTrack={effectiveSectionsByTrack}
            subjectsByTrack={effectiveSubjectsByTrack}
            selectedDate={selectedScheduleDate}
            setSelectedDate={setSelectedScheduleDate}
            selectedBatch={localTargetBatch}
            setSelectedBatch={handleBatchChange}
            availableBatches={availableBatches}
            schedules={schedules}
            loadingData={loadingData}
            authorizedApiFetch={authorizedApiFetch}
            onRefreshSchedules={fetchExamPortalData}
          />
        ) : activeView === 'questions' && isStaff ? (
          <ExamQuestionManager
            subjects={
              allSubjectNames.length > 0 ? allSubjectNames : ['PENTATEUCH']
            }
            authorizedApiFetch={authorizedApiFetch}
          />
        ) : (
          <LiveExamPortal
            currentUser={currentUser}
            studentProfile={studentProfile}
            courses={customizedCoursesForPortal}
            sectionsByTrack={effectiveSectionsByTrack}
            subjectsByTrack={effectiveSubjectsByTrack}
            selectedCourseTrack={resolvedTrackKey}
            onCourseTrackChange={isStaff ? handlePortalTrackChange : undefined}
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