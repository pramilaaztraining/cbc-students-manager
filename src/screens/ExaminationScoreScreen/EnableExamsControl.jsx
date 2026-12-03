import React, { useState, useMemo, useEffect } from 'react';
import {
  STUDENT_COURSES,
  DTH_BTH_CURRICULUM,
  MDIV_MTH_CURRICULUM,
  resolveCourseTrack,
  getSectionsForCourse,
  resolveSubjectCategory,
  resolveSubjectSemester,
} from '../AcademicEvaluations/SubjectCategories';
import {
  getExamWindowStatus,
  getTodayDateString,
  validateCanEnableExam,
} from './ExaminationHelpers';
import './EnableExamsControl.css';

const isRedundantSemesterLabel = (semesterLabel, sectionLabel) => {
  if (!semesterLabel || !sectionLabel) return false;
  const normSem = semesterLabel.toLowerCase().replace(/[•—–-]/g, ' ').replace(/\s+/g, ' ').trim();
  const normSec = sectionLabel.toLowerCase().replace(/[•—–-]/g, ' ').replace(/\s+/g, ' ').trim();
  return normSem === normSec || normSec.includes(normSem);
};

export default function EnableExamsControl({
  examsList = [],
  batches = ['ALL BATCHES', 'Batch 1', 'Batch 2', 'Batch 3', 'Batch 4', 'Batch 5', 'Batch 6'],
  targetBatch = 'ALL',
  onBatchChange,
  onToggleExam,
  todayDate = getTodayDateString(),
}) {
  const [selectedCourse, setSelectedCourse] = useState('ALL');
  const [selectedSemester, setSelectedSemester] = useState('ALL');
  const [scheduleAlert, setScheduleAlert] = useState('');
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    setScheduleAlert('');
  }, [todayDate, targetBatch]);

  const enableValidation = useMemo(
    () => validateCanEnableExam(todayDate, now),
    [todayDate, now]
  );

  // Map incoming exams by normalized subject_key / title for fast lookup
  const examLookup = useMemo(() => {
    const map = new Map();
    examsList.forEach((item) => {
      const key = String(item.subject_key || item.title || '')
        .toLowerCase()
        .trim();
      if (key) map.set(key, item);
    });
    return map;
  }, [examsList]);

  // Build grouped Course -> Year/Semester sections
  const groupedCourses = useMemo(() => {
    const coursesToRender =
      selectedCourse === 'ALL' ? STUDENT_COURSES : [selectedCourse];

    return coursesToRender.map((courseName) => {
      const track = resolveCourseTrack(courseName);
      const sections = getSectionsForCourse(courseName);

      let courseSubjects = [];

      if (track === 'DTH_BTH') {
        courseSubjects = DTH_BTH_CURRICULUM.map((def) => {
          const matchedExam = examLookup.get(def.key) || examLookup.get(def.label.toLowerCase());
          return {
            id: matchedExam?.id || def.key,
            subject_key: def.key,
            title: def.label,
            sectionKey: def.section,
            semester: def.semester,
            isEnabled: Boolean(matchedExam?.is_enabled),
            rawExam: matchedExam,
          };
        });
      } else if (track === 'MDIV_MTH') {
        courseSubjects = MDIV_MTH_CURRICULUM.map((def) => {
          const matchedExam = examLookup.get(def.key) || examLookup.get(def.label.toLowerCase());
          return {
            id: matchedExam?.id || def.key,
            subject_key: def.key,
            title: def.label,
            sectionKey: def.section,
            semester: def.semester,
            isEnabled: Boolean(matchedExam?.is_enabled),
            rawExam: matchedExam,
          };
        });
      } else {
        courseSubjects = examsList
          .filter((item) => {
            const k = String(item.subject_key || '').toLowerCase();
            return !k.startsWith('dth_') && !k.startsWith('mdiv_');
          })
          .map((item) => {
            const cat = resolveSubjectCategory(item);
            const sem = resolveSubjectSemester(item);
            return {
              id: item.id || item.subject_id || item.title,
              subject_key: item.subject_key || item.title,
              title: item.subject_label || item.title,
              sectionKey: cat.key,
              semester: sem,
              isEnabled: Boolean(item.is_enabled),
              rawExam: item,
            };
          });
      }

      const groupedSections = sections
        .map((sec) => {
          const items = courseSubjects.filter((sub) => {
            if (sub.sectionKey !== sec.key) return false;
            if (selectedSemester !== 'ALL' && sub.semester !== selectedSemester) {
              return false;
            }
            return true;
          });
          return { ...sec, items };
        })
        .filter((sec) => sec.items.length > 0);

      return {
        courseName,
        track,
        sections: groupedSections,
      };
    });
  }, [selectedCourse, selectedSemester, examsList, examLookup]);

  const availableSemesters = useMemo(() => {
    if (selectedCourse === 'ALL') {
      return [
        'Semester 1',
        'Semester 2',
        'First Year - Sem 1',
        'First Year - Sem 2',
        'Second Year - Sem 1',
        'Second Year - Sem 2',
      ];
    }
    const track = resolveCourseTrack(selectedCourse);
    return track === 'BTC'
      ? ['Semester 1', 'Semester 2']
      : [
        'First Year - Sem 1',
        'First Year - Sem 2',
        'Second Year - Sem 1',
        'Second Year - Sem 2',
      ];
  }, [selectedCourse]);

  const handleToggleClick = (exam, courseName) => {
    const nextEnabled = !exam.isEnabled;
    if (nextEnabled) {
      const check = validateCanEnableExam(todayDate, new Date());
      if (!check.allowed) {
        const alertMsg = `${String(exam.title || '').toUpperCase()}: ${check.message}`;
        setScheduleAlert(alertMsg);
        window.alert(alertMsg);
        return;
      }
    }
    setScheduleAlert('');
    onToggleExam?.(exam.rawExam || exam, courseName);
  };

  return (
    <div className="examiner-schedule-card">
      {/* Top Header & Course / Year-Sem / Batch Filters */}
      <div className="examiner-header-row">
        <div>
          <span className="examiner-kicker">EXAMINER BATCH SCHEDULE CONTROL</span>
          <h2>
            Enable / Disable Exams for Today ({todayDate}) • {targetBatch}
          </h2>
          <p className="exam-window-subnote">
            Active Student Exam Hours: <strong>7:00 AM – 10:00 PM</strong> (Enabling is locked before 7:00 AM and after 10:00 PM)
          </p>
        </div>

        <div className="examiner-filters-cluster">
          <label className="examiner-filter-group">
            <span>Course:</span>
            <select
              value={selectedCourse}
              onChange={(e) => {
                setSelectedCourse(e.target.value);
                setSelectedSemester('ALL');
              }}
            >
              <option value="ALL">ALL COURSES</option>
              {STUDENT_COURSES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </label>

          <label className="examiner-filter-group">
            <span>Year / Sem:</span>
            <select
              value={selectedSemester}
              onChange={(e) => setSelectedSemester(e.target.value)}
            >
              <option value="ALL">ALL SEMESTERS</option>
              {availableSemesters.map((sem) => (
                <option key={sem} value={sem}>
                  {sem}
                </option>
              ))}
            </select>
          </label>

          <label className="examiner-filter-group">
            <span>Target Batch:</span>
            <select
              value={targetBatch}
              onChange={(e) => onBatchChange?.(e.target.value)}
            >
              {batches.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      {(scheduleAlert || !enableValidation.allowed) && (
        <div className="exam-alert-banner" role="alert">
          <span className="exam-alert-banner-icon">⚠️</span>
          <div>
            <strong>Schedule Window Closed:</strong>{' '}
            {scheduleAlert || enableValidation.message}
          </div>
        </div>
      )}

      {/* Grouped Course -> Year & Semester Exam Lists */}
      <div className="course-groups-stack">
        {groupedCourses.map((courseGroup) => (
          <div key={courseGroup.courseName} className="exam-course-block">
            <div className="exam-course-banner">
              <span className="course-pill">{courseGroup.courseName}</span>
              <span className="course-track-sub">
                {courseGroup.track === 'BTC'
                  ? '1-Year Certificate • Semester 1 & 2'
                  : '2-Year Program • Year 1 & Year 2 (Sem 1 & 2)'}
              </span>
            </div>

            {courseGroup.sections.map((sec) => (
              <div key={sec.key} className="exam-year-sem-section">
                <div className="year-sem-header">
                  <span className="year-sem-badge">{sec.badgeCode}</span>
                  <h4>{sec.label}</h4>
                  <span className="year-sem-count">
                    {sec.items.length} {sec.items.length === 1 ? 'Exam' : 'Exams'} •{' '}
                    {targetBatch} • {todayDate}
                  </span>
                </div>

                <div className="exam-rows-list">
                  {sec.items.map((exam) => {
                    const windowStatus = getExamWindowStatus(
                      todayDate,
                      exam.isEnabled,
                      now
                    );
                    const isEnableBlocked =
                      !exam.isEnabled && !enableValidation.allowed;
                    const showSemesterPill =
                      exam.semester &&
                      !isRedundantSemesterLabel(exam.semester, sec.label);

                    return (
                      <div key={exam.id} className="exam-schedule-row">
                        <div className="exam-row-info">
                          <div className="exam-row-title">
                            <strong>{String(exam.title || '').toUpperCase()}</strong>
                            {showSemesterPill && (
                              <span className="exam-inline-tag">{exam.semester}</span>
                            )}
                          </div>
                        </div>

                        <div className="exam-row-actions">
                          <span
                            className={`exam-status-chip ${windowStatus.isOpen ? 'enabled' : 'disabled'
                              }`}
                          >
                            {windowStatus.badgeText}
                          </span>

                          <button
                            type="button"
                            aria-disabled={isEnableBlocked}
                            className={`exam-toggle-btn ${exam.isEnabled ? 'disable' : 'enable'
                              }`}
                            onClick={() =>
                              handleToggleClick(exam, courseGroup.courseName)
                            }
                          >
                            {exam.isEnabled
                              ? 'Disable'
                              : isEnableBlocked
                                ? 'Schedule Over'
                                : 'Enable for Today'}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}