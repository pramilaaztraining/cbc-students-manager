import React from 'react';
import './CoursesScreen.css';

export default function CoursesScreen() {
  return (
    <div className="courses-screen-wrapper">
      <div className="courses-header">
        <h2>Christ Bible College - Courses Offered</h2>
        <p className="courses-subtitle">Admissions Open – Register Now! (అడ్మిషన్లు ప్రారంభం)</p>
      </div>

      <div className="courses-grid-card">
        {/* Course 1 */}
        <div className="course-item-box highlight-box">
          <span className="course-number">1</span>
          <div className="course-details">
            <h3>C.Th (Certificate in Theology)</h3>
            <p className="course-duration">⏱️ 1 year — Available in Campus / Online / Off-line / Correspondence</p>
            <p className="course-badge">✅ ఉచిత Admission, Tuition Fee & Bible Study Books</p>
          </div>
        </div>

        {/* Course 2 */}
        <div className="course-item-box highlight-box">
          <span className="course-number">2</span>
          <div className="course-details">
            <h3>D.Th (Diploma in Theology)</h3>
            <p className="course-duration">⏱️ 2 years (1 Year Practical Ministry) — Available in Campus / Online / Off-line / Correspondence</p>
            <p className="course-badge">✅ ఉచిత Admission, Tuition Fee & Bible Study Books</p>
          </div>
        </div>

        {/* Course 3 */}
        <div className="course-item-box highlight-box">
          <span className="course-number">3</span>
          <div className="course-details">
            <h3>B.Th (Bachelor of Theology) </h3>
            <p className="course-duration">⏱️3 years (1 Year Practical Ministry) — Available in Campus / Online / Off-line / Correspondence</p>
            <p className="course-badge">✅ ఉచిత Admission, Tuition Fee & Bible Study Books</p>
          </div>
        </div>
      </div>

      {/* Contact & Registration Footer Box */}
      <div className="courses-contact-box">
        <h3>📞 Admissions & Registration Contact</h3>
        <p className="whatsapp-info">💬 WhatsApp: <strong> 8074852725, 9886311614, 9398200126</strong></p>
        <p className="location-info">📍 Location: Yesu Kristhana Prathana Mandhira Trust, Alakapura Gate, Gauribidanur, Karnataka, 561213</p>
        <p className="instagram-info">📸 Instagram: @BIBLE_SCHOOL_EBS</p>
        <p className="email-info">✉️ E-Mail: Christbiblecollege41@Gmail.com
        </p>

      </div>
    </div>
  );
}