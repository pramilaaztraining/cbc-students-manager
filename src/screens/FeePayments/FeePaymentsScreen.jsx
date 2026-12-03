/**
 * @file src/screens/FeePayments/FeePaymentsScreen.jsx
 * @description 4-Semester Student Course Fee, Installment Schedule & Courseware Portal.
 */

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import StudentSearchSelect from '../../components/CommonScreenComponents/StudentSearchSelect';
import './FeePaymentsScreen.css';
import { ProfStefenSureshPhonepeQr } from '../../assets/images';

const COURSES = ['BTC', 'D.Th', 'B.Th', 'M.Min / M.Div', 'M.Th'];
const SEMESTERS = [1, 2, 3, 4];

export default function FeePaymentsScreen({
  userRole = 'guest',
  currentUser = null,
  ownStudentRecord = null,
  authorizedApiFetch = fetch,
}) {
  const isAdmin = String(userRole).toLowerCase() === 'admin';
  const isStaff = ['admin', 'faculty'].includes(String(userRole).toLowerCase());

  const [students, setStudents] = useState([]);
  const [selectedCourse, setSelectedCourse] = useState(ownStudentRecord?.course || 'BTC');
  const [selectedBatch, setSelectedBatch] = useState('ALL');
  const [selectedStudentId, setSelectedStudentId] = useState(
    ownStudentRecord?.id ? String(ownStudentRecord.id) : ''
  );

  // Main view: 'payment' | 'courseware'
  const [activeView, setActiveView] = useState('payment');
  // Semester tab: 0 = All 4 Semesters, 1..4 = Specific Semester
  const [activeSemester, setActiveSemester] = useState(1);
  // Payment history tab: 'Course Fee' | 'Other'
  const [historyTab, setHistoryTab] = useState('Course Fee');

  const [feeRecords, setFeeRecords] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusMsg, setStatusMsg] = useState({ type: '', text: '' });

  // Pay modal (shows PhonePe QR to students, or installment entry to Admin)
  const [showPayModal, setShowPayModal] = useState(false);
  const [seedForm, setSeedForm] = useState({
    academic_year: '2026-27',
    per_semester_fee: '15300',
    installments_per_sem: '4',
  });
  const [installmentForm, setInstallmentForm] = useState({
    semester_number: '1',
    amount: '3825',
    payment_mode: 'UPI / PhonePe',
    transaction_ref: '',
    payment_date: new Date().toISOString().slice(0, 10),
    fee_category: 'Course Fee',
    status: 'Paid',
    remarks: '',
  });

  // Load students list for staff
  useEffect(() => {
    if (!isStaff) {
      if (ownStudentRecord) {
        setStudents([ownStudentRecord]);
        setSelectedStudentId(String(ownStudentRecord.id));
        if (ownStudentRecord.course) setSelectedCourse(ownStudentRecord.course);
      }
      return;
    }

    let isMounted = true;
    (async () => {
      try {
        const res = await authorizedApiFetch('/api/students');
        if (!res.ok) return;
        const data = await res.json();
        const list = Array.isArray(data) ? data : data.students || [];
        if (isMounted) {
          setStudents(list);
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
    const set = new Set(COURSES);
    students.forEach((s) => {
      if (s.course && String(s.course).trim()) {
        set.add(String(s.course).trim());
      }
    });
    return Array.from(set);
  }, [students]);

  const courseMatchedStudents = useMemo(() => {
    return students.filter(
      (s) => String(s.course || '').trim().toUpperCase() === String(selectedCourse).trim().toUpperCase()
    );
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

  // Fetch fees & 4-semester curriculum
  const loadPortalData = useCallback(async () => {
    setLoading(true);
    try {
      const feeUrl = selectedStudentId
        ? `/api/fees?studentId=${encodeURIComponent(selectedStudentId)}`
        : `/api/fees?course=${encodeURIComponent(selectedCourse)}`;

      const [feesRes, currRes] = await Promise.all([
        authorizedApiFetch(feeUrl),
        authorizedApiFetch(`/api/course-curriculum?course=${encodeURIComponent(selectedCourse)}`),
      ]);

      if (!feesRes.ok || !currRes.ok) {
        throw new Error('Failed to load fee or curriculum records');
      }

      const feesData = await feesRes.json();
      const currData = await currRes.json();

      setFeeRecords(Array.isArray(feesData.records) ? feesData.records : []);
      setSubjects(Array.isArray(currData.subjects) ? currData.subjects : []);
    } catch (err) {
      console.error('Error loading 4-semester course records:', err);
      setStatusMsg({ type: 'error', text: 'Unable to load 4-semester course records.' });
    } finally {
      setLoading(false);
    }
  }, [selectedStudentId, selectedCourse, authorizedApiFetch]);

  useEffect(() => {
    loadPortalData();
  }, [loadPortalData]);

  // Aggregate 4-semester or single-semester fee totals
  const activeFeeRecords = useMemo(() => {
    if (activeSemester === 0) return feeRecords;
    return feeRecords.filter((r) => Number(r.semester_number) === Number(activeSemester));
  }, [feeRecords, activeSemester]);

  const paymentSummary = useMemo(() => {
    const totals = activeFeeRecords.reduce(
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
    const pct = totals.total > 0 ? Math.min(100, Math.round((totals.paid / totals.total) * 100)) : 0;
    return { ...totals, pct };
  }, [activeFeeRecords]);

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

  // Subjects for selected semester (defaults to Semester 1 if All is active)
  const semesterSubjects = useMemo(() => {
    const sem = activeSemester === 0 ? 1 : activeSemester;
    return subjects.filter((s) => Number(s.semester_number) === Number(sem));
  }, [subjects, activeSemester]);

  const handleInitialize4Semesters = async (e) => {
    e.preventDefault();
    if (!selectedStudentId) return;
    setStatusMsg({ type: '', text: '' });

    try {
      const res = await authorizedApiFetch('/api/fees/seed-4-semesters', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          student_id: selectedStudentId,
          ...seedForm,
        }),
      });
      const data = await res.json();
      if (!data.success) {
        setStatusMsg({ type: 'error', text: data.message || 'Could not generate fee plan.' });
        return;
      }
      setStatusMsg({
        type: 'success',
        text: '4-Semester fee structure generated successfully!',
      });
      loadPortalData();
    } catch (err) {
      setStatusMsg({ type: 'error', text: 'Failed to generate 4-semester plan.' });
    }
  };

  const handleRecordInstallment = async (e) => {
    e.preventDefault();
    const targetSem = Number(installmentForm.semester_number);
    const semRecord = feeRecords.find((r) => Number(r.semester_number) === targetSem);
    if (!semRecord) {
      setStatusMsg({
        type: 'error',
        text: `Semester ${targetSem} fee plan not initialized yet. Click "Generate 4-Semester Fee Plan" first.`,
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

  const handleDownloadReceipt = (inst) => {
    const studentObj = students.find((s) => String(s.id) === String(selectedStudentId));
    const studentName = studentObj
      ? `${studentObj.title_prefix || ''} ${studentObj.first_name || ''} ${studentObj.last_name || ''}`.trim()
      : 'Student';

    const receiptText = [
      'CHRIST BIBLE COLLEGE (CBC) — FEE PAYMENT RECEIPT',
      '==================================================',
      `Student Name   : ${studentName}`,
      `Course         : ${selectedCourse}`,
      `Semester       : Semester ${inst.semester_number}`,
      `Installment    : Installment #${inst.installment_no} (${inst.fee_category || 'Course Fee'})`,
      `Amount         : Rs. ${Number(inst.amount).toLocaleString('en-IN')}/-`,
      `Payment Date   : ${String(inst.payment_date).slice(0, 10)}`,
      `Payment Mode   : ${inst.payment_mode}`,
      `Transaction Ref: ${inst.transaction_ref || 'N/A'}`,
      `Status         : ${inst.status || 'Paid'}`,
      '==================================================',
    ].join('\n');

    const blob = new Blob([receiptText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `CBC-Sem${inst.semester_number}-Inst${inst.installment_no}-Receipt.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // SVG Ring math
  const radius = 44;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (paymentSummary.pct / 100) * circumference;

  return (
    <div className="lms-portal-wrapper">
      {/* Single-Line Course + Batch + Student Selector Bar */}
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
                    ? `No students in ${selectedCourse}`
                    : `Search student in ${selectedCourse}...`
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

      {/* Unified View & Semester Navigation Card (Payment & Courseware Only) */}
      <div className="lms-nav-card">
        <div className="lms-nav-card-top">
          <div className="lms-section-switcher" role="tablist" aria-label="Portal Section">
            <button
              type="button"
              className={`lms-section-btn ${activeView === 'payment' ? 'active' : ''}`}
              onClick={() => {
                setStatusMsg({ type: '', text: '' });
                setActiveView('payment');
              }}
            >
              Payment
            </button>
            <button
              type="button"
              className={`lms-section-btn ${activeView === 'courseware' ? 'active' : ''}`}
              onClick={() => {
                setStatusMsg({ type: '', text: '' });
                if (activeSemester === 0) setActiveSemester(1);
                setActiveView('courseware');
              }}
            >
              Courseware
            </button>
          </div>

          <span className="lms-nav-context-badge">
            {selectedCourse} • {activeSemester === 0 ? 'All 4 Semesters' : `Semester ${activeSemester}`}
          </span>
        </div>

        {/* Semester Underline Tabs */}
        <div className="lms-semester-tabs" role="tablist" aria-label="Select Semester">
          {activeView === 'payment' && (
            <button
              type="button"
              className={`lms-sem-tab ${activeSemester === 0 ? 'active' : ''}`}
              onClick={() => setActiveSemester(0)}
            >
              All 4 Semesters
            </button>
          )}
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
      </div>

      {statusMsg.text && (
        <div className={`lms-alert lms-alert--${statusMsg.type}`}>{statusMsg.text}</div>
      )}

      {/* ==================== VIEW 1: PAYMENT DETAILS & SCHEDULE ==================== */}
      {activeView === 'payment' && (
        <div className="lms-payment-view">
          {isAdmin && selectedStudentId && feeRecords.length === 0 && (
            <form className="lms-seed-box" onSubmit={handleInitialize4Semesters}>
              <h4>Initialize 4-Semester Fee Schedule for Selected Student ({selectedCourse})</h4>
              <div className="lms-seed-row">
                <label>
                  Academic Year
                  <input
                    type="text"
                    value={seedForm.academic_year}
                    onChange={(e) => setSeedForm({ ...seedForm, academic_year: e.target.value })}
                  />
                </label>
                <label>
                  Fee Per Semester (Rs.)
                  <input
                    type="number"
                    min="1"
                    required
                    value={seedForm.per_semester_fee}
                    onChange={(e) =>
                      setSeedForm({ ...seedForm, per_semester_fee: e.target.value })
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
            </form>
          )}

          <div className="lms-payment-card">
            <div className="lms-payment-card-header">
              <h3>Payment Details</h3>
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
                  <span>Course</span>
                  <span>Fees</span>
                  <strong>{paymentSummary.pct}%</strong>
                </div>
              </div>

              <div className="lms-amount-stack">
                <div className="lms-amount-box lms-amount-box--muted">
                  <span className="lms-amount-title">Total Course Fees</span>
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
                    className={`lms-pay-btn ${paymentSummary.balance > 0 || isAdmin ? 'active' : ''}`}
                    disabled={paymentSummary.balance === 0 && !isAdmin}
                    onClick={() => {
                      setInstallmentForm((prev) => ({
                        ...prev,
                        semester_number: String(activeSemester === 0 ? 1 : activeSemester),
                      }));
                      setShowPayModal((prev) => !prev);
                    }}
                  >
                    Pay
                  </button>
                </div>
              </div>
            </div>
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
                        onChange={(e) =>
                          setInstallmentForm({ ...installmentForm, semester_number: e.target.value })
                        }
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
                            Payment <strong>Rs. {Number(inst.amount).toLocaleString('en-IN')}/-</strong>
                          </p>
                        </div>

                        {stLower === 'paid' && (
                          <button
                            type="button"
                            className="lms-receipt-btn"
                            title="Download Receipt"
                            onClick={() => handleDownloadReceipt(inst)}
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
      )}

      {/* ==================== VIEW 2: COURSEWARE (4 SEMESTERS) ==================== */}
      {activeView === 'courseware' && (
        <div className="lms-courseware-view">
          <p className="lms-subject-count">Total Subjects : {semesterSubjects.length}</p>
          <div className="lms-subject-cards">
            {semesterSubjects.map((subj) => (
              <div key={subj.id} className="lms-courseware-card">
                <span className="lms-not-started">● Not Started</span>
                <h4>{subj.subject_name}</h4>
                <div className="lms-pill-row">
                  <span className="lms-orange-pill">Chapters {subj.chapters_count}</span>
                  <span className="lms-orange-pill">Assignments {subj.assignments_count}</span>
                </div>
                <div className="lms-progress-bar" />
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}