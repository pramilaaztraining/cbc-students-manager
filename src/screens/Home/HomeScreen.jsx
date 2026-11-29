import React from 'react';
import './HomeScreen.css';

const BRANCHES = [
  
  {
    id: 'cbc-Gauribidnur',
    badge: 'Branch 1',
    name: 'Christ Bible College (CBC Bangalore)',
    region: 'Alakapura Gate, Gauribidanur, Karnataka, 561213',  
    location: 'Alakapura Gate, Gauribidanur, Karnataka, 561213',  
    worshipTime: 'Sunday Worship Gathering • 9:00 AM',
    contacts: [
      'Prof. Stephen Suresh Babu: +91 8074852725',
      'Prof. Rajshekar Sir: +91 8885831588',
    ],
  },
  {
    id: 'eebs-hindupur',
    badge: 'Branch 2',
    name: 'Eternity Evangelical Bible School (EEBS)',
    region: 'Hindupur, Andhra Pradesh',    
    worshipTime: 'Sunday Worship Gathering • 9:00 AM',
    contacts: [
      'Prof. Stephen Suresh Babu: +91 8074852725',
      'Prof. Rajshekar Sir: +91 8885831588',
    ],
  },
  {
    id: 'gbc-bangalore',
    badge: 'Branch 3',
    name: 'Grace Bible College (GBC)',
    region: 'Bangalore, Karnataka',    
    worshipTime: 'Sunday Worship Gathering • 9:00 AM',
    contacts: [
      'Prof. Stephen Suresh Babu: +91 8074852725',
      'Prof. Rajshekar Sir: +91 8885831588',
    ],
  },
];

export default function HomeScreen({ setActiveScreen }) {
  return (
    <div className="home-screen-wrapper">
      {/* Hero Section with the Bible Training Group Image */}
      <div
        className="hero-banner-container"
        style={{
          backgroundImage: `linear-gradient(rgba(15, 23, 42, 0.45), rgba(15, 23, 42, 0.85)), url('https://images.unsplash.com/photo-1529070538774-1843cb3265df?auto=format&fit=crop&q=80&w=1600')`,
          backgroundSize: 'cover',
          backgroundPosition: 'center',
        }}
      >
        <div className="hero-overlay-content">
          <p className="welcome-tagline-small">— WELCOME TO CBC BANGALORE</p>
          <h1 className="hero-main-title">Bible Training Course</h1>

          <p className="hero-bible-verse">
            &ldquo;Whoever wants to be my disciple must deny themselves and take up their cross daily and follow me.&rdquo;
            <span>LUKE 9:23</span>
          </p>

          <div className="hero-buttons-row">
            <button
              onClick={() => setActiveScreen('contact')}
              className="btn-free-registration"
            >
              Free Registration For Bible Training Course
            </button>
            <button
              onClick={() => setActiveScreen('courses')}
              className="btn-browse-sermons"
            >
              BROWSE COURSES
            </button>
          </div>
        </div>
      </div>

      {/* Branches & Campus Details Section */}
      <section className="branches-section" aria-label="Our Branches">
        <div className="branches-section-header">
          <div>
            <span className="branches-kicker">CAMPUS &amp; MINISTRY CENTERS</span>
            <h2 className="branches-heading">Our Branches</h2>
          </div>
          <p className="branches-subtext">
            Worship gatherings, campus locations, and admission office contacts across our branches.
          </p>
        </div>

        <div className="branches-grid">
          {BRANCHES.map((branch) => (
            <article key={branch.id} className="branch-card">
              <div className="branch-card-top">
                <span className="branch-badge">{branch.badge}</span>
                <span className="branch-region">{branch.region}</span>
              </div>

              <h3 className="branch-name">{branch.name}</h3>

              <div className="branch-detail-list">
                <div className="branch-detail-row">
                  <span className="branch-detail-icon" aria-hidden="true">📍</span>
                  <div>
                    <div className="branch-detail-label">Location</div>
                    <p className="branch-detail-value">{branch.address}</p>
                  </div>
                </div>

                <div className="branch-detail-row">
                  <span className="branch-detail-icon" aria-hidden="true">⏰</span>
                  <div>
                    <div className="branch-detail-label">Service Timing</div>
                    <p className="branch-detail-value">{branch.worshipTime}</p>
                  </div>
                </div>

                <div className="branch-detail-row">
                  <span className="branch-detail-icon" aria-hidden="true">📞</span>
                  <div>
                    <div className="branch-detail-label">Contact Office</div>
                    {branch.contacts.map((line) => (
                      <p key={line} className="branch-detail-value">
                        {line}
                      </p>
                    ))}
                  </div>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}