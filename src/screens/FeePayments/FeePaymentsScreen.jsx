/**
 * ============================================================================
 * @file FeePaymentsScreen.jsx
 * @description Clean, unified Fee Payments screen for Tab 6 ("6. Fee Payments").
 *              Features a simple, uncluttered header bar with Course selector,
 *              Student Name & Roll Number (without DB IDs or heavy banners),
 *              segmented semester tabs, Payment Details, and Payment History.
 * ============================================================================
 */

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  COURSES,
  SEMESTERS,
  normalizeFeePlan,
  normalizeSemesterSplitRecords,
} from './feeStructure';
import FeePaymentDetailsCard from './FeePaymentDetailsCard';
import FeePaymentHistorySection from './FeePaymentHistorySection';
import FeeInstallmentDrawer from './FeeInstallmentDrawer';
import './FeePaymentsScreen.css';

// Base API URL (falls back to relative path in production / Vercel)
const API_BASE = process.env.REACT_APP_API_URL || '';

/**
 * Formats a student's full display name (e.g., "Sis. Pramila Devacharana")
 * without including internal numeric database IDs or generic placeholders.
 */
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

  // Ignore generic placeholder names so we fall back cleanly
  if (
    !combined ||
    combined.toLowerCase() === 'cbc college' ||
    combined.toLowerCase() === 'student' ||
    combined.toLowerCase() === 'student profile'
  ) {
    return '';
  }
  return combined;
}

/**
 * Extracts the student's Roll Number across common backend field aliases.
 */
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

/**
 * Reads persisted user/student session info from localStorage if currentUser prop
 * was not passed down by the parent shell.
 */
function readStoredUserFallback() {
  const keys = ['cbc_user', 'user', 'currentUser', 'loggedInUser', 'authUser'];
  for (const key of keys) {
    try {
      const raw = window.localStorage.getItem(key);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') return parsed;
      }
    } catch {
      // Ignore malformed storage entries
    }
  }
  return null;
}

export default function FeePaymentsScreen({
  currentUser = null,
  students = [],
}) {
  const effectiveUser = useMemo(
    () => currentUser || readStoredUserFallback(),
    [currentUser]
  );

  // Determine whether the logged-in user is a student or an admin/staff member
  const userRole = String(effectiveUser?.role || '').toLowerCase();
  const isStudentUser = userRole === 'student';

  // Local fallback list when parent does not pass `students` prop
  const [fetchedStudents, setFetchedStudents] = useState([]);

  useEffect(() => {
    if (Array.isArray(students) && students.length > 0) return undefined;
    let isMounted = true;
    fetch(`${API_BASE}/api/students`)
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => {
        if (!isMounted) return;
        const list = Array.isArray(data)
          ? data
          : Array.isArray(data?.students)
            ? data.students
            : [];
        setFetchedStudents(list);
      })
      .catch(() => {
        if (isMounted) setFetchedStudents([]);
      });
    return () => {
      isMounted = false;
    };
  }, [students]);

  // Unified student records list
  const allStudents = useMemo(
    () =>
      Array.isArray(students) && students.length > 0
        ? students
        : fetchedStudents,
    [students, fetchedStudents]
  );

  // Resolve the student record tied to a logged-in student account
  const ownStudentRecord = useMemo(() => {
    if (!isStudentUser) return null;
    const matched = allStudents.find(
      (s) =>
        (effectiveUser?.student_id &&
          Number(s.id) === Number(effectiveUser.student_id)) ||
        (effectiveUser?.id && Number(s.id) === Number(effectiveUser.id)) ||
        (effectiveUser?.email &&
          String(s.email || '').toLowerCase() ===
          String(effectiveUser.email).toLowerCase()) ||
        (effectiveUser?.roll_number &&
          getStudentRollNumber(s) === String(effectiveUser.roll_number).trim())
    );
    if (matched) return matched;
    if (
      effectiveUser?.first_name ||
      effectiveUser?.full_name ||
      effectiveUser?.name
    ) {
      return effectiveUser;
    }
    return allStudents[0] || null;
  }, [isStudentUser, allStudents, effectiveUser]);

  // Active filter states: Course, Student ID, and Semester ('all' or '1'..'4')
  const [selectedCourse, setSelectedCourse] = useState(
    () => ownStudentRecord?.course || effectiveUser?.course || 'B.Th'
  );
  const [selectedStudentId, setSelectedStudentId] = useState(() =>
    ownStudentRecord?.id ? String(ownStudentRecord.id) : ''
  );
  const [selectedSemester, setSelectedSemester] = useState('all');

  // Persisted fee plan & installment payment rows for the active student
  const [feePlan, setFeePlan] = useState(() =>
    normalizeFeePlan(null, ownStudentRecord?.course || 'B.Th')
  );
  const [installments, setInstallments] = useState([]);
  const [loadingFees, setLoadingFees] = useState(false);

  // Admin installment payment drawer state
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerPreset, setDrawerPreset] = useState({
    semester: 1,
    suggestedAmount: 0,
  });

  // Sync course and student selection when student profile loads
  useEffect(() => {
    if (ownStudentRecord) {
      if (ownStudentRecord.course) {
        setSelectedCourse(ownStudentRecord.course);
      }
      if (ownStudentRecord.id) {
        setSelectedStudentId(String(ownStudentRecord.id));
      }
    }
  }, [ownStudentRecord]);

  // Filter available students by the selected course
  const filteredStudents = useMemo(() => {
    if (!selectedCourse || selectedCourse === 'ALL') return allStudents;
    return allStudents.filter(
      (s) =>
        String(s.course || '').trim().toLowerCase() ===
        String(selectedCourse).trim().toLowerCase()
    );
  }, [allStudents, selectedCourse]);

  // Auto-select the first student in the chosen course if none selected
  useEffect(() => {
    if (isStudentUser) return;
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
  }, [isStudentUser, filteredStudents, selectedStudentId]);

  // Active student object
  const activeStudent = useMemo(() => {
    if (ownStudentRecord) return ownStudentRecord;
    return (
      filteredStudents.find(
        (s) => String(s.id) === String(selectedStudentId)
      ) || null
    );
  }, [ownStudentRecord, filteredStudents, selectedStudentId]);

  // Formatted Name and Roll Number for the active student
  const activeStudentName = useMemo(
    () =>
      formatStudentDisplayName(activeStudent) ||
      formatStudentDisplayName(effectiveUser),
    [activeStudent, effectiveUser]
  );
  const activeStudentRoll = useMemo(
    () =>
      getStudentRollNumber(activeStudent) ||
      getStudentRollNumber(effectiveUser),
    [activeStudent, effectiveUser]
  );

  // Fetch fee plan and recorded installments for the active student
  const loadStudentFeeData = useCallback(async () => {
    const targetId = activeStudent?.id || effectiveUser?.student_id;
    if (!targetId) {
      setFeePlan(normalizeFeePlan(null, selectedCourse));
      setInstallments([]);
      return;
    }

    setLoadingFees(true);
    try {
      const res = await fetch(`${API_BASE}/api/fees/student/${targetId}`);
      if (res.ok) {
        const data = await res.json();
        setFeePlan(
          normalizeFeePlan(
            data?.feePlan || data?.plan || null,
            activeStudent?.course || selectedCourse
          )
        );
        setInstallments(
          Array.isArray(data?.installments) ? data.installments : []
        );
      } else {
        setFeePlan(
          normalizeFeePlan(null, activeStudent?.course || selectedCourse)
        );
        setInstallments([]);
      }
    } catch {
      setFeePlan(
        normalizeFeePlan(null, activeStudent?.course || selectedCourse)
      );
      setInstallments([]);
    } finally {
      setLoadingFees(false);
    }
  }, [activeStudent, effectiveUser, selectedCourse]);

  useEffect(() => {
    loadStudentFeeData();
  }, [loadStudentFeeData]);

  // Normalized 4-semester split records passed to history/export sections
  const semesterSplitRecords = useMemo(
    () =>
      normalizeSemesterSplitRecords(
        feePlan,
        activeStudent?.course || selectedCourse,
        installments
      ),
    [feePlan, activeStudent, selectedCourse, installments]
  );

  // Open the admin installment recording drawer
  const handleOpenPayDrawer = (preset = {}) => {
    setDrawerPreset({
      semester: preset.semester || 1,
      suggestedAmount: preset.suggestedAmount || 0,
    });
    setDrawerOpen(true);
  };

  const safeInstallments = Array.isArray(installments) ? installments : [];

  return (
    <div className="fp-screen-container">
      {/* ====================================================================
          UNIFIED SINGLE-GROUP FEE MANAGEMENT CONTAINER
          ==================================================================== */}
      <div className="fp-unified-group-card">
        {/* Band 1: Clean, Simple Header Bar */}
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

          {/* Right Controls: Student Switcher (if multiple) + Course Selector */}
          <div className="fp-simple-controls">
            {!isStudentUser && filteredStudents.length > 0 && (
              <div className="fp-simple-control-item">
                <label
                  className="fp-simple-control-label"
                  htmlFor="fp-student-select"
                >
                  Student
                </label>
                <select
                  id="fp-student-select"
                  className="fp-simple-select"
                  value={selectedStudentId}
                  onChange={(e) => setSelectedStudentId(e.target.value)}
                >
                  {filteredStudents.map((stu) => {
                    const nameOnly = formatStudentDisplayName(stu);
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

            <div className="fp-simple-control-item">
              <label
                className="fp-simple-control-label"
                htmlFor="fp-course-select"
              >
                Course
              </label>
              <select
                id="fp-course-select"
                className="fp-simple-select"
                value={selectedCourse}
                disabled={isStudentUser}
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
            </div>
          </div>
        </div>

        {/* Band 2: Segmented Semester Navigation Bar */}
        <div className="fp-group-semester-band">
          <div className="fp-semester-tabs" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={selectedSemester === 'all'}
              className={`fp-sem-tab ${selectedSemester === 'all' ? 'is-active' : ''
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
                  className={`fp-sem-tab ${selectedSemester === semKey ? 'is-active' : ''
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

        {/* Band 3: Main Payment Details & Semester Breakdown */}
        <div className="fp-group-section-band">
          <FeePaymentDetailsCard
            selectedStudent={activeStudent}
            selectedCourse={selectedCourse}
            selectedSemester={selectedSemester}
            onSelectSemester={setSelectedSemester}
            feePlan={feePlan}
            installments={safeInstallments}
            onOpenPayDrawer={handleOpenPayDrawer}
            canRecordPayments={!isStudentUser}
          />
        </div>

        {/* Band 4: Payment History & Installment Schedule */}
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
            canEdit={!isStudentUser}
            onRefresh={loadStudentFeeData}
            onOpenPayDrawer={handleOpenPayDrawer}
          />
        </div>
      </div>

      {/* Admin Installment Recording Drawer */}
      {!isStudentUser && drawerOpen && (
        <FeeInstallmentDrawer
          open={drawerOpen}
          onClose={() => setDrawerOpen(false)}
          student={activeStudent}
          course={activeStudent?.course || selectedCourse}
          defaultSemester={drawerPreset.semester}
          suggestedAmount={drawerPreset.suggestedAmount}
          feePlan={feePlan}
          onSaved={loadStudentFeeData}
        />
      )}
    </div>
  );
}