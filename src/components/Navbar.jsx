/**
 * ============================================================================
 * @file src/components/Navbar.jsx
 * @description Top Floating Navigation Bar for Christ Bible College (CBC).
 *
 * Menu Order:
 *   HOME | ABOUT ▾ | COURSES | BATCHES | STUDENT LIFE | CONTACT | DONATE | [ADMISSIONS OPEN] | CBC MANAGER
 *
 * Behavior:
 *  - Clicking any menu item immediately docks AdmissionsPopup into the top
 *    Navbar pill next to DONATE (`onMinimizeAdmissions`).
 *  - Hovering over ABOUT ▾ opens the submenu and keeps it open while the
 *    cursor is over ABOUT ▾ or the submenu panel.
 *  - Clicking any submenu item navigates to that screen/section and immediately
 *    closes the submenu.
 *  - Zero inline CSS and zero inline JSX arrow handlers.
 * ============================================================================
 */

import React, { useState } from 'react';
import './Navbar.css';
import { cbcLogo } from '../assets/images';
import { scrollToSectionWithRetry } from './Footer';

/** Screens considered part of the ABOUT dropdown section. */
const ABOUT_SCREENS = ['leadership', 'cbc-digital-library'];

/** Screens considered part of the authenticated CBC Manager portal. */
const MANAGER_SCREENS = [
  'creation',
  'academics',
  'semesterAssignments',
  'examinationScore',
  'stayCalendar',
  'fees',
  'facultyResources',
  'login',
];

/** Submenu entries under ABOUT ▾ (without "What We Believe"). */
const ABOUT_MENU_ITEMS = [
  {
    label: 'About Our Church',
    screen: 'leadership',
    subPage: 'church',
    hash: 'about-church',
  },
  {
    label: 'Our Leadership',
    screen: 'leadership',
    subPage: 'leadership',
    hash: 'our-leadership',
  },
  {
    label: 'CBC Digital Library • ఉచిత పుస్తకాలు',
    screen: 'cbc-digital-library',
    subPage: '',
    hash: '',
  },
];

export default function Navbar({
  activeScreen,
  setCurrentScreen,
  currentUser,
  isAdmissionsMinimized = false,
  onMinimizeAdmissions,
  onExpandAdmissions,
}) {
  const [isAboutMenuOpen, setIsAboutMenuOpen] = useState(false);

  const isAboutActive = ABOUT_SCREENS.includes(activeScreen);
  const isManagerActive = MANAGER_SCREENS.includes(activeScreen);

  /** Closes dropdowns, minimizes the admissions modal, and switches screens. */
  const navigateTo = (screen, subPage = '', hash = '') => {
    setIsAboutMenuOpen(false);
    if (typeof onMinimizeAdmissions === 'function') {
      onMinimizeAdmissions();
    }

    if (subPage) {
      window.__cbcPendingAboutSubPage = subPage;
    }

    if (typeof setCurrentScreen === 'function' && screen) {
      setCurrentScreen(screen);
    }

    if (subPage) {
      window.dispatchEvent(
        new CustomEvent('cbc-about-subpage', { detail: subPage })
      );
    }

    if (hash) {
      scrollToSectionWithRetry(hash);
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  /** Navigates to Home when the brand logo/title is clicked. */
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

  /** Navigates to the screen specified by `data-screen` on the clicked button. */
  const handleScreenButtonClick = (e) => {
    const target = e.currentTarget.dataset.screen;
    e.currentTarget.blur();
    if (target) {
      navigateTo(target);
    }
  };

  /** Handles clicks on items inside the ABOUT dropdown menu. */
  const handleAboutMenuItemClick = (e) => {
    const idx = Number(e.currentTarget.dataset.index);
    const item = ABOUT_MENU_ITEMS[idx];
    e.currentTarget.blur();
    if (!item) return;
    navigateTo(item.screen, item.subPage, item.hash);
  };

  /** Routes authenticated users to CBC Manager and guests to Login. */
  const handleManagerClick = () => {
    navigateTo(currentUser ? 'creation' : 'login');
  };

  /** Opens the ABOUT dropdown submenu on mouse hover. */
  const handleAboutMouseEnter = () => {
    setIsAboutMenuOpen(true);
  };

  /** Closes the ABOUT dropdown submenu when mouse leaves trigger and panel. */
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
            className={`nav-item nav-btn-reset ${
              activeScreen === 'home' ? 'active-nav-item' : ''
            }`}
          >
            HOME
          </button>

          {/* ABOUT Dropdown */}
          <div
            className={`nav-dropdown-wrapper ${
              isAboutMenuOpen ? 'is-open' : ''
            }`}
            onMouseEnter={handleAboutMouseEnter}
            onMouseLeave={handleAboutMouseLeave}
          >
            <button
              type="button"
              data-screen="leadership"
              onClick={handleScreenButtonClick}
              aria-expanded={isAboutMenuOpen}
              className={`nav-item nav-btn-reset ${
                isAboutActive ? 'active-nav-item' : ''
              }`}
            >
              ABOUT <span>▾</span>
            </button>
            <div className="nav-dropdown-menu" role="menu">
              {ABOUT_MENU_ITEMS.map((item, idx) => (
                <button
                  key={item.label}
                  type="button"
                  role="menuitem"
                  data-index={idx}
                  onClick={handleAboutMenuItemClick}
                  className={`dropdown-link nav-btn-reset ${
                    activeScreen === item.screen ? 'active-dropdown-link' : ''
                  }`}
                >
                  {item.label}
                </button>
              ))}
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