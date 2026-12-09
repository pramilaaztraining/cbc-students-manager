/**
 * ============================================================================
 * @file src/screens/Leadership/LeadershipScreen.jsx
 * @description About Christ Bible College (CBC) & Leadership / Faculty Directory.
 *              Strictly uses external CSS classes (no inline styles) and
 *              data-driven leader cards with zero inline JSX arrow handlers.
 * ============================================================================
 */

import React, { useEffect, useState, useCallback } from 'react';
import './LeadershipScreen.css';
import { leaderImages } from '../../../assets/images';
import { scrollToSectionWithRetry } from '../../../components/Footer';

/** Normalizes string or bundler module image imports into a URL string. */
const resolveLeaderPhoto = (photo) => {
  if (!photo) return '';
  if (typeof photo === 'string') return photo;
  if (typeof photo === 'object' && typeof photo.default === 'string') {
    return photo.default;
  }
  return '';
};

/** Directory of CBC founders, directors, and faculty members. */
const LEADERS_DIRECTORY = [
  {
    id: 'ruben-ravi-kumar',
    initials: 'GRR',
    badge: 'Founder & President · YKPM Trust',
    featured: true,
    name: 'Rev. G. Ruben Ravi Kumar',
    credentials: ['Contact Phone: +91 9886311614'],
    photoKey: 'rubenPhoto',
    photoAlt: 'Rev. G. Ruben Ravi Kumar',
    quoteParagraphs: [
      'Rev. G. Ruben Ravi Kumar is a dedicated servant of God who has been actively involved in Christian ministry since the year 2000, serving under the guidance and leading of the Holy Spirit.',
      'With a strong burden for evangelism and church planting, he has faithfully proclaimed the Gospel by reaching out to numerous villages, often travelling on foot to share the message of Jesus Christ. His ministry reflects a deep commitment to pastoral care, evangelism, and establishing local churches.',
      "With a God-given vision for church growth and the expansion of God's Kingdom, he continues to serve as a visionary leader, equipping and encouraging people to fulfil God's purpose through the ministry.",
    ],
    bioParagraphs: [],
  },
  {
    id: 'stephen-suresh-babu',
    initials: 'SSB',
    badge: 'FACULTY & DIRECTOR',
    featured: false,
    name: 'Prof. Stephen Suresh Babu, Director of CBC',
    credentials: [
      'M.Tech; M.Th | Director & Registrar – Christ Bible College (CBC), Bangalore',
      'Contact Phone: +91 8074852725',
    ],
    photoKey: 'stephenPhoto',
    photoAlt: 'Prof. Stephen Suresh Babu',
    quoteParagraphs: [
      'Prof. Stephen Suresh Babu was called into Christian ministry on 8th October 2011. He began his ministry journey serving as an evangelist for six years, faithfully proclaiming the Gospel and reaching people with the Word of God.',
      'Subsequently, he served for five years as a responsible church pastor in a Korean mission, gaining valuable experience in pastoral ministry, leadership, and spiritual formation.',
      "With a growing burden for missions, theological education, and equipping God's servants, he established Christ Bible College (CBC) on 15th August 2022.",
      'Through CBC, he has been actively involved in missionary training, Bible teaching, and leadership development. His vision is to equip faithful men and women with sound biblical knowledge and practical ministry skills so that they can effectively serve God and advance His Kingdom.',
      "Through various Bible training programmes, including the free Online Bible Training Course (BTC), CBC has been equipping hundreds of students from different regions with the knowledge of God's Word and a passion for Christian ministry.",
    ],
    bioParagraphs: [
      'Dedicated to faithful teaching and mentoring, providing students with a deep foundation in scripture, sound theology, and practical ministry training.',
    ],
  },
  {
    id: 'immanuel-raju',
    initials: 'IR',
    badge: 'FACULTY',
    featured: false,
    name: 'Prof. Immanuel Raju',
    credentials: [
      'B. Sc; DMB (Technical Advisor for Online course), Bangalore City.',
      'Contact Phone: +91 9632521428',
    ],
    photoKey: 'rajuPhoto',
    photoAlt: 'Prof. Immanuel Raju',
    quoteParagraphs: [
      'Prof. Immanuel Raju serves in leadership and academic administration, dedicated to equipping students through sound theological instruction and discipleship.',
    ],
    bioParagraphs: [
      'Dedicated to faithful teaching and mentoring, providing students with a deep foundation in scripture, sound theology, and practical ministry training.',
    ],
  },
  {
    id: 'raja-sekhar',
    initials: 'RS',
    badge: 'FACULTY',
    featured: false,
    name: 'Prof. Raja Sekhar',
    credentials: [
      'M.Com; M.Div; B.ED, Andhra Pradesh',
      'Contact Phone: +91 8885831588',
    ],
    photoKey: 'rajaShekarPhoto',
    photoAlt: 'Prof. Raja Sekhar',
    quoteParagraphs: [
      'Prof. Raja Sekhar brings extensive experience in biblical studies and instruction, guiding students through rigorous curriculum studies and spiritual formation.',
    ],
    bioParagraphs: [
      'Passionate about theological education and student development, helping shape the next generation of Christian leaders and workers through dedicated classroom instruction.',
    ],
  },
  {
    id: 'ratna-raju',
    initials: 'RR',
    badge: 'FACULTY',
    featured: false,
    name: 'Prof. Ratna Raju',
    credentials: ['M.Div; M.Min; B.Th; B.Min (Academic Dean), Andhra Pradesh.'],
    photoKey: null,
    photoAlt: '',
    quoteParagraphs: [
      'Prof. Ratna Raju serves in leadership and academic administration, dedicated to equipping students through sound theological instruction and discipleship.',
    ],
    bioParagraphs: [
      'Dedicated to faithful teaching and mentoring, providing students with a deep foundation in scripture, sound theology, and practical ministry training.',
    ],
  },
  {
    id: 'barnabas',
    initials: 'B',
    badge: 'FACULTY',
    featured: false,
    name: 'Prof. Barnabas',
    credentials: ['M Th; M.Div (Advisor), Tamilnadu.'],
    photoKey: null,
    photoAlt: '',
    quoteParagraphs: [
      'Prof. Barnabas serves in leadership and academic administration, dedicated to equipping students through sound theological instruction and discipleship.',
    ],
    bioParagraphs: [
      'Dedicated to faithful teaching and mentoring, providing students with a deep foundation in scripture, sound theology, and practical ministry training.',
    ],
  },
  {
    id: 'k-vijay',
    initials: 'KV',
    badge: 'FACULTY',
    featured: false,
    name: 'Dr. K. Vijay',
    credentials: ['MBBS; B.D; M.Th; D.div, Missionary, Adoni'],
    photoKey: null,
    photoAlt: '',
    quoteParagraphs: [
      'Dr. K. Vijay serves in leadership and academic administration, dedicated to equipping students through sound theological instruction and discipleship.',
    ],
    bioParagraphs: [
      'Dedicated to faithful teaching and mentoring, providing students with a deep foundation in scripture, sound theology, and practical ministry training.',
    ],
  },
  {
    id: 'fazil-sheikh',
    initials: 'FS',
    badge: 'FACULTY',
    featured: false,
    name: 'Dr. Fazil Sheikh',
    credentials: ['M.A; Ph.D, Bangalore city'],
    photoKey: null,
    photoAlt: '',
    quoteParagraphs: [
      'Dr. Fazil Sheikh serves in leadership and academic administration, dedicated to equipping students through sound theological instruction and discipleship.',
    ],
    bioParagraphs: [
      'Dedicated to faithful teaching and mentoring, providing students with a deep foundation in scripture, sound theology, and practical ministry training.',
    ],
  },
  {
    id: 'c-paul-parker',
    initials: 'CPP',
    badge: 'FACULTY',
    featured: false,
    name: 'Dr. C. Paul Parker',
    credentials: ['MA; MTh; Ph.D.; Th.D, Hyderabad'],
    photoKey: null,
    photoAlt: '',
    quoteParagraphs: [
      'Dr. C. Paul Parker serves in leadership and academic administration, dedicated to equipping students through sound theological instruction and discipleship.',
    ],
    bioParagraphs: [
      'Dedicated to faithful teaching and mentoring, providing students with a deep foundation in scripture, sound theology, and practical ministry training.',
    ],
  },
  {
    id: 'kiran-kumar',
    initials: 'KK',
    badge: 'FACULTY',
    featured: false,
    name: 'Prof. Kiran Kumar',
    credentials: ['M.Div; B.Th, Rajasthan'],
    photoKey: null,
    photoAlt: '',
    quoteParagraphs: [
      'Prof. Kiran Kumar serves in leadership and academic administration, dedicated to equipping students through sound theological instruction and discipleship.',
    ],
    bioParagraphs: [
      'Dedicated to faithful teaching and mentoring, providing students with a deep foundation in scripture, sound theology, and practical ministry training.',
    ],
  },
  {
    id: 'joseph',
    initials: 'J',
    badge: 'FACULTY',
    featured: false,
    name: 'Prof. Joseph',
    credentials: ['M.ED; M.A; M.Sc; M.Div, Kurnool City'],
    photoKey: null,
    photoAlt: '',
    quoteParagraphs: [
      'Prof. Joseph serves in leadership and academic administration, dedicated to equipping students through sound theological instruction and discipleship.',
    ],
    bioParagraphs: [
      'Dedicated to faithful teaching and mentoring, providing students with a deep foundation in scripture, sound theology, and practical ministry training.',
    ],
  },
  {
    id: 'naveen-maskarenas',
    initials: 'NM',
    badge: 'FACULTY',
    featured: false,
    name: 'Prof. Naveen Maskarenas',
    credentials: ['M.Th, Karnataka'],
    photoKey: null,
    photoAlt: '',
    quoteParagraphs: [
      'Prof. Naveen Maskarenas serves in leadership and academic administration, dedicated to equipping students through sound theological instruction and discipleship.',
    ],
    bioParagraphs: [
      'Dedicated to faithful teaching and mentoring, providing students with a deep foundation in scripture, sound theology, and practical ministry training.',
    ],
  },
  {
    id: 'ramu',
    initials: 'R',
    badge: 'FACULTY',
    featured: false,
    name: 'Prof. Ramu',
    credentials: ['M.Div M.Com, Kurnool City'],
    photoKey: null,
    photoAlt: '',
    quoteParagraphs: [
      'Prof. Ramu serves in leadership and academic administration, dedicated to equipping students through sound theological instruction and discipleship.',
    ],
    bioParagraphs: [
      'Dedicated to faithful teaching and mentoring, providing students with a deep foundation in scripture, sound theology, and practical ministry training.',
    ],
  },
  {
    id: 'baskar',
    initials: 'B',
    badge: 'FACULTY',
    featured: false,
    name: 'Prof. Baskar',
    credentials: ['Ph.D; M.Th; M.Div, Kurnool City'],
    photoKey: null,
    photoAlt: '',
    quoteParagraphs: [
      'Prof. Baskar serves in leadership and academic administration, dedicated to equipping students through sound theological instruction and discipleship.',
    ],
    bioParagraphs: [
      'Dedicated to faithful teaching and mentoring, providing students with a deep foundation in scripture, sound theology, and practical ministry training.',
    ],
  },
  {
    id: 'rahul-john',
    initials: 'RJ',
    badge: 'FACULTY',
    featured: false,
    name: 'Prof. Rahul John',
    credentials: ['M.Div; B.Th, Bangalore'],
    photoKey: null,
    photoAlt: '',
    quoteParagraphs: [
      'Prof. Rahul John serves in leadership and academic administration, dedicated to equipping students through sound theological instruction and discipleship.',
    ],
    bioParagraphs: [
      'Dedicated to faithful teaching and mentoring, providing students with a deep foundation in scripture, sound theology, and practical ministry training.',
    ],
  },
];

export default function LeadershipScreen() {
  const [highlightedSection, setHighlightedSection] = useState(null);

  /** Scrolls to and temporarily highlights the requested sub-section. */
  const focusSection = useCallback((target) => {
    if (target !== 'leadership' && target !== 'church') return;
    setHighlightedSection(target);
    scrollToSectionWithRetry(
      target === 'leadership' ? 'our-leadership' : 'about-church'
    );
    setTimeout(() => setHighlightedSection(null), 1800);
  }, []);

  // Consume pending sub-page navigation and listen for subsequent events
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

  /** Prevents context-menu and drag actions on protected portrait media. */
  const blockMediaAction = (e) => {
    e.preventDefault();
    return false;
  };

  return (
    <div className="leadership-page-wrapper">
      {/* Introduction / About CBC Card */}
      <div
        id="about-church"
        className={`leadership-intro-card ${
          highlightedSection === 'church' ? 'section-highlight' : ''
        }`}
      >
        <span className="intro-tag">SHEPHERDING &amp; CARE</span>
        <h1 className="intro-title">Our Leadership</h1>
        <p className="intro-desc">
          Serving the church through faithful teaching, shepherding, prayer, and
          pastoral care.
        </p>

        <hr className="leadership-divider" />

        <div className="cbc-about-section">
          <div className="cbc-about-header">
            <h2 className="cbc-about-title">
              About Christ Bible College (CBC)
            </h2>
            <div className="cbc-meta-badges">
              <span className="cbc-meta-badge">
                📍 Gauribidanur, Bangalore, Karnataka, India
              </span>
              <span className="cbc-meta-badge">
                📅 Established: August 15, 2022
              </span>
            </div>
          </div>

          <p className="cbc-about-text">
            Christ Bible College (CBC) was founded with a God-given vision to
            teach the fundamental doctrines of the Holy Bible and to equip
            pastors, evangelists, missionaries, and Christian leaders across
            India. Since its inception, CBC has been committed to providing free
            Bible training and theological education to hundreds of students,
            helping them grow in biblical knowledge, spiritual maturity, and
            practical ministry.
          </p>

          <p className="cbc-about-text">
            Through structured Bible courses, missionary training, practical
            ministry programs, and both online and offline instruction, CBC
            prepares faithful servants of God for effective Christian service.
            We are firmly committed to the authority of God’s Word, sound
            biblical teaching, evangelism, missionary work, discipleship, and
            the spiritual development of God’s servants for the advancement of
            His Kingdom.
          </p>

          <div className="cbc-motto-callout">
            <span className="cbc-motto-label">OUR MOTTO</span>
            <p className="cbc-motto-quote">
              “Each One Reach One – Each One Teach One.”
            </p>
          </div>
        </div>
      </div>

      {/* Leadership & Faculty Directory */}
      <div
        id="our-leadership"
        className={`leadership-section-anchor ${
          highlightedSection === 'leadership' ? 'section-highlight' : ''
        }`}
      >
        <div className="leadership-roster-banner">
          <span className="intro-tag">FACULTY &amp; MINISTRY LEADERS</span>
          <h2 className="roster-banner-title">
            Leadership &amp; Faculty Directory
          </h2>
        </div>

        {LEADERS_DIRECTORY.map((leader) => {
          const photoSrc = leader.photoKey
            ? resolveLeaderPhoto(leaderImages?.[leader.photoKey])
            : '';

          const cardInner = (
            <>
              <div className="leader-card-header">
                <div className="leader-avatar">{leader.initials}</div>
                <div className="leader-title-area">
                  <span
                    className={`leader-badge ${
                      leader.featured ? 'leader-badge--featured' : ''
                    }`}
                  >
                    {leader.badge}
                  </span>
                  <h3 className="leader-name">{leader.name}</h3>
                  {leader.credentials.map((line) => (
                    <p key={line} className="leader-short-bio">
                      {line}
                    </p>
                  ))}
                </div>
              </div>

              {leader.quoteParagraphs.length > 0 && (
                <div className="leader-quote-box">
                  {leader.quoteParagraphs.map((paragraph, index) => (
                    <p key={paragraph} className="leader-quote-paragraph">
                      <em>
                        {index === 0 ? `"${paragraph}` : paragraph}
                        {index === leader.quoteParagraphs.length - 1
                          ? '"'
                          : ''}
                      </em>
                    </p>
                  ))}
                </div>
              )}

              {leader.bioParagraphs.length > 0 && (
                <div className="leader-bio-content">
                  {leader.bioParagraphs.map((bio) => (
                    <p key={bio}>{bio}</p>
                  ))}
                </div>
              )}
            </>
          );

          return (
            <div key={leader.id} className="leader-profile-card">
              {photoSrc ? (
                <div className="leader-card-split">
                  <div className="leader-card-main">{cardInner}</div>
                  <aside
                    className="leader-photo-panel protected-leader-media"
                    onContextMenu={blockMediaAction}
                    onDragStart={blockMediaAction}
                  >
                    <img
                      src={photoSrc}
                      alt={leader.photoAlt || leader.name}
                      className="leader-portrait-img"
                      decoding="async"
                    />
                    <div className="leader-photo-shield" aria-hidden="true" />
                  </aside>
                </div>
              ) : (
                cardInner
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}