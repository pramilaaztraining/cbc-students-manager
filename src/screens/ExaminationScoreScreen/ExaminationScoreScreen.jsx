import React, { useState, useEffect, useCallback, useMemo } from 'react';
import axios from 'axios';
import './ExaminationScoreScreen.css';
import { API_BASE_URL } from '../../utils/api';
import {
  STUDENT_COURSES,
  DTH_BTH_CURRICULUM,
  MDIV_MTH_CURRICULUM,
  resolveCourseTrack,
  getSectionsForCourse,
  resolveSubjectCategory,
  resolveSubjectSemester,
} from '../AcademicEvaluations/SubjectCategories';

// Helper to get today's local date in YYYY-MM-DD format (avoids UTC timezone shift)
function getTodayLocalDate() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

// Helper to read logged-in user object from prop or localStorage
function getLoggedInUser(currentUser) {
  if (currentUser && (currentUser.email || currentUser.role)) {
    return currentUser;
  }
  try {
    const stored = JSON.parse(
      localStorage.getItem('user') || localStorage.getItem('cbc_user') || 'null'
    );
    if (stored) return stored;
  } catch (e) {
    // ignore storage parse errors
  }
  const fallbackEmail = localStorage.getItem('userEmail') || localStorage.getItem('email') || '';
  const fallbackRole = localStorage.getItem('userRole') || localStorage.getItem('role') || '';
  return { email: fallbackEmail, role: fallbackRole };
}

// Normalize subject labels so slight spelling variants map to the same key
function normalizeSubjectKey(name) {
  const cleaned = String(name || '')
    .trim()
    .toUpperCase()
    .replace(/\s+/g, ' ');

  const aliases = {
    PENTATECH: 'PENTATEUCH',
    PENTATEUCH: 'PENTATEUCH',
    'LIFFE OF CHRIST': 'LIFE OF CHRIST',
    'LIFE OF CHRIST': 'LIFE OF CHRIST',
    'ACTS & LETTERS': 'ACTS & LETTERS',
    'EVANGELISM MINISTRY AND MISSIOON': 'EVANGELISM MINISTRY AND MISSION',
    'EVANGELISM MINISTRY AND MISSION': 'EVANGELISM MINISTRY AND MISSION',
  };

  return aliases[cleaned] || cleaned;
}

function normalizeNameKey(name) {
  return String(name || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

function getStudentFullName(student) {
  return [student.title_prefix, student.first_name, student.last_name]
    .filter(Boolean)
    .join(' ')
    .trim();
}

function getStudentBatchLabel(student) {
  const b = student?.batch ? String(student.batch).trim() : '';
  return b || 'Unassigned Batch';
}

function getStudentCourseLabel(record) {
  const raw =
    record?.course ||
    record?.course_name ||
    record?.program ||
    record?.course_title ||
    '';
  const trimmed = String(raw).trim();
  return trimmed || 'Not Assigned';
}

// Fisher-Yates shuffle so questions randomize on every page load / subject switch
function shuffleArray(list) {
  const arr = [...list];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

const BTC_EXAM_SUBJECTS = [
  'SCIENCE QUIZ',
  'PENTATEUCH',
  'SYNOPTIC GOSPEL',
  'HISTORICAL BOOKS',
  'LIFE OF CHRIST',
  'ACTS & LETTERS',
  'POETIC BOOKS',
  'GENERAL EPISTLES & REVELATION',
  'EVANGELISM MINISTRY AND MISSION',
  'HOMILETICS',
  'MAJOR PROPHETS',
];

function getSubjectsForTrack(track) {
  if (track === 'DTH_BTH') {
    return DTH_BTH_CURRICULUM.map((item) => ({
      id: item.key,
      label: item.label,
      sectionKey: item.section,
      semester: item.semester,
    }));
  }
  if (track === 'MDIV_MTH') {
    return MDIV_MTH_CURRICULUM.map((item) => ({
      id: item.key,
      label: item.label,
      sectionKey: item.section,
      semester: item.semester,
    }));
  }
  return BTC_EXAM_SUBJECTS.map((title) => {
    const cat = resolveSubjectCategory({ subject_key: title, subject_label: title });
    const sem = resolveSubjectSemester({ subject_key: title, subject_label: title });
    return {
      id: title.toLowerCase().replace(/[^a-z0-9]+/g, '_'),
      label: title,
      sectionKey: cat.key,
      semester: sem,
    };
  });
}

const ExaminationScoreScreen = ({ currentUser }) => {
  const effectiveUser = useMemo(() => getLoggedInUser(currentUser), [currentUser]);
  const loggedEmail = (effectiveUser?.email || '').trim();
  const userRole = (effectiveUser?.role || 'student').trim().toLowerCase();
  const isExaminer = userRole === 'admin' || userRole === 'faculty';

  const [students, setStudents] = useState([]);
  // Map of all students' attempted exam scores: { [lookupKey]: { [normSubject]: score } }
  const [submittedScoresByStudent, setSubmittedScoresByStudent] = useState({});
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedSheetBatch, setSelectedSheetBatch] = useState('ALL_GROUPED');
  const [selectedSheetCourse, setSelectedSheetCourse] = useState('BTC');
  const [loading, setLoading] = useState(false);
  const [viewMode, setViewMode] = useState('sheet'); // 'sheet' | 'exam' | 'schedule'

  // Logged-in User / Student Profile from Database (Read-Only) & Locked Current Date
  const todayLocalISO = getTodayLocalDate();
  const [studentName, setStudentName] = useState('');
  const [studentId, setStudentId] = useState('');
  const [studentBatch, setStudentBatch] = useState('ALL');
  const [studentCourse, setStudentCourse] = useState('');
  const [studentProfileWarning, setStudentProfileWarning] = useState('');
  const [examSubject, setExamSubject] = useState(BTC_EXAM_SUBJECTS[0]);
  const [examDate] = useState(todayLocalISO);

  // Batch schedule map for today
  const [enabledTodayMap, setEnabledTodayMap] = useState({});
  const [loadingSchedule, setLoadingSchedule] = useState(false);

  // Examiner schedule controls (Batch + Course + Year/Semester)
  const [examinerBatch, setExaminerBatch] = useState('ALL');
  const [examinerCourseFilter, setExaminerCourseFilter] = useState('ALL');
  const [examinerSemesterFilter, setExaminerSemesterFilter] = useState('ALL');
  const [examinerScheduleMap, setExaminerScheduleMap] = useState({});
  const [togglingSubject, setTogglingSubject] = useState('');
  const [scheduleMessage, setScheduleMessage] = useState('');

  // Map of already attempted subjects for the logged-in student
  const [attemptedSubjectsMap, setAttemptedSubjectsMap] = useState({});
  const [loadingAttempts, setLoadingAttempts] = useState(false);

  const [questions, setQuestions] = useState([]);
  const [answers, setAnswers] = useState({});
  const [loadingQuestions, setLoadingQuestions] = useState(false);
  const [submittingExam, setSubmittingExam] = useState(false);
  const [examError, setExamError] = useState('');
  const [examResult, setExamResult] = useState(null);
  const [showUnansweredHighlight, setShowUnansweredHighlight] = useState(false);

  // Active subjects list for the Live Exam Portal (tailored to logged-in student's course or all courses for Examiner)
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

  // Keep examSubject valid whenever portalSubjectOptions changes
  useEffect(() => {
    if (portalSubjectOptions.length > 0 && !portalSubjectOptions.includes(examSubject)) {
      setExamSubject(portalSubjectOptions[0]);
    }
  }, [portalSubjectOptions, examSubject]);

  // Distinct batches sorted naturally (e.g., Batch 1, Batch 2, ..., Batch 8)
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
      if (isStudentView) {
        setLoadingSchedule(true);
      }
      try {
        const res = await axios.get(`${API_BASE_URL}/api/exams/schedule`, {
          params: { date: todayLocalISO, batch: batchName || 'ALL' },
        });
        const map = {};
        (res.data?.schedules || []).forEach((item) => {
          const key = normalizeSubjectKey(item.subject);
          if (key) {
            map[key] = Boolean(item.is_enabled);
          }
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
        if (isStudentView) {
          setLoadingSchedule(false);
        }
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
          axios.get(`${API_BASE_URL}/api/exams/submissions`, { params: { studentId: sid } }),
          fetchScheduleForBatch(batchName || 'ALL', true),
        ]);

        const attemptMap = {};
        (subRes.data || []).forEach((sub) => {
          const key = normalizeSubjectKey(sub.subject);
          if (key) {
            attemptMap[key] = sub;
          }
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
            if (anyUnattempted) {
              setExamSubject(anyUnattempted);
            }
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
      const [studentsRes, allSubmissionsRes] = await Promise.all([
        axios.get(`${API_BASE_URL}/api/students`),
        axios.get(`${API_BASE_URL}/api/exams/submissions`).catch(() => ({ data: [] })),
      ]);

      const fetchedStudents = studentsRes.data || [];
      setStudents(fetchedStudents);

      // Index submitted scores by both student_id and normalized student_name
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
      await axios.post(`${API_BASE_URL}/api/exams/schedule/toggle`, {
        batch: examinerBatch,
        subject: subj,
        examDate: todayLocalISO,
        isEnabled: nextEnabled,
        enabledBy: loggedEmail || null,
      });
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

  // Grouped Examiner Schedule structure by Course -> Year & Semester
  const groupedExaminerSchedule = useMemo(() => {
    const courseBuckets = [
      {
        key: 'BTC',
        title: 'BTC (Bible Training Certificate)',
        subtitle: '1-Year Certificate • Semester 1 & Semester 2',
        track: 'BTC',
      },
      {
        key: 'DTH_BTH',
        title: 'D.Th & B.Th',
        subtitle: '2-Year Program • Year 1 & Year 2 (First & Second Semester)',
        track: 'DTH_BTH',
      },
      {
        key: 'MDIV_MTH',
        title: 'M.Div \\ M.Min & M.Th',
        subtitle: '2-Year Master Program • Year 1 & Year 2 (First & Second Semester)',
        track: 'MDIV_MTH',
      },
    ];

    const selectedTrack =
      examinerCourseFilter === 'ALL' ? 'ALL' : resolveCourseTrack(examinerCourseFilter);

    return courseBuckets
      .filter((bucket) => selectedTrack === 'ALL' || bucket.track === selectedTrack)
      .map((bucket) => {
        const sections = getSectionsForCourse(bucket.title);
        const subjects = getSubjectsForTrack(bucket.track);

        const groupedSections = sections
          .map((sec) => {
            const items = subjects.filter((sub) => {
              if (sub.sectionKey !== sec.key) return false;
              if (
                examinerSemesterFilter !== 'ALL' &&
                sub.semester !== examinerSemesterFilter
              ) {
                return false;
              }
              return true;
            });
            return { ...sec, items };
          })
          .filter((sec) => sec.items.length > 0);

        return {
          ...bucket,
          sections: groupedSections,
        };
      })
      .filter((bucket) => bucket.sections.length > 0);
  }, [examinerCourseFilter, examinerSemesterFilter]);

  const examinerAvailableSemesters = useMemo(() => {
    if (examinerCourseFilter === 'ALL') {
      return [
        'Semester 1',
        'Semester 2',
        'First Year - Sem 1',
        'First Year - Sem 2',
        'Second Year - Sem 1',
        'Second Year - Sem 2',
      ];
    }
    const track = resolveCourseTrack(examinerCourseFilter);
    return track === 'BTC'
      ? ['Semester 1', 'Semester 2']
      : [
          'First Year - Sem 1',
          'First Year - Sem 2',
          'Second Year - Sem 1',
          'Second Year - Sem 2',
        ];
  }, [examinerCourseFilter]);

  const unattemptedSubjects = useMemo(() => {
    return portalSubjectOptions.filter(
      (subj) => !attemptedSubjectsMap[normalizeSubjectKey(subj)]
    );
  }, [portalSubjectOptions, attemptedSubjectsMap]);

  const enabledUnattemptedSubjects = useMemo(() => {
    return unattemptedSubjects.filter(
      (subj) => enabledTodayMap[normalizeSubjectKey(subj)] === true
    );
  }, [unattemptedSubjects, enabledTodayMap]);

  const normSelectedSubject = normalizeSubjectKey(examSubject);
  const currentSubjectAttempt = attemptedSubjectsMap[normSelectedSubject] || null;
  const isCurrentSubjectEnabledToday = enabledTodayMap[normSelectedSubject] === true;

  const fetchExamQuestions = useCallback(
    async (selectedSubject) => {
      setExamError('');
      setAnswers({});
      setExamResult(null);
      setShowUnansweredHighlight(false);

      const norm = normalizeSubjectKey(selectedSubject);
      if (attemptedSubjectsMap[norm] || enabledTodayMap[norm] !== true) {
        setQuestions([]);
        return;
      }

      setLoadingQuestions(true);
      try {
        const res = await axios.get(`${API_BASE_URL}/api/exams/questions`, {
          params: {
            subject: selectedSubject,
            batch: studentBatch,
            studentId,
            email: loggedEmail,
          },
        });
        const fetched = res.data?.questions || [];
        setQuestions(shuffleArray(fetched));
      } catch (err) {
        console.error('Error loading exam questions:', err);
        setExamError(
          err.response?.data?.error || 'Failed to load questions from database.'
        );
        setQuestions([]);
      } finally {
        setLoadingQuestions(false);
      }
    },
    [attemptedSubjectsMap, enabledTodayMap, studentBatch, studentId, loggedEmail]
  );

  useEffect(() => {
    if (viewMode === 'exam' && !loadingAttempts && !loadingSchedule) {
      fetchExamQuestions(examSubject);
    }
  }, [viewMode, examSubject, loadingAttempts, loadingSchedule, fetchExamQuestions]);

  const handleSelectNextAvailableSubject = () => {
    const candidateList =
      enabledUnattemptedSubjects.length > 0 ? enabledUnattemptedSubjects : unattemptedSubjects;
    const nextSubj =
      candidateList.find((subj) => normalizeSubjectKey(subj) !== normSelectedSubject) ||
      candidateList[0];

    if (nextSubj) {
      setExamResult(null);
      setExamError('');
      setExamSubject(nextSubj);
    }
  };

  const handleSelectOption = (questionId, optionKey) => {
    setAnswers((prev) => {
      const updated = { ...prev, [questionId]: optionKey };
      if (questions.every((q) => updated[q.id])) {
        setExamError('');
        setShowUnansweredHighlight(false);
      }
      return updated;
    });
  };

  const handleSubmitExam = async (e) => {
    e.preventDefault();
    setExamError('');

    if (!studentName.trim() || !studentId.trim()) {
      setExamError(
        'Logged-in student Name and ID could not be loaded from the database. Please check your student record in Section 1.'
      );
      return;
    }

    if (currentSubjectAttempt) {
      setExamError(
        `You have already completed "${examSubject}". Please select an unattempted subject.`
      );
      return;
    }

    if (!isCurrentSubjectEnabledToday) {
      setExamError(
        `"${examSubject}" is not enabled for your batch (${studentBatch}) today (${todayLocalISO}).`
      );
      return;
    }

    if (questions.length === 0) {
      setExamError('No questions available to submit for this subject.');
      return;
    }

    const unansweredQuestions = questions
      .map((q, idx) => ({ id: q.id, number: idx + 1 }))
      .filter((item) => !answers[item.id]);

    if (unansweredQuestions.length > 0) {
      setShowUnansweredHighlight(true);
      const missingNumbers = unansweredQuestions.map((item) => `Q${item.number}`).join(', ');
      setExamError(
        `Please answer all ${questions.length} questions before submitting. Unanswered: ${missingNumbers}`
      );

      const firstMissingEl = document.getElementById(`exam-q-card-${unansweredQuestions[0].id}`);
      if (firstMissingEl) {
        firstMissingEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      return;
    }

    setSubmittingExam(true);
    try {
      const res = await axios.post(`${API_BASE_URL}/api/exams/submit`, {
        studentName: studentName.trim(),
        studentId: studentId.trim(),
        email: loggedEmail,
        subject: examSubject,
        examDate: todayLocalISO,
        answers,
      });

      setShowUnansweredHighlight(false);

      setAttemptedSubjectsMap((prev) => ({
        ...prev,
        [normSelectedSubject]: res.data.submission || {
          subject: examSubject,
          score: res.data.score,
          total_marks: res.data.totalMarks,
          exam_date: todayLocalISO,
        },
      }));

      setExamResult({
        studentName: studentName.trim(),
        studentId: studentId.trim(),
        subject: examSubject,
        examDate: todayLocalISO,
        score: res.data.score,
        totalMarks: res.data.totalMarks,
      });

      fetchAllData();
    } catch (err) {
      console.error('Error submitting exam:', err);
      if (err.response?.status === 409 && err.response?.data?.existingSubmission) {
        await fetchStudentAttempts(studentId, studentBatch, studentCourse, false);
      }
      setExamError(
        err.response?.data?.error || 'Failed to submit exam. Please try again.'
      );
    } finally {
      setSubmittingExam(false);
    }
  };

  const exportToPDF = () => {
    window.print();
  };

  // Columns for Master Score Sheet based on selectedSheetCourse
  const activeSheetSubjects = useMemo(() => {
    const track = resolveCourseTrack(selectedSheetCourse);
    return getSubjectsForTrack(track);
  }, [selectedSheetCourse]);

  // Filter by selected batch, course & search query
  const filteredStudents = useMemo(() => {
    return students.filter((student) => {
      const batchLabel = getStudentBatchLabel(student);
      if (selectedSheetBatch !== 'ALL_GROUPED' && batchLabel !== selectedSheetBatch) {
        return false;
      }

      const studentCourseLabel = getStudentCourseLabel(student);
      if (
        selectedSheetCourse &&
        studentCourseLabel !== 'Not Assigned' &&
        resolveCourseTrack(studentCourseLabel) !== resolveCourseTrack(selectedSheetCourse)
      ) {
        return false;
      }

      const fullName = `${student.first_name || ''} ${student.last_name || ''}`.toLowerCase();
      const place = (student.district || student.place || '').toLowerCase();
      const batchLower = batchLabel.toLowerCase();
      const courseLower = studentCourseLabel.toLowerCase();
      const query = searchTerm.toLowerCase();
      return (
        fullName.includes(query) ||
        place.includes(query) ||
        batchLower.includes(query) ||
        courseLower.includes(query) ||
        String(student.id).includes(query)
      );
    });
  }, [students, selectedSheetBatch, selectedSheetCourse, searchTerm]);

  // Group filtered students batch-wise (sorted naturally by batch name)
  const groupedStudentsByBatch = useMemo(() => {
    const groupsMap = {};
    filteredStudents.forEach((student) => {
      const batchLabel = getStudentBatchLabel(student);
      if (!groupsMap[batchLabel]) {
        groupsMap[batchLabel] = [];
      }
      groupsMap[batchLabel].push(student);
    });

    return Object.entries(groupsMap)
      .sort(([batchA], [batchB]) =>
        batchA.localeCompare(batchB, undefined, { numeric: true, sensitivity: 'base' })
      )
      .map(([batchName, batchStudents]) => {
        const distinctCourses = Array.from(
          new Set(
            batchStudents
              .map((s) => getStudentCourseLabel(s))
              .filter((c) => c && c !== 'Not Assigned')
          )
        );
        return {
          batchName,
          courseSummary: distinctCourses.join(', '),
          students: batchStudents,
        };
      });
  }, [filteredStudents]);

  const answeredCount = Object.keys(answers).length;
  const allQuestionsAnswered = questions.length > 0 && answeredCount === questions.length;
  const remainingEnabledUnattempted = enabledUnattemptedSubjects.filter(
    (s) => normalizeSubjectKey(s) !== normSelectedSubject
  );

  const loggedDisplayLabel = studentName || loggedEmail || 'Guest';

  return (
    <div className="exam-score-container">
      <div className="section-intro">
        <div className="section-intro-row">
          <div>
            <h2>Section 4: Examination Score</h2>
            <p className="subtitle">
              View batch-wise attempted examination scores across theological subjects or take the online examination.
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
        <div className="live-exam-portal-card">
          <div className="live-exam-header">
            <div>
              <span className="live-exam-eyebrow">EXAMINER BATCH SCHEDULE CONTROL</span>
              <h3>Enable / Disable Exams for Today ({todayLocalISO})</h3>
            </div>

            <div className="examiner-schedule-filters-row">
              <div className="exam-schedule-batch-picker">
                <label htmlFor="examiner-course-select">Course:</label>
                <select
                  id="examiner-course-select"
                  value={examinerCourseFilter}
                  onChange={(e) => {
                    setExaminerCourseFilter(e.target.value);
                    setExaminerSemesterFilter('ALL');
                  }}
                >
                  <option value="ALL">ALL COURSES</option>
                  {STUDENT_COURSES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div className="exam-schedule-batch-picker">
                <label htmlFor="examiner-sem-select">Year / Sem:</label>
                <select
                  id="examiner-sem-select"
                  value={examinerSemesterFilter}
                  onChange={(e) => setExaminerSemesterFilter(e.target.value)}
                >
                  <option value="ALL">ALL SEMESTERS</option>
                  {examinerAvailableSemesters.map((sem) => (
                    <option key={sem} value={sem}>
                      {sem}
                    </option>
                  ))}
                </select>
              </div>

              <div className="exam-schedule-batch-picker">
                <label htmlFor="examiner-batch-select">Target Batch:</label>
                <select
                  id="examiner-batch-select"
                  value={examinerBatch}
                  onChange={(e) => setExaminerBatch(e.target.value)}
                >
                  {availableBatches.map((b) => (
                    <option key={b} value={b}>
                      {b === 'ALL' ? 'ALL BATCHES' : b}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {scheduleMessage && <div className="exam-schedule-notice">{scheduleMessage}</div>}

          <div className="exam-course-groups-wrapper">
            {groupedExaminerSchedule.map((courseGroup) => {
              const trackClass = `track-${courseGroup.track.toLowerCase()}`;
              return (
                <div
                  key={courseGroup.key}
                  className={`exam-course-group-box ${trackClass}`}
                >
                  {/* Distinct Outer Course Box Header */}
                  <div className="exam-course-group-header">
                    <div className="exam-course-header-left">
                      <span className="exam-course-pill">{courseGroup.title}</span>
                      <span className="exam-course-sub">{courseGroup.subtitle}</span>
                    </div>
                    <span className="exam-course-total-pill">
                      {courseGroup.sections.reduce((acc, s) => acc + s.items.length, 0)} Subjects
                    </span>
                  </div>

                  {/* Distinct Inner Boxes for Each Year/Semester or BTC Category */}
                  <div className="exam-sections-boxes-grid">
                    {courseGroup.sections.map((sec) => (
                      <div
                        key={sec.key}
                        className={`exam-year-sem-box sem-${sec.key.toLowerCase()}`}
                      >
                        <div className="exam-year-sem-box-header">
                          <div className="exam-year-sem-title-left">
                            <span className="exam-year-sem-badge">{sec.badgeCode}</span>
                            <div>
                              <h4>{sec.label}</h4>
                              {sec.teluguLabel && (
                                <span className="exam-year-sem-telugu">{sec.teluguLabel}</span>
                              )}
                            </div>
                          </div>
                          <span className="exam-year-sem-count">
                            {sec.items.length} {sec.items.length === 1 ? 'Subject' : 'Subjects'}
                          </span>
                        </div>

                        <div className="exam-schedule-list">
                          {sec.items.map((item) => {
                            const subj = item.label;
                            const isEnabled =
                              examinerScheduleMap[normalizeSubjectKey(subj)] === true;
                            const isBusy = togglingSubject === subj;
                            return (
                              <div
                                key={`${courseGroup.key}-${item.id}`}
                                className={`exam-schedule-row ${
                                  isEnabled ? 'exam-schedule-row--enabled' : ''
                                }`}
                              >
                                <div className="exam-schedule-subject-info">
                                  <div className="exam-subject-title-line">
                                    <strong>{subj}</strong>
                                    <span className="exam-inline-tag">{item.semester}</span>
                                  </div>
                                  <span className="exam-schedule-meta">
                                    Course: <strong>{courseGroup.title}</strong> · Category/Term:{' '}
                                    <strong>{sec.label}</strong> · Batch:{' '}
                                    <strong>{examinerBatch}</strong> · Date:{' '}
                                    <strong>{todayLocalISO}</strong>
                                  </span>
                                </div>
                                <div className="exam-schedule-actions">
                                  <span
                                    className={`exam-status-chip ${
                                      isEnabled
                                        ? 'exam-status-chip--open'
                                        : 'exam-status-chip--locked'
                                    }`}
                                  >
                                    {isEnabled ? '🟢 Enabled Today' : '🔒 Not Enabled Today'}
                                  </span>
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    className={`exam-toggle-btn ${
                                      isEnabled
                                        ? 'exam-toggle-btn--disable'
                                        : 'exam-toggle-btn--enable'
                                    }`}
                                    onClick={() => handleToggleSubjectForBatch(subj, !isEnabled)}
                                  >
                                    {isBusy
                                      ? 'Updating...'
                                      : isEnabled
                                      ? 'Disable for Today'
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
                </div>
              );
            })}
          </div>
        </div>
      ) : viewMode === 'exam' ? (
        <div className="live-exam-portal-card">
          <div className="live-exam-header">
            <div>
              <span className="live-exam-eyebrow">ONLINE EXAMINATION PORTAL</span>
              <h3>Student Examination Sheet</h3>
            </div>
            <div className="live-exam-progress-pill">
              Open Today ({studentBatch}): <strong>{enabledUnattemptedSubjects.length}</strong> ·
              Unattempted: <strong>{unattemptedSubjects.length}</strong> /{' '}
              {portalSubjectOptions.length}
              {!currentSubjectAttempt &&
                isCurrentSubjectEnabledToday &&
                !examResult &&
                questions.length > 0 && (
                  <>
                    {' '}
                    &nbsp;|&nbsp; Answered: <strong>{answeredCount}</strong> / {questions.length}
                  </>
                )}
            </div>
          </div>

          <form onSubmit={handleSubmitExam}>
            <div className="exam-student-meta-grid">
              <div className="exam-field">
                <label htmlFor="exam-student-name">Student Full Name * (Auto-filled)</label>
                <input
                  id="exam-student-name"
                  type="text"
                  value={studentName}
                  placeholder="Fetching logged-in user..."
                  readOnly
                  disabled
                  className="exam-input-locked"
                />
              </div>

              <div className="exam-field">
                <label htmlFor="exam-student-id">Student ID * (Auto-filled)</label>
                <input
                  id="exam-student-id"
                  type="text"
                  value={studentId || (isExaminer ? userRole.toUpperCase() : '')}
                  placeholder="Auto ID"
                  readOnly
                  disabled
                  className="exam-input-locked"
                />
              </div>

              <div className="exam-field">
                <label htmlFor="exam-student-batch">Batch No * (Auto-filled)</label>
                <input
                  id="exam-student-batch"
                  type="text"
                  value={studentBatch || 'ALL'}
                  placeholder="Auto Batch"
                  readOnly
                  disabled
                  className="exam-input-locked"
                />
              </div>

              <div className="exam-field">
                <label htmlFor="exam-student-course">Course * (Auto-filled)</label>
                <input
                  id="exam-student-course"
                  type="text"
                  value={studentCourse || 'Not Assigned'}
                  placeholder="Auto Course"
                  readOnly
                  disabled
                  className="exam-input-locked"
                />
              </div>

              <div className="exam-field">
                <label htmlFor="exam-subject">Exam Subject *</label>
                <select
                  id="exam-subject"
                  value={examSubject}
                  onChange={(e) => setExamSubject(e.target.value)}
                >
                  {portalSubjectOptions.map((subj) => {
                    const norm = normalizeSubjectKey(subj);
                    const past = attemptedSubjectsMap[norm];
                    const enabledForToday = enabledTodayMap[norm] === true;
                    let label = `${subj} (🔒 Not Enabled Today)`;
                    if (past) {
                      label = `${subj} (✓ Completed - Score: ${past.score}/${past.total_marks})`;
                    } else if (enabledForToday) {
                      label = `${subj} (🟢 Open Today)`;
                    }
                    return (
                      <option key={subj} value={subj}>
                        {label}
                      </option>
                    );
                  })}
                </select>
              </div>

              <div className="exam-field">
                <label htmlFor="exam-date">Exam Date * (Today)</label>
                <input
                  id="exam-date"
                  type="date"
                  value={examDate}
                  readOnly
                  disabled
                  className="exam-input-locked"
                />
              </div>
            </div>

            {studentProfileWarning && (
              <div className="exam-alert-error">{studentProfileWarning}</div>
            )}

            {examError && <div className="exam-alert-error">{examError}</div>}

            {examResult ? (
              <div className="exam-result-card">
                <span className="exam-result-badge">✅ EXAM SUBMITTED &amp; SCORE SAVED</span>
                <h4>Your Examination Score</h4>
                <div className="exam-result-score">
                  {examResult.score} <span>/ {examResult.totalMarks}</span>
                </div>
                <p className="exam-result-detail">
                  <strong>Student Name:</strong> {examResult.studentName} &nbsp;|&nbsp;{' '}
                  <strong>Student ID:</strong> {examResult.studentId} &nbsp;|&nbsp;{' '}
                  <strong>Batch No:</strong> {studentBatch} &nbsp;|&nbsp;{' '}
                  <strong>Course:</strong> {studentCourse || 'Not Assigned'}
                </p>
                <p className="exam-result-detail">
                  <strong>Subject:</strong> {examResult.subject} &nbsp;|&nbsp;{' '}
                  <strong>Date:</strong> {examResult.examDate}
                </p>

                {remainingEnabledUnattempted.length > 0 ? (
                  <button
                    type="button"
                    className="exam-retry-btn"
                    onClick={handleSelectNextAvailableSubject}
                  >
                    Take Next Enabled Exam ({remainingEnabledUnattempted[0]})
                  </button>
                ) : unattemptedSubjects.length > 0 ? (
                  <p className="exam-attempted-subtext">
                    No other unattempted subjects are enabled for batch{' '}
                    <strong>{studentBatch}</strong> today ({todayLocalISO}). Please check back when
                    your examiner enables the next exam.
                  </p>
                ) : (
                  <p className="exam-all-done-note">
                    🎉 You have completed all available subject examinations!
                  </p>
                )}
              </div>
            ) : currentSubjectAttempt ? (
              <div className="exam-attempted-card">
                <span className="exam-attempted-badge">🔒 EXAM ALREADY COMPLETED</span>
                <h4>You have already attempted {examSubject}</h4>
                <div className="exam-result-score">
                  {currentSubjectAttempt.score} <span>/ {currentSubjectAttempt.total_marks}</span>
                </div>
                <p className="exam-result-detail">
                  <strong>Student Name:</strong> {studentName} &nbsp;|&nbsp;{' '}
                  <strong>Student ID:</strong> {studentId} &nbsp;|&nbsp;{' '}
                  <strong>Batch No:</strong> {studentBatch} &nbsp;|&nbsp;{' '}
                  <strong>Course:</strong> {studentCourse || 'Not Assigned'}
                </p>
                <p className="exam-result-detail">
                  <strong>Attempted Date:</strong>{' '}
                  {String(currentSubjectAttempt.exam_date || '').split('T')[0]}
                </p>
                <p className="exam-attempted-subtext">
                  Re-taking the same subject exam is not permitted. Please choose an unattempted
                  subject enabled for today.
                </p>

                {remainingEnabledUnattempted.length > 0 && (
                  <button
                    type="button"
                    className="exam-retry-btn"
                    onClick={handleSelectNextAvailableSubject}
                  >
                    Go to Next Enabled Unattempted Subject ({remainingEnabledUnattempted[0]})
                  </button>
                )}
              </div>
            ) : loadingAttempts || loadingSchedule ? (
              <p className="loading-text">Checking batch exam schedule for today...</p>
            ) : !isCurrentSubjectEnabledToday ? (
              <div className="exam-attempted-card">
                <span className="exam-attempted-badge">🔒 NOT ENABLED FOR TODAY</span>
                <h4>
                  {examSubject} is not enabled for batch &ldquo;{studentBatch}&rdquo; today (
                  {todayLocalISO})
                </h4>
                <p className="exam-attempted-subtext">
                  An unattempted exam can only be written when the examiner enables it for your batch
                  on that date.
                </p>
                {remainingEnabledUnattempted.length > 0 && (
                  <button
                    type="button"
                    className="exam-retry-btn"
                    onClick={handleSelectNextAvailableSubject}
                  >
                    Switch to Enabled Exam ({remainingEnabledUnattempted[0]})
                  </button>
                )}
              </div>
            ) : loadingQuestions ? (
              <p className="loading-text">Loading shuffled questions from database...</p>
            ) : questions.length === 0 ? (
              <div className="exam-empty-box">
                No questions found in the database for <strong>{examSubject}</strong>.
              </div>
            ) : (
              <>
                <div className="exam-questions-list">
                  {questions.map((q, idx) => {
                    const isUnanswered = !answers[q.id];
                    const options = [
                      { key: 'A', text: q.option_a },
                      { key: 'B', text: q.option_b },
                      { key: 'C', text: q.option_c },
                      { key: 'D', text: q.option_d },
                    ].filter(
                      (opt) =>
                        opt.text !== null &&
                        opt.text !== undefined &&
                        String(opt.text).trim() !== ''
                    );

                    return (
                      <div
                        key={q.id}
                        id={`exam-q-card-${q.id}`}
                        className={`exam-question-card ${
                          showUnansweredHighlight && isUnanswered
                            ? 'exam-question-card--unanswered'
                            : ''
                        }`}
                      >
                        <div className="exam-question-top">
                          <span className="exam-q-number">Q{idx + 1}.</span>
                          <p className="exam-q-text">{q.question_text}</p>
                          <span className="exam-q-marks">
                            {q.marks || 1} {Number(q.marks) === 1 ? 'Point' : 'Points'}
                          </span>
                        </div>

                        <div className="exam-options-grid">
                          {options.map((opt) => {
                            const isSelected = answers[q.id] === opt.key;
                            return (
                              <label
                                key={opt.key}
                                className={`exam-option-item ${
                                  isSelected ? 'exam-option-item--selected' : ''
                                }`}
                              >
                                <input
                                  type="radio"
                                  name={`question-${q.id}`}
                                  value={opt.key}
                                  checked={isSelected}
                                  onChange={() => handleSelectOption(q.id, opt.key)}
                                />
                                <span className="exam-option-key">{opt.key}.</span>
                                <span>{opt.text}</span>
                              </label>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="exam-submit-bar">
                  {!allQuestionsAnswered && (
                    <span className="exam-remaining-note">
                      Answer all questions to unlock submit ({questions.length - answeredCount}{' '}
                      remaining)
                    </span>
                  )}
                  <button
                    type="submit"
                    className="exam-submit-btn"
                    disabled={submittingExam || !studentId || !allQuestionsAnswered}
                  >
                    {submittingExam ? 'Submitting Exam...' : 'Submit Exam & View Score'}
                  </button>
                </div>
              </>
            )}
          </form>
        </div>
      ) : (
        /* Batch-Wise & Course-Wise Read-Only Examination Score Sheet */
        <div className="summary-section">
          <div className="summary-header-wrapper">
            <h3 className="summary-section-title">
              Examination Score Sheet (Batch &amp; Course-Wise)
            </h3>

            <div className="summary-controls-group">
              <select
                aria-label="Filter by Course Curriculum"
                value={selectedSheetCourse}
                onChange={(e) => setSelectedSheetCourse(e.target.value)}
                className="grid-batch-select"
              >
                {STUDENT_COURSES.map((c) => (
                  <option key={c} value={c}>
                    Course: {c}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter by Batch"
                value={selectedSheetBatch}
                onChange={(e) => setSelectedSheetBatch(e.target.value)}
                className="grid-batch-select"
              >
                <option value="ALL_GROUPED">All Batches (Batch-Wise)</option>
                {studentBatchOptions.map((batchName) => (
                  <option key={batchName} value={batchName}>
                    {batchName}
                  </option>
                ))}
              </select>

              <input
                type="text"
                placeholder="Search by name, district, batch, course, ID..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="grid-search-input"
              />
              <span className="records-count-badge">Records: {filteredStudents.length}</span>
              <button type="button" onClick={exportToPDF} className="pdf-download-btn">
                📥 Download PDF
              </button>
            </div>
          </div>

          {loading ? (
            <p className="loading-text">Loading batch-wise examination score sheet...</p>
          ) : (
            <div className="summary-table-container">
              <div className="table-wrapper">
                <table className="summary-table spreadsheet-layout">
                  <thead>
                    <tr>
                      <th className="yellow-header" style={{ width: '50px', textAlign: 'center' }}>
                        Sno
                      </th>
                      <th className="yellow-header" style={{ width: '190px' }}>
                        Name / District / Course
                      </th>
                      {activeSheetSubjects.map((sub) => (
                        <th key={sub.id} className="yellow-header subject-th" title={sub.semester}>
                          <div>{sub.label}</div>
                          <div className="subject-th-sem">{sub.semester}</div>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {groupedStudentsByBatch.length > 0 ? (
                      groupedStudentsByBatch.map((group) => (
                        <React.Fragment key={group.batchName}>
                          <tr className="batch-group-header-row">
                            <td colSpan={activeSheetSubjects.length + 2}>
                              <div className="batch-group-header-inner">
                                <span>
                                  📚 {group.batchName}
                                  {group.courseSummary ? ` · 🎓 ${group.courseSummary}` : ''}
                                </span>
                                <span className="batch-group-count">
                                  {group.students.length}{' '}
                                  {group.students.length === 1 ? 'Student' : 'Students'}
                                </span>
                              </div>
                            </td>
                          </tr>
                          {group.students.map((student, index) => {
                            const idScores =
                              submittedScoresByStudent[`id:${String(student.id).trim()}`] || {};
                            const fullName = getStudentFullName(student);
                            const nameScores =
                              submittedScoresByStudent[`name:${normalizeNameKey(fullName)}`] || {};
                            const studentAttemptedScores = { ...nameScores, ...idScores };

                            const displayName = `${student.first_name || ''} ${
                              student.last_name || ''
                            }`.toUpperCase();
                            const placeName = student.district || student.place || 'NELLORE';
                            const courseName = getStudentCourseLabel(student);

                            return (
                              <tr key={student.id}>
                                <td style={{ textAlign: 'center', fontWeight: '600' }}>
                                  {index + 1}
                                </td>
                                <td style={{ fontWeight: '600' }}>
                                  <div>
                                    {displayName} ({placeName})
                                  </div>
                                  {courseName !== 'Not Assigned' && (
                                    <div
                                      style={{
                                        fontSize: '0.72rem',
                                        color: '#1e40af',
                                        fontWeight: '600',
                                        marginTop: '2px',
                                      }}
                                    >
                                      🎓 {courseName}
                                    </div>
                                  )}
                                </td>
                                {activeSheetSubjects.map((sub) => {
                                  const normSubj = normalizeSubjectKey(sub.label);
                                  const hasAttempted = Object.prototype.hasOwnProperty.call(
                                    studentAttemptedScores,
                                    normSubj
                                  );
                                  const displayScore = hasAttempted
                                    ? studentAttemptedScores[normSubj]
                                    : '';

                                  return (
                                    <td key={sub.id} style={{ textAlign: 'center' }}>
                                      <input
                                        type="text"
                                        value={displayScore}
                                        readOnly
                                        disabled
                                        aria-readonly="true"
                                        title={
                                          hasAttempted
                                            ? `${sub.label} Score: ${displayScore} (Read-only)`
                                            : `${sub.label} not yet attempted`
                                        }
                                        className={`spreadsheet-readonly-score ${
                                          hasAttempted
                                            ? 'spreadsheet-readonly-score--attempted'
                                            : ''
                                        }`}
                                      />
                                    </td>
                                  );
                                })}
                              </tr>
                            );
                          })}
                        </React.Fragment>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={activeSheetSubjects.length + 2} className="no-data">
                          No student records found matching your batch, course, or search filter.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              <div className="summary-footer-banner">
                <span className="footer-banner-label">
                  👥 Total Students ({groupedStudentsByBatch.length}{' '}
                  {groupedStudentsByBatch.length === 1 ? 'Batch' : 'Batches'}):
                </span>
                <span className="footer-banner-badge">✨ {filteredStudents.length} Students</span>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default ExaminationScoreScreen;