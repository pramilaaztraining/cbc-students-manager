import React, { useState } from 'react';
import './CoursesScreen.css';
import { cbcCoursesPoster } from '../../assets/images';

const DOCS_BASE_URL = `${process.env.PUBLIC_URL}/documents`;

const buildDocUrl = (fileName) => `${DOCS_BASE_URL}/${encodeURIComponent(fileName)}`;

const COURSES = [
  {
    number: 1,
    title: 'C.Th (Certificate in Theology)',
    duration:
      '⏱️ 1 Year · Requirement: 2 Years of Ministry Experience  ',
    availablility: 'Available in Campus / Online / Offline / Correspondence',
    badge: '✅ ఉచిత Admission, Tuition Fee & Bible Study Books',
    highlighted: true,
    documents: [
      {
        label: 'BTC Syllabus / Guide',
        fileName: 'Bible Training Course (BTC).pdf',
        downloadName: 'Bible Training Course (BTC).pdf',
        variant: 'primary',
      },
    ],
  },
  {
    number: 2,
    title: 'D.Th (Diploma in Theology)',
    duration:
      '⏱️ 2 Years (1 Year Practical Ministry) · Requirement: 10th Class',
    availablility: 'Available in Campus / Online / Offline / Correspondence',
    highlighted: true,
    documents: [
      {
        label: 'D.Th Prospectus',
        fileName: 'CBC-Prospectus.pdf',
        downloadName: 'D.Th-Prospectus.pdf',
        variant: 'secondary',
      },
      {
        label: 'D.Th Application Form',
        fileName: 'CBC-Application-Form.pdf',
        downloadName: 'D.Th-Application-Form.pdf',
        variant: 'primary',
      },
    ],
  },
  {
    number: 3,
    title: 'B.Th (Bachelor of Theology)',
    duration:
      '⏱️ 3 Years (1 Year Practical Ministry) · Requirement: 12th Class / Diploma',
    availablility: 'Available in Campus / Online / Offline / Correspondence',
    highlighted: true,
    documents: [
      {
        label: 'B.Th Prospectus',
        fileName: 'CBC-Prospectus.pdf',
        downloadName: 'B.Th-Prospectus.pdf',
        variant: 'secondary',
      },
      {
        label: 'B.Th Application Form',
        fileName: 'CBC-Application-Form.pdf',
        downloadName: 'B.Th-Application-Form.pdf',
        variant: 'primary',
      },
    ],
  },
  {
    number: 4,
    title: 'M.Min (Master of Ministry)',
    duration:
      '⏱️ 2 Years (1 Year Practical Ministry) ',
    availablility: 'Available in Campus / Online / Offline / Correspondence',
    highlighted: false,
  },
  {
    number: 5,
    title: 'M.Div (Master of Divinity)',
    duration:
      '⏱️ 2 Years (1 Year Practical Ministry) · Requirement: Any Degree / B.Th ',
    availablility: 'Available in Campus / Online / Offline / Correspondence',
    highlighted: false,
  },
  {
    number: 6,
    title: 'M.Th (Master of Theology)',
    duration:
      '⏱️ 2 Years (1 Year Practical Ministry & Thesis) · Requirement: M.A. / M.Sc. / M.Com. / M.Div ',
    availablility: 'Available in Campus / Online / Offline / Correspondence',
    highlighted: false,
  },
];

const CONTACT_PHONES = [
  '8885831588',
  '8074852725',
  '9886311614',
  '9632521428',
  '9398200126',
];

export default function CoursesScreen() {
  const [isPosterOpen, setIsPosterOpen] = useState(false);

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

      {/* Courses List */}
      <div className="courses-grid-card">
        {COURSES.map((course) => (
          <div
            key={course.number}
            className={`course-item-box ${course.highlighted ? 'highlight-box' : ''}`}
          >
            <span className="course-number">{course.number}</span>
            <div className="course-details">
              <h3>{course.title}</h3>
              <p className="course-duration">{course.duration}</p>
              <p className="course-availability">{course.availablility}</p>
              {course.badge && <p className="course-badge">{course.badge}</p>}
            </div>

            {Array.isArray(course.documents) && course.documents.length > 0 && (
              <div className="course-item-actions course-item-actions--stacked">
                {course.documents.map((doc) => {
                  const fileUrl = buildDocUrl(doc.fileName);
                  return (
                    <div key={doc.label} className="course-doc-group">
                      <span className="course-doc-label">{doc.label}</span>
                      <div className="course-doc-buttons">
                        <a
                          href={fileUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="doc-btn doc-btn--view"
                        >
                          👁️ View
                        </a>
                        <a
                          href={fileUrl}
                          download={doc.downloadName || doc.fileName}
                          className={`doc-btn ${doc.variant === 'secondary'
                            ? 'doc-btn--secondary'
                            : 'doc-btn--download'
                            }`}
                        >
                          ⬇️ Download PDF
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
              <span className="contact-card-icon" aria-hidden="true">💬</span>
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
              <span className="contact-card-icon" aria-hidden="true">📍</span>
              <h4>Campus Location</h4>
            </div>
            <p className="contact-card-text">
              Yesu Kristhana Prathana Mandhira Trust, Alakapura Gate, Gauribidanur, Bangalore, Karnataka 561213
            </p>
          </div>

          {/* Email & Instagram Card */}
          <div className="contact-detail-card">
            <div className="contact-card-title">
              <span className="contact-card-icon" aria-hidden="true">✉️</span>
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