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
    'login',
  ].includes(activeScreen);

  return (
    <header className="floating-navbar-wrapper">
      <div className="floating-nav-container">
        {/* Brand Logo & Title */}
        <div
          className="nav-brand-section"
          onClick={() => setCurrentScreen('home')}
          style={{ cursor: 'pointer' }}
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
        <nav className="nav-links-section">
          {/* HOME */}
          <button
            type="button"
            onClick={() => setCurrentScreen('home')}
            className={`nav-item ${activeScreen === 'home' ? 'active-nav-item' : ''}`}
            style={{ background: 'none', border: 'none', cursor: 'pointer' }}
          >
            HOME
          </button>

          {/* ABOUT DROPDOWN */}
          <div className="nav-dropdown-wrapper">
            <button
              type="button"
              className={`nav-item ${activeScreen === 'leadership' ? 'active-nav-item' : ''}`}
              style={{ background: 'none', border: 'none', cursor: 'pointer' }}
            >
              ABOUT <span>▾</span>
            </button>
            <div className="nav-dropdown-menu">
              <button
                type="button"
                onClick={() => setCurrentScreen('leadership')}
                className="dropdown-link"
                style={{
                  background: 'none',
                  border: 'none',
                  cursor: 'pointer',
                  textAlign: 'left',
                  width: '100%',
                }}
              >
                Our Leadership
              </button>
            </div>
          </div>

          {/* COURSES */}
          <button
            type="button"
            onClick={() => setCurrentScreen('courses')}
            className={`nav-item ${activeScreen === 'courses' ? 'active-nav-item' : ''}`}
            style={{ background: 'none', border: 'none', cursor: 'pointer' }}
          >
            COURSES
          </button>

          {/* BATCHES */}
          <button
            type="button"
            onClick={() => setCurrentScreen('batches')}
            className={`nav-item ${activeScreen === 'batches' ? 'active-nav-item' : ''}`}
            style={{ background: 'none', border: 'none', cursor: 'pointer' }}
          >
            BATCHES
          </button>

          {/* CONTACT */}
          <button
            type="button"
            onClick={() => setCurrentScreen('contact')}
            className={`nav-item ${activeScreen === 'contact' ? 'active-nav-item' : ''}`}
            style={{ background: 'none', border: 'none', cursor: 'pointer' }}
          >
            CONTACT
          </button>

          {/* DONATE CTA */}
          <button
            type="button"
            onClick={() => setCurrentScreen('donate')}
            className={`nav-donate-btn ${activeScreen === 'donate' ? 'active-donate-btn' : ''}`}
          >
            DONATE
          </button>

          {/* MINIMIZED ADMISSIONS PILL (Docked right next to DONATE when minimized) */}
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

          {/* CBC MANAGER (Placed at the end; triggers Login if not authenticated) */}
          <button
            type="button"
            onClick={() => setCurrentScreen(currentUser ? 'creation' : 'login')}
            className={`nav-item nav-manager-btn ${isManagerActive ? 'active-nav-item' : ''}`}
            style={{ background: 'none', border: 'none', cursor: 'pointer' }}
          >
            CBC MANAGER
          </button>
        </nav>
      </div>
    </header>
  );
}