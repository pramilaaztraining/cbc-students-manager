/**
 * ============================================================================
 * @file src/components/Header.jsx
 * @description Role- and approval-aware CBC Management sub-navigation bar:
 *              - Students with Pending Approval: Registration (1) & Fee Payments (6) only
 *              - Approved Students: All screens (1–4, 6)
 *              - Faculty: Screens (1–6) including Faculty Resources (5)
 *              - Admin: Screens (1–6) plus Admin-only Batches tab (7)
 *              - Clicking any tab immediately minimizes AdmissionsPopup and
 *                collapses CbcChatbot into its launcher pill.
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
  onMinimizeAdmissions,
  onMinimizePopups,
}) {
  const userRole = (
    currentUser?.role || (currentUser?.is_anonymous ? 'anonymous' : '')
  ).toLowerCase();

  const isAdmin = userRole === 'admin';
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

  const canViewApprovedStudentTabs = isStaff || isStudentApproved;
  const canViewFeePayments = isStaff || isStudent || isGuest;
  const showPendingBanner = isStudent && !isStudentApproved;

  // Minimize both floating popups and switch to the selected management screen
  const handleTabClick = (e) => {
    const screen = e.currentTarget.dataset.screen;
    if (typeof onMinimizePopups === 'function') {
      onMinimizePopups();
    } else if (typeof onMinimizeAdmissions === 'function') {
      onMinimizeAdmissions();
    }
    if (screen && typeof setActiveScreen === 'function') {
      setActiveScreen(screen);
    }
  };

  return (
    <header className="cbc-mgmt-header">
      <div className="cbc-mgmt-header-inner">
        <nav className="cbc-mgmt-tabs" aria-label="CBC Management Navigation">
          {/* 1. Student Details Creation — All roles */}
          <button
            type="button"
            data-screen="creation"
            className={`cbc-mgmt-tab ${activeScreen === 'creation' ? 'active' : ''}`}
            onClick={handleTabClick}
          >
            1. Student Details Creation
          </button>

          {/* 2. Academic Evaluations — Approved Students, Admin & Faculty */}
          {canViewApprovedStudentTabs && (
            <button
              type="button"
              data-screen="academics"
              className={`cbc-mgmt-tab ${activeScreen === 'academics' ? 'active' : ''}`}
              onClick={handleTabClick}
            >
              2. Academic Evaluations
            </button>
          )}

          {/* 3. Examination Score — Approved Students, Admin & Faculty */}
          {canViewApprovedStudentTabs && (
            <button
              type="button"
              data-screen="examinationScore"
              className={`cbc-mgmt-tab ${activeScreen === 'examinationScore' ? 'active' : ''}`}
              onClick={handleTabClick}
            >
              3. Examination Score
            </button>
          )}

          {/* 4. Campus Accommodation — Approved Students, Admin & Faculty */}
          {canViewApprovedStudentTabs && (
            <button
              type="button"
              data-screen="stayCalendar"
              className={`cbc-mgmt-tab ${activeScreen === 'stayCalendar' ? 'active' : ''}`}
              onClick={handleTabClick}
            >
              4. Campus Accommodation
            </button>
          )}

          {/* 5. Faculty Resources — Admin & Faculty only */}
          {isStaff && (
            <button
              type="button"
              data-screen="facultyResources"
              className={`cbc-mgmt-tab ${activeScreen === 'facultyResources' ? 'active' : ''}`}
              onClick={handleTabClick}
            >
              5. Faculty Resources
            </button>
          )}

          {/* 6. Fee Payments — Pending & Approved Students, Guests, Admin & Faculty */}
          {canViewFeePayments && (
            <button
              type="button"
              data-screen="fees"
              className={`cbc-mgmt-tab ${activeScreen === 'fees' ? 'active' : ''}`}
              onClick={handleTabClick}
            >
              6. Fee Payments
            </button>
          )}

          {/* 7. Batches (Admin) — Admin only */}
          {isAdmin && (
            <button
              type="button"
              data-screen="adminBatches"
              className={`cbc-mgmt-tab ${activeScreen === 'adminBatches' ? 'active' : ''}`}
              onClick={handleTabClick}
            >
              7. Batches (Admin)
            </button>
          )}
        </nav>

        {showPendingBanner && (
          <div className="cbc-mgmt-pending-banner" role="status">
            Pending Office Approval: You currently have access to Student Details
            Creation and Fee Payments. Once approved, Academic Evaluations,
            Examination Score, and Campus Accommodation will unlock.
          </div>
        )}
      </div>
    </header>
  );
}