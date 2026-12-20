/**
 * ============================================================================
 * @file src/components/Navbar.jsx
 * @description Top Floating Navigation Bar for Christ Bible College (CBC).
 *
 * Menu Order:
 *   HOME | ABOUT ▾ | COURSES | GALLERY | STUDENT LIFE | CONTACT | DONATE | [ADMISSIONS OPEN] | CBC MANAGER
 *
 * Key Behaviors:
 *  - Uses `screen: 'gallery'` for the public Photo Gallery (Batches & Events)
 *    to avoid confusion with the admin-only `adminBatches` management tab.
 *  - Delegates all screen and section-anchor transitions to `onNavigate` from
 *    `App.js` so every click snaps instantaneously (`behavior: 'instant'`) to
 *    the target heading with sticky-header clearance.
 *  - Keeps `CBC Digital Library • ఉచిత పుస్తకాలు` visible in `ABOUT ▾`:
 *    - Before login: shows a `Login` lock badge, records `cbc-digital-library`
 *      via `onRequestLibraryAfterLogin`, and routes to `login`.
 *    - After login (when `canAccessDigitalLibrary` is true): unlocked and
 *      navigates directly to `cbc-digital-library`.
 *  - Immediately docks `AdmissionsPopup` into the top Navbar pill next to
 *    DONATE and minimizes `CbcChatbot` (`onMinimizePopups`) whenever any menu
 *    item is clicked.
 *  - Strictly uses external CSS (`Navbar.css`) with zero inline styles and
 *    zero inline JSX arrow handlers.
 * ============================================================================
 */

import React, { useState } from 'react';
import './Navbar.css';
import { cbcLogo } from '../assets/images';

/** Screens highlighted under the ABOUT navigation item. */
const ABOUT_SCREENS = ['leadership', 'cbc-digital-library'];

/** Screens highlighted under the CBC MANAGER navigation item (includes adminBatches). */
const MANAGER_SCREENS = [
  'creation',
  'academics',
  'semesterAssignments',
  'examinationScore',
  'stayCalendar',
  'fees',
  'facultyResources',
  'adminBatches',
  'login',
];

/** Submenu entries rendered inside the ABOUT ▾ dropdown. */
const ABOUT_MENU_ITEMS = [
  {
    label: 'About Our Church',
    screen: 'leadership',
    subPage: 'church',
    hash: 'about-church',
    requiresLogin: false,
  },
  {
    label: 'Our Leadership',
    screen: 'leadership',
    subPage: 'leadership',
    hash: 'our-leadership',
    requiresLogin: false,
  },
  {
    label: 'CBC Digital Library • ఉచిత పుస్తకాలు',
    screen: 'cbc-digital-library',
    subPage: '',
    hash: '',
    requiresLogin: true,
  },
];

export default function Navbar({
  activeScreen,
  setCurrentScreen,
  onNavigate,
  currentUser,
  canAccessDigitalLibrary = false,
  onRequestLibraryAfterLogin,
  isAdmissionsMinimized = false,
  onMinimizeAdmissions,
  onExpandAdmissions,
  onMinimizePopups,
}) {
  const [isAboutMenuOpen, setIsAboutMenuOpen] = useState(false);

  const isAboutActive = ABOUT_SCREENS.includes(activeScreen);
  const isManagerActive = MANAGER_SCREENS.includes(activeScreen);
  const isLibraryUnlocked = Boolean(currentUser && canAccessDigitalLibrary);

  /**
   * Closes the ABOUT submenu, minimizes both AdmissionsPopup and CbcChatbot,
   * and routes through the centralized `onNavigate` coordinator in `App.js`.
   */
  const navigateTo = (screen, subPage = '', hash = '') => {
    setIsAboutMenuOpen(false);

    if (typeof onMinimizePopups === 'function') {
      onMinimizePopups();
    } else if (typeof onMinimizeAdmissions === 'function') {
      onMinimizeAdmissions();
    }

    if (typeof onNavigate === 'function') {
      onNavigate({ screen, subPage, hash });
      return;
    }

    if (typeof setCurrentScreen === 'function' && screen) {
      setCurrentScreen(screen);
    }
  };

  /** Navigates to Home when the brand logo/title block is clicked. */
  const handleBrandClick = () => {
    navigateTo('home');
  };

  /** Supports Enter/Space keyboard activation on the brand logo block. */
  const handleBrandKeyDown = (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      navigateTo('home');
    }
  };

  /** Navigates to the screen (and optional section hash) stored in dataset attributes. */
  const handleScreenButtonClick = (e) => {
    const target = e.currentTarget.dataset.screen;
    const subPage = e.currentTarget.dataset.subpage || '';
    const hash = e.currentTarget.dataset.hash || '';
    e.currentTarget.blur();
    if (target) {
      navigateTo(target, subPage, hash);
    }
  };

  /**
   * Handles selection of an entry inside the ABOUT ▾ dropdown menu.
   * When signed out and requesting Digital Library, queues the post-login
   * destination before routing to `login`.
   */
  const handleAboutMenuItemClick = (e) => {
    const idx = Number(e.currentTarget.dataset.index);
    const item = ABOUT_MENU_ITEMS[idx];
    e.currentTarget.blur();
    if (!item) return;

    if (item.requiresLogin && !isLibraryUnlocked) {
      if (!currentUser && typeof onRequestLibraryAfterLogin === 'function') {
        onRequestLibraryAfterLogin(item.screen);
      }
      navigateTo(currentUser ? item.screen : 'login');
      return;
    }

    navigateTo(item.screen, item.subPage, item.hash);
  };

  /** Routes authenticated users to CBC Manager and guests to Login. */
  const handleManagerClick = (e) => {
    e.currentTarget.blur();
    navigateTo(currentUser ? 'creation' : 'login');
  };

  /** Opens the ABOUT dropdown submenu on pointer hover. */
  const handleAboutMouseEnter = () => {
    setIsAboutMenuOpen(true);
  };

  /** Closes the ABOUT dropdown submenu when pointer leaves the wrapper. */
  const handleAboutMouseLeave = () => {
    setIsAboutMenuOpen(false);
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
              CHRIST BIBLE COLLEGE (CBC), Bangalore
            </span>
            <span className="nav-brand-sub">Love. Serve. Share.</span>
          </div>
        </div>

        {/* Primary Navigation Links */}
        <nav className="nav-links-section" aria-label="Primary Navigation">
          <button
            type="button"
            data-screen="home"
            onClick={handleScreenButtonClick}
            className={`nav-item nav-btn-reset ${activeScreen === 'home' ? 'active-nav-item' : ''}`}
          >
            HOME
          </button>

          {/* ABOUT ▾ Dropdown */}
          <div
            className={`nav-dropdown-wrapper ${isAboutMenuOpen ? 'is-open' : ''}`}
            onMouseEnter={handleAboutMouseEnter}
            onMouseLeave={handleAboutMouseLeave}
          >
            <button
              type="button"
              data-screen="leadership"
              data-subpage="church"
              data-hash="about-church"
              onClick={handleScreenButtonClick}
              aria-expanded={isAboutMenuOpen}
              className={`nav-item nav-btn-reset ${isAboutActive ? 'active-nav-item' : ''}`}
            >
              ABOUT <span>▾</span>
            </button>

            <div className="nav-dropdown-menu" role="menu">
              {ABOUT_MENU_ITEMS.map((item, idx) => {
                const isLockedItem = item.requiresLogin && !isLibraryUnlocked;

                return (
                  <button
                    key={item.label}
                    type="button"
                    role="menuitem"
                    data-index={idx}
                    onClick={handleAboutMenuItemClick}
                    title={
                      isLockedItem
                        ? 'Sign in to access CBC Digital Library'
                        : undefined
                    }
                    className={`dropdown-link nav-btn-reset ${activeScreen === item.screen ? 'active-dropdown-link' : ''
                      } ${isLockedItem ? 'is-locked-link' : ''}`}
                  >
                    <span className="dropdown-link-row">
                      <span>{item.label}</span>
                      {isLockedItem && (
                        <span className="dropdown-lock-badge">Login</span>
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="button"
            data-screen="courses"
            onClick={handleScreenButtonClick}
            className={`nav-item nav-btn-reset ${activeScreen === 'courses' ? 'active-nav-item' : ''}`}
          >
            COURSES
          </button>

          <button
            type="button"
            data-screen="gallery"
            onClick={handleScreenButtonClick}
            className={`nav-item nav-btn-reset ${activeScreen === 'gallery' ? 'active-nav-item' : ''}`}
          >
            GALLERY
          </button>

          <button
            type="button"
            data-screen="student-life"
            onClick={handleScreenButtonClick}
            className={`nav-item nav-btn-reset ${activeScreen === 'student-life' ? 'active-nav-item' : ''
              }`}
          >
            STUDENT LIFE
          </button>

          <button
            type="button"
            data-screen="contact"
            onClick={handleScreenButtonClick}
            className={`nav-item nav-btn-reset ${activeScreen === 'contact' ? 'active-nav-item' : ''}`}
          >
            CONTACT
          </button>

          <button
            type="button"
            data-screen="donate"
            onClick={handleScreenButtonClick}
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
            className={`nav-item nav-btn-reset nav-manager-btn ${isManagerActive ? 'active-nav-item' : ''
              }`}
          >
            CBC MANAGER
          </button>
        </nav>
      </div>
    </header>
  );
}