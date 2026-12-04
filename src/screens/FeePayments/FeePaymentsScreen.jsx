/**
 * @file src/screens/FeePayments/FeePaymentsScreen.jsx
 * @description Orchestrates the 4-Semester Student Course Fee & Installment Portal
 *              with identical UI and uniform fee structure across D.Th, B.Th,
 *              M.Min / M.Div, and M.Th (BTC and C.Th excluded as free).
 *              Accessible in read-only view mode for guest/anonymous users while
 *              keeping plan creation/updates and installment recording admin-only.
 */

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import StudentSearchSelect from '../../components/CommonScreenComponents/StudentSearchSelect';
import './FeePaymentsScreen.css';
import {
  COURSES,
  MONTHLY_TUITION_FEE,
  SEMESTERS,
  getDefaultTotalFeeForCourse,
  isTuitionFreeCourse,
  normalizeCourseKey,
  normalizeSemesterSplitRecords,
  splitTotalFeeAcrossSemesters,
} from './feeStructure';
import FeeSeedForm from './FeeSeedForm';
import FeePaymentDetailsCard from './FeePaymentDetailsCard';
import FeeInstallmentDrawer from './FeeInstallmentDrawer';
import FeePaymentHistorySection from './FeePaymentHistorySection';
import FeeStatusOverviewTable from './FeeStatusOverviewTable';
import { openFeeOverviewPdf, openInstallmentReceiptPdf } from './feePdfExports';

const CURRENT_YEAR = new Date().getFullYear();
const DEFAULT_ACADEMIC_YEAR = `${CURRENT_YEAR}-${CURRENT_YEAR + 1}`;

export default function FeePaymentsScreen({
  userRole = 'guest',
  currentUser = null,
  ownStudentRecord = null,
  authorizedApiFetch = fetch,
}) {
  // Normalize role so 'guest', 'anonymous', or empty defaults to a safe read-only guest view
  const normalizedRole = String(userRole || 'guest').trim().toLowerCase();
  const isAdmin = normalizedRole === 'admin';
  const isStaff = ['admin', 'faculty'].includes(normalizedRole);
  const isGuestOrStudent = !isStaff;

  const isOwnStudentFreeCourse =
    normalizedRole === 'student' && isTuitionFreeCourse(ownStudentRecord?.course);

  const [students, setStudents] = useState([]);
  const [selectedCourse, setSelectedCourse] = useState(
    isStaff
      ? 'ALL'
      : ownStudentRecord?.course && !isTuitionFreeCourse(ownStudentRecord.course)
        ? ownStudentRecord.course
        : 'D.Th'
  );
  const [selectedBatch, setSelectedBatch] = useState('ALL');
  const [selectedStudentId, setSelectedStudentId] = useState(
    ownStudentRecord?.id && !isTuitionFreeCourse(ownStudentRecord?.course)
      ? String(ownStudentRecord.id)
      : ''
  );

  // Semester tab: 0 = All 4 Semesters, 1..4 = Specific Semester
  const [activeSemester, setActiveSemester] = useState(1);
  // Payment history tab: 'Course Fee' | 'Other'
  const [historyTab, setHistoryTab] = useState('Course Fee');

  // Overview table filters for staff ('all' | 'pending' | 'paid' | 'uninitialized')
  const [overviewStatusFilter, setOverviewStatusFilter] = useState('all');
  const [overviewSearch, setOverviewSearch] = useState('');
  const [allFeeRecords, setAllFeeRecords] = useState([]);

  const [feeRecords, setFeeRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusMsg, setStatusMsg] = useState({ type: '', text: '' });

  const [showPayModal, setShowPayModal] = useState(false);
  const [seedForm, setSeedForm] = useState({
    academic_year: DEFAULT_ACADEMIC_YEAR,
    total_course_fee: String(getDefaultTotalFeeForCourse('D.Th')),
    installments_per_sem: '6',
  });
  const [installmentForm, setInstallmentForm] = useState({
    semester_number: '1',
    amount: String(MONTHLY_TUITION_FEE),
    payment_mode: 'UPI / PhonePe',
    transaction_ref: '',
    payment_date: new Date().toISOString().slice(0, 10),
    fee_category: 'Course Fee',
    status: 'Paid',
    remarks: '',
  });

  const seedSemesterPreview = useMemo(
    () => splitTotalFeeAcrossSemesters(seedForm.total_course_fee, 4),
    [seedForm.total_course_fee]
  );

  // Load fee-applicable students list for staff, or try loading public/accessible list for guests
  useEffect(() => {
    if (!isStaff) {
      if (ownStudentRecord && !isTuitionFreeCourse(ownStudentRecord.course)) {
        setStudents([ownStudentRecord]);
        setSelectedStudentId(String(ownStudentRecord.id));
        if (ownStudentRecord.course) setSelectedCourse(ownStudentRecord.course);
        return;
      }
    }

    let isMounted = true;
    (async () => {
      try {
        const res = await authorizedApiFetch('/api/students');
        // Guests may not have permission to list all student records; keep UI functional without error
        if (!res.ok) {
          if (isMounted && !isStaff) {
            setStudents([]);
          }
          return;
        }
        const data = await res.json();
        const rawList = Array.isArray(data) ? data : data.students || [];
        const feeApplicableStudents = rawList.filter(
          (stu) => !isTuitionFreeCourse(stu.course)
        );
        if (isMounted) {
          setStudents(feeApplicableStudents);
        }
      } catch (err) {
        if (isStaff) {
          console.error('Failed to load students:', err);
        }
      }
    })();

    return () => {
      isMounted = false;
    };
  }, [isStaff, ownStudentRecord, authorizedApiFetch]);

  const availableCourses = useMemo(() => {
    const map = new Map();
    COURSES.forEach((c) => map.set(normalizeCourseKey(c), c));
    students.forEach((s) => {
      const courseName = String(s.course || '').trim();
      const key = normalizeCourseKey(courseName);
      if (key && !isTuitionFreeCourse(courseName) && !map.has(key)) {
        map.set(key, courseName);
      }
    });
    return Array.from(map.values());
  }, [students]);

  const courseMatchedStudents = useMemo(() => {
    if (selectedCourse === 'ALL') return students;
    const targetKey = normalizeCourseKey(selectedCourse);
    return students.filter((s) => normalizeCourseKey(s.course) === targetKey);
  }, [students, selectedCourse]);

  const availableBatches = useMemo(() => {
    const set = new Set();
    courseMatchedStudents.forEach((s) => {
      if (s.batch && String(s.batch).trim()) {
        set.add(String(s.batch).trim());
      }
    });
    return Array.from(set).sort();
  }, [courseMatchedStudents]);

  useEffect(() => {
    if (selectedBatch === 'ALL') return;
    if (!availableBatches.includes(selectedBatch)) {
      setSelectedBatch('ALL');
    }
  }, [availableBatches, selectedBatch]);

  const courseStudents = useMemo(() => {
    return courseMatchedStudents.filter((s) => {
      if (selectedBatch !== 'ALL' && String(s.batch || '').trim() !== selectedBatch) {
        return false;
      }
      return true;
    });
  }, [courseMatchedStudents, selectedBatch]);

  useEffect(() => {
    if (!isStaff) return;
    if (courseStudents.length > 0) {
      const exists = courseStudents.some((s) => String(s.id) === String(selectedStudentId));
      if (!exists) setSelectedStudentId(String(courseStudents[0].id));
    } else {
      setSelectedStudentId('');
    }
  }, [courseStudents, selectedStudentId, isStaff]);

  const selectedStudentObj = useMemo(
    () => students.find((s) => String(s.id) === String(selectedStudentId)) || null,
    [students, selectedStudentId]
  );

  const activeCourseLabel =
    selectedStudentObj?.course || (selectedCourse !== 'ALL' ? selectedCourse : 'D.Th');

  // Keep seedForm synced with existing record if initialized, or uniform Rs. 18,000 default
  useEffect(() => {
    if (isTuitionFreeCourse(activeCourseLabel)) return;

    if (feeRecords.length > 0) {
      const existingTotal = feeRecords.reduce((sum, r) => sum + Number(r.total_fee || 0), 0);
      const existingInst = Number(feeRecords[0]?.total_installments || 6);
      const existingYear = feeRecords[0]?.academic_year || DEFAULT_ACADEMIC_YEAR;
      setSeedForm({
        academic_year: existingYear,
        total_course_fee: String(existingTotal || getDefaultTotalFeeForCourse(activeCourseLabel)),
        installments_per_sem: String(existingInst || 6),
      });
      return;
    }

    const defaultTotal = getDefaultTotalFeeForCourse(activeCourseLabel);
    setSeedForm((prev) => ({
      ...prev,
      total_course_fee: String(defaultTotal),
      installments_per_sem: prev.installments_per_sem || '6',
    }));
  }, [activeCourseLabel, feeRecords]);

  const loadPortalData = useCallback(async () => {
    setLoading(true);
    try {
      if (isStaff) {
        const allRes = await authorizedApiFetch('/api/fees');
        if (allRes.ok) {
          const allData = await allRes.json();
          setAllFeeRecords(Array.isArray(allData.records) ? allData.records : []);
        }
      }

      if (!selectedStudentId) {
        setFeeRecords([]);
        setStatusMsg((prev) => (prev.type === 'error' ? { type: '', text: '' } : prev));
        return;
      }

      const feeUrl = `/api/fees?studentId=${encodeURIComponent(selectedStudentId)}`;
      const feesRes = await authorizedApiFetch(feeUrl);

      // Guest users hitting protected endpoints gracefully fall back to the course fee structure preview
      if (!isStaff && (feesRes.status === 401 || feesRes.status === 403)) {
        setFeeRecords([]);
        setStatusMsg((prev) => (prev.type === 'error' ? { type: '', text: '' } : prev));
        return;
      }

      if (!feesRes.ok) {
        const errBody = await feesRes.json().catch(() => ({}));
        throw new Error(errBody.error || `Failed to load fee records (HTTP ${feesRes.status})`);
      }

      const feesData = await feesRes.json();
      const rawRecords = Array.isArray(feesData.records) ? feesData.records : [];
      setFeeRecords(normalizeSemesterSplitRecords(rawRecords));
      setStatusMsg((prev) => (prev.type === 'error' ? { type: '', text: '' } : prev));
    } catch (err) {
      console.error('Error loading 4-semester fee records:', err);
      setFeeRecords([]);
      if (isStaff) {
        setStatusMsg({
          type: 'error',
          text: err.message || 'Unable to load 4-semester fee records.',
        });
      }
    } finally {
      setLoading(false);
    }
  }, [selectedStudentId, isStaff, authorizedApiFetch]);

  useEffect(() => {
    loadPortalData();
  }, [loadPortalData]);

  const isFeePlanInitialized = Boolean(selectedStudentId) && feeRecords.length > 0;

  const previewSemesterRecords = useMemo(() => {
    const instCount = Math.max(1, Number(seedForm.installments_per_sem) || 6);
    return splitTotalFeeAcrossSemesters(seedForm.total_course_fee, 4).map((item) => ({
      id: `preview-${item.semester_number}`,
      semester_number: item.semester_number,
      academic_year: seedForm.academic_year,
      total_fee: item.amount,
      amount_paid: 0,
      pending_fee: 0,
      installments_paid: 0,
      installments_pending: instCount,
      installments: [],
      isPreview: true,
    }));
  }, [seedForm.total_course_fee, seedForm.installments_per_sem, seedForm.academic_year]);

  const sortedFeeRecords = useMemo(() => {
    const baseList = isFeePlanInitialized ? feeRecords : previewSemesterRecords;
    return [...baseList].sort(
      (a, b) => Number(a.semester_number || 0) - Number(b.semester_number || 0)
    );
  }, [feeRecords, isFeePlanInitialized, previewSemesterRecords]);

  const fullCourseTotal = useMemo(
    () => sortedFeeRecords.reduce((sum, r) => sum + Number(r.total_fee || 0), 0),
    [sortedFeeRecords]
  );

  const activeFeeRecords = useMemo(() => {
    if (activeSemester === 0) return sortedFeeRecords;
    return sortedFeeRecords.filter(
      (r) => Number(r.semester_number) === Number(activeSemester)
    );
  }, [sortedFeeRecords, activeSemester]);

  const paymentSummary = useMemo(() => {
    const totals = activeFeeRecords.reduce(
      (acc, r) => {
        acc.total += Number(r.total_fee || 0);
        acc.paid += Number(r.amount_paid || 0);
        acc.balance += r.isPreview ? 0 : Number(r.pending_fee || 0);
        acc.instPaid += Number(r.installments_paid || 0);
        acc.instPending += r.isPreview ? 0 : Number(r.installments_pending || 0);
        return acc;
      },
      { total: 0, paid: 0, balance: 0, instPaid: 0, instPending: 0 }
    );
    const pct =
      totals.total > 0 ? Math.min(100, Math.round((totals.paid / totals.total) * 100)) : 0;
    return { ...totals, pct };
  }, [activeFeeRecords]);

  const getSuggestedInstallmentAmount = useCallback(
    (semNumber) => {
      const semRec = sortedFeeRecords.find(
        (r) => Number(r.semester_number) === Number(semNumber)
      );
      if (!semRec) return String(MONTHLY_TUITION_FEE);
      const semTotal = Number(semRec.total_fee || 0);
      const pending = Number(semRec.pending_fee || 0);
      const totalInst =
        Number(semRec.installments_paid || 0) + Number(semRec.installments_pending || 0) || 6;
      const perInst = Math.round((semTotal / totalInst) * 100) / 100;
      if (pending > 0 && pending < perInst) return String(pending);
      return String(perInst || pending || MONTHLY_TUITION_FEE);
    },
    [sortedFeeRecords]
  );

  const visibleInstallments = useMemo(() => {
    const all = activeFeeRecords.flatMap((rec) =>
      (rec.installments || []).map((inst) => ({
        ...inst,
        semester_number: rec.semester_number,
      }))
    );
    return all.filter((inst) => (inst.fee_category || 'Course Fee') === historyTab);
  }, [activeFeeRecords, historyTab]);

  const studentOverviewRows = useMemo(() => {
    if (!isStaff) return [];

    const recordsByStudent = new Map();
    allFeeRecords.forEach((rec) => {
      const sid = String(rec.student_id);
      if (!recordsByStudent.has(sid)) recordsByStudent.set(sid, []);
      recordsByStudent.get(sid).push(rec);
    });

    return courseStudents.map((stu) => {
      const rawStuRecs = recordsByStudent.get(String(stu.id)) || [];
      const stuRecs = normalizeSemesterSplitRecords(rawStuRecs);
      const scopedRecs =
        activeSemester === 0
          ? stuRecs
          : stuRecs.filter((r) => Number(r.semester_number) === Number(activeSemester));

      const totals = scopedRecs.reduce(
        (acc, r) => {
          acc.total += Number(r.total_fee || 0);
          acc.paid += Number(r.amount_paid || 0);
          acc.balance += Number(r.pending_fee || 0);
          acc.instPaid += Number(r.installments_paid || 0);
          acc.instPending += Number(r.installments_pending || 0);
          return acc;
        },
        { total: 0, paid: 0, balance: 0, instPaid: 0, instPending: 0 }
      );

      let paymentState = 'uninitialized';
      if (scopedRecs.length > 0 && totals.total > 0) {
        paymentState = totals.balance <= 0 ? 'paid' : 'pending';
      }

      const fullName =
        [stu.title_prefix, stu.first_name, stu.last_name].filter(Boolean).join(' ').trim() ||
        `Student #${stu.id}`;

      return {
        student: stu,
        id: stu.id,
        fullName,
        course: stu.course || '—',
        batch: stu.batch || '—',
        district: stu.district || '—',
        phone: stu.phone || '—',
        ...totals,
        paymentState,
      };
    });
  }, [isStaff, allFeeRecords, courseStudents, activeSemester]);

  const overviewCounts = useMemo(() => {
    return studentOverviewRows.reduce(
      (acc, row) => {
        acc.all += 1;
        if (row.paymentState === 'paid') acc.paid += 1;
        else if (row.paymentState === 'pending') acc.pending += 1;
        else acc.uninitialized += 1;
        return acc;
      },
      { all: 0, pending: 0, paid: 0, uninitialized: 0 }
    );
  }, [studentOverviewRows]);

  const filteredOverviewRows = useMemo(() => {
    const q = overviewSearch.trim().toLowerCase();
    return studentOverviewRows.filter((row) => {
      if (overviewStatusFilter === 'paid' && row.paymentState !== 'paid') return false;
      if (overviewStatusFilter === 'pending' && row.paymentState !== 'pending') return false;
      if (overviewStatusFilter === 'uninitialized' && row.paymentState !== 'uninitialized') {
        return false;
      }
      if (q) {
        const hay = `${row.id} ${row.fullName} ${row.course} ${row.batch} ${row.district} ${row.phone}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [studentOverviewRows, overviewStatusFilter, overviewSearch]);

  const handleSelectStudentFromOverview = (stu) => {
    setStatusMsg({ type: '', text: '' });
    setSelectedStudentId(String(stu.id));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleInitialize4Semesters = async (e) => {
    e.preventDefault();
    if (!isAdmin || !selectedStudentId || isTuitionFreeCourse(selectedStudentObj?.course)) return;
    setStatusMsg({ type: '', text: '' });

    const totalFeeNum = Math.max(0, Number(seedForm.total_course_fee || 0));
    const semesterSplits = splitTotalFeeAcrossSemesters(totalFeeNum, 4);
    const perSemBase = semesterSplits[0]?.amount || 0;

    try {
      const res = await authorizedApiFetch('/api/fees/seed-4-semesters', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          student_id: selectedStudentId,
          academic_year: seedForm.academic_year,
          total_course_fee: totalFeeNum,
          per_semester_fee: perSemBase,
          semester_fees: semesterSplits,
          installments_per_sem: seedForm.installments_per_sem,
        }),
      });
      const data = await res.json();
      if (!data.success) {
        setStatusMsg({ type: 'error', text: data.message || 'Could not generate fee plan.' });
        return;
      }
      setStatusMsg({
        type: 'success',
        text: `Total Rs. ${totalFeeNum.toLocaleString('en-IN')}/- split across 4 semesters (Rs. ${perSemBase.toLocaleString('en-IN')}/sem)!`,
      });
      loadPortalData();
    } catch (err) {
      setStatusMsg({ type: 'error', text: 'Failed to generate 4-semester plan.' });
    }
  };

  const handleRecordInstallment = async (e) => {
    e.preventDefault();
    if (!isAdmin) return;
    const targetSem = Number(installmentForm.semester_number);
    const semRecord = sortedFeeRecords.find((r) => Number(r.semester_number) === targetSem);
    if (!semRecord || semRecord.isPreview) {
      setStatusMsg({
        type: 'error',
        text: `Semester ${targetSem} fee plan not initialized yet. Click "Generate 4-Semester Plan" first.`,
      });
      return;
    }

    try {
      const res = await authorizedApiFetch('/api/fees/installment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          semester_fee_id: semRecord.id,
          ...installmentForm,
          recorded_by: currentUser?.full_name || currentUser?.email || 'Admin',
        }),
      });
      const data = await res.json();
      if (!data.success) {
        setStatusMsg({ type: 'error', text: data.message || 'Could not save installment.' });
        return;
      }
      setStatusMsg({
        type: 'success',
        text: `Installment recorded for Semester ${targetSem}!`,
      });
      setShowPayModal(false);
      loadPortalData();
    } catch (err) {
      setStatusMsg({ type: 'error', text: 'Failed to record installment.' });
    }
  };

  const handleDownloadReceiptPdf = (inst) => {
    const result = openInstallmentReceiptPdf({
      inst,
      studentObj: selectedStudentObj,
      selectedStudentId,
      selectedCourse,
    });
    if (!result.ok) {
      setStatusMsg({ type: 'error', text: result.message });
    }
  };

  const handleExportOverviewPdf = () => {
    const result = openFeeOverviewPdf({
      rows: filteredOverviewRows,
      activeSemester,
      selectedCourse,
      selectedBatch,
      overviewStatusFilter,
    });
    if (!result.ok) {
      setStatusMsg({ type: 'error', text: result.message });
    }
  };

  if (isOwnStudentFreeCourse) {
    return (
      <div className="lms-portal-wrapper">
        <div className="lms-alert lms-alert--success">
          The <strong>{ownStudentRecord?.course || 'BTC'}</strong> course is offered{' '}
          <strong>free of cost</strong> at Christ Bible College. No semester fee schedule applies
          to your enrollment.
        </div>
      </div>
    );
  }

  const showSeedForm = isAdmin && !isTuitionFreeCourse(activeCourseLabel);

  return (
    <div className="lms-portal-wrapper">
      {/* Single-Line Course + Batch + Student Selector Bar (BTC & C.Th excluded; visible to guests) */}
      <div className="lms-picker-card">
        <div className="lms-picker-single-row">
          <div className="lms-picker-col lms-picker-col--course">
            <label htmlFor="lms-course-select" className="lms-picker-label">
              Course
            </label>
            <select
              id="lms-course-select"
              value={selectedCourse}
              disabled={!isStaff && normalizedRole === 'student' && Boolean(ownStudentRecord?.course)}
              onChange={(e) => {
                setStatusMsg({ type: '', text: '' });
                setSelectedCourse(e.target.value);
              }}
              className="lms-picker-select"
            >
              {(isStaff || isGuestOrStudent) && <option value="ALL">All Courses</option>}
              {availableCourses.map((course) => (
                <option key={course} value={course}>
                  {course}
                </option>
              ))}
            </select>
          </div>

          <div className="lms-picker-col lms-picker-col--batch">
            <label htmlFor="lms-batch-select" className="lms-picker-label">
              Batch
            </label>
            <select
              id="lms-batch-select"
              value={selectedBatch}
              disabled={!isStaff && availableBatches.length === 0}
              onChange={(e) => {
                setStatusMsg({ type: '', text: '' });
                setSelectedBatch(e.target.value);
              }}
              className="lms-picker-select"
            >
              <option value="ALL">All Batches</option>
              {availableBatches.map((batch) => (
                <option key={batch} value={batch}>
                  {batch}
                </option>
              ))}
            </select>
          </div>

          <div className="lms-picker-col lms-picker-col--student">
            {isStaff ? (
              <StudentSearchSelect
                inputId="lms-student-select"
                label={<span className="lms-picker-label">Student Name</span>}
                placeholder={
                  courseStudents.length === 0
                    ? selectedCourse === 'ALL'
                      ? 'No fee-applicable students found'
                      : `No students enrolled in ${selectedCourse} yet`
                    : `Search student (${courseStudents.length})...`
                }
                searchPlaceholder="Search student name, ID, or district..."
                students={courseStudents}
                selectedStudentId={selectedStudentId}
                onSelectStudent={(id) => {
                  setStatusMsg({ type: '', text: '' });
                  setSelectedStudentId(id ? String(id) : '');
                }}
              />
            ) : (
              <>
                <span className="lms-picker-label">Student Name</span>
                <div className="lms-readonly-student-box">
                  {ownStudentRecord
                    ? `ID: ${ownStudentRecord.id} - ${[
                      ownStudentRecord.title_prefix,
                      ownStudentRecord.first_name,
                      ownStudentRecord.last_name,
                    ]
                      .filter(Boolean)
                      .join(' ')}`
                    : normalizedRole === 'guest'
                      ? 'Guest View (Standard Course Fee Schedule)'
                      : 'Student Record'}
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Semester Navigation Card */}
      <div className="lms-nav-card">
        <div className="lms-nav-card-top">
          <div
            className="lms-semester-tabs lms-semester-tabs--header"
            role="tablist"
            aria-label="Select Semester"
          >
            <button
              type="button"
              className={`lms-sem-tab ${activeSemester === 0 ? 'active' : ''}`}
              onClick={() => setActiveSemester(0)}
            >
              All 4 Semesters
            </button>
            {SEMESTERS.map((sem) => (
              <button
                key={sem}
                type="button"
                className={`lms-sem-tab ${activeSemester === sem ? 'active' : ''}`}
                onClick={() => setActiveSemester(sem)}
              >
                Semester {sem}
              </button>
            ))}
          </div>

          <span className="lms-nav-context-badge">
            {selectedCourse === 'ALL' ? 'All Courses' : selectedCourse} •{' '}
            {activeSemester === 0 ? 'All 4 Semesters' : `Semester ${activeSemester}`}
          </span>
        </div>
      </div>

      {statusMsg.text && (
        <div className={`lms-alert lms-alert--${statusMsg.type}`}>{statusMsg.text}</div>
      )}

      <div className="lms-payment-view">
        {showSeedForm && (
          <FeeSeedForm
            student={selectedStudentObj}
            activeCourseLabel={activeCourseLabel}
            seedForm={seedForm}
            setSeedForm={setSeedForm}
            seedSemesterPreview={seedSemesterPreview}
            isPlanInitialized={isFeePlanInitialized}
            onSubmit={handleInitialize4Semesters}
          />
        )}

        <FeePaymentDetailsCard
          selectedStudentObj={selectedStudentObj}
          activeSemester={activeSemester}
          onSelectSemester={setActiveSemester}
          paymentSummary={paymentSummary}
          fullCourseTotal={fullCourseTotal}
          sortedFeeRecords={sortedFeeRecords}
          isFeePlanInitialized={isFeePlanInitialized}
          selectedStudentId={selectedStudentId}
          isAdmin={isAdmin}
          onTogglePayModal={() => {
            if (!isAdmin) return;
            const targetSem = activeSemester === 0 ? 1 : activeSemester;
            setInstallmentForm((prev) => ({
              ...prev,
              semester_number: String(targetSem),
              amount: getSuggestedInstallmentAmount(targetSem),
            }));
            setShowPayModal((prev) => !prev);
          }}
        />

        {showPayModal && isAdmin && (
          <FeeInstallmentDrawer
            isAdmin={isAdmin}
            installmentForm={installmentForm}
            setInstallmentForm={setInstallmentForm}
            getSuggestedInstallmentAmount={getSuggestedInstallmentAmount}
            onSubmit={handleRecordInstallment}
            onClose={() => setShowPayModal(false)}
          />
        )}

        <FeePaymentHistorySection
          historyTab={historyTab}
          onSelectHistoryTab={setHistoryTab}
          loading={loading}
          visibleInstallments={visibleInstallments}
          onDownloadReceiptPdf={handleDownloadReceiptPdf}
        />
      </div>

      {isStaff && (
        <FeeStatusOverviewTable
          activeSemester={activeSemester}
          selectedCourse={selectedCourse}
          selectedBatch={selectedBatch}
          overviewSearch={overviewSearch}
          setOverviewSearch={setOverviewSearch}
          overviewStatusFilter={overviewStatusFilter}
          setOverviewStatusFilter={setOverviewStatusFilter}
          overviewCounts={overviewCounts}
          filteredOverviewRows={filteredOverviewRows}
          selectedStudentId={selectedStudentId}
          onSelectStudent={handleSelectStudentFromOverview}
          onExportOverviewPdf={handleExportOverviewPdf}
        />
      )}
    </div>
  );
}