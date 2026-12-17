/**
 * ============================================================================
 * @file src/screens/FeePayments/FeePaymentsScreen.jsx
 * @description Clean, unified Fee Payments screen for Tab 6 ("6. Fee Payments")
 *              with zero inline CSS.
 * ============================================================================
 */

import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
  COURSES,
  DEFAULT_INSTALLMENTS_PER_SEMESTER,
  SEMESTERS,
  normalizeFeePlan,
  normalizeSemesterSplitRecords,
} from './feeStructure';
import FeePaymentDetailsCard from './FeePaymentDetailsCard';
import FeePaymentHistorySection from './FeePaymentHistorySection';
import FeeInstallmentDrawer from './FeeInstallmentDrawer';
import { getDisplayBatch, isBtcCourse } from '../../utils/courseBatchUtils';
import { apiFetch } from '../../utils/api';
import './FeePaymentsScreen.css';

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

    const rowInstallments = Array.isArray(rec.installments) ? rec.installments : [];
    rowInstallments.forEach((inst) => {
      mergedInstallments.push({
        ...inst,
        semester: Number(inst.semester_number ?? inst.semester ?? semNum) || 1,
        semester_number: Number(inst.semester_number ?? inst.semester ?? semNum) || 1,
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

  const [selectedCourse, setSelectedCourse] = useState(
    () => effectiveOwnStudent?.course || currentUser?.course || 'B.Th'
  );
  const [selectedStudentId, setSelectedStudentId] = useState(() =>
    effectiveOwnStudent?.id ? String(effectiveOwnStudent.id) : ''
  );
  const [selectedSemester, setSelectedSemester] = useState('all');

  const [feePlan, setFeePlan] = useState(() =>
    normalizeFeePlan(null, effectiveOwnStudent?.course || 'B.Th')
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
    if (effectiveOwnStudent) {
      if (effectiveOwnStudent.course) {
        setSelectedCourse(effectiveOwnStudent.course);
      }
      if (effectiveOwnStudent.id) {
        setSelectedStudentId(String(effectiveOwnStudent.id));
      }
    }
  }, [effectiveOwnStudent]);

  const filteredStudents = useMemo(() => {
    if (!selectedCourse || selectedCourse === 'ALL') return accessibleStudents;
    return accessibleStudents.filter(
      (s) =>
        String(s.course || '').trim().toLowerCase() ===
        String(selectedCourse).trim().toLowerCase()
    );
  }, [accessibleStudents, selectedCourse]);

  useEffect(() => {
    if (isSelfOnlyRole) return;
    if (filteredStudents.length === 0) {
      const fallbackStudentWithCourse = accessibleStudents.find(
        (s) =>
          s?.course &&
          String(s.course).trim().toLowerCase() !==
            String(selectedCourse || '').trim().toLowerCase()
      );
      if (fallbackStudentWithCourse) {
        setSelectedCourse(fallbackStudentWithCourse.course);
        return;
      }
      setSelectedStudentId('');
      return;
    }
    const stillValid = filteredStudents.some(
      (s) => String(s.id) === String(selectedStudentId)
    );
    if (!stillValid) {
      setSelectedStudentId(String(filteredStudents[0].id));
    }
  }, [
    isSelfOnlyRole,
    filteredStudents,
    accessibleStudents,
    selectedCourse,
    selectedStudentId,
  ]);

  const activeStudent = useMemo(() => {
    if (isSelfOnlyRole) return effectiveOwnStudent;
    return (
      filteredStudents.find(
        (s) => String(s.id) === String(selectedStudentId)
      ) || null
    );
  }, [isSelfOnlyRole, effectiveOwnStudent, filteredStudents, selectedStudentId]);

  const activeStudentName = useMemo(
    () =>
      formatStudentDisplayName(activeStudent) ||
      formatStudentDisplayName(currentUser) ||
      (normalizedRole === 'anonymous' ? 'Guest Applicant' : ''),
    [activeStudent, currentUser, normalizedRole]
  );

  const activeStudentRoll = useMemo(
    () =>
      getStudentRollNumber(activeStudent) ||
      getStudentRollNumber(currentUser),
    [activeStudent, currentUser]
  );

  const activeBatchLabel = useMemo(() => {
    const course = activeStudent?.course || selectedCourse;
    return isBtcCourse(course)
      ? getDisplayBatch(course, activeStudent?.batch, '')
      : '';
  }, [activeStudent, selectedCourse]);

  const loadStudentFeeData = useCallback(async () => {
    const fetchSeq = ++feeFetchSeqRef.current;
    const targetId = activeStudent?.id || currentUser?.studentId;
    const activeCourseLabel = activeStudent?.course || selectedCourse;

    if (!targetId) {
      if (!isMountedRef.current || fetchSeq !== feeFetchSeqRef.current) return;
      setFeePlan(normalizeFeePlan(null, activeCourseLabel));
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
      const built = buildFeeStateFromSemesterRecords(records, activeCourseLabel);

      setFeePlan(built.feePlan);
      setInstallments(built.installments);
      setSemesterFeeMap(built.semesterFeeMap);
    } catch {
      if (!isMountedRef.current || fetchSeq !== feeFetchSeqRef.current) return;
      setFeePlan(normalizeFeePlan(null, activeCourseLabel));
      setInstallments([]);
      setSemesterFeeMap({});
    } finally {
      if (isMountedRef.current && fetchSeq === feeFetchSeqRef.current) {
        setLoadingFees(false);
      }
    }
  }, [activeStudent, currentUser, selectedCourse, runApiFetch]);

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
        activeStudent?.course || selectedCourse,
        installments
      ),
    [feePlan, activeStudent, selectedCourse, installments]
  );

  const handleOpenPayDrawer = (preset = {}) => {
    setDrawerPreset({
      semester: preset.semester || 1,
      suggestedAmount: preset.suggestedAmount || 0,
    });
    setDrawerOpen(true);
  };

  const safeInstallments = Array.isArray(installments) ? installments : [];

  const isCourseReadOnly =
    Boolean(effectiveOwnStudent?.course) || COURSES.length <= 1;
  const isStudentReadOnly = filteredStudents.length <= 1;

  return (
    <div className="fp-screen-container">
      {statusNotice && (
        <div className="fp-auth-error-banner" role="alert">
          {statusNotice}
        </div>
      )}

      {isSelfOnlyRole && !effectiveOwnStudent && (
        <div className="fp-guest-info-banner" role="status">
          You are viewing the standard CBC course fee schedule. Save your
          application in <strong>1. Student Details Creation</strong> to link
          your personal installment history.
        </div>
      )}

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
            {activeBatchLabel && (
              <span className="fp-simple-roll-badge">
                Batch: {activeBatchLabel}
              </span>
            )}
          </div>

          <div className="fp-simple-controls">
            {isStaffRole && filteredStudents.length > 0 && (
              <div className="fp-simple-control-item">
                <span className="fp-simple-control-label">Student</span>
                {isStudentReadOnly ? (
                  <div
                    className="fp-simple-readonly-box"
                    title="Assigned Student"
                  >
                    {activeStudentRoll
                      ? `${activeStudentName || 'Student'} (${activeStudentRoll})`
                      : activeStudentName || 'Student'}
                  </div>
                ) : (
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
                )}
              </div>
            )}

            <div className="fp-simple-control-item">
              <span className="fp-simple-control-label">Course</span>
              {isCourseReadOnly ? (
                <div
                  className="fp-simple-readonly-box"
                  title="Course is assigned from student profile"
                >
                  {selectedCourse}
                </div>
              ) : (
                <select
                  id="fp-course-select"
                  className="fp-simple-select"
                  value={selectedCourse}
                  onChange={(e) => {
                    setSelectedCourse(e.target.value);
                    setSelectedSemester('all');
                  }}
                >
                  {COURSES.map((course) => (
                    <option key={course} value={course}>
                      {course}
                    </option>
                  ))}
                </select>
              )}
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
            {activeStudent?.course || selectedCourse} •{' '}
            {selectedSemester === 'all'
              ? 'All 4 Semesters'
              : `Semester ${selectedSemester}`}
          </span>
        </div>

        <div className="fp-group-section-band">
          <FeePaymentDetailsCard
            selectedStudent={activeStudent}
            selectedCourse={selectedCourse}
            selectedSemester={selectedSemester}
            onSelectSemester={setSelectedSemester}
            feePlan={feePlan}
            installments={safeInstallments}
            onOpenPayDrawer={handleOpenPayDrawer}
            canRecordPayments={isStaffRole}
          />
        </div>

        <div className="fp-group-section-band is-last">
          <FeePaymentHistorySection
            selectedStudent={activeStudent}
            student={activeStudent}
            selectedCourse={selectedCourse}
            course={selectedCourse}
            selectedSemester={selectedSemester}
            feePlan={feePlan}
            semesterSplitRecords={semesterSplitRecords}
            semesterSplits={semesterSplitRecords}
            installments={safeInstallments}
            payments={safeInstallments}
            entries={safeInstallments}
            records={safeInstallments}
            loading={loadingFees}
            canEdit={isStaffRole}
            onRefresh={loadStudentFeeData}
            onOpenPayDrawer={handleOpenPayDrawer}
          />
        </div>
      </div>

      {isStaffRole && drawerOpen && (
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
              isAdmin={isStaffRole}
              currentUser={currentUser}
              student={activeStudent}
              course={activeStudent?.course || selectedCourse}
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