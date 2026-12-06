/**
 * @file ExaminationScoreScreen.jsx
 * @description Section 4: Examination Portal & Score Management container with
 * Examiner Batch Schedule, Live Exam Portal, and Master Score Sheet.
 * - Students see only their own enrolled course across Live Exam Portal & My Exam Scores.
 * - Batch details are displayed ONLY when the course is BTC.
 */

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  buildCurriculumIndex,
  formatCourseWithOptionalBatch,
  formatStudentFullName,
  getTodayDateString,
  isBtcCourse,
  resolveCourseTrackKey,
} from './ExaminationHelpers';
import ExaminerBatchSchedule from './ExaminerBatchSchedule';
import LiveExamPortal from './LiveExamPortal';
import MasterScoreSheet from './MasterScoreSheet';
import './ExaminationScoreScreen.css';

const ExaminationScoreScreen = ({ currentUser, authorizedApiFetch }) => {
  const userRole = (
    currentUser?.role || (currentUser?.is_anonymous ? 'anonymous' : '')
  ).toLowerCase();
  const isStaff = ['admin', 'faculty'].includes(userRole);

  const [curriculumRaw, setCurriculumRaw] = useState({
    courses: [],
    sections: [],
    subjects: [],
  });
  const [loadingCurriculum, setLoadingCurriculum] = useState(true);
  const [curriculumError, setCurriculumError] = useState('');

  const [activeTab, setActiveTab] = useState(isStaff ? 'schedule' : 'portal');
  const [selectedTrackKey, setSelectedTrackKey] = useState('ALL');

  const [selectedDate, setSelectedDate] = useState(getTodayDateString());
  const [selectedBatch, setSelectedBatch] = useState('ALL');
  const [schedules, setSchedules] = useState([]);
  const [submissions, setSubmissions] = useState([]);
  const [students, setStudents] = useState([]);
  const [studentProfile, setStudentProfile] = useState(null);
  const [loadingData, setLoadingData] = useState(false);

  const curriculumIndex = useMemo(
    () => buildCurriculumIndex(curriculumRaw),
    [curriculumRaw]
  );

  useEffect(() => {
    if (!isStaff && activeTab === 'schedule') {
      setActiveTab('portal');
    } else if (isStaff && !['schedule', 'portal', 'scores'].includes(activeTab)) {
      setActiveTab('schedule');
    }
  }, [isStaff, activeTab]);

  const fetchCurriculum = useCallback(async () => {
    setLoadingCurriculum(true);
    setCurriculumError('');
    try {
      const res = await authorizedApiFetch('/api/curriculum');
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || 'Failed to load curriculum from PostgreSQL');
      }
      const data = await res.json();
      setCurriculumRaw({
        courses: data.courses || [],
        sections: data.sections || [],
        subjects: data.subjects || [],
      });
    } catch (err) {
      console.error('Error fetching /api/curriculum:', err);
      setCurriculumError(err.message || 'Unable to load curriculum.');
    } finally {
      setLoadingCurriculum(false);
    }
  }, [authorizedApiFetch]);

  useEffect(() => {
    fetchCurriculum();
  }, [fetchCurriculum]);

  const fetchStudentContext = useCallback(async () => {
    if (!currentUser) return;
    try {
      if (isStaff) {
        const res = await authorizedApiFetch('/api/students');
        if (res.ok) {
          const list = await res.json();
          setStudents(Array.isArray(list) ? list : []);
        }
      } else {
        let profile = null;
        const meRes = await authorizedApiFetch('/api/students/me');
        if (meRes.ok) {
          const meData = await meRes.json();
          profile =
            meData.student ||
            (Array.isArray(meData.students) && meData.students.length > 0
              ? meData.students[0]
              : null);
        }

        if (!profile && currentUser.email) {
          const byEmailRes = await authorizedApiFetch(
            `/api/students/by-email?email=${encodeURIComponent(currentUser.email)}`
          );
          if (byEmailRes.ok) {
            profile = await byEmailRes.json();
          }
        }

        if (profile) {
          setStudentProfile(profile);
          if (isBtcCourse(profile.course) && profile.batch) {
            setSelectedBatch(profile.batch);
          } else {
            setSelectedBatch('ALL');
          }
        }
      }
    } catch (err) {
      console.error('Error loading student context for exams:', err);
    }
  }, [currentUser, isStaff, authorizedApiFetch]);

  useEffect(() => {
    fetchStudentContext();
  }, [fetchStudentContext]);

  const studentTrackKey = useMemo(() => {
    if (isStaff || !studentProfile?.course || !curriculumIndex.courses.length) {
      return null;
    }
    return resolveCourseTrackKey(studentProfile.course, curriculumIndex.courses);
  }, [isStaff, studentProfile?.course, curriculumIndex.courses]);

  // Keep student's active track strictly locked to their enrolled course
  useEffect(() => {
    if (!curriculumIndex.courses.length) return;
    if (!isStaff && studentTrackKey) {
      setSelectedTrackKey(studentTrackKey);
    }
  }, [curriculumIndex.courses, isStaff, studentTrackKey]);

  const fetchSchedulesAndSubmissions = useCallback(async () => {
    setLoadingData(true);
    try {
      const schedParams = new URLSearchParams({ date: selectedDate });
      if (selectedBatch && selectedBatch !== 'ALL') {
        schedParams.set('batch', selectedBatch);
      }

      const [schedRes, subRes] = await Promise.all([
        authorizedApiFetch(`/api/exams/schedule?${schedParams.toString()}`),
        authorizedApiFetch('/api/exams/submissions'),
      ]);

      if (schedRes.ok) {
        const schedData = await schedRes.json();
        setSchedules(Array.isArray(schedData.schedules) ? schedData.schedules : []);
      }

      if (subRes.ok) {
        const subData = await subRes.json();
        setSubmissions(Array.isArray(subData) ? subData : []);
      }
    } catch (err) {
      console.error('Error loading exam schedules/submissions:', err);
    } finally {
      setLoadingData(false);
    }
  }, [authorizedApiFetch, selectedDate, selectedBatch]);

  useEffect(() => {
    fetchSchedulesAndSubmissions();
  }, [fetchSchedulesAndSubmissions]);

  const availableBatches = useMemo(() => {
    const batchSet = new Set(['ALL', 'Batch 8', 'Batch 9', 'Batch 10', 'Batch 11', 'Batch 12']);
    students.forEach((s) => {
      if (isBtcCourse(s.course) && s.batch && String(s.batch).trim()) {
        batchSet.add(String(s.batch).trim());
      }
    });
    if (isBtcCourse(studentProfile?.course) && studentProfile?.batch) {
      batchSet.add(String(studentProfile.batch).trim());
    }
    return Array.from(batchSet);
  }, [students, studentProfile]);

  const visibleScoreCourses = useMemo(() => {
    if (isStaff) return curriculumIndex.courses;
    if (studentTrackKey) {
      return curriculumIndex.courses.filter((c) => c.track_key === studentTrackKey);
    }
    return [];
  }, [isStaff, curriculumIndex.courses, studentTrackKey]);

  const activeCourseForScores = useMemo(() => {
    if (!isStaff && studentTrackKey) {
      return (
        curriculumIndex.courses.find((c) => c.track_key === studentTrackKey) ||
        null
      );
    }
    return (
      curriculumIndex.courses.find((c) => c.track_key === selectedTrackKey) ||
      curriculumIndex.courses[0] ||
      null
    );
  }, [isStaff, studentTrackKey, curriculumIndex.courses, selectedTrackKey]);

  const activeSubjectsForScores = useMemo(() => {
    const trackKey = activeCourseForScores?.track_key;
    return trackKey ? curriculumIndex.subjectsByTrack[trackKey] || [] : [];
  }, [curriculumIndex.subjectsByTrack, activeCourseForScores]);

  if (loadingCurriculum) {
    return (
      <div className="exam-score-container">
        <div className="exam-empty-box">
          Loading Curriculum &amp; Examination Portal...
        </div>
      </div>
    );
  }

  if (curriculumError) {
    return (
      <div className="exam-score-container">
        <div className="exam-alert-error">
          <strong>Curriculum Load Error:</strong> {curriculumError}
        </div>
        <button type="button" onClick={fetchCurriculum} className="exam-retry-btn">
          Retry Loading Curriculum
        </button>
      </div>
    );
  }

  const displayName =
    formatStudentFullName(studentProfile) ||
    currentUser?.full_name ||
    currentUser?.email ||
    'Guest';

  const studentBadgeCourseLabel = formatCourseWithOptionalBatch(
    studentProfile?.course || 'Course',
    studentProfile?.batch
  );

  return (
    <div className="exam-score-container">
      {/* Zone 1: Page Header & Mode Navigation */}
      <div className="exam-header-panel">
        <div className="section-intro-row">
          <div>
            <h2>4. Examination Portal &amp; Score Management</h2>
            <p className="subtitle">
              Manage exam schedules (7:00 AM – 10:00 PM), take live assessments, and review master scores.
            </p>
          </div>

          <div className="logged-user-batch-badge">
            <span>{displayName}</span>
            <span className="logged-user-batch-divider">|</span>
            <span>
              {isStaff ? `Role: ${userRole.toUpperCase()}` : studentBadgeCourseLabel}
            </span>
          </div>
        </div>

        <div className="exam-mode-nav-bar" role="tablist">
          {isStaff && (
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'schedule'}
              className={`exam-mode-tab ${activeTab === 'schedule' ? 'active' : ''}`}
              onClick={() => setActiveTab('schedule')}
            >
              🗓️ Examiner Exam Schedule ({selectedDate})
            </button>
          )}

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'portal'}
            className={`exam-mode-tab ${activeTab === 'portal' ? 'active' : ''}`}
            onClick={() => setActiveTab('portal')}
          >
            📝 Live Exam Portal
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'scores'}
            className={`exam-mode-tab ${activeTab === 'scores' ? 'active' : ''}`}
            onClick={() => setActiveTab('scores')}
          >
            📊 {isStaff ? 'Master Score Sheet' : 'My Exam Scores'}
          </button>
        </div>
      </div>

      {/* Zone 2: Course Category Selector Cards (Master Score Sheet / My Exam Scores) */}
      {activeTab === 'scores' && visibleScoreCourses.length > 0 && (
        <div className="exam-course-selector-panel">
          <span className="exam-zone-kicker">
            {isStaff ? 'Step 1 • Select Academic Program' : 'Enrolled Academic Program'}
          </span>
          <div className="exam-course-cards-grid">
            {visibleScoreCourses.map((course) => {
              const isSelected = activeCourseForScores?.track_key === course.track_key;
              const subCount = (curriculumIndex.subjectsByTrack[course.track_key] || []).length;
              return (
                <button
                  key={course.track_key}
                  type="button"
                  disabled={!isStaff}
                  className={`exam-course-select-card ${isSelected ? 'active' : ''}`}
                  onClick={() => {
                    if (isStaff) setSelectedTrackKey(course.track_key);
                  }}
                >
                  <div className="exam-course-card-top">
                    <span className="exam-course-card-name">
                      {!isStaff && studentProfile?.course
                        ? `${studentProfile.course} (${course.course_name})`
                        : course.course_name}
                    </span>
                    <span className="exam-course-card-badge">{subCount} Subjects</span>
                  </div>
                  <span className="exam-course-card-sub">
                    {course.subtitle || 'View Year & Semester Score Breakdown'}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Zone 3 & 4: Active View Content */}
      {activeTab === 'schedule' && isStaff && (
        <ExaminerBatchSchedule
          currentUser={currentUser}
          courses={curriculumIndex.courses}
          sectionsByTrack={curriculumIndex.sectionsByTrack}
          subjectsByTrack={curriculumIndex.subjectsByTrack}
          selectedDate={selectedDate}
          setSelectedDate={setSelectedDate}
          selectedBatch={selectedBatch}
          setSelectedBatch={setSelectedBatch}
          availableBatches={availableBatches}
          schedules={schedules}
          loadingData={loadingData}
          authorizedApiFetch={authorizedApiFetch}
          onRefreshSchedules={fetchSchedulesAndSubmissions}
        />
      )}

      {activeTab === 'portal' && (
        <LiveExamPortal
          currentUser={currentUser}
          studentProfile={studentProfile}
          courses={curriculumIndex.courses}
          sectionsByTrack={curriculumIndex.sectionsByTrack}
          subjectsByTrack={curriculumIndex.subjectsByTrack}
          selectedCourseTrack={selectedTrackKey}
          onCourseTrackChange={(nextTrack) => {
            if (isStaff) setSelectedTrackKey(nextTrack);
          }}
          schedules={schedules}
          submissions={submissions}
          authorizedApiFetch={authorizedApiFetch}
          onExamSubmitted={fetchSchedulesAndSubmissions}
        />
      )}

      {activeTab === 'scores' && (
        <MasterScoreSheet
          isStaff={isStaff}
          courses={visibleScoreCourses}
          activeCourse={activeCourseForScores}
          subjects={activeSubjectsForScores}
          students={students}
          studentProfile={studentProfile}
          submissions={submissions}
          availableBatches={availableBatches}
          loadingData={loadingData}
          onRefresh={fetchSchedulesAndSubmissions}
        />
      )}
    </div>
  );
};

export default ExaminationScoreScreen;