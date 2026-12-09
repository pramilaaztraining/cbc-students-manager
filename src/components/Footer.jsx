/**
 * ============================================================================
 * @file src/components/Footer.jsx
 * @description Site-wide footer and Quick Links navigation for Christ Bible
 *              College (CBC), Bangalore.
 *              - Mirrors the main Navbar navigation flow with "What We Believe"
 *                removed and "Our Leadership" kept separate.
 *              - Uses external CSS (Footer.css) with zero inline CSS and zero
 *                inline JSX arrow handlers.
 * ============================================================================
 */

import React from 'react';
import './Footer.css';
import { cbcLogo } from '../assets/images';

/** External Google Form URL for free Bible Training Course registration. */
const REGISTRATION_FORM_URL =
  process.env.REACT_APP_REGISTRATION_FORM_URL ||
  'https://docs.google.com/forms/d/e/1FAIpQLSfvmAM9HIiiEySdGDL2gsASVTzzuC5-j5hqidx-BxnSQUA3Uw/viewform?usp=header';

/**
 * Footer Quick Links ordered to mirror the main Navbar navigation flow
 * without "What We Believe" and with "Our Leadership" kept separate.
 */
const QUICK_LINKS = [
  { label: 'Home', screen: 'home', hash: '' },
  { label: 'Sunday Service', screen: 'home', hash: 'gathering-times' },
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
    hash: '',
  },
  { label: 'Courses', screen: 'courses', hash: '' },
  { label: 'Batches', screen: 'batches', hash: '' },
  { label: 'Student Life', screen: 'student-life', hash: '' },
  { label: 'Contact Us', screen: 'contact', hash: '' },
  { label: 'Give / Donate to CBC', screen: 'donate', hash: '' },
  {
    label: 'Free Registration For Bible Training Course',
    externalUrl: REGISTRATION_FORM_URL,
  },
  {
    label: 'CBC Manager Portal',
    screen: 'creation',
    hash: '',
    isManagerLink: true,
  },
];

/**
 * Smoothly scrolls to a target element ID, retrying briefly if the target
 * screen is still mounting.
 *
 * @param {string} sectionId
 * @param {number} maxAttempts
 * @param {number} delayMs
 */
export function scrollToSectionWithRetry(
  sectionId,
  maxAttempts = 20,
  delayMs = 50
) {
  if (!sectionId) return;
  let attempts = 0;

  const tryScroll = () => {
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }
    attempts += 1;
    if (attempts < maxAttempts) {
      setTimeout(tryScroll, delayMs);
    }
  };

  requestAnimationFrame(tryScroll);
}

export default function Footer({ setActiveScreen, onNavigate }) {
  /**
   * Handles internal Quick Link clicks using `data-index` to avoid inline
   * JSX arrow functions.
   */
  const handleQuickLinkClick = (e) => {
    const idx = Number(e.currentTarget.dataset.index);
    const item = QUICK_LINKS[idx];
    if (!item || item.externalUrl) return;

    e.preventDefault();

    if (item.subPage) {
      window.__cbcPendingAboutSubPage = item.subPage;
    }

    if (typeof onNavigate === 'function') {
      onNavigate(item);
    } else if (typeof setActiveScreen === 'function' && item.screen) {
      setActiveScreen(item.screen);
    }

    if (item.subPage) {
      window.dispatchEvent(
        new CustomEvent('cbc-about-subpage', { detail: item.subPage })
      );
    }

    if (item.hash) {
      scrollToSectionWithRetry(item.hash);
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  return (
    <footer className="church-footer">
      <div className="footer-container">
        {/* Left Column: Logo & Description */}
        <div className="footer-col footer-brand-col">
          <div className="footer-logo-row">
            <img
              src={cbcLogo}
              alt="Christ Bible College Logo"
              className="footer-logo-img"
            />
            <div className="footer-brand-title">
              <span className="brand-main">
                CHRIST BIBLE COLLEGE (CBC), Bangalore
              </span>
              <span className="brand-sub">Love. Serve. Share.</span>
            </div>
          </div>
          <p className="footer-desc">
            We are a Bible-believing, Christ-exalting, local church congregation
            situated in Gauribidanur, Karnataka. Seeking to make disciples of
            Jesus Christ who glorify God.
          </p>
          <p className="footer-copy">
            © 2026 CHRIST BIBLE COLLEGE (CBC), BANGALORE.
          </p>
        </div>

        {/* Middle Column: Quick Links (Synchronized with Navbar Order) */}
        <div className="footer-col">
          <h4 className="footer-heading">QUICK LINKS</h4>
          <ul className="footer-links">
            {QUICK_LINKS.map((item, idx) =>
              item.externalUrl ? (
                <li key={item.label}>
                  <a
                    href={item.externalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="footer-link-item"
                  >
                    {item.label}
                  </a>
                </li>
              ) : (
                <li key={item.label}>
                  <a
                    href={`#${item.hash || item.subPage || item.screen}`}
                    data-index={idx}
                    onClick={handleQuickLinkClick}
                    className={`footer-link-item ${
                      item.isManagerLink ? 'footer-manager-link' : ''
                    }`}
                  >
                    {item.label}
                  </a>
                </li>
              )
            )}
          </ul>
        </div>

        {/* Right Column: Gathering Times & Chapel Location */}
        <div id="gathering-times" className="footer-col">
          <h4 className="footer-heading">GATHERING TIMES</h4>
          <div className="footer-gathering-info">
            <p className="gathering-title">Sunday Worship Gathering:</p>
            <p className="gathering-time">9:00 AM</p>
            <p className="gathering-title mt-15">Service Location Chapel:</p>
            <p className="gathering-address">
              #521, Alkapura Gate, Gauribidanur, Karnataka, India
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
}