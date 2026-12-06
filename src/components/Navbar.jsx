/**
 * ============================================================================
 * Top Floating Navigation Bar
 * ============================================================================
 * Menu Order:
 *   HOME | ABOUT ▾ | COURSES | BATCHES | CONTACT | DONATE | [ADMISSIONS OPEN] | CBC MANAGER
 *
 * Behavior:
 *  - All public pages navigate directly without requiring login.
 *  - When AdmissionsPopup is minimized, its "Admissions Open" pill docks right
 *    next to the DONATE link and expands the popup when clicked.
 *  - Clicking "CBC MANAGER" (at the end) opens the Login screen if no user
 *    is currently authenticated, or navigates to Student Creation ('creation')
 *    when logged in.
 * ============================================================================
 */

import React from 'react';
import './Navbar.css';
import { cbcLogo } from '../assets/images';

export default function Navbar({
  activeScreen,
  setCurrentScreen,
  currentUser,
  isAdmissionsMinimized = false,
  onExpandAdmissions,
}) {
  const isManagerActive = [
    'creation',
    'academics',
    'examinationScore',
    'stayCalendar',
    'fees',
    'facultyResources',
    'login',
  ].includes(activeScreen);

  const handleManagerClick = () => {
    if (typeof setCurrentScreen === 'function') {
      setCurrentScreen(currentUser ? 'creation' : 'login');
    }
  };

  return (
    <header className="floating-navbar-wrapper">
      <div className="floating-nav-container">
        {/* Brand Logo & Title */}
        <div
          className="nav-brand-section"
          onClick={() => setCurrentScreen('home')}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              setCurrentScreen('home');
            }
          }}
        >
          <img
            src={cbcLogo}
            alt="Christ Bible College Logo"
            className="nav-logo-img"
          />
          <div className="nav-brand-titles">
            <span className="nav-brand-main">CHRIST BIBLE COLLEGE(CBC), Bangalore</span>
            <span className="nav-brand-sub">Love. Serve. Share.</span>
          </div>
        </div>

        {/* Navigation Menu Links (CBC MANAGER placed at the end) */}
        <nav className="nav-links-section" aria-label="Primary Navigation">
          <button
            type="button"
            onClick={() => setCurrentScreen('home')}
            className={`nav-item nav-btn-reset ${activeScreen === 'home' ? 'active-nav-item' : ''}`}
          >
            HOME
          </button>

          <div className="nav-dropdown-wrapper">
            <button
              type="button"
              className={`nav-item nav-btn-reset ${activeScreen === 'leadership' ? 'active-nav-item' : ''}`}
            >
              ABOUT <span>▾</span>
            </button>
            <div className="nav-dropdown-menu">
              <button
                type="button"
                onClick={() => setCurrentScreen('leadership')}
                className="dropdown-link nav-btn-reset"
              >
                Our Leadership
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setCurrentScreen('courses')}
            className={`nav-item nav-btn-reset ${activeScreen === 'courses' ? 'active-nav-item' : ''}`}
          >
            COURSES
          </button>

          <button
            type="button"
            onClick={() => setCurrentScreen('batches')}
            className={`nav-item nav-btn-reset ${activeScreen === 'batches' ? 'active-nav-item' : ''}`}
          >
            BATCHES
          </button>

          <button
            type="button"
            onClick={() => setCurrentScreen('contact')}
            className={`nav-item nav-btn-reset ${activeScreen === 'contact' ? 'active-nav-item' : ''}`}
          >
            CONTACT
          </button>

          <button
            type="button"
            onClick={() => setCurrentScreen('donate')}
            className={`nav-donate-btn ${activeScreen === 'donate' ? 'active-donate-btn' : ''}`}
          >
            DONATE
          </button>

          {isAdmissionsMinimized && (
            <button
              type="button"
              className="nav-admissions-pill"
              onClick={onExpandAdmissions}
              aria-label="Expand Admissions Open Notice"
              title="Click to expand Admissions Open notice"
            >
              <span className="nav-admissions-dot" aria-hidden="true" />
              ADMISSIONS OPEN
            </button>
          )}

          <button
            type="button"
            onClick={handleManagerClick}
            className={`nav-item nav-btn-reset nav-manager-btn ${isManagerActive ? 'active-nav-item' : ''}`}
          >
            CBC MANAGER
          </button>
        </nav>
      </div>
    </header>
  );
}