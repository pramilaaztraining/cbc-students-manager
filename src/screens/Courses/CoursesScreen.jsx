/**
 * ============================================================================
 * @file src/screens/Courses/CoursesScreen.jsx
 * @description Public Courses Offered screen for Christ Bible College:
 *  - Displays all 5 theology programs (`BTC`, `D.Th`, `B.Th`, `M.Min / M.Div`, `M.Th`).
 *  - Prospectus / Syllabus rows provide `👁️ View` (opens watermarked PDF in new tab)
 *    and `⬇️ Download PDF` (stamps diagonal "CHRIST BIBLE COLLEGE (CBC)" watermark
 *    across every page before downloading and shows a friendly notice if a file
 *    is unavailable, without throwing errors or pop-up alerts).
 * ============================================================================
 */

import React, { useState } from 'react';
import './CoursesScreen.css';
import { cbcCoursesPoster } from '../../assets/images';
import {
  downloadPdfWithWatermark,
  openPdfWithWatermark,
} from '../../utils/pdfWatermark';

const DOCS_BASE_URL = `${process.env.PUBLIC_URL}/documents`;

const buildDocUrl = (fileName) => `${DOCS_BASE_URL}/${encodeURIComponent(fileName)}`;

const COURSES = [
  {
    number: 1,
    courseCode: 'BTC',
    title: 'BTC (Certificate in Bible Training Course)',
    duration: '1 Year',
    requirement: '2 Years of Ministry Experience',
    availability: 'Campus / Online / Offline / Correspondence',
    badge: '✅ ఉచిత Admission, Tuition Fee & Bible Study Books',
    highlighted: true,
    documents: [
      {
        label: 'BTC Syllabus / Guide',
        fileName: 'CBC-Prospectus_New.pdf',
        downloadName: 'CBC_BTC-Prospectus.pdf',
        variant: 'secondary',
        isApplicationForm: false,
      },
      {
        label: 'BTC Application Form',
        isApplicationForm: true,
      },
    ],
  },
  {
    number: 2,
    courseCode: 'D.Th',
    title: 'D.Th (Diploma in Theology)',
    duration: '2 Years (1 Year Practical Ministry)',
    requirement: '10th Class',
    availability: 'Campus / Online / Offline / Correspondence',
    highlighted: true,
    documents: [
      {
        label: 'D.Th Prospectus',
        fileName: 'CBC_D.Th-Prospectus.pdf',
        downloadName: 'CBC_D.Th-Prospectus.pdf',
        variant: 'secondary',
        isApplicationForm: false,
      },
      {
        label: 'D.Th Application Form',
        isApplicationForm: true,
      },
    ],
  },
  {
    number: 3,
    courseCode: 'B.Th',
    title: 'B.Th (Bachelor of Theology)',
    duration: '3 Years (1 Year Practical Ministry)',
    requirement: '12th Class / Diploma',
    availability: 'Campus / Online / Offline / Correspondence',
    highlighted: true,
    documents: [
      {
        label: 'B.Th Prospectus',
        fileName: 'CBC_B.Th-Prospectus.pdf',
        downloadName: 'CBC_B.Th-Prospectus.pdf',
        variant: 'secondary',
        isApplicationForm: false,
      },
      {
        label: 'B.Th Application Form',
        isApplicationForm: true,
      },
    ],
  },
  {
    number: 4,
    courseCode: 'M.Min / M.Div',
    title: 'M.Div (Master of Divinity) / M.Min (Master of Ministry)',
    duration: '2 Years (1 Year Practical Ministry)',
    requirement: 'Any Degree / B.Th',
    availability: 'Campus / Online / Offline / Correspondence',
    highlighted: true,
    documents: [
      {
        label: 'M.Div / M.Min Prospectus',
        fileName: 'CBC_M.Div-M.Min-Prospectus.pdf',
        downloadName: 'CBC_M.Div-M.Min-Prospectus.pdf',
        variant: 'secondary',
        isApplicationForm: false,
      },
      {
        label: 'M.Div / M.Min Application Form',
        isApplicationForm: true,
      },
    ],
  },
  {
    number: 5,
    courseCode: 'M.Th',
    title: 'M.Th (Master of Theology)',
    duration: '2 Years (1 Year Practical Ministry & Thesis)',
    requirement: 'M.A. / M.Sc. / M.Com. / M.Div',
    availability: 'Campus / Online / Offline / Correspondence',
    highlighted: true,
    documents: [
      {
        label: 'M.Th Prospectus',
        fileName: 'CBC_M.Th-Prospectus.pdf',
        downloadName: 'CBC_M.Th-Prospectus.pdf',
        variant: 'secondary',
        isApplicationForm: false,
      },
      {
        label: 'M.Th Application Form',
        isApplicationForm: true,
      },
    ],
  },
];

const CONTACT_PHONES = [
  '8885831588',
  '8074852725',
  '9886311614',
  '9632521428',
  '9398200126',
];

export default function CoursesScreen({ onOpenApplicationForm }) {
  const [isPosterOpen, setIsPosterOpen] = useState(false);
  const [openingCourse, setOpeningCourse] = useState('');
  const [activeDocAction, setActiveDocAction] = useState('');
  const [statusNotice, setStatusNotice] = useState('');

  const handleViewApplicationForm = async (e, courseCode) => {
    e.preventDefault();
    if (openingCourse) return;
    setOpeningCourse(courseCode);
    setStatusNotice('');
    try {
      if (typeof onOpenApplicationForm === 'function') {
        await onOpenApplicationForm(courseCode);
      }
    } finally {
      setOpeningCourse('');
    }
  };

  const handleViewWatermarkedDoc = async (e, fileUrl, docLabel) => {
    e.preventDefault();
    if (activeDocAction) return;
    setActiveDocAction(`view:${docLabel}`);
    setStatusNotice('');

    const result = await openPdfWithWatermark(fileUrl);
    setActiveDocAction('');

    if (!result.ok) {
      setStatusNotice(
        result.message ||
          'This document is currently being updated. Please try again shortly.'
      );
    }
  };

  const handleDownloadWatermarkedDoc = async (e, fileUrl, downloadName, docLabel) => {
    e.preventDefault();
    if (activeDocAction) return;
    setActiveDocAction(`download:${docLabel}`);
    setStatusNotice('');

    const result = await downloadPdfWithWatermark(fileUrl, downloadName);
    setActiveDocAction('');

    if (result.ok) {
      setStatusNotice(
        `Downloaded "${docLabel}" with the CHRIST BIBLE COLLEGE (CBC) watermark.`
      );
    } else {
      setStatusNotice(
        result.message ||
          'This document is currently being updated. Please try again shortly.'
      );
    }
  };

  return (
    <div className="courses-screen-wrapper">
      <div className="courses-header">
        <span className="courses-eyebrow">ONLINE &amp; OFFLINE PROGRAMS</span>
        <h2>Christ Bible College – Courses Offered</h2>
        <p className="courses-subtitle">
          Admissions Open – Register Now! (అడ్మిషన్లు ప్రారంభం)
        </p>
        <p className="courses-languages">
          🌐 Medium of Instruction: <strong>English, Telugu, Kannada &amp; Hindi</strong>
        </p>
      </div>

      {statusNotice && (
        <div className="courses-notice-banner" role="status" aria-live="polite">
          <span>ℹ️ {statusNotice}</span>
          <button
            type="button"
            className="courses-notice-dismiss"
            onClick={() => setStatusNotice('')}
            aria-label="Dismiss message"
          >
            ✕
          </button>
        </div>
      )}

      {/* Courses List */}
      <div className="courses-grid-card">
        {COURSES.map((course) => (
          <div
            key={course.number}
            className={`course-item-box ${course.highlighted ? 'highlight-box' : ''}`}
          >
            <div className="course-main-left">
              <span className="course-number">{course.number}</span>

              <div className="course-details">
                <h3>{course.title}</h3>

                <div className="course-meta-line">
                  <span>
                    ⏱️ <strong>Duration:</strong> {course.duration}
                  </span>
                  {course.requirement && (
                    <>
                      <span className="course-meta-dot" aria-hidden="true">
                        •
                      </span>
                      <span>
                        🎓 <strong>Eligibility:</strong> {course.requirement}
                      </span>
                    </>
                  )}
                </div>

                <p className="course-availability">
                  📚 <strong>Modes:</strong> {course.availability}
                </p>

                {course.badge && <p className="course-badge">{course.badge}</p>}
              </div>
            </div>

            {Array.isArray(course.documents) && course.documents.length > 0 && (
              <div className="course-item-actions course-item-actions--stacked">
                {course.documents.map((doc) => {
                  if (doc.isApplicationForm) {
                    const isOpening = openingCourse === course.courseCode;
                    return (
                      <div
                        key={doc.label}
                        className="course-doc-group course-doc-group--application"
                      >
                        <button
                          type="button"
                          onClick={(e) => handleViewApplicationForm(e, course.courseCode)}
                          disabled={Boolean(openingCourse)}
                          className="doc-btn doc-btn--apply-full"
                        >
                          {isOpening
                            ? `⏳ Opening ${course.courseCode} Form...`
                            : `📝 ${doc.label} — View & Apply →`}
                        </button>
                      </div>
                    );
                  }

                  const fileUrl = buildDocUrl(doc.fileName);
                  const targetDownloadName = doc.downloadName || doc.fileName;
                  const isViewing = activeDocAction === `view:${doc.label}`;
                  const isDownloading = activeDocAction === `download:${doc.label}`;

                  return (
                    <div key={doc.label} className="course-doc-group">
                      <span className="course-doc-label">{doc.label}</span>
                      <div className="course-doc-buttons">
                        <a
                          href={fileUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) =>
                            handleViewWatermarkedDoc(e, fileUrl, doc.label)
                          }
                          aria-disabled={Boolean(activeDocAction)}
                          className={`doc-btn doc-btn--view${
                            isViewing ? ' doc-btn--busy' : ''
                          }`}
                        >
                          {isViewing ? '⏳ Opening...' : '👁️ View'}
                        </a>

                        <a
                          href={fileUrl}
                          download={targetDownloadName}
                          onClick={(e) =>
                            handleDownloadWatermarkedDoc(
                              e,
                              fileUrl,
                              targetDownloadName,
                              doc.label
                            )
                          }
                          aria-disabled={Boolean(activeDocAction)}
                          className={`doc-btn ${
                            doc.variant === 'secondary'
                              ? 'doc-btn--secondary'
                              : 'doc-btn--download'
                          }${isDownloading ? ' doc-btn--busy' : ''}`}
                        >
                          {isDownloading ? '⏳ Preparing...' : '⬇️ Download PDF'}
                        </a>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Contact & Registration Footer Box */}
      <section
        className="courses-contact-box"
        aria-label="Admissions and Registration Contact"
      >
        <div className="courses-contact-header">
          <span className="courses-contact-kicker">NEED HELP WITH ADMISSIONS?</span>
          <h3>Admissions &amp; Registration Contact</h3>
          <p className="courses-contact-subtext">
            Reach out to our admissions desk for course guidance, online/offline batch timings, or registration assistance.
          </p>
        </div>

        <div className="courses-contact-grid">
          {/* Phone / WhatsApp Card */}
          <div className="contact-detail-card">
            <div className="contact-card-title">
              <span className="contact-card-icon" aria-hidden="true">
                💬
              </span>
              <h4>Phone &amp; WhatsApp</h4>
            </div>
            <div className="contact-phone-pills">
              {CONTACT_PHONES.map((num) => (
                <a key={num} href={`tel:+91${num}`} className="contact-phone-pill">
                  +91 {num}
                </a>
              ))}
            </div>
          </div>

          {/* Location Card */}
          <div className="contact-detail-card">
            <div className="contact-card-title">
              <span className="contact-card-icon" aria-hidden="true">
                📍
              </span>
              <h4>Campus Location</h4>
            </div>
            <p className="contact-card-text">
              Yesu Kristhana Prathana Mandhira Trust, Alakapura Gate, Gauribidanur, Bangalore, Karnataka 561213
            </p>
          </div>

          {/* Email & Instagram Card */}
          <div className="contact-detail-card">
            <div className="contact-card-title">
              <span className="contact-card-icon" aria-hidden="true">
                ✉️
              </span>
              <h4>Email &amp; Social</h4>
            </div>
            <p className="contact-card-text">
              <a
                href="mailto:Christbiblecollege41@Gmail.com"
                className="contact-email-link"
              >
                Christbiblecollege41@Gmail.com
              </a>
            </p>
            <div className="contact-social-row">
              <a
                href="https://www.instagram.com/battlefortruth3?igsh=NThsbDd0eHNzcXI1"
                target="_blank"
                rel="noopener noreferrer"
                className="contact-instagram-btn"
                title="Follow on Instagram"
              >
                📸 @battlefortruth3
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* Full-Screen Lightbox Modal for Poster */}
      {isPosterOpen && (
        <div
          className="courses-lightbox-backdrop"
          onClick={() => setIsPosterOpen(false)}
        >
          <div
            className="courses-lightbox-content"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              className="courses-lightbox-close"
              onClick={() => setIsPosterOpen(false)}
              aria-label="Close poster preview"
            >
              ✕
            </button>
            <img
              src={cbcCoursesPoster}
              alt="Christ Bible College Courses Offered Full View"
              className="courses-lightbox-img"
            />
          </div>
        </div>
      )}
    </div>
  );
}