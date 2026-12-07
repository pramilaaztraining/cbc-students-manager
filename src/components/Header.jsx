/**
 * ============================================================================
 * @file src/components/Header.jsx
 * @description Role- and approval-aware CBC Management sub-navigation bar:
 *              - Students with Pending Approval: Registration (1) & Fee Payments (6) only
 *              - Approved Students: All screens (1–6) except Faculty Resources (7)
 *              - Admin & Faculty: All screens (1–7)
 * ============================================================================
 */

import React from 'react';
import './Header.css';

export default function Header({
  activeScreen,
  setActiveScreen,
  currentUser,
  isBatchAdmitted = false,
  isApproved = false,
  studentRecord = null,
}) {
  const userRole = (
    currentUser?.role || (currentUser?.is_anonymous ? 'anonymous' : '')
  ).toLowerCase();

  const isStaff = ['admin', 'faculty'].includes(userRole);
  const isStudent = userRole === 'student';
  const isGuest = userRole === 'anonymous';

  // Resolve student approval from explicit prop, user payload, or linked student record
  const rawDecision = String(
    studentRecord?.office_decision ??
      currentUser?.office_decision ??
      currentUser?.approval_status ??
      ''
  )
    .trim()
    .toLowerCase();

  const isStudentApproved =
    isStudent &&
    (Boolean(isApproved) ||
      Boolean(isBatchAdmitted) ||
      Boolean(studentRecord?.is_batch_admitted) ||
      Boolean(currentUser?.is_batch_admitted) ||
      rawDecision === 'approved');

  // Approved students and staff can view Academic Evaluations, Semester Assignments, Exam Score, & Accommodation
  const canViewApprovedStudentTabs = isStaff || isStudentApproved;
  // Pending-approval students (plus approved students, staff, and guests) can access Fee Payments
  const canViewFeePayments = isStaff || isStudent || isGuest;
  const showPendingBanner = isStudent && !isStudentApproved;

  return (
    <header className="cbc-mgmt-header">
      <div className="cbc-mgmt-header-inner">
        <nav className="cbc-mgmt-tabs" aria-label="CBC Management Navigation">
          {/* 1. Student Details Creation — All roles */}
          <button
            type="button"
            className={`cbc-mgmt-tab ${activeScreen === 'creation' ? 'active' : ''}`}
            onClick={() => setActiveScreen('creation')}
          >
            1. Student Details Creation
          </button>

          {/* 2. Academic Evaluations — Approved Students, Admin & Faculty */}
          {canViewApprovedStudentTabs && (
            <button
              type="button"
              className={`cbc-mgmt-tab ${activeScreen === 'academics' ? 'active' : ''}`}
              onClick={() => setActiveScreen('academics')}
            >
              2. Academic Evaluations
            </button>
          )}

          {/* 3. Semester Assignments — Approved Students, Admin & Faculty 
          {canViewApprovedStudentTabs && (
            <button
              type="button"
              className={`cbc-mgmt-tab ${
                activeScreen === 'semesterAssignments' ? 'active' : ''
              }`}
              onClick={() => setActiveScreen('semesterAssignments')}
            >
              3. Semester Assignments
            </button>
          )}
          */}

          {/* 4. Examination Score — Approved Students, Admin & Faculty */}
          {canViewApprovedStudentTabs && (
            <button
              type="button"
              className={`cbc-mgmt-tab ${activeScreen === 'examinationScore' ? 'active' : ''}`}
              onClick={() => setActiveScreen('examinationScore')}
            >
              3. Examination Score
            </button>
          )}

          {/* 5. Campus Accommodation — Approved Students, Admin & Faculty */}
          {canViewApprovedStudentTabs && (
            <button
              type="button"
              className={`cbc-mgmt-tab ${activeScreen === 'stayCalendar' ? 'active' : ''}`}
              onClick={() => setActiveScreen('stayCalendar')}
            >
              4. Campus Accommodation
            </button>
          )}

          {/* 6. Fee Payments — Pending & Approved Students, Guests, Admin & Faculty */}
          {canViewFeePayments && (
            <button
              type="button"
              className={`cbc-mgmt-tab ${activeScreen === 'fees' ? 'active' : ''}`}
              onClick={() => setActiveScreen('fees')}
            >
              6. Fee Payments
            </button>
          )}

          {/* 7. Faculty Resources — Admin & Faculty only */}
          {isStaff && (
            <button
              type="button"
              className={`cbc-mgmt-tab ${activeScreen === 'facultyResources' ? 'active' : ''}`}
              onClick={() => setActiveScreen('facultyResources')}
            >
              5. Faculty Resources
            </button>
          )}
        </nav>

        {showPendingBanner && (
          <div className="cbc-mgmt-pending-banner" role="status">
            Pending Office Approval: You currently have access to Student Details Creation and
            Fee Payments. Once approved, Academic Evaluations, Semester Assignments, Examination
            Score, and Campus Accommodation will unlock.
          </div>
        )}
      </div>
    </header>
  );
}