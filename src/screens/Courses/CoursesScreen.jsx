import React, { useState } from 'react';
import './CoursesScreen.css';
import { cbcCoursesPoster } from '../../assets/images';

const DOWNLOADABLE_DOCS = [
  {
    id: 'prospectus',
    title: 'CBC Official Prospectus',
    subtitle: 'Complete guide: Vision, Courses, Eligibility, Fee Structure, Syllabus & Policies (5 Pages)',
    fileUrl: `${process.env.PUBLIC_URL}/documents/CBC-Prospectus.pdf`,
    downloadName: 'CBC-Prospectus.pdf',
    badge: 'PDF · 5 Pages',
  },
  {
    id: 'application',
    title: 'CBC Student Application Form',
    subtitle: 'Printable admission form for C.Th, D.Th, B.Th, M.Min, M.Div & M.Th programs (2 Pages)',
    fileUrl: `${process.env.PUBLIC_URL}/documents/CBC-Application-Form.pdf`,
    downloadName: 'CBC-Application-Form.pdf',
    badge: 'PDF · 2 Pages',
  },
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

      {/* Prospectus & Application Form Downloads */}
      <div className="courses-downloads-card">
        <div className="courses-downloads-header">
          <div>
            <span className="courses-eyebrow">STUDENT RESOURCES</span>
            <h3>Prospectus &amp; Admission Forms</h3>
          </div>
          <p className="courses-downloads-note">
            Download or view the official CBC Prospectus and Application Form below.
          </p>
        </div>

        <div className="courses-downloads-grid">
          {DOWNLOADABLE_DOCS.map((doc) => (
            <div key={doc.id} className="download-doc-item">
              <div className="download-doc-info">
                <span className="download-doc-badge">{doc.badge}</span>
                <h4>{doc.title}</h4>
                <p>{doc.subtitle}</p>
              </div>

              <div className="download-doc-actions">
                <a
                  href={doc.fileUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="doc-btn doc-btn--view"
                >
                  👁️ View
                </a>
                <a
                  href={doc.fileUrl}
                  download={doc.downloadName}
                  className="doc-btn doc-btn--download"
                >
                  ⬇️ Download PDF
                </a>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Featured Course Poster Banner */}
      <div className="courses-poster-card">
        <div
          className="courses-poster-frame"
          onClick={() => setIsPosterOpen(true)}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => e.key === 'Enter' && setIsPosterOpen(true)}
          title="Click to view full-size poster"
        >
          <img
            src={cbcCoursesPoster}
            alt="Christ Bible College Courses Offered - C.Th, D.Th, B.Th"
            className="courses-poster-img"
          />
          <span className="courses-poster-zoom-hint">🔍 Click poster to enlarge</span>
        </div>
      </div>

      {/* Courses List */}
      <div className="courses-grid-card">
        {/* Course 1 */}
        <div className="course-item-box highlight-box">
          <span className="course-number">1</span>
          <div className="course-details">
            <h3>C.Th (Certificate in Theology)</h3>
            <p className="course-duration">
              ⏱️ 1 Year · Requirement: 2 Years of Ministry Experience — Available in Campus / Online / Offline / Correspondence
            </p>
            <p className="course-badge">
              ✅ ఉచిత Admission, Tuition Fee &amp; Bible Study Books
            </p>
          </div>
        </div>

        {/* Course 2 */}
        <div className="course-item-box highlight-box">
          <span className="course-number">2</span>
          <div className="course-details">
            <h3>D.Th (Diploma in Theology)</h3>
            <p className="course-duration">
              ⏱️ 2 Years (1 Year Practical Ministry) · Requirement: 10th Class — Available in Campus / Online / Offline / Correspondence
            </p>
            <p className="course-badge">
              ✅ ఉచిత Admission, Tuition Fee &amp; Bible Study Books
            </p>
          </div>
        </div>

        {/* Course 3 */}
        <div className="course-item-box highlight-box">
          <span className="course-number">3</span>
          <div className="course-details">
            <h3>B.Th (Bachelor of Theology)</h3>
            <p className="course-duration">
              ⏱️ 3 Years (1 Year Practical Ministry) · Requirement: 12th Class / Diploma — Available in Campus / Online / Offline / Correspondence
            </p>
            <p className="course-badge">
              ✅ ఉచిత Admission, Tuition Fee &amp; Bible Study Books
            </p>
          </div>
        </div>

        {/* Course 4 */}
        <div className="course-item-box">
          <span className="course-number">4</span>
          <div className="course-details">
            <h3>M.Min (Master of Ministry)</h3>
            <p className="course-duration">
              ⏱️ 2 Years (1 Year Practical Ministry) — Available in Campus / Online / Offline / Correspondence
            </p>
          </div>
        </div>

        {/* Course 5 */}
        <div className="course-item-box">
          <span className="course-number">5</span>
          <div className="course-details">
            <h3>M.Div (Master of Divinity)</h3>
            <p className="course-duration">
              ⏱️ 2 Years (1 Year Practical Ministry) · Requirement: Any Degree / B.Th — Available in Campus / Online / Offline / Correspondence
            </p>
          </div>
        </div>

        {/* Course 6 */}
        <div className="course-item-box">
          <span className="course-number">6</span>
          <div className="course-details">
            <h3>M.Th (Master of Theology)</h3>
            <p className="course-duration">
              ⏱️ 2 Years (1 Year Practical Ministry &amp; Thesis) · Requirement: M.A. / M.Sc. / M.Com. / M.Div — Available in Campus / Online / Offline / Correspondence
            </p>
          </div>
        </div>
      </div>

      {/* Contact & Registration Footer Box */}
      <div className="courses-contact-box">
        <h3>📞 Admissions &amp; Registration Contact</h3>
        <p className="whatsapp-info">
          💬 Phone / WhatsApp: <strong>8885831588, 8074852725, 9886311614, 9632521428, 9398200126</strong>
        </p>
        <p className="location-info">
          📍 Location: Yesu Kristhana Prathana Mandhira Trust, Alakapura Gate, Gauribidanur, Bengaluru, Karnataka 561213
        </p>
        <p className="instagram-info">📸 Instagram: @BIBLE_SCHOOL_EBS</p>
        <p className="email-info">✉️ E-Mail: Christbiblecollege41@Gmail.com</p>
      </div>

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