import React, { useState } from 'react';
import './CoursesScreen.css';
import { cbcCoursesPoster } from '../../assets/images';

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

      <div className="courses-grid-card">
        {/* Course 1 */}
        <div className="course-item-box highlight-box">
          <span className="course-number">1</span>
          <div className="course-details">
            <h3>C.Th (Certificate in Theology)</h3>
            <p className="course-duration">
              ⏱️ 1 Year — Available in Campus / Online / Offline / Correspondence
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
              ⏱️ 2 Years (1 Year Practical Ministry) — Available in Campus / Online / Offline / Correspondence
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
              ⏱️ 3 Years (1 Year Practical Ministry) — Available in Campus / Online / Offline / Correspondence
            </p>
            <p className="course-badge">
              ✅ ఉచిత Admission, Tuition Fee &amp; Bible Study Books
            </p>
          </div>
        </div>
      </div>

      {/* Contact & Registration Footer Box */}
      <div className="courses-contact-box">
        <h3>📞 Admissions &amp; Registration Contact</h3>
        <p className="whatsapp-info">
          💬 Phone / WhatsApp: <strong>8885831588, 8074852725, 9632521428</strong>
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