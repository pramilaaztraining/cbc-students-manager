/**
 * ============================================================================
 * @file src/components/Footer.jsx
 * @description Global Institutional Footer for Christ Bible College (CBC).
 *              Uses external styling (`Footer.css`) and instant section anchor
 *              jumps (`behavior: 'instant'`).
 * ============================================================================
 */

import React from 'react';
import './Footer.css';
import { cbcLogo } from '../assets/images';

/**
 * Instantly jumps the viewport to `elementId` once mounted in the DOM,
 * relying on CSS `scroll-margin-top` for sticky-header clearance.
 *
 * @param {string} elementId
 * @param {number} [attemptsLeft=12]
 * @param {number} [delayMs=40]
 */
export const scrollToSectionWithRetry = (
  elementId,
  attemptsLeft = 12,
  delayMs = 40
) => {
  if (!elementId) return;

  const tryJump = (remaining) => {
    const targetEl = document.getElementById(elementId);
    if (targetEl) {
      targetEl.scrollIntoView({ behavior: 'instant', block: 'start' });
      return;
    }
    if (remaining > 0) {
      setTimeout(() => tryJump(remaining - 1), delayMs);
    }
  };

  requestAnimationFrame(() => tryJump(attemptsLeft));
};

/** Institutional Quick Links matching Navbar routes and section anchors. */
const QUICK_LINKS = [
  { label: 'Home', screen: 'home', subPage: '', hash: '' },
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
  { label: 'Courses & Syllabus', screen: 'courses', subPage: '', hash: '' },
  { label: 'Academic Batches', screen: 'batches', subPage: '', hash: '' },
  { label: 'Student Life', screen: 'student-life', subPage: '', hash: '' },
  { label: 'Contact & Admissions', screen: 'contact', subPage: '', hash: '' },
  { label: 'Support & Donate', screen: 'donate', subPage: '', hash: '' },
];

export default function Footer({ setActiveScreen, onNavigate, onMinimizePopups }) {
  /** Minimizes floating popups and routes Quick Link clicks through `onNavigate`. */
  const handleFooterNavClick = (e) => {
    e.preventDefault();
    const index = Number(e.currentTarget.dataset.index);
    const link = QUICK_LINKS[index];
    e.currentTarget.blur();
    if (!link) return;

    if (typeof onMinimizePopups === 'function') {
      onMinimizePopups();
    }

    if (typeof onNavigate === 'function') {
      onNavigate(link);
      return;
    }

    if (typeof setActiveScreen === 'function' && link.screen) {
      setActiveScreen(link.screen);
    }

    if (link.hash) {
      scrollToSectionWithRetry(link.hash);
    } else {
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    }
  };

  return (
    <footer className="cbc-global-footer">
      <div className="footer-container">
        {/* Column 1: Institutional Identity */}
        <div className="footer-col">
          <div className="footer-brand-row">
            <img
              src={cbcLogo}
              alt="Christ Bible College Logo"
              className="footer-logo-img"
            />
            <div>
              <h3 className="footer-brand-title">
                CHRIST BIBLE COLLEGE (CBC)
              </h3>
              <p className="footer-brand-tagline">Love. Serve. Share.</p>
            </div>
          </div>
          <p className="footer-desc">
            Equipping pastors, evangelists, missionaries, and Christian leaders
            across India with sound biblical doctrine and free theological
            education.
          </p>
        </div>

        {/* Column 2: Quick Links */}
        <div className="footer-col">
          <h4 className="footer-col-heading">Quick Links</h4>
          <ul className="footer-links-list">
            {QUICK_LINKS.map((item, idx) => (
              <li key={item.label}>
                <a
                  href={item.hash ? `#${item.hash}` : `#${item.screen}`}
                  data-index={idx}
                  onClick={handleFooterNavClick}
                  className="footer-link-item"
                >
                  {item.label}
                </a>
              </li>
            ))}
          </ul>
        </div>

        {/* Column 3: Campus & Contact */}
        <div className="footer-col">
          <h4 className="footer-col-heading">Campus &amp; Contact</h4>
          <p className="footer-contact-line">
            📍 Gauribidanur, Bangalore, Karnataka, India
          </p>
          <div className="footer-contact-line footer-gathering-block">
            <span>⏰</span>
            <div>
              <p className="gathering-title">Sunday Worship Gathering</p>
              <p className="gathering-time">9:00 AM</p>
            </div>
          </div>
          <p className="footer-contact-line">
            📞 +91 8074852725 | +91 8885831588
          </p>
          <p className="footer-contact-line">✉️ cbc4abc@gmail.com</p>
        </div>
      </div>

      <div className="footer-bottom-bar">
        <p className="footer-copyright">
          © {new Date().getFullYear()} Christ Bible College (CBC), Bangalore ·
          YKPM Trust. All Rights Reserved.
        </p>
      </div>
    </footer>
  );
}