/**
 * ============================================================================
 * @file src/components/Navbar.jsx
 * @description Top Floating Navigation Bar
 *
 * Menu Order:
 *   HOME | ABOUT ▾ | COURSES | BATCHES | STUDENT LIFE | CONTACT | DONATE | [ADMISSIONS OPEN] | CBC MANAGER
 *
 * Behavior:
 *  - All public pages navigate directly without requiring login.
 *  - ABOUT ▾ includes "Our Leadership" (`leadership`) and
 *    "CBC Digital Library • ఉచిత పుస్తకాలు" (`cbc-digital-library`).
 *  - STUDENT LIFE navigates directly to the public Student Life @ CBC screen.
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
  const isAboutActive = ['leadership', 'cbc-digital-library'].includes(
    activeScreen
  );

  const isManagerActive = [
    'creation',
    'academics',
    'semesterAssignments',
    'examinationScore',
    'stayCalendar',
    'fees',
    'facultyResources',
    'login',
  ].includes(activeScreen);

  const navigateTo = (screen) => {
    if (typeof setCurrentScreen === 'function') {
      setCurrentScreen(screen);
    }
  };

  const handleBrandClick = () => {
    navigateTo('home');
  };

  const handleBrandKeyDown = (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      navigateTo('home');
    }
  };

  const handleScreenButtonClick = (e) => {
    const target = e.currentTarget.dataset.screen;
    if (target) {
      navigateTo(target);
    }
  };

  const handleManagerClick = () => {
    navigateTo(currentUser ? 'creation' : 'login');
  };

  return (
    <header className="floating-navbar-wrapper">
      <div className="floating-nav-container">
        {/* Brand Logo & Title */}
        <div
          className="nav-brand-section"
          onClick={handleBrandClick}
          role="button"
          tabIndex={0}
          onKeyDown={handleBrandKeyDown}
        >
          <img
            src={cbcLogo}
            alt="Christ Bible College Logo"
            className="nav-logo-img"
          />
          <div className="nav-brand-titles">
            <span className="nav-brand-main">
              CHRIST BIBLE COLLEGE(CBC), Bangalore
            </span>
            <span className="nav-brand-sub">Love. Serve. Share.</span>
          </div>
        </div>

        {/* Navigation Menu Links (CBC MANAGER placed at the end) */}
        <nav className="nav-links-section" aria-label="Primary Navigation">
          <button
            type="button"
            data-screen="home"
            onClick={handleScreenButtonClick}
            className={`nav-item nav-btn-reset ${
              activeScreen === 'home' ? 'active-nav-item' : ''
            }`}
          >
            HOME
          </button>

          <div className="nav-dropdown-wrapper">
            <button
              type="button"
              data-screen="leadership"
              onClick={handleScreenButtonClick}
              className={`nav-item nav-btn-reset ${
                isAboutActive ? 'active-nav-item' : ''
              }`}
            >
              ABOUT <span>▾</span>
            </button>
            <div className="nav-dropdown-menu" role="menu">
              <button
                type="button"
                role="menuitem"
                data-screen="leadership"
                onClick={handleScreenButtonClick}
                className={`dropdown-link nav-btn-reset ${
                  activeScreen === 'leadership' ? 'active-dropdown-link' : ''
                }`}
              >
                Our Leadership
              </button>
              <button
                type="button"
                role="menuitem"
                data-screen="cbc-digital-library"
                onClick={handleScreenButtonClick}
                className={`dropdown-link nav-btn-reset ${
                  activeScreen === 'cbc-digital-library'
                    ? 'active-dropdown-link'
                    : ''
                }`}
              >
                CBC Digital Library • ఉచిత పుస్తకాలు
              </button>
            </div>
          </div>

          <button
            type="button"
            data-screen="courses"
            onClick={handleScreenButtonClick}
            className={`nav-item nav-btn-reset ${
              activeScreen === 'courses' ? 'active-nav-item' : ''
            }`}
          >
            COURSES
          </button>

          <button
            type="button"
            data-screen="batches"
            onClick={handleScreenButtonClick}
            className={`nav-item nav-btn-reset ${
              activeScreen === 'batches' ? 'active-nav-item' : ''
            }`}
          >
            BATCHES
          </button>

          <button
            type="button"
            data-screen="student-life"
            onClick={handleScreenButtonClick}
            className={`nav-item nav-btn-reset ${
              activeScreen === 'student-life' ? 'active-nav-item' : ''
            }`}
          >
            STUDENT LIFE
          </button>

          <button
            type="button"
            data-screen="contact"
            onClick={handleScreenButtonClick}
            className={`nav-item nav-btn-reset ${
              activeScreen === 'contact' ? 'active-nav-item' : ''
            }`}
          >
            CONTACT
          </button>

          <button
            type="button"
            data-screen="donate"
            onClick={handleScreenButtonClick}
            className={`nav-donate-btn ${
              activeScreen === 'donate' ? 'active-donate-btn' : ''
            }`}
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
            className={`nav-item nav-btn-reset nav-manager-btn ${
              isManagerActive ? 'active-nav-item' : ''
            }`}
          >
            CBC MANAGER
          </button>
        </nav>
      </div>
    </header>
  );
}