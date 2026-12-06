/**
 * ============================================================================
 * @file src/components/Header.jsx
 * @description Compact CBC Management sub-navigation header bar preserving the
 *              dark navy rounded pill buttons, blue active tab highlight, and
 *              pending admission banner without redundant top headings/subtitles.
 * ============================================================================
 */

import React from 'react';
import './Header.css';

export default function Header({
  activeScreen,
  setActiveScreen,
  currentUser,
  isBatchAdmitted = false,
}) {
  const userRole = (
    currentUser?.role || (currentUser?.is_anonymous ? 'anonymous' : '')
  ).toLowerCase();

  const isStaff = ['admin', 'faculty'].includes(userRole);
  const isGuest = userRole === 'anonymous';
  const canViewAdmittedTabs = isStaff || (userRole === 'student' && isBatchAdmitted);
  const showPendingBanner = userRole === 'student' && !isBatchAdmitted;

  return (
    <header className="cbc-mgmt-header">
      <div className="cbc-mgmt-header-inner">
        <nav className="cbc-mgmt-tabs" aria-label="CBC Management Navigation">
          <button
            type="button"
            className={`cbc-mgmt-tab ${activeScreen === 'creation' ? 'active' : ''}`}
            onClick={() => setActiveScreen('creation')}
          >
            1. Student Details Creation
          </button>

          {canViewAdmittedTabs && (
            <button
              type="button"
              className={`cbc-mgmt-tab ${activeScreen === 'academics' ? 'active' : ''}`}
              onClick={() => setActiveScreen('academics')}
            >
              2. Academic Evaluations
            </button>
          )}

          {(isStaff || userRole === 'student') && (
            <button
              type="button"
              className={`cbc-mgmt-tab ${activeScreen === 'examinationScore' ? 'active' : ''}`}
              onClick={() => setActiveScreen('examinationScore')}
            >
              3. Examination Score
            </button>
          )}

          {canViewAdmittedTabs && (
            <button
              type="button"
              className={`cbc-mgmt-tab ${activeScreen === 'stayCalendar' ? 'active' : ''}`}
              onClick={() => setActiveScreen('stayCalendar')}
            >
              4. Campus Accommodation
            </button>
          )}

          {(canViewAdmittedTabs || isGuest) && (
            <button
              type="button"
              className={`cbc-mgmt-tab ${activeScreen === 'fees' ? 'active' : ''}`}
              onClick={() => setActiveScreen('fees')}
            >
              5. Fee Payments
            </button>
          )}

          {isStaff && (
            <button
              type="button"
              className={`cbc-mgmt-tab ${activeScreen === 'facultyResources' ? 'active' : ''}`}
              onClick={() => setActiveScreen('facultyResources')}
            >
              6. Faculty Resources
            </button>
          )}
        </nav>

        {showPendingBanner && (
          <div className="cbc-mgmt-pending-banner" role="status">
            Pending Admin Batch Admission: Once an Admin admits you into a batch, Academic
            Evaluations and Campus Accommodation unlock.
          </div>
        )}
      </div>
    </header>
  );
}