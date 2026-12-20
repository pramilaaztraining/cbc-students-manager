/**
 * ============================================================================
 * @file src/screens/Courses/CoursesScreen.jsx
 * @description Public Courses Offered screen for Christ Bible College (CBC):
 *  - Full-bleed dark-navy hero banner ("Academic Programmes @ CBC").
 *  - Single unified card section (`#courses-offered`) containing the header,
 *    meta badges, brochure poster trigger, status notice, and theology
 *    programmes (`BTC`, `D.Th`, `B.Th`, `M.Min / M.Div`, `M.Th`).
 *  - Opens watermarked prospectus PDFs inside the shared `PdfPreviewModal`
 *    with readable course/prospectus titles and triggers clean-filename PDF
 *    downloads via `usePdfPreviewModal`.
 *  - Normalizes `PUBLIC_URL` and `/documents/` paths so static prospectus URLs
 *    resolve cleanly without triggering fallback 404 retries.
 *  - Dark-navy Admissions & Registration Contact card grid.
 *  - Strictly uses external CSS (`CoursesScreen.css`) with zero inline styles
 *    and zero inline JSX arrow handlers.
 * ============================================================================
 */

import React, { useState } from 'react';
import './CoursesScreen.css';
import { cbcCoursesPoster } from '../../assets/images';
import PdfPreviewModal from '../../components/PdfPreviewModal/PdfPreviewModal';
import usePdfPreviewModal from '../../hooks/usePdfPreviewModal';

const rawPublicUrl = (process.env.PUBLIC_URL || '').replace(/\/+$/, '');
const DOCS_BASE_URL = `${rawPublicUrl}/documents`;

/**
 * Builds a normalized public URL for a prospectus PDF under `/documents`.
 *
 * @param {string} fileName - Document file name.
 * @returns {string}
 */
const buildDocUrl = (fileName) => {
  const cleanName = String(fileName || '').replace(/^\/+/, '');
  return `${DOCS_BASE_URL}/${encodeURIComponent(cleanName)}`;
};

/**
 * Seeded Christ Bible College theology programs displayed on the public page.
 * Keep course codes aligned with `public.courses` and `CurriculumContext`.
 */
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
        fileName: 'DOC-20261129-WA0012.pdf',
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

  // Shared watermarked PDF preview modal, busy state, and status notice
  const {
    previewModalData,
    busyActionKey,
    noticeMessage,
    dismissNotice,
    closePreviewModal,
    openOrDownloadWatermarkedPdf,
  } = usePdfPreviewModal();

  /** Opens the direct Guest/Student Application Form for the chosen course. */
  const handleApplyButtonClick = async (e) => {
    e.preventDefault();
    const courseCode = e.currentTarget.dataset.course || '';
    if (!courseCode || openingCourse) return;

    setOpeningCourse(courseCode);
    dismissNotice();
    try {
      if (typeof onOpenApplicationForm === 'function') {
        await onOpenApplicationForm(courseCode);
      }
    } finally {
      setOpeningCourse('');
    }
  };

  /**
   * Opens a watermarked prospectus PDF inside the in-app `PdfPreviewModal`
   * with a readable title header. Ignores duplicate clicks while busy.
   */
  const handleViewDocClick = async (e) => {
    e.preventDefault();
    const fileUrl = e.currentTarget.dataset.fileUrl || '';
    const docLabel = e.currentTarget.dataset.docLabel || 'CBC Prospectus';
    const courseTitle = e.currentTarget.dataset.courseTitle || '';
    const courseCode = e.currentTarget.dataset.courseCode || 'CBC';
    const downloadName = e.currentTarget.dataset.downloadName || docLabel;
    if (!fileUrl || busyActionKey) return;

    await openOrDownloadWatermarkedPdf({
      actionKey: `view:${docLabel}`,
      fileUrl,
      isDownload: false,
      modalTitle: courseTitle ? `${courseTitle} — ${docLabel}` : docLabel,
      badgeLabel: `CHRIST BIBLE COLLEGE (CBC) • ${courseCode} PROSPECTUS`,
      fileNameSeed: downloadName,
      fallbackBase: 'CBC_Prospectus',
    });
  };

  /**
   * Stamps diagonal CBC watermark across every page and triggers download.
   * Ignores duplicate clicks while another PDF request is in flight.
   */
  const handleDownloadDocClick = async (e) => {
    e.preventDefault();
    const fileUrl = e.currentTarget.dataset.fileUrl || '';
    const downloadName = e.currentTarget.dataset.downloadName || '';
    const docLabel = e.currentTarget.dataset.docLabel || 'CBC Prospectus';
    const courseCode = e.currentTarget.dataset.courseCode || 'CBC';
    if (!fileUrl || busyActionKey) return;

    await openOrDownloadWatermarkedPdf({
      actionKey: `download:${docLabel}`,
      fileUrl,
      isDownload: true,
      modalTitle: docLabel,
      badgeLabel: `CHRIST BIBLE COLLEGE (CBC) • ${courseCode} PROSPECTUS`,
      fileNameSeed: downloadName || docLabel,
      fallbackBase: 'CBC_Prospectus',
    });
  };

  /** Opens the full-screen course poster preview modal. */
  const handleOpenPoster = () => {
    setIsPosterOpen(true);
  };

  /** Closes the full-screen course poster preview modal. */
  const handleClosePoster = () => {
    setIsPosterOpen(false);
  };

  /** Prevents backdrop click propagation inside the lightbox content box. */
  const handleLightboxContentClick = (e) => {
    e.stopPropagation();
  };

  return (
    <div className="courses-root">
      {/* 1. Full-Bleed Hero Banner */}
      <section
        className="courses-hero-banner"
        aria-labelledby="cbc-courses-hero-heading"
      >
        <div className="courses-hero-overlay" />
        <div className="courses-hero-inner">
          <div className="courses-hero-content">
            <span className="courses-hero-kicker">
              THEOLOGICAL EDUCATION • కోర్సులు &amp; సిలబస్
            </span>
            <h1 id="cbc-courses-hero-heading" className="courses-hero-title">
              Academic Programmes @ CBC
            </h1>
            <p className="courses-hero-tagline">
              Equipping faithful servants of God with sound biblical doctrine
              and practical ministry training
            </p>
            <p className="courses-hero-desc">
              Explore our structured Bible training and theology degree
              programmes offered across Campus, Online, Offline, and
              Correspondence modes—designed to nurture pastors, evangelists,
              missionaries, and Christian leaders across India.
            </p>
          </div>
        </div>
      </section>

      {/* 2. Main Content Wrapper */}
      <div className="courses-screen-wrapper">
        {/* Single Unified Card Section: Header + Meta Pills + All Courses */}
        <section
          id="courses-offered"
          className="courses-unified-card"
          aria-labelledby="courses-offered-heading"
        >
          <div className="courses-intro-header">
            <div>
              <span className="courses-eyebrow">ONLINE &amp; OFFLINE PROGRAMS</span>
              <h2 id="courses-offered-heading" className="courses-intro-title">
                Christ Bible College – Courses Offered
              </h2>
            </div>

            <div className="courses-meta-badges">
              <span className="courses-meta-badge courses-meta-badge--highlight">
                🟢 Admissions Open – Register Now! (అడ్మిషన్లు ప్రారంభం)
              </span>
              <span className="courses-meta-badge">
                🌐 Medium: English, Telugu, Kannada &amp; Hindi
              </span>
            </div>
          </div>

          <hr className="courses-intro-divider" />

          <div className="courses-intro-footer-row">
            <p className="courses-intro-summary">
              Select a programme below to view or download the watermarked
              prospectus, or click <strong>View &amp; Apply</strong> to begin
              your online application directly.
            </p>

            <button
              type="button"
              onClick={handleOpenPoster}
              className="courses-poster-btn"
            >
              🖼️ View Brochure Poster
            </button>
          </div>

          {noticeMessage && (
            <div className="courses-notice-banner" role="status" aria-live="polite">
              <span>ℹ️ {noticeMessage}</span>
              <button
                type="button"
                className="courses-notice-dismiss"
                onClick={dismissNotice}
                aria-label="Dismiss message"
              >
                ✕
              </button>
            </div>
          )}

          {/* Courses List inside the same unified section */}
          <div className="courses-list-stack">
            {COURSES.map((course) => (
              <div
                key={course.number}
                className={`course-item-box ${course.highlighted ? 'highlight-box' : ''
                  }`}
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

                    {course.badge && (
                      <p className="course-badge">{course.badge}</p>
                    )}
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
                              data-course={course.courseCode}
                              onClick={handleApplyButtonClick}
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
                      const isViewing = busyActionKey === `view:${doc.label}`;
                      const isDownloading =
                        busyActionKey === `download:${doc.label}`;

                      return (
                        <div key={doc.label} className="course-doc-group">
                          <span className="course-doc-label">{doc.label}</span>
                          <div className="course-doc-buttons">
                            <a
                              href={fileUrl}
                              data-file-url={fileUrl}
                              data-download-name={targetDownloadName}
                              data-doc-label={doc.label}
                              data-course-code={course.courseCode}
                              data-course-title={course.title}
                              onClick={handleViewDocClick}
                              aria-disabled={Boolean(busyActionKey)}
                              className={`doc-btn doc-btn--view${isViewing ? ' doc-btn--busy' : ''
                                }`}
                            >
                              {isViewing ? '⏳ Opening...' : '👁️ View'}
                            </a>

                            <a
                              href={fileUrl}
                              download={targetDownloadName}
                              data-file-url={fileUrl}
                              data-download-name={targetDownloadName}
                              data-doc-label={doc.label}
                              data-course-code={course.courseCode}
                              onClick={handleDownloadDocClick}
                              aria-disabled={Boolean(busyActionKey)}
                              className={`doc-btn ${doc.variant === 'secondary'
                                  ? 'doc-btn--secondary'
                                  : 'doc-btn--download'
                                }${isDownloading ? ' doc-btn--busy' : ''}`}
                            >
                              {isDownloading
                                ? '⏳ Preparing...'
                                : '⬇️ Download PDF'}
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
        </section>

        {/* 3. Contact & Registration Footer Box */}
        <section
          className="courses-contact-box"
          aria-label="Admissions and Registration Contact"
        >
          <div className="courses-contact-header">
            <span className="courses-contact-kicker">
              NEED HELP WITH ADMISSIONS?
            </span>
            <h3>Admissions &amp; Registration Contact</h3>
            <p className="courses-contact-subtext">
              Reach out to our admissions desk for course guidance,
              online/offline batch timings, or registration assistance.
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
                  <a
                    key={num}
                    href={`tel:+91${num}`}
                    className="contact-phone-pill"
                  >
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
                Yesu Kristhana Prathana Mandhira Trust, Alakapura Gate,
                Gauribidanur, Bangalore, Karnataka 561213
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
            onClick={handleClosePoster}
          >
            <div
              className="courses-lightbox-content"
              onClick={handleLightboxContentClick}
            >
              <button
                type="button"
                className="courses-lightbox-close"
                onClick={handleClosePoster}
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

        {/* Shared In-App Watermarked Prospectus PDF Reader Modal */}
        <PdfPreviewModal
          previewData={previewModalData}
          onClose={closePreviewModal}
        />
      </div>
    </div>
  );
}