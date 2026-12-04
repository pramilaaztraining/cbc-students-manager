/**
 * @file ExaminationScoreScreen.jsx
 * @description Main Examination Portal & Score Management container with Examiner Batch Schedule,
 * Live Exam Portal, and Master Score Sheet.
 */

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  buildCurriculumIndex,
  formatStudentFullName,
  getTodayDateString,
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

  // Ensure activeTab stays valid if role or tabs change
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
      } else if (currentUser.email) {
        const res = await authorizedApiFetch(
          `/api/students/by-email?email=${encodeURIComponent(currentUser.email)}`
        );
        if (res.ok) {
          const profile = await res.json();
          setStudentProfile(profile);
          if (profile?.batch) {
            setSelectedBatch(profile.batch);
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

  useEffect(() => {
    if (!curriculumIndex.courses.length) return;
    if (!isStaff && studentProfile?.course && selectedTrackKey === 'ALL') {
      setSelectedTrackKey(
        resolveCourseTrackKey(studentProfile.course, curriculumIndex.courses)
      );
    }
  }, [curriculumIndex.courses, isStaff, studentProfile, selectedTrackKey]);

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
      if (s.batch && String(s.batch).trim()) {
        batchSet.add(String(s.batch).trim());
      }
    });
    if (studentProfile?.batch) {
      batchSet.add(String(studentProfile.batch).trim());
    }
    return Array.from(batchSet);
  }, [students, studentProfile]);

  const activeCourseForScores = useMemo(
    () =>
      curriculumIndex.courses.find((c) => c.track_key === selectedTrackKey) ||
      curriculumIndex.courses[0] ||
      null,
    [curriculumIndex.courses, selectedTrackKey]
  );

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

  return (
    <div className="exam-score-container">
      {/* Zone 1: Page Header & Mode Navigation */}
      <div className="exam-header-panel">
        <div className="section-intro-row">
          <div>
            <h2>3. Examination Portal &amp; Score Management</h2>
            <p className="subtitle">
              Manage batch exam schedules (7:00 AM – 10:00 PM), take live assessments, and review master scores.
            </p>
          </div>

          <div className="logged-user-batch-badge">
            <span>{displayName}</span>
            <span className="logged-user-batch-divider">|</span>
            <span>
              {isStaff
                ? `Role: ${userRole.toUpperCase()}`
                : `Batch: ${studentProfile?.batch || 'Unassigned'}`}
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
              🗓️ Examiner Batch Schedule ({selectedDate})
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

      {/* Zone 2: Distinct Course Category Selector Cards (for Master Score Sheet) */}
      {activeTab === 'scores' && (
        <div className="exam-course-selector-panel">
          <span className="exam-zone-kicker">Step 1 • Select Academic Program</span>
          <div className="exam-course-cards-grid">
            {curriculumIndex.courses.map((course) => {
              const isSelected = activeCourseForScores?.track_key === course.track_key;
              const subCount = (curriculumIndex.subjectsByTrack[course.track_key] || []).length;
              return (
                <button
                  key={course.track_key}
                  type="button"
                  className={`exam-course-select-card ${isSelected ? 'active' : ''}`}
                  onClick={() => setSelectedTrackKey(course.track_key)}
                >
                  <div className="exam-course-card-top">
                    <span className="exam-course-card-name">{course.course_name}</span>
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
          onCourseTrackChange={setSelectedTrackKey}
          schedules={schedules}
          submissions={submissions}
          authorizedApiFetch={authorizedApiFetch}
          onExamSubmitted={fetchSchedulesAndSubmissions}
        />
      )}

      {activeTab === 'scores' && (
        <MasterScoreSheet
          isStaff={isStaff}
          courses={curriculumIndex.courses}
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