/**
 * @file src/screens/FeePayments/FeePaymentsScreen.jsx
 * @description 4-Semester Student Course Fee & Installment Schedule Portal
 *              (Excludes tuition-free BTC course, normalizes M.Min / M.Div variants)
 *              with Total-to-Semester Fee Splitting, Live Semester Fee Preview,
 *              Staff Student Payment Status Overview (Pending vs. Fully Paid),
 *              Calendar-Style Academic Year Picker (YYYY-YYYY), and PDF Export.
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import StudentSearchSelect from '../../components/CommonScreenComponents/StudentSearchSelect';
import './FeePaymentsScreen.css';
import { ProfStefenSureshPhonepeQr } from '../../assets/images';

const COURSES = ['D.Th', 'B.Th', 'M.Min / M.Div', 'M.Th'];
const SEMESTERS = [1, 2, 3, 4];

const normalizeCourseKey = (course) => {
  const raw = String(course || '')
    .trim()
    .toUpperCase()
    .replace(/\s+/g, '');
  if (raw === 'M.MIN' || raw === 'M.DIV' || raw === 'M.MIN/M.DIV') {
    return 'M.MIN/M.DIV';
  }
  return raw;
};

const isTuitionFreeCourse = (course) => normalizeCourseKey(course) === 'BTC';

/**
 * Splits a total course fee across N semesters (default 4), distributing any
 * rupee remainder across the earlier semesters so the sum equals totalCourseFee.
 */
const splitTotalFeeAcrossSemesters = (totalCourseFee, semesterCount = 4) => {
  const total = Math.max(0, Math.round(Number(totalCourseFee) || 0));
  const count = Math.max(1, Number(semesterCount) || 4);
  const base = Math.floor(total / count);
  const remainder = total % count;

  return Array.from({ length: count }, (_, idx) => ({
    semester_number: idx + 1,
    amount: base + (idx < remainder ? 1 : 0),
  }));
};

/**
 * Normalizes a student's 4 semester fee records:
 * If all 4 semesters were previously seeded with identical full-course amounts
 * (e.g., 15,300 x 4 = 61,200), divides each semester into its 1/4 share (3,825)
 * unless payments already exceed that share.
 */
const normalizeSemesterSplitRecords = (records = []) => {
  if (!Array.isArray(records) || records.length === 0) return [];

  if (records.length === 4) {
    const firstTotal = Number(records[0]?.total_fee || 0);
    const allEqual =
      firstTotal > 0 && records.every((r) => Number(r.total_fee || 0) === firstTotal);

    if (allEqual) {
      const split = splitTotalFeeAcrossSemesters(firstTotal, 4);
      const canSafelySplit = records.every((rec, idx) => {
        const semShare = split[idx].amount;
        return Number(rec.amount_paid || 0) <= semShare;
      });

      if (canSafelySplit) {
        return records.map((rec, idx) => {
          const semTotal = split[idx].amount;
          const paid = Number(rec.amount_paid || 0);
          return {
            ...rec,
            total_fee: semTotal,
            pending_fee: Math.max(0, semTotal - paid),
          };
        });
      }
    }
  }

  return records;
};

const CURRENT_YEAR = new Date().getFullYear();
const MIN_YEAR = CURRENT_YEAR - 10;
const MAX_YEAR = CURRENT_YEAR + 20;
const formatAcademicYear = (startYear) => `${startYear}-${startYear + 1}`;
const DEFAULT_ACADEMIC_YEAR = formatAcademicYear(CURRENT_YEAR);

const escapeHtml = (value) =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

export default function FeePaymentsScreen({
  userRole = 'guest',
  currentUser = null,
  ownStudentRecord = null,
  authorizedApiFetch = fetch,
}) {
  const isAdmin = String(userRole).toLowerCase() === 'admin';
  const isStaff = ['admin', 'faculty'].includes(String(userRole).toLowerCase());
  const isOwnStudentBtc = !isStaff && isTuitionFreeCourse(ownStudentRecord?.course);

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

  // Calendar-style year picker state (shows 10 academic years per page in a 2x5 grid)
  const [showYearPicker, setShowYearPicker] = useState(false);
  const [yearPageStart, setYearPageStart] = useState(CURRENT_YEAR - 2);
  const yearPickerRef = useRef(null);

  // Pay modal (shows PhonePe QR to students, or installment entry to Admin)
  const [showPayModal, setShowPayModal] = useState(false);
  const [seedForm, setSeedForm] = useState({
    academic_year: DEFAULT_ACADEMIC_YEAR,
    total_course_fee: '15300',
    installments_per_sem: '4',
  });
  const [installmentForm, setInstallmentForm] = useState({
    semester_number: '1',
    amount: '956.25',
    payment_mode: 'UPI / PhonePe',
    transaction_ref: '',
    payment_date: new Date().toISOString().slice(0, 10),
    fee_category: 'Course Fee',
    status: 'Paid',
    remarks: '',
  });

  // Live preview of how the Total Course Fee splits across the 4 semesters
  const seedSemesterPreview = useMemo(
    () => splitTotalFeeAcrossSemesters(seedForm.total_course_fee, 4),
    [seedForm.total_course_fee]
  );

  // Close year picker popover when clicking outside or pressing Escape
  useEffect(() => {
    if (!showYearPicker) return undefined;

    const handleClickOutside = (event) => {
      if (yearPickerRef.current && !yearPickerRef.current.contains(event.target)) {
        setShowYearPicker(false);
      }
    };

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setShowYearPicker(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [showYearPicker]);

  // Load fee-applicable students list for staff or bind own record for student (excluding BTC)
  useEffect(() => {
    if (!isStaff) {
      if (ownStudentRecord && !isTuitionFreeCourse(ownStudentRecord.course)) {
        setStudents([ownStudentRecord]);
        setSelectedStudentId(String(ownStudentRecord.id));
        if (ownStudentRecord.course) setSelectedCourse(ownStudentRecord.course);
      } else {
        setStudents([]);
        setSelectedStudentId('');
      }
      return;
    }

    let isMounted = true;
    (async () => {
      try {
        const res = await authorizedApiFetch('/api/students');
        if (!res.ok) return;
        const data = await res.json();
        const rawList = Array.isArray(data) ? data : data.students || [];
        const feeApplicableStudents = rawList.filter(
          (stu) => !isTuitionFreeCourse(stu.course)
        );
        if (isMounted) {
          setStudents(feeApplicableStudents);
        }
      } catch (err) {
        console.error('Failed to load students:', err);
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

  // Reset batch filter if it no longer exists under the chosen course
  useEffect(() => {
    if (selectedBatch === 'ALL') return;
    if (!availableBatches.includes(selectedBatch)) {
      setSelectedBatch('ALL');
    }
  }, [availableBatches, selectedBatch]);

  // Filter students by selected course & batch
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

  // Fetch all fee records (for Staff overview table) + selected student's 4-semester fee records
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
      setStatusMsg({
        type: 'error',
        text: err.message || 'Unable to load 4-semester fee records.',
      });
    } finally {
      setLoading(false);
    }
  }, [selectedStudentId, isStaff, authorizedApiFetch]);

  useEffect(() => {
    loadPortalData();
  }, [loadPortalData]);

  const isFeePlanInitialized = feeRecords.length > 0;

  // Preview semester rows from the initialization form when no DB plan exists yet
  const previewSemesterRecords = useMemo(() => {
    const instCount = Math.max(1, Number(seedForm.installments_per_sem) || 4);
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

  // Sorted 4-semester records for breakdown strip & semester scope
  const sortedFeeRecords = useMemo(() => {
    const baseList = isFeePlanInitialized ? feeRecords : previewSemesterRecords;
    return [...baseList].sort(
      (a, b) => Number(a.semester_number || 0) - Number(b.semester_number || 0)
    );
  }, [feeRecords, isFeePlanInitialized, previewSemesterRecords]);

  // Full 4-semester course total across all semesters
  const fullCourseTotal = useMemo(
    () => sortedFeeRecords.reduce((sum, r) => sum + Number(r.total_fee || 0), 0),
    [sortedFeeRecords]
  );

  // Aggregate 4-semester or single-semester fee totals for selected student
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

  // Helper to compute default installment amount for a given semester record
  const getSuggestedInstallmentAmount = useCallback(
    (semNumber) => {
      const semRec = sortedFeeRecords.find(
        (r) => Number(r.semester_number) === Number(semNumber)
      );
      if (!semRec) return '3825';
      const semTotal = Number(semRec.total_fee || 0);
      const pending = Number(semRec.pending_fee || 0);
      const totalInst =
        Number(semRec.installments_paid || 0) + Number(semRec.installments_pending || 0) || 4;
      const perInst = Math.round((semTotal / totalInst) * 100) / 100;
      if (pending > 0 && pending < perInst) return String(pending);
      return String(perInst || pending || 0);
    },
    [sortedFeeRecords]
  );

  // Flatten installments filtered by Course Fee vs Other
  const visibleInstallments = useMemo(() => {
    const all = activeFeeRecords.flatMap((rec) =>
      (rec.installments || []).map((inst) => ({
        ...inst,
        semester_number: rec.semester_number,
      }))
    );
    return all.filter((inst) => (inst.fee_category || 'Course Fee') === historyTab);
  }, [activeFeeRecords, historyTab]);

  // Build Student Payment Status Overview rows for Staff (with normalized 4-semester split)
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

  const selectedStudentObj = useMemo(
    () => students.find((s) => String(s.id) === String(selectedStudentId)) || null,
    [students, selectedStudentId]
  );

  const handleInitialize4Semesters = async (e) => {
    e.preventDefault();
    if (!selectedStudentId || isTuitionFreeCourse(selectedStudentObj?.course)) return;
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
      setShowYearPicker(false);
      loadPortalData();
    } catch (err) {
      setStatusMsg({ type: 'error', text: 'Failed to generate 4-semester plan.' });
    }
  };

  const handleRecordInstallment = async (e) => {
    e.preventDefault();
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

  // Opens clean print-to-PDF window for a single installment receipt
  const handleDownloadReceiptPdf = (inst) => {
    const studentObj = students.find((s) => String(s.id) === String(selectedStudentId));
    const studentName = studentObj
      ? `${studentObj.title_prefix || ''} ${studentObj.first_name || ''} ${studentObj.last_name || ''}`.trim()
      : 'Student';

    const printWin = window.open('', '_blank', 'width=820,height=680');
    if (!printWin) {
      setStatusMsg({
        type: 'error',
        text: 'Pop-up blocked by browser. Please allow pop-ups to export PDF.',
      });
      return;
    }

    const html = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>CBC Fee Receipt - Sem ${escapeHtml(inst.semester_number)} Inst ${escapeHtml(inst.installment_no)}</title>
  <style>
    body { font-family: Arial, Helvetica, sans-serif; color: #0f172a; padding: 32px; margin: 0; }
    .receipt-box { max-width: 680px; margin: 0 auto; border: 2px solid #1e3a8a; border-radius: 10px; padding: 28px; }
    .header { text-align: center; border-bottom: 1px solid #cbd5e1; padding-bottom: 16px; margin-bottom: 20px; }
    .header h1 { margin: 0 0 4px; font-size: 20px; color: #1e3a8a; }
    .header p { margin: 0; font-size: 13px; color: #475569; }
    .badge { display: inline-block; margin-top: 8px; padding: 4px 12px; border-radius: 999px; background: #dcfce7; color: #15803d; font-size: 12px; font-weight: 700; }
    table { width: 100%; border-collapse: collapse; margin-top: 10px; font-size: 14px; }
    td { padding: 10px 8px; border-bottom: 1px solid #e2e8f0; }
    td.label { font-weight: 700; color: #475569; width: 38%; }
    td.val { font-weight: 600; color: #0f172a; }
    .amount-row td { background: #eff6ff; font-size: 16px; font-weight: 800; color: #1e3a8a; }
    .footer { margin-top: 28px; display: flex; justify-content: space-between; font-size: 12px; color: #64748b; }
    @media print { body { padding: 0; } .receipt-box { border-width: 1px; } }
  </style>
</head>
<body>
  <div class="receipt-box">
    <div class="header">
      <h1>CHRIST BIBLE COLLEGE (CBC)</h1>
      <p>Official Fee Payment Receipt</p>
      <span class="badge">${escapeHtml(inst.status || 'Paid')}</span>
    </div>
    <table>
      <tr><td class="label">Student Name</td><td class="val">${escapeHtml(studentName)}</td></tr>
      <tr><td class="label">Student ID</td><td class="val">${escapeHtml(studentObj?.id || selectedStudentId || '—')}</td></tr>
      <tr><td class="label">Course &amp; Batch</td><td class="val">${escapeHtml(studentObj?.course || selectedCourse)} (${escapeHtml(studentObj?.batch || '—')})</td></tr>
      <tr><td class="label">Semester</td><td class="val">Semester ${escapeHtml(inst.semester_number)}</td></tr>
      <tr><td class="label">Installment</td><td class="val">Installment #${escapeHtml(inst.installment_no)} (${escapeHtml(inst.fee_category || 'Course Fee')})</td></tr>
      <tr><td class="label">Payment Date</td><td class="val">${escapeHtml(String(inst.payment_date).slice(0, 10))}</td></tr>
      <tr><td class="label">Payment Mode</td><td class="val">${escapeHtml(inst.payment_mode || '—')}</td></tr>
      <tr><td class="label">Transaction / UTR Ref</td><td class="val">${escapeHtml(inst.transaction_ref || 'N/A')}</td></tr>
      <tr class="amount-row"><td class="label">Amount Paid</td><td class="val">Rs. ${Number(inst.amount || 0).toLocaleString('en-IN')}/-</td></tr>
    </table>
    <div class="footer">
      <span>Generated on ${new Date().toLocaleDateString('en-IN')}</span>
      <span>Authorized Signatory — CBC Office</span>
    </div>
  </div>
  <script>window.onload = function() { window.print(); };</script>
</body>
</html>`;

    printWin.document.open();
    printWin.document.write(html);
    printWin.document.close();
  };

  // Opens clean print-to-PDF window for the Staff Student Fee Status Overview table
  const handleExportOverviewPdf = () => {
    if (filteredOverviewRows.length === 0) {
      setStatusMsg({ type: 'error', text: 'No student records available to export.' });
      return;
    }

    const printWin = window.open('', '_blank', 'width=1020,height=740');
    if (!printWin) {
      setStatusMsg({
        type: 'error',
        text: 'Pop-up blocked by browser. Please allow pop-ups to export PDF.',
      });
      return;
    }

    const scopeLabel = activeSemester === 0 ? 'All 4 Semesters' : `Semester ${activeSemester}`;
    const courseLabel = selectedCourse === 'ALL' ? 'All Fee-Applicable Courses' : selectedCourse;
    const batchLabel = selectedBatch === 'ALL' ? 'All Batches' : selectedBatch;
    const filterLabel =
      overviewStatusFilter === 'all'
        ? 'All Statuses'
        : overviewStatusFilter === 'pending'
          ? 'Pending Only'
          : overviewStatusFilter === 'paid'
            ? 'Fully Paid Only'
            : 'Plan Not Set';

    const grandTotals = filteredOverviewRows.reduce(
      (acc, r) => {
        acc.total += r.total;
        acc.paid += r.paid;
        acc.balance += r.balance;
        return acc;
      },
      { total: 0, paid: 0, balance: 0 }
    );

    const rowsHtml = filteredOverviewRows
      .map((row, idx) => {
        const statusText =
          row.paymentState === 'paid'
            ? 'Fully Paid'
            : row.paymentState === 'pending'
              ? 'Pending'
              : 'Plan Not Set';
        return `<tr>
          <td>${idx + 1}</td>
          <td>${escapeHtml(row.id)}</td>
          <td>${escapeHtml(row.fullName)}</td>
          <td>${escapeHtml(row.course)}</td>
          <td>${escapeHtml(row.batch)}</td>
          <td>${escapeHtml(row.phone)}</td>
          <td class="num">Rs. ${row.total.toLocaleString('en-IN')}</td>
          <td class="num">Rs. ${row.paid.toLocaleString('en-IN')}</td>
          <td class="num">Rs. ${row.balance.toLocaleString('en-IN')}</td>
          <td>${statusText}</td>
        </tr>`;
      })
      .join('');

    const html = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>CBC Student Fee Status Report - ${escapeHtml(scopeLabel)}</title>
  <style>
    body { font-family: Arial, Helvetica, sans-serif; color: #0f172a; padding: 24px; margin: 0; font-size: 12px; }
    .report-header { display: flex; justify-content: space-between; align-items: flex-end; border-bottom: 2px solid #1e3a8a; padding-bottom: 12px; margin-bottom: 16px; }
    .report-header h1 { margin: 0 0 4px; font-size: 18px; color: #1e3a8a; }
    .report-header p { margin: 0; color: #475569; font-size: 12px; }
    .meta-bar { display: flex; flex-wrap: wrap; gap: 16px; background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 6px; padding: 10px 14px; margin-bottom: 16px; font-weight: 600; }
    table { width: 100%; border-collapse: collapse; }
    th { background: #1e3a8a; color: #ffffff; text-align: left; padding: 8px 10px; font-size: 11px; text-transform: uppercase; }
    td { padding: 7px 10px; border-bottom: 1px solid #e2e8f0; }
    tr:nth-child(even) td { background: #f8fafc; }
    th.num, td.num { text-align: right; font-variant-numeric: tabular-nums; }
    tfoot td { background: #eff6ff !important; font-weight: 800; border-top: 2px solid #1e3a8a; color: #1e3a8a; }
    @media print { body { padding: 0; } @page { size: landscape; margin: 12mm; } }
  </style>
</head>
<body>
  <div class="report-header">
    <div>
      <h1>CHRIST BIBLE COLLEGE (CBC) — STUDENT FEE STATUS REPORT</h1>
      <p>Scope: ${escapeHtml(scopeLabel)} | Course: ${escapeHtml(courseLabel)} | Batch: ${escapeHtml(batchLabel)} | Filter: ${escapeHtml(filterLabel)}</p>
    </div>
    <p>Printed: ${new Date().toLocaleDateString('en-IN')}</p>
  </div>
  <div class="meta-bar">
    <span>Students Listed: ${filteredOverviewRows.length}</span>
    <span>Total Fees: Rs. ${grandTotals.total.toLocaleString('en-IN')}/-</span>
    <span>Total Paid: Rs. ${grandTotals.paid.toLocaleString('en-IN')}/-</span>
    <span>Total Pending: Rs. ${grandTotals.balance.toLocaleString('en-IN')}/-</span>
  </div>
  <table>
    <thead>
      <tr>
        <th>#</th>
        <th>ID</th>
        <th>Student Name</th>
        <th>Course</th>
        <th>Batch</th>
        <th>Phone</th>
        <th class="num">Total Fee</th>
        <th class="num">Paid</th>
        <th class="num">Pending</th>
        <th>Status</th>
      </tr>
    </thead>
    <tbody>${rowsHtml}</tbody>
    <tfoot>
      <tr>
        <td colspan="6">GRAND TOTAL (${filteredOverviewRows.length} Students)</td>
        <td class="num">Rs. ${grandTotals.total.toLocaleString('en-IN')}</td>
        <td class="num">Rs. ${grandTotals.paid.toLocaleString('en-IN')}</td>
        <td class="num">Rs. ${grandTotals.balance.toLocaleString('en-IN')}</td>
        <td>—</td>
      </tr>
    </tfoot>
  </table>
  <script>window.onload = function() { window.print(); };</script>
</body>
</html>`;

    printWin.document.open();
    printWin.document.write(html);
    printWin.document.close();
  };

  // If a logged-in student is enrolled in BTC (free of cost), show an informational notice
  if (isOwnStudentBtc) {
    return (
      <div className="lms-portal-wrapper">
        <div className="lms-alert lms-alert--success">
          The <strong>BTC</strong> course is offered <strong>free of cost</strong> at Christ Bible
          College. No semester fee schedule applies to your enrollment.
        </div>
      </div>
    );
  }

  // SVG Ring math
  const radius = 44;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (paymentSummary.pct / 100) * circumference;

  const pageEndYear = Math.min(MAX_YEAR, yearPageStart + 9);

  return (
    <div className="lms-portal-wrapper">
      {/* Single-Line Course + Batch + Student Selector Bar (BTC excluded) */}
      <div className="lms-picker-card">
        <div className="lms-picker-single-row">
          <div className="lms-picker-col lms-picker-col--course">
            <label htmlFor="lms-course-select" className="lms-picker-label">
              Course
            </label>
            <select
              id="lms-course-select"
              value={selectedCourse}
              disabled={!isStaff && Boolean(ownStudentRecord?.course)}
              onChange={(e) => {
                setStatusMsg({ type: '', text: '' });
                setSelectedCourse(e.target.value);
              }}
              className="lms-picker-select"
            >
              {isStaff && <option value="ALL">All Courses</option>}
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
              disabled={!isStaff}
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
                      : `No students in ${selectedCourse}`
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

      {/* ==================== SELECTED STUDENT PAYMENT DETAILS & SCHEDULE ==================== */}
      <div className="lms-payment-view">
        {isAdmin && !selectedStudentId && (
          <div className="lms-empty-note">
            No students are currently enrolled in{' '}
            <strong>{selectedCourse === 'ALL' ? 'any fee-applicable course' : selectedCourse}</strong>.
            Enroll or assign a student to this course to initialize their 4-semester fee schedule
            and academic year.
          </div>
        )}

        {isAdmin &&
          selectedStudentId &&
          selectedStudentObj &&
          !isTuitionFreeCourse(selectedStudentObj.course) &&
          !isFeePlanInitialized && (
            <form className="lms-seed-box" onSubmit={handleInitialize4Semesters}>
              <h4>
                Initialize 4-Semester Fee Schedule for{' '}
                {`${[
                  selectedStudentObj.title_prefix,
                  selectedStudentObj.first_name,
                  selectedStudentObj.last_name,
                ]
                  .filter(Boolean)
                  .join(' ')} (${selectedStudentObj.course || selectedCourse})`}
              </h4>
              <div className="lms-seed-row">
                <div className="lms-year-picker-field" ref={yearPickerRef}>
                  <span className="lms-seed-field-label">Academic Year</span>
                  <button
                    type="button"
                    className="lms-year-picker-trigger"
                    onClick={() => setShowYearPicker((prev) => !prev)}
                    aria-expanded={showYearPicker}
                    aria-label="Select Academic Year"
                  >
                    <span>{seedForm.academic_year}</span>
                    <span className="lms-year-picker-icon" aria-hidden="true">
                      📅
                    </span>
                  </button>

                  {showYearPicker && (
                    <div
                      className="lms-year-popover"
                      role="dialog"
                      aria-label="Choose Academic Year"
                    >
                      <div className="lms-year-popover-header">
                        <button
                          type="button"
                          className="lms-year-nav-btn"
                          disabled={yearPageStart <= MIN_YEAR}
                          onClick={() =>
                            setYearPageStart((prev) => Math.max(MIN_YEAR, prev - 10))
                          }
                          aria-label="Previous academic years"
                        >
                          ‹
                        </button>
                        <strong>
                          {formatAcademicYear(yearPageStart)} to {formatAcademicYear(pageEndYear)}
                        </strong>
                        <button
                          type="button"
                          className="lms-year-nav-btn"
                          disabled={yearPageStart + 10 > MAX_YEAR}
                          onClick={() =>
                            setYearPageStart((prev) => Math.min(MAX_YEAR - 9, prev + 10))
                          }
                          aria-label="Next academic years"
                        >
                          ›
                        </button>
                      </div>

                      <div className="lms-year-grid">
                        {Array.from({ length: 10 }, (_, idx) => yearPageStart + idx)
                          .filter((yr) => yr >= MIN_YEAR && yr <= MAX_YEAR)
                          .map((yr) => {
                            const acadLabel = formatAcademicYear(yr);
                            const isSelected = seedForm.academic_year === acadLabel;
                            const isCurrent = yr === CURRENT_YEAR;
                            return (
                              <button
                                key={yr}
                                type="button"
                                className={`lms-year-cell ${isSelected ? 'selected' : ''} ${isCurrent ? 'current' : ''
                                  }`}
                                onClick={() => {
                                  setSeedForm({ ...seedForm, academic_year: acadLabel });
                                  setShowYearPicker(false);
                                }}
                              >
                                {acadLabel}
                              </button>
                            );
                          })}
                      </div>
                    </div>
                  )}
                </div>

                <label>
                  Total Course Fee (Rs.)
                  <input
                    type="number"
                    min="1"
                    required
                    value={seedForm.total_course_fee}
                    onChange={(e) =>
                      setSeedForm({ ...seedForm, total_course_fee: e.target.value })
                    }
                  />
                </label>
                <label>
                  Installments / Semester
                  <input
                    type="number"
                    min="1"
                    max="12"
                    required
                    value={seedForm.installments_per_sem}
                    onChange={(e) =>
                      setSeedForm({ ...seedForm, installments_per_sem: e.target.value })
                    }
                  />
                </label>
                <button type="submit" className="lms-primary-btn">
                  Generate 4-Semester Plan
                </button>
              </div>

              <div className="lms-seed-split-preview">
                <span>Semester-wise split:</span>
                {seedSemesterPreview.map((item) => (
                  <span key={item.semester_number} className="lms-seed-split-chip">
                    Sem {item.semester_number}:{' '}
                    <strong>Rs. {item.amount.toLocaleString('en-IN')}/-</strong>
                  </span>
                ))}
              </div>
            </form>
          )}

        <div className="lms-payment-card">
          <div className="lms-payment-card-header">
            <h3>
              Payment Details
              {selectedStudentObj
                ? ` — ${[
                  selectedStudentObj.title_prefix,
                  selectedStudentObj.first_name,
                  selectedStudentObj.last_name,
                ]
                  .filter(Boolean)
                  .join(' ')}`
                : ''}
            </h3>
            <span>
              Plan type:{' '}
              <strong>
                {activeSemester === 0
                  ? '4-Semester Course Plan'
                  : `Semester ${activeSemester} Payment`}
              </strong>
            </span>
          </div>

          <div className="lms-payment-card-body">
            <div className="lms-ring-wrapper">
              <svg width="114" height="114" viewBox="0 0 114 114">
                <circle
                  cx="57"
                  cy="57"
                  r={radius}
                  fill="none"
                  stroke="#e2e8f0"
                  strokeWidth="10"
                />
                <circle
                  cx="57"
                  cy="57"
                  r={radius}
                  fill="none"
                  stroke="#3b82f6"
                  strokeWidth="10"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={strokeDashoffset}
                  transform="rotate(-90 57 57)"
                />
              </svg>
              <div className="lms-ring-label">
                <span>{activeSemester === 0 ? 'Course' : `Sem ${activeSemester}`}</span>
                <span>Fees</span>
                <strong>{paymentSummary.pct}%</strong>
              </div>
            </div>

            <div className="lms-amount-stack">
              <div className="lms-amount-box lms-amount-box--muted">
                <span className="lms-amount-title">
                  {activeSemester === 0
                    ? 'Total Course Fees (All 4 Semesters)'
                    : `Semester ${activeSemester} Fee (of Rs. ${fullCourseTotal.toLocaleString('en-IN')}/- Total Course Fee)`}
                </span>
                <strong className="lms-amount-val">
                  Rs. {paymentSummary.total.toLocaleString('en-IN')}/-
                </strong>
              </div>

              <div className="lms-amount-box">
                <span className="lms-amount-title">
                  Paid Amount ({paymentSummary.instPaid} Installment(s) Paid)
                </span>
                <strong className="lms-amount-val">
                  Rs. {paymentSummary.paid.toLocaleString('en-IN')}/-
                </strong>
              </div>

              <div className="lms-amount-box lms-amount-box--balance">
                <div>
                  <span className="lms-amount-title">
                    Balance Amount ({paymentSummary.instPending} Installment(s) Pending)
                  </span>
                  <strong className="lms-amount-val">
                    Rs. {paymentSummary.balance.toLocaleString('en-IN')}/-
                  </strong>
                </div>

                <button
                  type="button"
                  className={`lms-pay-btn ${selectedStudentId && isFeePlanInitialized && (paymentSummary.balance > 0 || isAdmin) ? 'active' : ''
                    }`}
                  disabled={
                    !selectedStudentId ||
                    !isFeePlanInitialized ||
                    (paymentSummary.balance === 0 && !isAdmin)
                  }
                  onClick={() => {
                    const targetSem = activeSemester === 0 ? 1 : activeSemester;
                    setInstallmentForm((prev) => ({
                      ...prev,
                      semester_number: String(targetSem),
                      amount: getSuggestedInstallmentAmount(targetSem),
                    }));
                    setShowPayModal((prev) => !prev);
                  }}
                >
                  Pay
                </button>
              </div>
            </div>
          </div>

          {sortedFeeRecords.length > 0 && (
            <div className="lms-sem-split-grid">
              {sortedFeeRecords.map((rec) => {
                const semNum = Number(rec.semester_number);
                const semTotal = Number(rec.total_fee || 0);
                const semPaid = Number(rec.amount_paid || 0);
                const semBal = Number(rec.pending_fee || 0);
                const isCurrentSem = Number(activeSemester) === semNum;

                return (
                  <button
                    key={rec.id || semNum}
                    type="button"
                    className={`lms-sem-split-card ${isCurrentSem ? 'active' : ''}`}
                    onClick={() => setActiveSemester(semNum)}
                  >
                    <div className="lms-sem-split-top">
                      <span>Semester {semNum}</span>
                      <span
                        className={`lms-sem-split-status ${!isFeePlanInitialized
                          ? 'draft'
                          : semBal <= 0 && semTotal > 0
                            ? 'paid'
                            : 'due'
                          }`}
                      >
                        {!isFeePlanInitialized
                          ? 'Draft'
                          : semBal <= 0 && semTotal > 0
                            ? 'Paid'
                            : `Due: Rs. ${semBal.toLocaleString('en-IN')}`}
                      </span>
                    </div>
                    <strong className="lms-sem-split-amt">
                      Rs. {semTotal.toLocaleString('en-IN')}/-
                    </strong>
                    <span className="lms-sem-split-sub">
                      Paid: Rs. {semPaid.toLocaleString('en-IN')}/-
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {showPayModal && (
          <div className="lms-pay-drawer">
            <div className="lms-pay-drawer-top">
              <h4>
                {isAdmin
                  ? 'Record Student Installment Payment'
                  : 'Scan PhonePe QR or Transfer via SBI to Pay Semester Fee'}
              </h4>
              <button
                type="button"
                className="lms-close-btn"
                onClick={() => setShowPayModal(false)}
              >
                ✕
              </button>
            </div>

            <div className="lms-pay-drawer-grid">
              <div className="lms-qr-preview">
                <img src={ProfStefenSureshPhonepeQr} alt="PhonePe QR Scanner" />
                <p>
                  <strong>SBI Account:</strong> 32055012211 (IFSC: SBIN0002765)
                </p>
              </div>

              {isAdmin ? (
                <form className="lms-inst-form" onSubmit={handleRecordInstallment}>
                  <label>
                    Semester
                    <select
                      value={installmentForm.semester_number}
                      onChange={(e) => {
                        const nextSem = e.target.value;
                        setInstallmentForm({
                          ...installmentForm,
                          semester_number: nextSem,
                          amount: getSuggestedInstallmentAmount(nextSem),
                        });
                      }}
                    >
                      {SEMESTERS.map((s) => (
                        <option key={s} value={s}>
                          Semester {s}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label>
                    Fee Category
                    <select
                      value={installmentForm.fee_category}
                      onChange={(e) =>
                        setInstallmentForm({ ...installmentForm, fee_category: e.target.value })
                      }
                    >
                      <option value="Course Fee">Course Fee</option>
                      <option value="Other">Other</option>
                    </select>
                  </label>

                  <label>
                    Amount (Rs.)
                    <input
                      type="number"
                      min="1"
                      step="0.01"
                      required
                      value={installmentForm.amount}
                      onChange={(e) =>
                        setInstallmentForm({ ...installmentForm, amount: e.target.value })
                      }
                    />
                  </label>

                  <label>
                    Status
                    <select
                      value={installmentForm.status}
                      onChange={(e) =>
                        setInstallmentForm({ ...installmentForm, status: e.target.value })
                      }
                    >
                      <option value="Paid">Paid</option>
                      <option value="Failed">Failed</option>
                      <option value="Pending">Pending</option>
                    </select>
                  </label>

                  <label>
                    Payment Date
                    <input
                      type="date"
                      required
                      value={installmentForm.payment_date}
                      onChange={(e) =>
                        setInstallmentForm({ ...installmentForm, payment_date: e.target.value })
                      }
                    />
                  </label>

                  <label>
                    UPI / UTR Reference
                    <input
                      type="text"
                      placeholder="PhonePe / Bank Ref"
                      value={installmentForm.transaction_ref}
                      onChange={(e) =>
                        setInstallmentForm({
                          ...installmentForm,
                          transaction_ref: e.target.value,
                        })
                      }
                    />
                  </label>

                  <button type="submit" className="lms-primary-btn">
                    Save Installment Entry
                  </button>
                </form>
              ) : (
                <div className="lms-student-pay-note">
                  <p>
                    Scan the PhonePe QR code or transfer to the SBI account above, then share your
                    transaction screenshot/UTR with the CBC office to update your installment status.
                  </p>
                </div>
              )}
            </div>
          </div>
        )}

        <div className="lms-history-section">
          <h3>Payment history &amp; Schedule</h3>
          <div className="lms-history-tabs">
            {['Course Fee', 'Other'].map((tab) => (
              <button
                key={tab}
                type="button"
                className={`lms-history-tab ${historyTab === tab ? 'active' : ''}`}
                onClick={() => setHistoryTab(tab)}
              >
                {tab}
              </button>
            ))}
          </div>

          {loading ? (
            <p className="lms-empty-note">Loading payment history...</p>
          ) : visibleInstallments.length === 0 ? (
            <p className="lms-empty-note">
              No {historyTab.toLowerCase()} installment entries recorded for this selection yet.
            </p>
          ) : (
            <div className="lms-installment-cards">
              {visibleInstallments.map((inst) => {
                const stLower = String(inst.status || 'Paid').toLowerCase();
                return (
                  <div key={inst.id} className="lms-inst-card">
                    <div className="lms-inst-card-top">
                      <span className={`lms-status-dot lms-status-dot--${stLower}`}>
                        ● {inst.status || 'Paid'}
                      </span>
                    </div>

                    <h4 className="lms-inst-title">
                      {inst.installment_no === 1
                        ? 'Course fees (Installment,EMI,Downpayment)'
                        : `Installment ${inst.installment_no}`}{' '}
                      <span className="lms-sem-chip">Sem {inst.semester_number}</span>
                    </h4>

                    <div className="lms-inst-card-bottom">
                      <div>
                        <p>
                          Payment Date{' '}
                          <strong>{String(inst.payment_date).slice(0, 10)}</strong>
                        </p>
                        <p>
                          Payment{' '}
                          <strong>Rs. {Number(inst.amount).toLocaleString('en-IN')}/-</strong>
                        </p>
                      </div>

                      {stLower === 'paid' && (
                        <button
                          type="button"
                          className="lms-receipt-btn"
                          title="Export PDF Receipt"
                          onClick={() => handleDownloadReceiptPdf(inst)}
                        >
                          ↓
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* ==================== STAFF OVERVIEW: PENDING VS PAID STUDENTS (AT END OF SCREEN) ==================== */}
      {isStaff && (
        <div className="lms-overview-card lms-overview-card--bottom">
          <div className="lms-overview-header">
            <div>
              <h3>Student Fee Payment Status Overview</h3>
              <p className="lms-overview-subtitle">
                Showing{' '}
                {activeSemester === 0
                  ? 'all 4 semesters combined'
                  : `Semester ${activeSemester}`}{' '}
                for {selectedCourse === 'ALL' ? 'all fee-applicable courses' : selectedCourse}
                {selectedBatch !== 'ALL' ? ` (${selectedBatch})` : ''}. Click any student row to
                view or record payments.
              </p>
            </div>

            <div className="lms-overview-actions">
              <input
                type="search"
                className="lms-overview-search"
                placeholder="Filter list by name, ID, phone..."
                value={overviewSearch}
                onChange={(e) => setOverviewSearch(e.target.value)}
                aria-label="Filter student fee overview list"
              />

              <button
                type="button"
                className="lms-export-pdf-btn"
                onClick={handleExportOverviewPdf}
                disabled={filteredOverviewRows.length === 0}
              >
                Export PDF
              </button>
            </div>
          </div>

          <div
            className="lms-status-filter-pills"
            role="group"
            aria-label="Filter by payment status"
          >
            <button
              type="button"
              className={`lms-filter-pill ${overviewStatusFilter === 'all' ? 'active' : ''}`}
              onClick={() => setOverviewStatusFilter('all')}
            >
              All Students ({overviewCounts.all})
            </button>
            <button
              type="button"
              className={`lms-filter-pill lms-filter-pill--pending ${overviewStatusFilter === 'pending' ? 'active' : ''
                }`}
              onClick={() => setOverviewStatusFilter('pending')}
            >
              Pending ({overviewCounts.pending})
            </button>
            <button
              type="button"
              className={`lms-filter-pill lms-filter-pill--paid ${overviewStatusFilter === 'paid' ? 'active' : ''
                }`}
              onClick={() => setOverviewStatusFilter('paid')}
            >
              Fully Paid ({overviewCounts.paid})
            </button>
            <button
              type="button"
              className={`lms-filter-pill lms-filter-pill--uninit ${overviewStatusFilter === 'uninitialized' ? 'active' : ''
                }`}
              onClick={() => setOverviewStatusFilter('uninitialized')}
            >
              Plan Not Set ({overviewCounts.uninitialized})
            </button>
          </div>

          {filteredOverviewRows.length === 0 ? (
            <p className="lms-empty-note">
              No students match the selected course, batch, or payment status filter.
            </p>
          ) : (
            <div className="lms-overview-table-wrap">
              <table className="lms-overview-table">
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Student Name</th>
                    <th>Course / Batch</th>
                    <th>Total Fee</th>
                    <th>Paid</th>
                    <th>Pending Balance</th>
                    <th>Status</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredOverviewRows.map((row) => {
                    const isSelected = String(row.id) === String(selectedStudentId);
                    return (
                      <tr
                        key={row.id}
                        className={`lms-overview-row ${isSelected ? 'selected' : ''}`}
                        onClick={() => handleSelectStudentFromOverview(row.student)}
                      >
                        <td className="lms-td-id">{row.id}</td>
                        <td className="lms-td-name">
                          <strong>{row.fullName}</strong>
                          <span>{row.phone}</span>
                        </td>
                        <td>
                          <span className="lms-course-tag">{row.course}</span>
                          <span className="lms-batch-sub">{row.batch}</span>
                        </td>
                        <td className="lms-td-num">Rs. {row.total.toLocaleString('en-IN')}</td>
                        <td className="lms-td-num lms-td-paid">
                          Rs. {row.paid.toLocaleString('en-IN')}
                        </td>
                        <td className="lms-td-num lms-td-balance">
                          Rs. {row.balance.toLocaleString('en-IN')}
                        </td>
                        <td>
                          {row.paymentState === 'paid' && (
                            <span className="lms-status-badge lms-status-badge--paid">
                              Fully Paid
                            </span>
                          )}
                          {row.paymentState === 'pending' && (
                            <span className="lms-status-badge lms-status-badge--pending">
                              Pending ({row.instPending} left)
                            </span>
                          )}
                          {row.paymentState === 'uninitialized' && (
                            <span className="lms-status-badge lms-status-badge--uninit">
                              Not Set
                            </span>
                          )}
                        </td>
                        <td>
                          <button
                            type="button"
                            className="lms-row-select-btn"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleSelectStudentFromOverview(row.student);
                            }}
                          >
                            {isSelected ? 'Selected' : 'Manage'}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}