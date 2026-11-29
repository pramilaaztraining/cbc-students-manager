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

const COURSES = [
  {
    number: 1,
    title: 'C.Th (Certificate in Theology)',
    duration:
      '⏱️ 1 Year · Requirement: 2 Years of Ministry Experience — Available in Campus / Online / Offline / Correspondence',
    badge: '✅ ఉచిత Admission, Tuition Fee & Bible Study Books',
    highlighted: true,
    fileUrl: `${process.env.PUBLIC_URL}/documents/courses/C-Th-Syllabus.pdf`,
    downloadName: 'CBC-C-Th-Syllabus.pdf',
  },
  {
    number: 2,
    title: 'D.Th (Diploma in Theology)',
    duration:
      '⏱️ 2 Years (1 Year Practical Ministry) · Requirement: 10th Class — Available in Campus / Online / Offline / Correspondence',
    highlighted: true,
    fileUrl: `${process.env.PUBLIC_URL}/documents/courses/D-Th-Syllabus.pdf`,
    downloadName: 'CBC-D-Th-Syllabus.pdf',
  },
  {
    number: 3,
    title: 'B.Th (Bachelor of Theology)',
    duration:
      '⏱️ 3 Years (1 Year Practical Ministry) · Requirement: 12th Class / Diploma — Available in Campus / Online / Offline / Correspondence',
    highlighted: true,
    fileUrl: `${process.env.PUBLIC_URL}/documents/courses/B-Th-Syllabus.pdf`,
    downloadName: 'CBC-B-Th-Syllabus.pdf',
  },
  {
    number: 4,
    title: 'M.Min (Master of Ministry)',
    duration:
      '⏱️ 2 Years (1 Year Practical Ministry) — Available in Campus / Online / Offline / Correspondence',
    highlighted: false,
    fileUrl: `${process.env.PUBLIC_URL}/documents/courses/M-Min-Syllabus.pdf`,
    downloadName: 'CBC-M-Min-Syllabus.pdf',
  },
  {
    number: 5,
    title: 'M.Div (Master of Divinity)',
    duration:
      '⏱️ 2 Years (1 Year Practical Ministry) · Requirement: Any Degree / B.Th — Available in Campus / Online / Offline / Correspondence',
    highlighted: false,
    fileUrl: `${process.env.PUBLIC_URL}/documents/courses/M-Div-Syllabus.pdf`,
    downloadName: 'CBC-M-Div-Syllabus.pdf',
  },
  {
    number: 6,
    title: 'M.Th (Master of Theology)',
    duration:
      '⏱️ 2 Years (1 Year Practical Ministry & Thesis) · Requirement: M.A. / M.Sc. / M.Com. / M.Div — Available in Campus / Online / Offline / Correspondence',
    highlighted: false,
    fileUrl: `${process.env.PUBLIC_URL}/documents/courses/M-Th-Syllabus.pdf`,
    downloadName: 'CBC-M-Th-Syllabus.pdf',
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

      {/* Prospectus & Application Form Downloads 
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
      */}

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
              {course.badge && <p className="course-badge">{course.badge}</p>}
            </div>

            <div className="course-item-actions">
              <a
                href={course.fileUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="doc-btn doc-btn--view"
              >
                👁️ View
              </a>
              <a
                href={course.fileUrl}
                download={course.downloadName}
                className="doc-btn doc-btn--download"
              >
                ⬇️ Download PDF
              </a>
            </div>
          </div>
        ))}
      </div>

      {/* Contact & Registration Footer Box */}
      <div className="courses-contact-box">
        <h3>📞 Admissions &amp; Registration Contact</h3>
        <p className="whatsapp-info">
          💬 Phone / WhatsApp: <strong>8885831588, 8074852725, 9886311614, 9632521428, 9398200126</strong>
        </p>
        <p className="location-info">
          📍 Location: Yesu Kristhana Prathana Mandhira Trust, Alakapura Gate, Gauribidanur, Bangalore, Karnataka 561213
        </p>
        <p className="instagram-info">
          📸 Instagram:{' '}
          <a
            href="https://www.instagram.com/battlefortruth3?igsh=NThsbDd0eHNzcXI1"
            target="_blank"
            rel="noreferrer"
            className="float-icon-wrap"
            style={{
              backgroundColor: 'red',
              color: 'white',
              padding: '5px 10px',
              borderRadius: '5px',
              textDecoration: 'none',
            }}
            title="Instagram"
          >
            @battlefortruth3
          </a>
        </p>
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