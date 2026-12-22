/**
 * ============================================================================
 * @file src/screens/FeePayments/FeePaymentsScreen.jsx
 * @description Clean, unified Fee Payments screen for Tab 6 ("6. Fee Payments")
 *              with zero inline CSS. BTC has no payment schedules; only Non-BTC
 *              courses load DB schedules from `/api/fees/schedules`.
 * ============================================================================
 */

import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
  FALLBACK_COURSES,
  FALLBACK_INSTALLMENTS_PER_SEMESTER,
  buildCoursesFromSchedules,
  getSemestersForSchedule,
  isFreeCourse,
  normalizeCourseKey,
  normalizeFeePlan,
  normalizeSemesterSplitRecords,
} from './feeUtils';
import FeePaymentDetailsCard from './FeePaymentDetailsCard';
import FeePaymentHistorySection from './FeePaymentHistorySection';
import FeeInstallmentDrawer from './FeeInstallmentDrawer';
import { getDisplayBatch, isBtcCourse } from '../../utils/courseBatchUtils';
import { apiFetch } from '../../utils/api';
import './FeePaymentsScreen.css';

function filterNonBtcSchedules(list) {
  return (Array.isArray(list) ? list : []).filter(
    (row) => !isFreeCourse(row?.course_code || row?.course_name || row?.track_key, row)
  );
}

function matchCourseSchedule(schedules, courseValue) {
  const list = filterNonBtcSchedules(schedules);
  if (!courseValue || isBtcCourse(courseValue) || list.length === 0) return null;
  const key = normalizeCourseKey(courseValue);
  return (
    list.find((row) => {
      const candidates = [
        row?.course_code,
        row?.course_name,
        row?.track_key,
      ].filter(Boolean);
      return candidates.some((c) => normalizeCourseKey(c) === key);
    }) || null
  );
}

function formatCourseLabel(course, schedule = null) {
  const fromSchedule = String(
    schedule?.course_code || schedule?.course_name || ''
  ).trim();
  if (fromSchedule) return fromSchedule;
  const trimmed = String(course || '').trim();
  return trimmed || '';
}

function formatStudentDisplayName(student) {
  if (!student) return '';
  const prefix = student.title_prefix ? `${student.title_prefix.trim()} ` : '';
  const first = (
    student.first_name ||
    student.firstName ||
    student.full_name ||
    student.fullName ||
    student.name ||
    ''
  ).trim();
  const last = (student.last_name || student.lastName || '').trim();
  const combined = `${prefix}${first} ${last}`.replace(/\s+/g, ' ').trim();

  if (
    !combined ||
    combined.toLowerCase() === 'cbc college' ||
    combined.toLowerCase() === 'student' ||
    combined.toLowerCase() === 'student profile' ||
    combined.toLowerCase() === 'guest user'
  ) {
    return '';
  }
  return combined;
}

function getStudentRollNumber(student) {
  if (!student) return '';
  return String(
    student.roll_number ||
      student.roll_no ||
      student.rollNumber ||
      student.batch_roll_number ||
      ''
  ).trim();
}

function buildFeeStateFromSemesterRecords(
  records,
  courseName,
  schedule = null
) {
  const safeRecords = Array.isArray(records) ? records : [];
  const semCount = getSemestersForSchedule(schedule, safeRecords).length;

  if (isFreeCourse(courseName, schedule) || safeRecords.length === 0) {
    return {
      feePlan: normalizeFeePlan(null, courseName, schedule),
      installments: [],
      semesterFeeMap: {},
    };
  }

  const semesterFeeMap = {};
  const semAmounts = {};
  for (let i = 1; i <= semCount; i += 1) {
    semAmounts[i] = 0;
  }

  let totalFeeSum = 0;
  let totalInstallmentsPerSem =
    Number(schedule?.installments_per_sem) ||
    FALLBACK_INSTALLMENTS_PER_SEMESTER;
  let academicYear = '';
  const mergedInstallments = [];

  safeRecords.forEach((rec) => {
    const semNum = Number(rec.semester_number);
    const semFee = Number(rec.total_fee) || 0;
    if (semNum >= 1 && semNum <= semCount) {
      semesterFeeMap[semNum] = rec;
      semAmounts[semNum] = semFee;
      totalFeeSum += semFee;
    }
    if (Number(rec.total_installments) > 0) {
      totalInstallmentsPerSem = Number(rec.total_installments);
    }
    if (rec.academic_year) {
      academicYear = rec.academic_year;
    }

    const rowInstallments = Array.isArray(rec.installments)
      ? rec.installments
      : [];
    rowInstallments.forEach((inst) => {
      mergedInstallments.push({
        ...inst,
        semester: Number(inst.semester_number ?? inst.semester ?? semNum) || 1,
        semester_number:
          Number(inst.semester_number ?? inst.semester ?? semNum) || 1,
        amount_paid: Number(inst.amount ?? inst.amount_paid ?? 0),
        transaction_id: inst.transaction_ref || inst.transaction_id || '',
      });
    });
  });

  const rawPlan =
    totalFeeSum > 0
      ? {
          academic_year: academicYear || undefined,
          total_fee: totalFeeSum,
          sem1_fee: semAmounts[1] || 0,
          sem2_fee: semAmounts[2] || 0,
          sem3_fee: semAmounts[3] || 0,
          sem4_fee: semAmounts[4] || 0,
          installments_per_semester: totalInstallmentsPerSem,
        }
      : academicYear
        ? { academic_year: academicYear }
        : null;

  return {
    feePlan: normalizeFeePlan(rawPlan, courseName, schedule),
    installments: mergedInstallments,
    semesterFeeMap,
  };
}

export default function FeePaymentsScreen({
  userRole: propUserRole = '',
  currentUser = null,
  ownStudentRecord = null,
  students = null,
  authorizedApiFetch = null,
}) {
  const runApiFetch = useCallback(
    (url, options = {}) => {
      if (typeof authorizedApiFetch === 'function') {
        return authorizedApiFetch(url, options);
      }
      return apiFetch(url, options);
    },
    [authorizedApiFetch]
  );

  const normalizedRole = useMemo(() => {
    const raw =
      propUserRole ||
      currentUser?.role ||
      (currentUser?.is_anonymous ? 'anonymous' : '');
    return String(raw).trim().toLowerCase();
  }, [propUserRole, currentUser]);

  const isStaffRole = normalizedRole === 'admin' || normalizedRole === 'faculty';
  const isSelfOnlyRole =
    normalizedRole === 'student' || normalizedRole === 'anonymous';

  const [schedules, setSchedules] = useState([]);
  const [directoryStudents, setDirectoryStudents] = useState([]);
  const [selfRecordFallback, setSelfRecordFallback] = useState(null);
  const [statusNotice, setStatusNotice] = useState('');

  const hasParentStudents = Array.isArray(students) && students.length > 0;

  useEffect(() => {
    let isMounted = true;
    if (!currentUser) {
      setSchedules([]);
      return undefined;
    }

    runApiFetch('/api/fees/schedules')
      .then((data) => {
        if (!isMounted) return;
        const list = filterNonBtcSchedules(data?.schedules);
        setSchedules(list);
      })
      .catch(() => {
        if (isMounted) setSchedules([]);
      });

    return () => {
      isMounted = false;
    };
  }, [currentUser, runApiFetch]);

  useEffect(() => {
    let isMounted = true;

    if (!currentUser) {
      setDirectoryStudents([]);
      setSelfRecordFallback(null);
      return undefined;
    }

    if (isStaffRole) {
      if (hasParentStudents) {
        setDirectoryStudents(students);
        setStatusNotice('');
        return undefined;
      }

      runApiFetch('/api/students')
        .then((data) => {
          if (!isMounted) return;
          const list = Array.isArray(data)
            ? data
            : Array.isArray(data?.students)
              ? data.students
              : [];
          setDirectoryStudents(list);
          setStatusNotice('');
        })
        .catch((err) => {
          if (!isMounted) return;
          setDirectoryStudents([]);
          setStatusNotice(
            err?.message || 'Unable to load student directory for fee management.'
          );
        });

      return () => {
        isMounted = false;
      };
    }

    setDirectoryStudents([]);
    if (!ownStudentRecord) {
      runApiFetch('/api/students/me')
        .then((data) => {
          if (!isMounted) return;
          const record =
            data?.student ||
            (Array.isArray(data?.students) && data.students.length > 0
              ? data.students[0]
              : null);
          setSelfRecordFallback(record || null);
        })
        .catch(() => {
          if (isMounted) setSelfRecordFallback(null);
        });
    }

    return () => {
      isMounted = false;
    };
  }, [
    currentUser,
    isStaffRole,
    hasParentStudents,
    students,
    ownStudentRecord,
    runApiFetch,
  ]);

  const effectiveOwnStudent = useMemo(
    () => ownStudentRecord || selfRecordFallback || null,
    [ownStudentRecord, selfRecordFallback]
  );

  const accessibleStudents = useMemo(() => {
    if (isStaffRole) {
      return hasParentStudents ? students : directoryStudents;
    }
    return effectiveOwnStudent ? [effectiveOwnStudent] : [];
  }, [
    isStaffRole,
    hasParentStudents,
    students,
    directoryStudents,
    effectiveOwnStudent,
  ]);

  const availableCourses = useMemo(() => {
    const seen = new Map();
    accessibleStudents.forEach((stu) => {
      const rawCourse = String(stu?.course || '').trim();
      if (!rawCourse) return;
      const key = normalizeCourseKey(rawCourse);
      if (!seen.has(key)) {
        seen.set(key, rawCourse);
      }
    });
    return Array.from(seen.values());
  }, [accessibleStudents]);

  const scheduleCourses = useMemo(
    () => buildCoursesFromSchedules(schedules),
    [schedules]
  );

  const [selectedCourse, setSelectedCourse] = useState('');
  const [selectedStudentId, setSelectedStudentId] = useState('');
  const [selectedSemester, setSelectedSemester] = useState('all');

  useEffect(() => {
    if (isSelfOnlyRole) {
      setSelectedCourse(effectiveOwnStudent?.course || '');
      setSelectedStudentId(
        effectiveOwnStudent?.id ? String(effectiveOwnStudent.id) : ''
      );
      return;
    }

    if (availableCourses.length === 0) {
      setSelectedCourse('');
      setSelectedStudentId('');
      return;
    }

    const courseStillExists = availableCourses.some(
      (c) => normalizeCourseKey(c) === normalizeCourseKey(selectedCourse)
    );
    if (!courseStillExists) {
      setSelectedCourse(availableCourses[0]);
    }
  }, [isSelfOnlyRole, effectiveOwnStudent, availableCourses, selectedCourse]);

  const filteredStudents = useMemo(() => {
    if (!selectedCourse) return accessibleStudents;
    return accessibleStudents.filter(
      (s) => normalizeCourseKey(s.course) === normalizeCourseKey(selectedCourse)
    );
  }, [accessibleStudents, selectedCourse]);

  useEffect(() => {
    if (isSelfOnlyRole) return;
    if (filteredStudents.length === 0) {
      setSelectedStudentId('');
      return;
    }
    const stillValid = filteredStudents.some(
      (s) => String(s.id) === String(selectedStudentId)
    );
    if (!stillValid) {
      setSelectedStudentId(String(filteredStudents[0].id));
    }
  }, [isSelfOnlyRole, filteredStudents, selectedStudentId]);

  const activeStudent = useMemo(() => {
    if (isSelfOnlyRole) return effectiveOwnStudent;
    return (
      filteredStudents.find(
        (s) => String(s.id) === String(selectedStudentId)
      ) || null
    );
  }, [isSelfOnlyRole, effectiveOwnStudent, filteredStudents, selectedStudentId]);

  const activeCourseValue = activeStudent?.course || selectedCourse || '';
  const activeSchedule = useMemo(
    () => matchCourseSchedule(schedules, activeCourseValue),
    [schedules, activeCourseValue]
  );
  const isFreeSelected = isFreeCourse(activeCourseValue, activeSchedule);
  const displayCourseLabel = formatCourseLabel(activeCourseValue, activeSchedule);
  const canManageCoursePayments = isStaffRole && !isFreeSelected;

  const activeStudentName = useMemo(
    () => formatStudentDisplayName(activeStudent),
    [activeStudent]
  );

  const activeStudentRoll = useMemo(
    () => getStudentRollNumber(activeStudent),
    [activeStudent]
  );

  const activeBatchLabel = useMemo(
    () =>
      isBtcCourse(activeCourseValue)
        ? getDisplayBatch(activeCourseValue, activeStudent?.batch, '')
        : '',
    [activeCourseValue, activeStudent]
  );

  const [feePlan, setFeePlan] = useState(() =>
    normalizeFeePlan(null, activeCourseValue, activeSchedule)
  );
  const [installments, setInstallments] = useState([]);
  const [semesterFeeMap, setSemesterFeeMap] = useState({});
  const [loadingFees, setLoadingFees] = useState(false);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerPreset, setDrawerPreset] = useState({
    semester: 1,
    suggestedAmount: 0,
  });

  const feeFetchSeqRef = useRef(0);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (isFreeSelected && drawerOpen) {
      setDrawerOpen(false);
    }
  }, [isFreeSelected, drawerOpen]);

  const loadStudentFeeData = useCallback(async () => {
    const fetchSeq = ++feeFetchSeqRef.current;
    const targetId = activeStudent?.id;

    if (!targetId) {
      if (!isMountedRef.current || fetchSeq !== feeFetchSeqRef.current) return;
      setFeePlan(normalizeFeePlan(null, activeCourseValue, activeSchedule));
      setInstallments([]);
      setSemesterFeeMap({});
      setLoadingFees(false);
      return;
    }

    setLoadingFees(true);
    try {
      const data = await runApiFetch(
        `/api/fees?studentId=${encodeURIComponent(targetId)}`
      );
      if (!isMountedRef.current || fetchSeq !== feeFetchSeqRef.current) return;
      const records = Array.isArray(data?.records) ? data.records : [];
      const incomingSchedule = data?.schedule || null;
      const validIncomingSchedule =
        incomingSchedule &&
        !isFreeCourse(
          incomingSchedule.course_code ||
            incomingSchedule.course_name ||
            incomingSchedule.track_key,
          incomingSchedule
        )
          ? incomingSchedule
          : null;
      const resolvedSchedule = validIncomingSchedule || activeSchedule || null;

      if (validIncomingSchedule) {
        setSchedules((prev) => {
          const schedId =
            validIncomingSchedule.schedule_id ?? validIncomingSchedule.id;
          const key = normalizeCourseKey(
            validIncomingSchedule.course_code ||
              validIncomingSchedule.course_name ||
              validIncomingSchedule.track_key
          );
          const exists = prev.some(
            (row) =>
              (schedId != null &&
                String(row?.schedule_id ?? row?.id) === String(schedId)) ||
              (key &&
                normalizeCourseKey(
                  row?.course_code || row?.course_name || row?.track_key
                ) === key)
          );
          return exists ? prev : [...prev, validIncomingSchedule];
        });
      }

      const built = buildFeeStateFromSemesterRecords(
        records,
        activeCourseValue,
        resolvedSchedule
      );

      setFeePlan(built.feePlan);
      setInstallments(built.installments);
      setSemesterFeeMap(built.semesterFeeMap);
    } catch {
      if (!isMountedRef.current || fetchSeq !== feeFetchSeqRef.current) return;
      setFeePlan(normalizeFeePlan(null, activeCourseValue, activeSchedule));
      setInstallments([]);
      setSemesterFeeMap({});
    } finally {
      if (isMountedRef.current && fetchSeq === feeFetchSeqRef.current) {
        setLoadingFees(false);
      }
    }
  }, [activeStudent, activeCourseValue, activeSchedule, runApiFetch]);

  useEffect(() => {
    loadStudentFeeData();
  }, [loadStudentFeeData]);

  useEffect(() => {
    if (!drawerOpen) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setDrawerOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [drawerOpen]);

  const semesterTabs = useMemo(
    () => getSemestersForSchedule(activeSchedule, Object.values(semesterFeeMap)),
    [activeSchedule, semesterFeeMap]
  );

  const semesterSplitRecords = useMemo(
    () =>
      normalizeSemesterSplitRecords(
        feePlan,
        activeCourseValue,
        installments,
        activeSchedule
      ),
    [feePlan, activeCourseValue, installments, activeSchedule]
  );

  const handleOpenPayDrawer = (preset = {}) => {
    if (isFreeSelected) return;
    setDrawerPreset({
      semester: preset.semester || 1,
      suggestedAmount: preset.suggestedAmount || 0,
    });
    setDrawerOpen(true);
  };

  const safeInstallments = Array.isArray(installments) ? installments : [];
  const hasAnyStudents = accessibleStudents.length > 0;
  const courseOptions =
    availableCourses.length > 0
      ? availableCourses
      : scheduleCourses.length > 0
        ? scheduleCourses
        : FALLBACK_COURSES;

  return (
    <div className="fp-screen-container">
      {statusNotice && (
        <div className="fp-auth-error-banner" role="alert">
          {statusNotice}
        </div>
      )}

      {!hasAnyStudents ? (
        <div className="fp-unified-group-card">
          <div className="fp-guest-info-banner" role="status">
            {isSelfOnlyRole
              ? 'No student profile is linked to your account yet. Save your application in 1. Student Details Creation to view fee details.'
              : 'No student records are available for fee management yet.'}
          </div>
        </div>
      ) : (
        <div className="fp-unified-group-card">
          <div className="fp-simple-header-band">
            <div className="fp-simple-title-group">
              <h2 className="fp-simple-main-title">
                {activeStudentName || 'Fee Payments'}
              </h2>
              {activeStudentRoll && (
                <span className="fp-simple-roll-badge">
                  Roll No: {activeStudentRoll}
                </span>
              )}
            </div>

            <div className="fp-simple-controls">
              {isStaffRole && filteredStudents.length > 1 && (
                <div className="fp-simple-control-item">
                  <span className="fp-simple-control-label">Student</span>
                  <select
                    id="fp-student-select"
                    className="fp-simple-select"
                    value={selectedStudentId}
                    onChange={(e) => setSelectedStudentId(e.target.value)}
                  >
                    {filteredStudents.map((stu) => {
                      const nameOnly =
                        formatStudentDisplayName(stu) || `Student #${stu.id}`;
                      const rollNo = getStudentRollNumber(stu);
                      return (
                        <option key={stu.id} value={stu.id}>
                          {rollNo ? `${nameOnly} (${rollNo})` : nameOnly}
                        </option>
                      );
                    })}
                  </select>
                </div>
              )}

              <div className="fp-course-stack">
                {isStaffRole && courseOptions.length > 1 && (
                  <div className="fp-simple-control-item">
                    <span className="fp-simple-control-label">Course</span>
                    <select
                      id="fp-course-select"
                      className="fp-simple-select"
                      value={selectedCourse}
                      onChange={(e) => {
                        setSelectedCourse(e.target.value);
                        setSelectedSemester('all');
                      }}
                    >
                      {courseOptions.map((course) => {
                        const rowSched = matchCourseSchedule(schedules, course);
                        return (
                          <option key={course} value={course}>
                            {formatCourseLabel(course, rowSched)}
                          </option>
                        );
                      })}
                    </select>
                  </div>
                )}

                <div className="fp-simple-control-item fp-batch-subrow">
                  <span className="fp-simple-control-label">Batch</span>
                  <div
                    className={`fp-simple-readonly-box ${
                      activeBatchLabel ? '' : 'is-placeholder'
                    }`}
                    aria-hidden={!activeBatchLabel}
                  >
                    {activeBatchLabel || 'N/A'}
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="fp-group-semester-band">
            <div className="fp-semester-tabs" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={selectedSemester === 'all'}
                className={`fp-sem-tab ${
                  selectedSemester === 'all' ? 'is-active' : ''
                }`}
                onClick={() => setSelectedSemester('all')}
              >
                All {semesterTabs.length} Semesters
              </button>

              {semesterTabs.map((semNum) => {
                const semKey = String(semNum);
                return (
                  <button
                    key={semKey}
                    type="button"
                    role="tab"
                    aria-selected={selectedSemester === semKey}
                    className={`fp-sem-tab ${
                      selectedSemester === semKey ? 'is-active' : ''
                    }`}
                    onClick={() => setSelectedSemester(semKey)}
                  >
                    Semester {semNum}
                  </button>
                );
              })}
            </div>

            <span className="fp-active-scope-pill">
              {selectedSemester === 'all'
                ? `All ${semesterTabs.length} Semesters`
                : `Semester ${selectedSemester}`}
            </span>
          </div>

          <div className="fp-group-section-band">
            <FeePaymentDetailsCard
              selectedStudent={activeStudent}
              selectedCourse={displayCourseLabel || activeCourseValue}
              selectedSemester={selectedSemester}
              onSelectSemester={setSelectedSemester}
              schedule={activeSchedule}
              feePlan={feePlan}
              installments={safeInstallments}
              onOpenPayDrawer={handleOpenPayDrawer}
              canRecordPayments={canManageCoursePayments}
              hideBatchBadge={Boolean(activeBatchLabel)}
            />
          </div>

          <div className="fp-group-section-band is-last">
            <FeePaymentHistorySection
              selectedStudent={activeStudent}
              student={activeStudent}
              selectedCourse={displayCourseLabel || activeCourseValue}
              course={displayCourseLabel || activeCourseValue}
              selectedSemester={selectedSemester}
              schedule={activeSchedule}
              feePlan={feePlan}
              semesterSplitRecords={semesterSplitRecords}
              semesterSplits={semesterSplitRecords}
              installments={safeInstallments}
              payments={safeInstallments}
              entries={safeInstallments}
              records={safeInstallments}
              loading={loadingFees}
              canEdit={canManageCoursePayments}
              onRefresh={loadStudentFeeData}
              onOpenPayDrawer={handleOpenPayDrawer}
            />
          </div>
        </div>
      )}

      {canManageCoursePayments && activeStudent && drawerOpen && (
        <div
          className="fp-drawer-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Record Installment Payment"
          onClick={() => setDrawerOpen(false)}
        >
          <div
            className="fp-drawer-modal-shell"
            onClick={(e) => e.stopPropagation()}
          >
            <FeeInstallmentDrawer
              isAdmin={canManageCoursePayments}
              currentUser={currentUser}
              student={activeStudent}
              course={displayCourseLabel || activeCourseValue}
              schedule={activeSchedule}
              defaultSemester={drawerPreset.semester}
              suggestedAmount={drawerPreset.suggestedAmount}
              feePlan={feePlan}
              semesterFeeMap={semesterFeeMap}
              authorizedApiFetch={runApiFetch}
              onSaved={async () => {
                await loadStudentFeeData();
                if (isMountedRef.current) {
                  setDrawerOpen(false);
                }
              }}
              onClose={() => setDrawerOpen(false)}
            />
          </div>
        </div>
      )}
    </div>
  );
}