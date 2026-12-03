import React, { useState, useEffect, useCallback, useMemo } from 'react';
import axios from 'axios';
import { API_BASE_URL } from '../../utils/api';
import {
  DTH_BTH_CURRICULUM,
  MDIV_MTH_CURRICULUM,
  resolveCourseTrack,
} from '../AcademicEvaluations/SubjectCategories';
import {
  BTC_EXAM_SUBJECTS,
  getTodayLocalDate,
  getLoggedInUser,
  getAuthConfig,
  normalizeSubjectKey,
  normalizeNameKey,
  getStudentFullName,
  getStudentBatchLabel,
  getStudentCourseLabel,
  getSubjectsForTrack,
} from './ExaminationHelpers';
import ExaminerBatchSchedule from './ExaminerBatchSchedule';
import LiveExamPortal from './LiveExamPortal';
import MasterScoreSheet from './MasterScoreSheet';
import './ExaminationScoreScreen.css';

const ExaminationScoreScreen = ({ currentUser }) => {
  const effectiveUser = useMemo(() => getLoggedInUser(currentUser), [currentUser]);
  const loggedEmail = (effectiveUser?.email || '').trim();
  const userRole = (effectiveUser?.role || 'student').trim().toLowerCase();
  const isExaminer = userRole === 'admin' || userRole === 'faculty';

  const [students, setStudents] = useState([]);
  const [submittedScoresByStudent, setSubmittedScoresByStudent] = useState({});
  const [loading, setLoading] = useState(false);
  const [viewMode, setViewMode] = useState('sheet'); // 'sheet' | 'exam' | 'schedule'

  // Logged-in User / Student Profile & Locked Current Date
  const todayLocalISO = getTodayLocalDate();
  const [studentName, setStudentName] = useState('');
  const [studentId, setStudentId] = useState('');
  const [studentBatch, setStudentBatch] = useState('ALL');
  const [studentCourse, setStudentCourse] = useState('');
  const [studentProfileWarning, setStudentProfileWarning] = useState('');
  const [examSubject, setExamSubject] = useState(BTC_EXAM_SUBJECTS[0]);

  // Student batch schedule & attempt state
  const [enabledTodayMap, setEnabledTodayMap] = useState({});
  const [loadingSchedule, setLoadingSchedule] = useState(false);
  const [attemptedSubjectsMap, setAttemptedSubjectsMap] = useState({});
  const [loadingAttempts, setLoadingAttempts] = useState(false);

  // Examiner schedule state
  const [examinerBatch, setExaminerBatch] = useState('ALL');
  const [examinerScheduleMap, setExaminerScheduleMap] = useState({});
  const [togglingSubject, setTogglingSubject] = useState('');
  const [scheduleMessage, setScheduleMessage] = useState('');

  // Active subjects list for the Live Exam Portal
  const portalSubjectOptions = useMemo(() => {
    if (
      isExaminer &&
      (!studentCourse || studentCourse === 'All Courses' || studentCourse === 'Not Assigned')
    ) {
      const all = [
        ...BTC_EXAM_SUBJECTS,
        ...DTH_BTH_CURRICULUM.map((d) => d.label),
        ...MDIV_MTH_CURRICULUM.map((m) => m.label),
      ];
      return Array.from(new Set(all));
    }
    const track = resolveCourseTrack(studentCourse);
    return getSubjectsForTrack(track).map((s) => s.label);
  }, [isExaminer, studentCourse]);

  useEffect(() => {
    if (portalSubjectOptions.length > 0 && !portalSubjectOptions.includes(examSubject)) {
      setExamSubject(portalSubjectOptions[0]);
    }
  }, [portalSubjectOptions, examSubject]);

  const studentBatchOptions = useMemo(() => {
    const set = new Set();
    students.forEach((s) => {
      set.add(getStudentBatchLabel(s));
    });
    return Array.from(set).sort((a, b) =>
      a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' })
    );
  }, [students]);

  const availableBatches = useMemo(() => {
    return ['ALL', ...studentBatchOptions.filter((b) => b !== 'Unassigned Batch')];
  }, [studentBatchOptions]);

  const fetchScheduleForBatch = useCallback(
    async (batchName, isStudentView = true) => {
      if (isStudentView) setLoadingSchedule(true);
      try {
        const res = await axios.get(`${API_BASE_URL}/api/exams/schedule`, {
          params: { date: todayLocalISO, batch: batchName || 'ALL' },
          ...getAuthConfig(),
        });
        const map = {};
        (res.data?.schedules || []).forEach((item) => {
          const key = normalizeSubjectKey(item.subject);
          if (key) map[key] = Boolean(item.is_enabled);
        });
        if (isStudentView) {
          setEnabledTodayMap(map);
        } else {
          setExaminerScheduleMap(map);
        }
        return map;
      } catch (err) {
        console.error('Error fetching exam schedule:', err);
        return {};
      } finally {
        if (isStudentView) setLoadingSchedule(false);
      }
    },
    [todayLocalISO]
  );

  const fetchStudentAttempts = useCallback(
    async (sid, batchName, courseName, autoSelectSubject = false) => {
      if (!sid) return {};
      setLoadingAttempts(true);
      try {
        const [subRes, schedMap] = await Promise.all([
          axios.get(`${API_BASE_URL}/api/exams/submissions`, {
            params: { studentId: sid },
            ...getAuthConfig(),
          }),
          fetchScheduleForBatch(batchName || 'ALL', true),
        ]);

        const attemptMap = {};
        (subRes.data || []).forEach((sub) => {
          const key = normalizeSubjectKey(sub.subject);
          if (key) attemptMap[key] = sub;
        });
        setAttemptedSubjectsMap(attemptMap);

        if (autoSelectSubject) {
          const track = resolveCourseTrack(courseName);
          const candidateSubjects = getSubjectsForTrack(track).map((s) => s.label);

          const enabledUnattempted = candidateSubjects.find((subj) => {
            const norm = normalizeSubjectKey(subj);
            return !attemptMap[norm] && schedMap[norm] === true;
          });
          if (enabledUnattempted) {
            setExamSubject(enabledUnattempted);
          } else {
            const anyUnattempted = candidateSubjects.find(
              (subj) => !attemptMap[normalizeSubjectKey(subj)]
            );
            if (anyUnattempted) setExamSubject(anyUnattempted);
          }
        }

        return attemptMap;
      } catch (err) {
        console.error('Error fetching student attempts:', err);
        return {};
      } finally {
        setLoadingAttempts(false);
      }
    },
    [fetchScheduleForBatch]
  );

  const fetchAllData = useCallback(async () => {
    setLoading(true);
    try {
      const authConfig = getAuthConfig();
      const [studentsRes, allSubmissionsRes] = await Promise.all([
        axios.get(`${API_BASE_URL}/api/students`, authConfig),
        axios.get(`${API_BASE_URL}/api/exams/submissions`, authConfig).catch(() => ({ data: [] })),
      ]);

      const fetchedStudents = studentsRes.data || [];
      setStudents(fetchedStudents);

      const byLookupKey = {};
      (allSubmissionsRes.data || []).forEach((sub) => {
        const subjKey = normalizeSubjectKey(sub.subject);
        if (!subjKey) return;

        const sidKey = String(sub.student_id || '').trim();
        if (sidKey) {
          if (!byLookupKey[`id:${sidKey}`]) byLookupKey[`id:${sidKey}`] = {};
          byLookupKey[`id:${sidKey}`][subjKey] = sub.score;
        }

        const nameKey = normalizeNameKey(sub.student_name);
        if (nameKey) {
          if (!byLookupKey[`name:${nameKey}`]) byLookupKey[`name:${nameKey}`] = {};
          byLookupKey[`name:${nameKey}`][subjKey] = sub.score;
        }
      });
      setSubmittedScoresByStudent(byLookupKey);

      let resolvedId = '';
      let resolvedBatch = 'ALL';
      let resolvedCourse = '';

      if (loggedEmail) {
        const matched = fetchedStudents.find(
          (s) => (s.email || '').trim().toLowerCase() === loggedEmail.toLowerCase()
        );
        if (matched) {
          const fullName = getStudentFullName(matched);
          resolvedId = String(matched.id);
          resolvedBatch = (matched.batch && String(matched.batch).trim()) || 'ALL';
          resolvedCourse = getStudentCourseLabel(matched);
          setStudentName(fullName);
          setStudentId(resolvedId);
          setStudentBatch(resolvedBatch);
          setStudentCourse(resolvedCourse);
          setStudentProfileWarning('');
        } else {
          try {
            const byEmailRes = await axios.get(`${API_BASE_URL}/api/students/by-email`, {
              params: { email: loggedEmail },
              ...authConfig,
            });
            resolvedId = String(byEmailRes.data.id);
            resolvedBatch =
              (byEmailRes.data.batch && String(byEmailRes.data.batch).trim()) || 'ALL';
            resolvedCourse = getStudentCourseLabel(byEmailRes.data);
            setStudentName(byEmailRes.data.full_name);
            setStudentId(resolvedId);
            setStudentBatch(resolvedBatch);
            setStudentCourse(resolvedCourse);
            setStudentProfileWarning('');
          } catch (lookupErr) {
            const fallbackDisplayName =
              effectiveUser?.name || loggedEmail.split('@')[0].toUpperCase();
            const fallbackBatch =
              (effectiveUser?.batch && String(effectiveUser.batch).trim()) || 'ALL';
            resolvedCourse =
              getStudentCourseLabel(effectiveUser) !== 'Not Assigned'
                ? getStudentCourseLabel(effectiveUser)
                : isExaminer
                  ? 'All Courses'
                  : 'Not Assigned';
            setStudentName(fallbackDisplayName);
            setStudentBatch(fallbackBatch);
            setStudentCourse(resolvedCourse);
            if (!isExaminer) {
              setStudentProfileWarning(
                `No student record in database matched your login email (${loggedEmail}). Please ensure your student profile is created in Section 1.`
              );
            }
          }
        }
      } else if (effectiveUser?.id || effectiveUser?.name) {
        resolvedId = effectiveUser.id ? String(effectiveUser.id) : '';
        resolvedBatch = (effectiveUser.batch && String(effectiveUser.batch).trim()) || 'ALL';
        resolvedCourse = getStudentCourseLabel(effectiveUser);
        setStudentName(effectiveUser.name || '');
        setStudentId(resolvedId);
        setStudentBatch(resolvedBatch);
        setStudentCourse(resolvedCourse);
      }

      if (resolvedId) {
        await fetchStudentAttempts(resolvedId, resolvedBatch, resolvedCourse, true);
      } else {
        await fetchScheduleForBatch(resolvedBatch || 'ALL', true);
      }
    } catch (error) {
      console.error('Error fetching exam score sheet:', error);
    } finally {
      setLoading(false);
    }
  }, [loggedEmail, isExaminer, effectiveUser, fetchStudentAttempts, fetchScheduleForBatch]);

  useEffect(() => {
    fetchAllData();
  }, [fetchAllData]);

  useEffect(() => {
    if (viewMode === 'schedule' && isExaminer) {
      setScheduleMessage('');
      fetchScheduleForBatch(examinerBatch, false);
    }
  }, [viewMode, isExaminer, examinerBatch, fetchScheduleForBatch]);

  const handleToggleSubjectForBatch = async (subj, nextEnabled) => {
    setTogglingSubject(subj);
    setScheduleMessage('');
    try {
      await axios.post(
        `${API_BASE_URL}/api/exams/schedule/toggle`,
        {
          batch: examinerBatch,
          subject: subj,
          examDate: todayLocalISO,
          isEnabled: nextEnabled,
          enabledBy: loggedEmail || null,
        },
        getAuthConfig()
      );
      setExaminerScheduleMap((prev) => ({
        ...prev,
        [normalizeSubjectKey(subj)]: nextEnabled,
      }));
      if (
        examinerBatch.trim().toUpperCase() === 'ALL' ||
        examinerBatch.trim().toLowerCase() === studentBatch.trim().toLowerCase()
      ) {
        await fetchScheduleForBatch(studentBatch, true);
      }
      setScheduleMessage(
        `${nextEnabled ? 'Enabled' : 'Disabled'} "${subj}" for batch "${examinerBatch}" on ${todayLocalISO}.`
      );
    } catch (err) {
      console.error('Error toggling schedule:', err);
      setScheduleMessage(
        err.response?.data?.error || 'Failed to update exam schedule for batch.'
      );
    } finally {
      setTogglingSubject('');
    }
  };

  const handleExamSubmitted = async (normSubjectKey, submissionRecord, wasConflict) => {
    if (wasConflict) {
      await fetchStudentAttempts(studentId, studentBatch, studentCourse, false);
      return;
    }
    setAttemptedSubjectsMap((prev) => ({
      ...prev,
      [normSubjectKey]: submissionRecord,
    }));
    fetchAllData();
  };

  const loggedDisplayLabel = studentName || loggedEmail || 'Guest';

  return (
    <div className="exam-score-container">
      <div className="section-intro">
        <div className="section-intro-row">
          <div>
            <h2>Section 4: Examination Score</h2>
            <p className="subtitle">
              View batch-wise attempted examination scores across theological subjects or take the
              online examination.
            </p>
          </div>
          {(loggedEmail || studentName) && (
            <div className="logged-user-batch-badge">
              <span>
                👤 Logged in: <strong>{loggedDisplayLabel}</strong>
              </span>
              <span className="logged-user-batch-divider">|</span>
              <span>
                🏷️ Batch No: <strong>{studentBatch || 'ALL'}</strong>
              </span>
              <span className="logged-user-batch-divider">|</span>
              <span>
                🎓 Course: <strong>{studentCourse || 'Not Assigned'}</strong>
              </span>
            </div>
          )}
        </div>
      </div>

      <div className="exam-view-toggle">
        <button
          type="button"
          onClick={() => setViewMode('sheet')}
          className={`toggle-tab-btn ${viewMode === 'sheet' ? 'active' : ''}`}
        >
          📊 Master Score Sheet
        </button>
        <button
          type="button"
          onClick={() => setViewMode('exam')}
          className={`toggle-tab-btn ${viewMode === 'exam' ? 'active' : ''}`}
        >
          📝 Live Exam Portal
        </button>
        {isExaminer && (
          <button
            type="button"
            onClick={() => setViewMode('schedule')}
            className={`toggle-tab-btn ${viewMode === 'schedule' ? 'active' : ''}`}
          >
            📅 Enable Exams (By Batch)
          </button>
        )}
      </div>

      {viewMode === 'schedule' && isExaminer ? (
        <ExaminerBatchSchedule
          todayLocalISO={todayLocalISO}
          availableBatches={availableBatches}
          examinerBatch={examinerBatch}
          onBatchChange={setExaminerBatch}
          examinerScheduleMap={examinerScheduleMap}
          togglingSubject={togglingSubject}
          scheduleMessage={scheduleMessage}
          onToggleSubject={handleToggleSubjectForBatch}
        />
      ) : viewMode === 'exam' ? (
        <LiveExamPortal
          studentName={studentName}
          studentId={studentId}
          studentBatch={studentBatch}
          studentCourse={studentCourse}
          loggedEmail={loggedEmail}
          userRole={userRole}
          isExaminer={isExaminer}
          todayLocalISO={todayLocalISO}
          portalSubjectOptions={portalSubjectOptions}
          examSubject={examSubject}
          onSubjectChange={setExamSubject}
          enabledTodayMap={enabledTodayMap}
          attemptedSubjectsMap={attemptedSubjectsMap}
          loadingAttempts={loadingAttempts}
          loadingSchedule={loadingSchedule}
          studentProfileWarning={studentProfileWarning}
          onExamSubmitted={handleExamSubmitted}
        />
      ) : (
        <MasterScoreSheet
          students={students}
          submittedScoresByStudent={submittedScoresByStudent}
          studentBatchOptions={studentBatchOptions}
          loading={loading}
        />
      )}
    </div>
  );
};

export default ExaminationScoreScreen;