/**
 * ============================================================================
 * @file src/components/AdmissionsPopup.jsx
 * @description Floating Admissions Announcement popup that docks into the top
 *              Navbar next to Donate when minimized or when clicking
 *              "View All Courses & Syllabus".
 * ============================================================================
 */

import React, { useState } from 'react';
import './AdmissionsPopup.css';

const REGISTRATION_FORM_URL =
  process.env.REACT_APP_REGISTRATION_FORM_URL ||
  'https://docs.google.com/forms/d/e/1FAIpQLSfvmAM9HIiiEySdGDL2gsASVTzzuC5-j5hqidx-BxnSQUA3Uw/viewform?usp=header';

export default function AdmissionsPopup({
  onExploreCourses,
  isMinimized,
  onMinimize,
  onExpand,
}) {
  // Fallback internal state if controlled props are not passed from App.js
  const [internalDismissed, setInternalDismissed] = useState(false);

  const isControlled = typeof isMinimized === 'boolean';
  const minimized = isControlled ? isMinimized : internalDismissed;

  const handleMinimize = () => {
    if (typeof onMinimize === 'function') {
      onMinimize();
    } else {
      setInternalDismissed(true);
    }
  };

  const handleExpand = () => {
    if (typeof onExpand === 'function') {
      onExpand();
    } else {
      setInternalDismissed(false);
    }
  };

  const handleExploreCoursesClick = () => {
    handleMinimize();
    if (typeof onExploreCourses === 'function') {
      onExploreCourses();
    }
  };

  // When controlled by App.js, the minimized pill renders inside Navbar next to Donate
  if (minimized) {
    if (isControlled) {
      return null;
    }

    return (
      <button
        type="button"
        className="cbc-admissions-reopen-btn"
        onClick={handleExpand}
        aria-label="Open Admissions Popup"
      >
        <span className="cbc-reopen-dot" aria-hidden="true" />
        Admissions Open
      </button>
    );
  }

  return (
    <aside
      className="cbc-admissions-popup"
      role="region"
      aria-label="Admissions Announcement"
    >
      {/* Top gradient accent bar */}
      <div className="cbc-popup-top-accent" aria-hidden="true" />

      <button
        type="button"
        className="cbc-popup-close-btn"
        onClick={handleMinimize}
        aria-label="Minimize admissions popup to top menu"
        title="Minimize to Top Menu"
      >
        ✕
      </button>

      <div className="cbc-popup-body">
        <div className="cbc-popup-status-pill">
          <span className="cbc-popup-status-dot" aria-hidden="true" />
          NOW ENROLLING • 2026 – 2027
        </div>

        <h3 className="cbc-popup-title">
          Admissions Open for Online &amp; Campus Programmes
        </h3>

        <p className="cbc-popup-description">
          Join our theology programmes: <strong>BTC, D.Th, B.Th, M.Min / M.Div</strong> and{' '}
          <strong>M.Th</strong> (English, Telugu, Kannada &amp; Hindi).
        </p>

        <div className="cbc-popup-highlight-box">
          <span aria-hidden="true">✅</span>
          <span>
            Free Admission, Tuition &amp; Study Books for{' '}
            <strong>BTC (Certificate in Bible Training Course)</strong>
          </span>
        </div>

        <a
          href={REGISTRATION_FORM_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="cbc-popup-cta-btn"
        >
          APPLY NOW <span aria-hidden="true">›</span>
        </a>

        {typeof onExploreCourses === 'function' && (
          <button
            type="button"
            className="cbc-popup-secondary-link"
            onClick={handleExploreCoursesClick}
          >
            View All Courses &amp; Syllabus
          </button>
        )}

        <p className="cbc-popup-footer">
          Queries? Call <a href="tel:+918074852725">+91 8074852725</a> •{' '}
          <a href="mailto:cbc4abc@gmail.com">cbc4abc@gmail.com</a>
        </p>
      </div>
    </aside>
  );
}