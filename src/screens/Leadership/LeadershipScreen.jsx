import React, { useEffect, useState, useCallback } from 'react';
import './LeadershipScreen.css';
import { leaderImages } from '../../assets/images';
import { scrollToSectionWithRetry } from '../../components/Footer';

const resolveLeaderPhoto = (photo) => {
  if (!photo) return '';
  if (typeof photo === 'string') return photo;
  if (typeof photo === 'object' && typeof photo.default === 'string') {
    return photo.default;
  }
  return '';
};

export default function LeadershipScreen() {
  const [highlightedSection, setHighlightedSection] = useState(null);

  const rubenSrc = resolveLeaderPhoto(leaderImages?.rubenPhoto);
  const stephenSrc = resolveLeaderPhoto(leaderImages?.stephenPhoto);
  const rajuSrc = resolveLeaderPhoto(leaderImages?.rajuPhoto);
  const rajaShekarSrc = resolveLeaderPhoto(leaderImages?.rajaShekarPhoto);

  const focusSection = useCallback((target) => {
    if (target !== 'leadership' && target !== 'church') return;
    setHighlightedSection(target);
    scrollToSectionWithRetry(target === 'leadership' ? 'our-leadership' : 'about-church');
    setTimeout(() => setHighlightedSection(null), 1800);
  }, []);

  useEffect(() => {
    if (window.__cbcPendingAboutSubPage) {
      const pending = window.__cbcPendingAboutSubPage;
      window.__cbcPendingAboutSubPage = null;
      focusSection(pending);
    }

    const handleSubPage = (e) => {
      window.__cbcPendingAboutSubPage = null;
      focusSection(e.detail);
    };

    window.addEventListener('cbc-about-subpage', handleSubPage);
    return () => window.removeEventListener('cbc-about-subpage', handleSubPage);
  }, [focusSection]);

  const blockMediaAction = (e) => {
    e.preventDefault();
    return false;
  };

  return (
    <div className="leadership-page-wrapper">
      {/* Introduction / About CBC Card */}
      <div
        id="about-church"
        className={`leadership-intro-card ${highlightedSection === 'church' ? 'section-highlight' : ''
          }`}
      >
        <span className="intro-tag">SHEPHERDING &amp; CARE</span>
        <h1 className="intro-title">Our Leadership</h1>
        <p className="intro-desc">
          Serving the church through faithful teaching, shepherding, prayer, and pastoral care.
        </p>

        <hr className="leadership-divider" />

        <div className="cbc-about-section">
          <div className="cbc-about-header">
            <h2 className="cbc-about-title">About Christ Bible College (CBC)</h2>
            <div className="cbc-meta-badges">
              <span className="cbc-meta-badge">📍 Gauribidanur, Bangalore, Karnataka, India</span>
              <span className="cbc-meta-badge">📅 Established: August 15, 2022</span>
            </div>
          </div>

          <p className="cbc-about-text">
            Christ Bible College (CBC) was founded with a God-given vision to teach the fundamental
            doctrines of the Holy Bible and to equip pastors, evangelists, missionaries, and Christian
            leaders across India. Since its inception, CBC has been committed to providing free Bible
            training and theological education to hundreds of students, helping them grow in biblical
            knowledge, spiritual maturity, and practical ministry.
          </p>

          <p className="cbc-about-text">
            Through structured Bible courses, missionary training, practical ministry programs, and both
            online and offline instruction, CBC prepares faithful servants of God for effective Christian
            service. We are firmly committed to the authority of God’s Word, sound biblical teaching,
            evangelism, missionary work, discipleship, and the spiritual development of God’s servants
            for the advancement of His Kingdom.
          </p>

          <div className="cbc-motto-callout">
            <span className="cbc-motto-label">OUR MOTTO</span>
            <p className="cbc-motto-quote">“Each One Reach One – Each One Teach One.”</p>
          </div>
        </div>
      </div>

      <div
        id="our-leadership"
        className={`leadership-section-anchor ${highlightedSection === 'leadership' ? 'section-highlight' : ''
          }`}
      >
        <div className="leadership-roster-banner">
          <span className="intro-tag">FACULTY &amp; MINISTRY LEADERS</span>
          <h2 className="roster-banner-title">Leadership &amp; Faculty Directory</h2>
        </div>

        {/* Leader 1: Rev. G. Ruben Ravi Kumar */}
        <div className="leader-profile-card">
          <div className="leader-card-split">
            <div className="leader-card-main">
              <div className="leader-card-header">
                <div className="leader-avatar">GRR</div>
                <div className="leader-title-area">
                  <span className="leader-badge leader-badge--featured">
                    Founder &amp; President · YKPM Trust
                  </span>

                  <h3 className="leader-name">Rev. G. Ruben Ravi Kumar</h3>
                  <p className="leader-short-bio">Contact Phone: +91 9886311614</p>
                </div>
              </div>

              <div className="leader-quote-box">
                <p>
                  <em>
                    "Rev. G. Ruben Ravi Kumar is a dedicated servant of God who has been actively involved in Christian ministry since the year 2000, serving under the guidance and leading of the Holy Spirit.

                    With a strong burden for evangelism and church planting, he has faithfully proclaimed the Gospel by reaching out to numerous villages, often travelling on foot to share the message of Jesus Christ. His ministry reflects a deep commitment to pastoral care, evangelism, and establishing local churches.

                    With a God-given vision for church growth and the expansion of God's Kingdom, he continues to serve as a visionary leader, equipping and encouraging people to fulfil God's purpose through the ministry."
                  </em>
                </p>
              </div>
            </div>

            {rubenSrc && (
              <aside
                className="leader-photo-panel protected-leader-media"
                onContextMenu={blockMediaAction}
                onDragStart={blockMediaAction}
              >
                <img
                  src={rubenSrc}
                  alt="Rev. G. Ruben Ravi Kumar"
                  className="leader-portrait-img"
                  decoding="async"
                />
                <div className="leader-photo-shield" aria-hidden="true" />
              </aside>
            )}
          </div>
        </div>

        {/* Leader 2: Prof. Stephen Suresh Babu */}
        <div className="leader-profile-card">
          <div className="leader-card-split">
            <div className="leader-card-main">
              <div className="leader-card-header">
                <div className="leader-avatar">SSB</div>
                <div className="leader-title-area">
                  <span className="leader-badge">FACULTY &amp; DIRECTOR</span>
                  <h3 className="leader-name">Prof. Stephen Suresh Babu, Director of CBC</h3>
                  <p className="leader-short-bio">M.Tech; M.Th | Director &amp; Registrar – Christ Bible College (CBC), Bangalore</p>
                  <p className="leader-short-bio">Contact Phone: +91 8074852725</p>
                </div>
              </div>

              <div className="leader-quote-box">
                <p>
                  <em>
                    "Prof. Stephen Suresh Babu was called into Christian ministry on 8th October 2011. He began his ministry journey serving as an evangelist for six years, faithfully proclaiming the Gospel and reaching people with the Word of God.

                    Subsequently, he served for five years as a responsible church pastor in a Korean mission, gaining valuable experience in pastoral ministry, leadership, and spiritual formation.

                    With a growing burden for missions, theological education, and equipping God's servants, he established Christ Bible College (CBC) on 15th August 2022.

                    Through CBC, he has been actively involved in missionary training, Bible teaching, and leadership development. His vision is to equip faithful men and women with sound biblical knowledge and practical ministry skills so that they can effectively serve God and advance His Kingdom.

                    Through various Bible training programmes, including the free Online Bible Training Course (BTC), CBC has been equipping hundreds of students from different regions with the knowledge of God's Word and a passion for Christian ministry."
                  </em>
                </p>
              </div>

              <div className="leader-bio-content">
                <p>
                  Dedicated to faithful teaching and mentoring, providing students with a deep foundation in scripture, sound theology, and practical ministry training.
                </p>
              </div>
            </div>

            {stephenSrc && (
              <aside
                className="leader-photo-panel protected-leader-media"
                onContextMenu={blockMediaAction}
                onDragStart={blockMediaAction}
              >
                <img
                  src={stephenSrc}
                  alt="Prof. Stephen Suresh Babu"
                  className="leader-portrait-img"
                  decoding="async"
                />
                <div className="leader-photo-shield" aria-hidden="true" />
              </aside>
            )}
          </div>
        </div>

        {/* Leader 14: Prof. Raju */}
        <div className="leader-profile-card">
          <div className="leader-card-split">
            <div className="leader-card-main">
              <div className="leader-card-header">
                <div className="leader-avatar">R</div>
                <div className="leader-title-area">
                  <span className="leader-badge">FACULTY</span>
                  <h3 className="leader-name">Prof. Immanuel Raju</h3>
                  <p className="leader-short-bio">B. Sc; DMB (Technical Advisor for Online course), Bangalore City.</p>
                  <p className="leader-short-bio">Contact Phone: +91 9632521428</p>
                </div>
              </div>

              <div className="leader-quote-box">
                <p>
                  <em>"Prof. Raju serves in leadership and academic administration, dedicated to equipping students through sound theological instruction and discipleship."</em>
                </p>
              </div>

              <div className="leader-bio-content">
                <p>
                  Dedicated to faithful teaching and mentoring, providing students with a deep foundation in scripture, sound theology, and practical ministry training.
                </p>
              </div>
            </div>

            {rajuSrc && (
              <aside
                className="leader-photo-panel protected-leader-media"
                onContextMenu={blockMediaAction}
                onDragStart={blockMediaAction}
              >
                <img
                  src={rajuSrc}
                  alt="Prof. Emmanuel Raju"
                  className="leader-portrait-img"
                  decoding="async"
                />
                <div className="leader-photo-shield" aria-hidden="true" />
              </aside>
            )}
          </div>
        </div>

        {/* Leader 3: Prof. Raja Sekhar Sir */}
        <div className="leader-profile-card">
          <div className="leader-card-split">
            <div className="leader-card-main">
              <div className="leader-card-header">
                <div className="leader-avatar">RS</div>
                <div className="leader-title-area">
                  <span className="leader-badge">FACULTY</span>
                  <h3 className="leader-name">Prof. Raja Sekhar</h3>
                  <p className="leader-short-bio">M.Com; M.Div; B.ED, Andhra Pradesh</p>
                  <p className="leader-short-bio">Contact Phone: +91 8885831588</p>

                </div>
              </div>

              <div className="leader-quote-box">
                <p>
                  <em>"Prof. Raja Sekhar brings extensive experience in biblical studies and instruction, guiding students through rigorous curriculum studies and spiritual formation."</em>
                </p>
              </div>

              <div className="leader-bio-content">
                <p>
                  Passionate about theological education and student development, helping shape the next generation of Christian leaders and workers through dedicated classroom instruction.
                </p>
              </div>
            </div>

            {rajaShekarSrc && (
              <aside
                className="leader-photo-panel protected-leader-media"
                onContextMenu={blockMediaAction}
                onDragStart={blockMediaAction}
              >
                <img
                  src={rajaShekarSrc}
                  alt="Prof. Raja Shekar"
                  className="leader-portrait-img"
                  decoding="async"
                />
                <div className="leader-photo-shield" aria-hidden="true" />
              </aside>
            )}
          </div>
        </div>

        {/* Leader 5: Prof. Ratna Raju */}
        <div className="leader-profile-card">
          <div className="leader-card-header">
            <div className="leader-avatar">RR</div>
            <div className="leader-title-area">
              <span className="leader-badge">FACULTY</span>
              <h3 className="leader-name">Prof. Ratna Raju</h3>
              <p className="leader-short-bio">M.Div; M.Min; B.Th; B.Min (Academic Dean), Andhra Pradesh.</p>
            </div>
          </div>

          <div className="leader-quote-box">
            <p>
              <em>"Prof. Ratna Raju serves in leadership and academic administration, dedicated to equipping students through sound theological instruction and discipleship."</em>
            </p>
          </div>

          <div className="leader-bio-content">
            <p>
              Dedicated to faithful teaching and mentoring, providing students with a deep foundation in scripture, sound theology, and practical ministry training.
            </p>
          </div>
        </div>

        {/* Leader 6: Prof. Barnabas */}
        <div className="leader-profile-card">
          <div className="leader-card-header">
            <div className="leader-avatar">B</div>
            <div className="leader-title-area">
              <span className="leader-badge">FACULTY</span>
              <h3 className="leader-name">Prof. Barnabas</h3>
              <p className="leader-short-bio">M Th; M.Div (Advisor), Tamilnadu.</p>
            </div>
          </div>

          <div className="leader-quote-box">
            <p>
              <em>"Prof. Barnabas serves in leadership and academic administration, dedicated to equipping students through sound theological instruction and discipleship."</em>
            </p>
          </div>

          <div className="leader-bio-content">
            <p>
              Dedicated to faithful teaching and mentoring, providing students with a deep foundation in scripture, sound theology, and practical ministry training.
            </p>
          </div>
        </div>

        {/* Leader 7: Dr. K. Vijay */}
        <div className="leader-profile-card">
          <div className="leader-card-header">
            <div className="leader-avatar">KV</div>
            <div className="leader-title-area">
              <span className="leader-badge">FACULTY</span>
              <h3 className="leader-name">Dr. K. Vijay</h3>
              <p className="leader-short-bio">MBBS; B.D; M.Th; D.div, Missionary, Adoni</p>
            </div>
          </div>

          <div className="leader-quote-box">
            <p>
              <em>"Dr. K. Vijay serves in leadership and academic administration, dedicated to equipping students through sound theological instruction and discipleship."</em>
            </p>
          </div>

          <div className="leader-bio-content">
            <p>
              Dedicated to faithful teaching and mentoring, providing students with a deep foundation in scripture, sound theology, and practical ministry training.
            </p>
          </div>
        </div>

        {/* Leader 8: Prof. Fazil Sheikh */}
        <div className="leader-profile-card">
          <div className="leader-card-header">
            <div className="leader-avatar">FS</div>
            <div className="leader-title-area">
              <span className="leader-badge">FACULTY</span>
              <h3 className="leader-name">Dr. Fazil Sheikh</h3>
              <p className="leader-short-bio">M.A; Ph.D, Bangalore city</p>
            </div>
          </div>

          <div className="leader-quote-box">
            <p>
              <em>"Dr. Fazil Sheikh serves in leadership and academic administration, dedicated to equipping students through sound theological instruction and discipleship."</em>
            </p>
          </div>

          <div className="leader-bio-content">
            <p>
              Dedicated to faithful teaching and mentoring, providing students with a deep foundation in scripture, sound theology, and practical ministry training.
            </p>
          </div>
        </div>

        {/* Leader 9: Prof. C. Paul Parker */}
        <div className="leader-profile-card">
          <div className="leader-card-header">
            <div className="leader-avatar">CPP</div>
            <div className="leader-title-area">
              <span className="leader-badge">FACULTY</span>
              <h3 className="leader-name">Dr. C. Paul Parker</h3>
              <p className="leader-short-bio">MA; MTh; Ph.D.; Th.D, Hyderabad</p>
            </div>
          </div>

          <div className="leader-quote-box">
            <p>
              <em>"Dr. C. Paul Parker serves in leadership and academic administration, dedicated to equipping students through sound theological instruction and discipleship."</em>
            </p>
          </div>

          <div className="leader-bio-content">
            <p>
              Dedicated to faithful teaching and mentoring, providing students with a deep foundation in scripture, sound theology, and practical ministry training.
            </p>
          </div>
        </div>

        {/* Leader 10: Prof. Kiran Kumar */}
        <div className="leader-profile-card">
          <div className="leader-card-header">
            <div className="leader-avatar">KK</div>
            <div className="leader-title-area">
              <span className="leader-badge">FACULTY</span>
              <h3 className="leader-name">Prof. Kiran Kumar</h3>
              <p className="leader-short-bio">M.Div; B.Th, Rajasthan</p>
            </div>
          </div>

          <div className="leader-quote-box">
            <p>
              <em>"Prof. Kiran Kumar serves in leadership and academic administration, dedicated to equipping students through sound theological instruction and discipleship."</em>
            </p>
          </div>

          <div className="leader-bio-content">
            <p>
              Dedicated to faithful teaching and mentoring, providing students with a deep foundation in scripture, sound theology, and practical ministry training.
            </p>
          </div>
        </div>

        {/* Leader 11: Prof. Joseph */}
        <div className="leader-profile-card">
          <div className="leader-card-header">
            <div className="leader-avatar">J</div>
            <div className="leader-title-area">
              <span className="leader-badge">FACULTY</span>
              <h3 className="leader-name">Prof. Joseph</h3>
              <p className="leader-short-bio">M.ED; M.A; M.Sc; M.Div, Kurnool City</p>
            </div>
          </div>

          <div className="leader-quote-box">
            <p>
              <em>"Prof. Joseph serves in leadership and academic administration, dedicated to equipping students through sound theological instruction and discipleship."</em>
            </p>
          </div>

          <div className="leader-bio-content">
            <p>
              Dedicated to faithful teaching and mentoring, providing students with a deep foundation in scripture, sound theology, and practical ministry training.
            </p>
          </div>
        </div>

        {/* Leader 12: Prof. Naveen Maskarenas */}
        <div className="leader-profile-card">
          <div className="leader-card-header">
            <div className="leader-avatar">NM</div>
            <div className="leader-title-area">
              <span className="leader-badge">FACULTY</span>
              <h3 className="leader-name">Prof. Naveen Maskarenas</h3>
              <p className="leader-short-bio">M.Th, Karnataka</p>
            </div>
          </div>

          <div className="leader-quote-box">
            <p>
              <em>"Prof. Naveen Maskarenas serves in leadership and academic administration, dedicated to equipping students through sound theological instruction and discipleship."</em>
            </p>
          </div>

          <div className="leader-bio-content">
            <p>
              Dedicated to faithful teaching and mentoring, providing students with a deep foundation in scripture, sound theology, and practical ministry training.
            </p>
          </div>
        </div>

        {/* Leader 13: Prof. Ram */}
        <div className="leader-profile-card">
          <div className="leader-card-header">
            <div className="leader-avatar">R</div>
            <div className="leader-title-area">
              <span className="leader-badge">FACULTY</span>
              <h3 className="leader-name">Prof. Ramu</h3>
              <p className="leader-short-bio">M.Div M.Com, Kurnool City</p>
            </div>
          </div>

          <div className="leader-quote-box">
            <p>
              <em>"Prof. Ram serves in leadership and academic administration, dedicated to equipping students through sound theological instruction and discipleship."</em>
            </p>
          </div>

          <div className="leader-bio-content">
            <p>
              Dedicated to faithful teaching and mentoring, providing students with a deep foundation in scripture, sound theology, and practical ministry training.
            </p>
          </div>
        </div>

        {/* Leader 15: Prof. Baskar */}
        <div className="leader-profile-card">
          <div className="leader-card-header">
            <div className="leader-avatar">B</div>
            <div className="leader-title-area">
              <span className="leader-badge">FACULTY</span>
              <h3 className="leader-name">Prof. Baskar</h3>
              <p className="leader-short-bio">Ph.D; M.Th; M.Div, Kurnool City</p>
            </div>
          </div>

          <div className="leader-quote-box">
            <p>
              <em>"Prof. Baskar serves in leadership and academic administration, dedicated to equipping students through sound theological instruction and discipleship."</em>
            </p>
          </div>

          <div className="leader-bio-content">
            <p>
              Dedicated to faithful teaching and mentoring, providing students with a deep foundation in scripture, sound theology, and practical ministry training.
            </p>
          </div>
        </div>

        {/* Leader 16: Prof. Rahul John */}
        <div className="leader-profile-card">
          <div className="leader-card-header">
            <div className="leader-avatar">RJ</div>
            <div className="leader-title-area">
              <span className="leader-badge">FACULTY</span>
              <h3 className="leader-name">Prof. Rahul John</h3>
              <p className="leader-short-bio">M.Div; B.Th, Bangalore</p>
            </div>
          </div>

          <div className="leader-quote-box">
            <p>
              <em>"Prof. Rahul John serves in leadership and academic administration, dedicated to equipping students through sound theological instruction and discipleship."</em>
            </p>
          </div>

          <div className="leader-bio-content">
            <p>
              Dedicated to faithful teaching and mentoring, providing students with a deep foundation in scripture, sound theology, and practical ministry training.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}