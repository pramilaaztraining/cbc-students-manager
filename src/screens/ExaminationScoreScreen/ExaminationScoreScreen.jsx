/**
 * @file ExaminationScoreScreen.jsx
 * @description Main Examination Portal & Score Management container.
 * Uses `ExaminationScoreScreen.css` exclusively (zero inline CSS) and loads
 * the PostgreSQL curriculum hierarchy from `GET /api/curriculum`.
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
      {/* Section Intro & User Batch Pill */}
      <div className="section-intro">
        <div className="section-intro-row">
          <div>
            <h2>3. Examination Portal &amp; Score Management</h2>
            <p className="subtitle">
              Manage batch exam schedules, take live online assessments, and review master scores.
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
      </div>

      {/* Mode Switcher Tabs */}
      <div className="exam-view-toggle">
        <button
          type="button"
          className={`toggle-tab-btn ${activeTab === 'portal' ? 'active' : ''}`}
          onClick={() => setActiveTab('portal')}
        >
          📝 Live Exam Portal
        </button>

        {isStaff && (
          <button
            type="button"
            className={`toggle-tab-btn ${activeTab === 'schedule' ? 'active' : ''}`}
            onClick={() => setActiveTab('schedule')}
          >
            🗓️ Examiner Batch Schedule ({selectedDate})
          </button>
        )}

        <button
          type="button"
          className={`toggle-tab-btn ${activeTab === 'scores' ? 'active' : ''}`}
          onClick={() => setActiveTab('scores')}
        >
          📊 {isStaff ? 'Master Score Sheet' : 'My Exam Scores'}
        </button>
      </div>

      {/* Course Filter Buttons for Master Score Sheet */}
      {activeTab === 'scores' && (
        <div className="exam-view-toggle">
          {curriculumIndex.courses.map((course) => {
            const isSelected = activeCourseForScores?.track_key === course.track_key;
            return (
              <button
                key={course.track_key}
                type="button"
                className={`toggle-tab-btn ${isSelected ? 'active' : ''}`}
                onClick={() => setSelectedTrackKey(course.track_key)}
              >
                {course.course_name} ({(curriculumIndex.subjectsByTrack[course.track_key] || []).length})
              </button>
            );
          })}
        </div>
      )}

      {/* Sub-Views */}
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

      {activeTab === 'scores' && (
        <MasterScoreSheet
          isStaff={isStaff}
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