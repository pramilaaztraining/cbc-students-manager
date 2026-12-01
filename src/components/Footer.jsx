/**
 * ============================================================================
 * Site Footer & Quick Links Navigation
 * ============================================================================
 * - Public links navigate directly without authentication.
 * - "CBC Manager Portal" is placed at the end of QUICK LINKS and triggers
 *   the Login screen if the user is not yet logged in.
 * ============================================================================
 */

import React from 'react';
import './Footer.css';
import { cbcLogo } from '../assets/images';

const REGISTRATION_FORM_URL =
  process.env.REACT_APP_REGISTRATION_FORM_URL ||
  'https://docs.google.com/forms/d/e/1FAIpQLSfvmAM9HIiiEySdGDL2gsASVTzzuC5-j5hqidx-BxnSQUA3Uw/viewform?usp=header';

const QUICK_LINKS = [
  { label: 'Sunday Service', screen: 'home', hash: 'gathering-times' },
  { label: 'About Our Church', screen: 'leadership', subPage: 'church', hash: 'about-church' },
  { label: 'What We Believe', screen: 'leadership', subPage: 'beliefs', hash: 'what-we-believe' },
  { label: 'Our Leadership', screen: 'leadership', subPage: 'leadership', hash: 'our-leadership' },
  { label: 'Courses', screen: 'courses', hash: '' },
  { label: 'Ministries & Events', screen: 'batches', hash: '' },
  { label: 'Give / Donate to CBC', screen: 'donate', hash: '' },
  {
    label: 'Free Registration For Bible Training Course',
    externalUrl: REGISTRATION_FORM_URL,
  },
  // Placed at the end; App.js routes to Login if user is not logged in
  { label: 'CBC Manager Portal', screen: 'creation', hash: '', isManagerLink: true },
];

export function scrollToSectionWithRetry(sectionId, maxAttempts = 20, delayMs = 50) {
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
  const handleLinkClick = (e, item) => {
    if (item.externalUrl) return;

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
              <span className="brand-main">CHRIST BIBLE COLLEGE (CBC), Bangalore</span>
              <span className="brand-sub">Love. Serve. Share.</span>
            </div>
          </div>
          <p className="footer-desc">
            We are a Bible-believing, Christ-exalting, local church congregation situated in Gauribidanur, Karnataka. Seeking to make disciples of Jesus Christ who glorify God.
          </p>
          <p className="footer-copy">© 2026 CHRIST BIBLE COLLEGE (CBC), BANGALORE.</p>
        </div>

        {/* Middle Column: Quick Links */}
        <div className="footer-col">
          <h4 className="footer-heading">QUICK LINKS</h4>
          <ul className="footer-links">
            {QUICK_LINKS.map((item) =>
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
                    onClick={(e) => handleLinkClick(e, item)}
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
            <p className="gathering-title mt-15">Service Location Chapel: </p>
            <p className="gathering-address">
              #521, Alkapura Gate, Gauribidanur, Karnataka, India
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
}