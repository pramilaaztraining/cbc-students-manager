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
  const isStudent = userRole === 'student';

  // Build visible CBC Manager tabs based on role and Admin batch admission status
  const navItems = [
    {
      id: 'creation',
      label: '1. Student Details Creation',
      visible: true,
    },
    {
      id: 'academics',
      label: '2. Academic Evaluations',
      visible: isStaff || (isStudent && isBatchAdmitted),
    },
    {
      id: 'stayCalendar',
      label: '3. Post-Graduation Stay',
      visible: isStaff || (isStudent && isBatchAdmitted),
    },
    {
      id: 'examinationScore',
      label: '4. Examination Score',
      visible: isStaff || isStudent,
    },
  ].filter((item) => item.visible);

  return (
    <header className="cbc-manager-header">
      <div className="cbc-manager-header-inner">
        <div className="cbc-manager-title-block">
          <h2 className="cbc-manager-title">CBC Management</h2>
          <p className="cbc-manager-subtitle">
            Student Academic Records &amp; Campus Accommodation Management (విద్యార్థుల రికార్డుల నిర్వహణ)
          </p>
        </div>

        <nav className="cbc-manager-tabs" aria-label="CBC Manager Sections">
          {navItems.map((tab) => {
            const isActive = activeScreen === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveScreen(tab.id)}
                className={`cbc-manager-tab-btn ${isActive ? 'active' : ''}`}
              >
                {tab.label}
              </button>
            );
          })}
        </nav>

        {isStudent && !isBatchAdmitted && (
          <div className="cbc-admission-notice">
            Pending Admin Batch Admission: Once an Admin admits you into a batch, full student pages in CBC Manager unlock.
          </div>
        )}
      </div>
    </header>
  );
}