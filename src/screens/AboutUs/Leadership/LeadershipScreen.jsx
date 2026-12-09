/**
 * ============================================================================
 * @file src/screens/AboutUs/Leadership/LeadershipScreen.jsx
 * @description Faculty, Leadership & Community page for Christ Bible College
 *              (CBC), Bangalore. Features:
 *              - Full-bleed "Faculty & Staff @ CBC" hero banner
 *              - "About Christ Bible College (CBC)" overview & motto card
 *              - "Our Faculty & Leadership" directory with protected portraits
 *              - Dark-navy "Our Administrative & Ministry Support" section
 *                (Head, Heart, Hands pillars + departmental team cards)
 *              - "A Community That Forms Together" closing showcase
 *              Strictly uses external CSS (LeadershipScreen.css) with zero
 *              inline CSS and zero inline JSX arrow handlers.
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

/** Three core service pillars inside the Administrative & Support section. */
const ETHOS_PILLARS = [
  {
    title: 'HEAD',
    description:
      'Sound biblical scholarship, structured curriculum planning, and faithful stewardship of academic standards.',
  },
  {
    title: 'HEART',
    description:
      'A genuine pastoral passion to pray for, mentor, and serve students across rural villages and cities.',
  },
  {
    title: 'HANDS',
    description:
      'Faithful day-to-day coordination, hospitality, and evangelistic outreach that sustain the life of CBC.',
  },
];

/** Departmental support cards rendered below the dark-navy Administrative banner. */
const ADMIN_DEPARTMENTS = [
  {
    title: 'Administration & Registrar',
    members: [
      {
        initials: 'GRR',
        name: 'Rev. G. Ruben Ravi Kumar',
        role: 'Founder & President · YKPM Trust',
        photoKey: 'rubenPhoto',
      },
      {
        initials: 'SSB',
        name: 'Prof. Stephen Suresh Babu',
        role: 'Director & Registrar',
        photoKey: 'stephenPhoto',
      },
    ],
  },
  {
    title: 'Academic & Curriculum Office',
    members: [
      {
        initials: 'RR',
        name: 'Prof. Ratna Raju',
        role: 'Academic Dean',
        photoKey: null,
      },
      {
        initials: 'B',
        name: 'Prof. Barnabas',
        role: 'Academic Advisor',
        photoKey: null,
      },
      {
        initials: 'RS',
        name: 'Prof. Raja Sekhar',
        role: 'Faculty & Admissions Coordinator',
        photoKey: 'rajaShekarPhoto',
      },
    ],
  },
  {
    title: 'Online BTC & Student Support',
    members: [
      {
        initials: 'IR',
        name: 'Prof. Immanuel Raju',
        role: 'Technical Advisor – Online Courses',
        photoKey: 'rajuPhoto',
      },
      {
        initials: 'RJ',
        name: 'Prof. Rahul John',
        role: 'Bangalore Regional Coordinator',
        photoKey: null,
      },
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
    <div className="leadership-root">
      {/* 1. Full-Bleed Hero Banner ("Faculty & Staff @ CBC") */}
      <section
        className="leadership-hero-banner"
        aria-labelledby="cbc-faculty-hero-heading"
      >
        <div className="leadership-hero-overlay" />
        <div className="leadership-hero-inner">
          <div className="leadership-hero-content">
            <span className="leadership-hero-kicker">
              ABOUT CBC • అధ్యాపకులు &amp; నాయకత్వం
            </span>
            <h1
              id="cbc-faculty-hero-heading"
              className="leadership-hero-title"
            >
              Faculty &amp; Staff @ CBC
            </h1>
            <p className="leadership-hero-tagline">
              Shaping lives through biblical scholarship, service, and shared
              community
            </p>
            <p className="leadership-hero-desc">
              At Christ Bible College (CBC), our faculty and ministry team form
              the heart of our community. Together, they bring sound biblical
              teaching, pastoral experience, and a shared commitment to forming
              servants who will serve Christ and His Church with wisdom and
              faithfulness.
            </p>
          </div>
        </div>
      </section>

      {/* 2. Main Content Container: About CBC & Our Faculty */}
      <div className="leadership-page-wrapper">
        {/* About Christ Bible College (CBC) Card */}
        <section
          id="about-church"
          className={`leadership-intro-card ${
            highlightedSection === 'church' ? 'section-highlight' : ''
          }`}
        >
          <div className="cbc-about-header">
            <div>
              <span className="intro-tag">ABOUT OUR COLLEGE &amp; MINISTRY</span>
              <h2 className="cbc-about-title">
                About Christ Bible College (CBC)
              </h2>
            </div>
            <div className="cbc-meta-badges">
              <span className="cbc-meta-badge">
                📍 Gauribidanur, Bangalore, Karnataka, India
              </span>
              <span className="cbc-meta-badge">
                📅 Established: August 15, 2022
              </span>
            </div>
          </div>

          <hr className="leadership-divider" />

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
        </section>

        {/* Our Faculty & Leadership Directory */}
        <section
          id="our-leadership"
          className={`leadership-section-anchor ${
            highlightedSection === 'leadership' ? 'section-highlight' : ''
          }`}
        >
          <div className="leadership-roster-banner">
            <span className="intro-tag">SHEPHERDING &amp; INSTRUCTION</span>
            <h2 className="roster-banner-title">Our Faculty &amp; Leadership</h2>
            <p className="roster-banner-subtitle">
              Dedicated pastors, educators, and missionaries equipping believers
              with sound doctrine and practical ministry training.
            </p>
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
              <article key={leader.id} className="leader-profile-card">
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
              </article>
            );
          })}
        </section>
      </div>

      {/* 3. Dark Navy Administrative & Support Section (Head, Heart, Hands) */}
      <section className="admin-ethos-band" aria-labelledby="cbc-admin-heading">
        <div className="admin-ethos-inner">
          <h2 id="cbc-admin-heading" className="admin-ethos-title">
            Our Administrative &amp; Ministry Support
          </h2>
          <div className="admin-ethos-divider" />

          <p className="admin-ethos-lead">
            Behind the life and work of Christ Bible College (CBC) is a
            dedicated team of administrative and ministry coordinators who
            enable the institution to function with excellence and care.
          </p>
          <p className="admin-ethos-lead">
            Our team brings together organizational stewardship, ministry
            experience, and a deep commitment to serving students across India—
            investing in the spiritual formation of future Christian leaders.
          </p>
          <p className="admin-ethos-sublead">
            Like our faculty, they reflect the ethos of head, heart, and hands:
          </p>

          <div className="admin-pillars-grid">
            {ETHOS_PILLARS.map((pillar) => (
              <div key={pillar.title} className="admin-pillar-item">
                <h3 className="admin-pillar-heading">{pillar.title}</h3>
                <p className="admin-pillar-text">{pillar.description}</p>
              </div>
            ))}
          </div>

          <p className="admin-ethos-footer-note">
            Get to know the leaders who faithfully support and sustain the CBC
            mission.
          </p>
        </div>
      </section>

      {/* 4. Departmental Team Cards Grid */}
      <section className="admin-departments-section">
        <div className="admin-departments-grid">
          {ADMIN_DEPARTMENTS.map((dept) => (
            <div key={dept.title} className="admin-dept-card">
              <div className="admin-dept-top-rule" />
              <h3 className="admin-dept-title">{dept.title}</h3>
              <ul className="admin-member-list">
                {dept.members.map((member) => {
                  const memberPhoto = member.photoKey
                    ? resolveLeaderPhoto(leaderImages?.[member.photoKey])
                    : '';

                  return (
                    <li key={member.name} className="admin-member-row">
                      {memberPhoto ? (
                        <img
                          src={memberPhoto}
                          alt={member.name}
                          className="admin-member-avatar-img"
                          decoding="async"
                        />
                      ) : (
                        <span
                          className="admin-member-initials"
                          aria-hidden="true"
                        >
                          {member.initials}
                        </span>
                      )}
                      <div className="admin-member-info">
                        <span className="admin-member-name">{member.name}</span>
                        <span className="admin-member-role">{member.role}</span>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
      </section>

      {/* 5. Closing "A Community That Forms Together" Section */}
      <section
        className="community-closing-section"
        aria-labelledby="cbc-community-heading"
      >
        <div className="community-closing-inner">
          <h2 id="cbc-community-heading" className="community-closing-title">
            A Community That Forms Together
          </h2>
          <div className="community-closing-rule" />
          <p className="community-closing-desc">
            At CBC, spiritual formation happens through people. Faculty,
            pastors, and ministry coordinators together create a Christ-centered
            environment where students are known, mentored, and equipped for
            lives of faithful service—living out “Each One Reach One – Each One
            Teach One.”
          </p>
        </div>
      </section>
    </div>
  );
}