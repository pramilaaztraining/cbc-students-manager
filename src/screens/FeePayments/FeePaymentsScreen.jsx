/**
 * ============================================================================
 * @file src/screens/FeePayments/FeePaymentsScreen.jsx
 * @description Clean, unified Fee Payments screen for Tab 6 ("6. Fee Payments")
 *              with zero inline CSS. Uses a zero-shift header layout:
 *              - Left: Student Name with Roll Number stacked underneath
 *              - Right: Course selector with reserved BTC/non-BTC Batch slot
 *              - Hides Pay & Record Installment actions for BTC (non-BTC only)
 *              - Prevents admin fallbacks and empty-course options
 * ============================================================================
 */

import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
  COURSES,
  DEFAULT_INSTALLMENTS_PER_SEMESTER,
  SEMESTERS,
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

const COURSE_DISPLAY_LABELS = {
  btc: 'BTC',
  dth: 'D.Th',
  bth: 'B.Th',
  mth: 'M.Th',
  mdiv: 'M.Div / M.Min',
  mmin: 'M.Div / M.Min',
  mdivmmin: 'M.Div / M.Min',
};

function formatCourseLabel(course) {
  const trimmed = String(course || '').trim();
  if (!trimmed) return '';
  const key = normalizeCourseKey(trimmed);
  return COURSE_DISPLAY_LABELS[key] || trimmed.toUpperCase();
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

function buildFeeStateFromSemesterRecords(records, courseName) {
  const safeRecords = Array.isArray(records) ? records : [];
  if (safeRecords.length === 0) {
    return {
      feePlan: normalizeFeePlan(null, courseName),
      installments: [],
      semesterFeeMap: {},
    };
  }

  const semesterFeeMap = {};
  const semAmounts = { 1: 0, 2: 0, 3: 0, 4: 0 };
  let totalFeeSum = 0;
  let totalInstallmentsPerSem = DEFAULT_INSTALLMENTS_PER_SEMESTER;
  let academicYear = '2026-27';
  const mergedInstallments = [];

  safeRecords.forEach((rec) => {
    const semNum = Number(rec.semester_number);
    const semFee = Number(rec.total_fee) || 0;
    if (semNum >= 1 && semNum <= 4) {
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
          academic_year: academicYear,
          total_fee: totalFeeSum,
          sem1_fee: semAmounts[1],
          sem2_fee: semAmounts[2],
          sem3_fee: semAmounts[3],
          sem4_fee: semAmounts[4],
          installments_per_semester: totalInstallmentsPerSem,
        }
      : null;

  return {
    feePlan: normalizeFeePlan(rawPlan, courseName),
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

  const [directoryStudents, setDirectoryStudents] = useState([]);
  const [selfRecordFallback, setSelfRecordFallback] = useState(null);
  const [statusNotice, setStatusNotice] = useState('');

  const hasParentStudents = Array.isArray(students) && students.length > 0;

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
  const isBtcSelected = isBtcCourse(activeCourseValue);
  const displayCourseLabel = formatCourseLabel(activeCourseValue);
  const canManageCoursePayments = isStaffRole && !isBtcSelected;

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
      isBtcSelected
        ? getDisplayBatch(activeCourseValue, activeStudent?.batch, '')
        : '',
    [isBtcSelected, activeCourseValue, activeStudent]
  );

  const [feePlan, setFeePlan] = useState(() =>
    normalizeFeePlan(null, activeCourseValue)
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
    if (isBtcSelected && drawerOpen) {
      setDrawerOpen(false);
    }
  }, [isBtcSelected, drawerOpen]);

  const loadStudentFeeData = useCallback(async () => {
    const fetchSeq = ++feeFetchSeqRef.current;
    const targetId = activeStudent?.id;

    if (!targetId) {
      if (!isMountedRef.current || fetchSeq !== feeFetchSeqRef.current) return;
      setFeePlan(normalizeFeePlan(null, activeCourseValue));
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
      const built = buildFeeStateFromSemesterRecords(records, activeCourseValue);

      setFeePlan(built.feePlan);
      setInstallments(built.installments);
      setSemesterFeeMap(built.semesterFeeMap);
    } catch {
      if (!isMountedRef.current || fetchSeq !== feeFetchSeqRef.current) return;
      setFeePlan(normalizeFeePlan(null, activeCourseValue));
      setInstallments([]);
      setSemesterFeeMap({});
    } finally {
      if (isMountedRef.current && fetchSeq === feeFetchSeqRef.current) {
        setLoadingFees(false);
      }
    }
  }, [activeStudent, activeCourseValue, runApiFetch]);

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

  const semesterSplitRecords = useMemo(
    () =>
      normalizeSemesterSplitRecords(
        feePlan,
        activeCourseValue,
        installments
      ),
    [feePlan, activeCourseValue, installments]
  );

  const handleOpenPayDrawer = (preset = {}) => {
    if (isBtcSelected) return;
    setDrawerPreset({
      semester: preset.semester || 1,
      suggestedAmount: preset.suggestedAmount || 0,
    });
    setDrawerOpen(true);
  };

  const safeInstallments = Array.isArray(installments) ? installments : [];
  const hasAnyStudents = accessibleStudents.length > 0;
  const courseOptions = availableCourses.length > 0 ? availableCourses : COURSES;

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
                {isStaffRole && availableCourses.length > 1 && (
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
                      {courseOptions.map((course) => (
                        <option key={course} value={course}>
                          {formatCourseLabel(course)}
                        </option>
                      ))}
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
                All 4 Semesters
              </button>

              {SEMESTERS.map((semNum) => {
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
                ? 'All 4 Semesters'
                : `Semester ${selectedSemester}`}
            </span>
          </div>

          <div className="fp-group-section-band">
            <FeePaymentDetailsCard
              selectedStudent={activeStudent}
              selectedCourse={displayCourseLabel || activeCourseValue}
              selectedSemester={selectedSemester}
              onSelectSemester={setSelectedSemester}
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