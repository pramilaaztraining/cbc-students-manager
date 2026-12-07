import React, { useState, useEffect, useCallback, useMemo } from 'react';
import './HomeScreen.css';
import { heroBannerImage as fallbackHeroBgImage } from '../../assets/images';
import { apiFetch, resolveApiUrl } from '../../utils/api';

const GOOGLE_REGISTRATION_FORM_URL =
  process.env.REACT_APP_REGISTRATION_FORM_URL ||
  'https://docs.google.com/forms/d/e/1FAIpQLSfvmAM9HIiiEySdGDL2gsASVTzzuC5-j5hqidx-BxnSQUA3Uw/viewform?usp=header';

const CONTACT_EMAIL = 'cbc4abc@gmail.com';

const PRIMARY_BRANCH = {
  id: 'cbc-gauribidanur',
  badge: 'Branch 1',
  name: 'Christ Bible College (CBC)',
  location: 'Bangalore, Karnataka',
  worshipTime: 'Sunday Worship Gathering • 9:00 AM',
  contacts: [
    'Prof. Stephen Suresh Babu: +91 8074852725',
    'Prof. Rajshekar Sir: +91 8885831588',
  ],
  email: CONTACT_EMAIL,
};

const OTHER_BRANCHES = [
  {
    id: 'eebs-hindupur',
    badge: 'Branch 2',
    name: 'Eternity Evangelical Bible School (EEBS)',
    location: 'Hindupur, Andhra Pradesh',
    worshipTime: 'Sunday Worship Gathering • 9:00 AM',
    contacts: [
      'Prof. Stephen Suresh Babu: +91 8074852725',
      'Prof. Rajshekar Sir: +91 8885831588',
    ],
    email: CONTACT_EMAIL,
  },
  {
    id: 'gbc-bangalore',
    badge: 'Branch 3',
    name: 'Grace Bible College (GBC)',
    location: 'Bangalore, Karnataka',
    worshipTime: 'Sunday Worship Gathering • 9:00 AM',
    contacts: [
      'Prof. Stephen Suresh Babu: +91 8074852725',
      'Prof. Rajshekar Sir: +91 8885831588',
    ],
    email: CONTACT_EMAIL,
  },
];

// Automatically load all images from src/assets/images/HeroBannerImages
function getHeroBannerSlides() {
  try {
    const req = require.context(
      '../../assets/images/HeroBannerImages',
      false,
      /\.(png|jpe?g|webp|gif|avif)$/i
    );
    const slides = req
      .keys()
      .sort()
      .map((key) => {
        const mod = req(key);
        const url = typeof mod === 'string' ? mod : mod?.default || '';
        const label = key
          .replace(/^\.\//, '')
          .replace(/\.[^/.]+$/, '')
          .replace(/[-_]+/g, ' ')
          .trim();
        return {
          name: key.replace('./', ''),
          url,
          alt: label ? `${label} — Christ Bible College` : 'Christ Bible College Banner',
        };
      })
      .filter((item) => Boolean(item.url));

    if (slides.length > 0) return slides;
  } catch (e) {
    // Fall back to default heroBannerImage if folder is empty or unavailable
  }

  return fallbackHeroBgImage
    ? [
        {
          name: 'default-hero',
          url: fallbackHeroBgImage,
          alt: 'Christ Bible College Hero Banner',
        },
      ]
    : [];
}

// Fallback loader for local/static builds from src/assets/images/Announcements
function getBundledAnnouncements() {
  try {
    const req = require.context(
      '../../assets/images/Announcements',
      false,
      /\.(png|jpe?g|webp|gif)$/i
    );
    return req.keys().map((key) => ({
      name: key.replace('./', ''),
      url: req(key),
    }));
  } catch (e) {
    return [];
  }
}

function resolveAnnouncementUrl(url) {
  if (!url) return '';
  if (/^(https?:\/\/|data:|blob:|\/static\/)/i.test(url)) return url;
  return resolveApiUrl(url);
}

function BranchCard({ branch }) {
  return (
    <article className="branch-card">
      <div className="branch-card-top">
        <span className="branch-badge">{branch.badge}</span>
      </div>

      <h3 className="branch-name">{branch.name}</h3>

      <div className="branch-detail-list">
        <div className="branch-detail-row">
          <span className="branch-detail-icon" aria-hidden="true">📍</span>
          <div>
            <div className="branch-detail-label">Location</div>
            <p className="branch-detail-value">{branch.location}</p>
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
            <p className="branch-detail-value branch-email-row">
              Email:{' '}
              <a href={`mailto:${branch.email}`} className="branch-email-link">
                {branch.email}
              </a>
            </p>
          </div>
        </div>
      </div>
    </article>
  );
}

export default function HomeScreen({ setActiveScreen }) {
  const heroSlides = useMemo(() => getHeroBannerSlides(), []);
  const [heroIndex, setHeroIndex] = useState(0);
  const [isHeroPaused, setIsHeroPaused] = useState(false);

  const [announcements, setAnnouncements] = useState(() => getBundledAnnouncements());
  const [lightboxImage, setLightboxImage] = useState(null);

  const handlePrevHero = useCallback(() => {
    if (heroSlides.length <= 1) return;
    setHeroIndex((prev) => (prev - 1 + heroSlides.length) % heroSlides.length);
  }, [heroSlides.length]);

  const handleNextHero = useCallback(() => {
    if (heroSlides.length <= 1) return;
    setHeroIndex((prev) => (prev + 1) % heroSlides.length);
  }, [heroSlides.length]);

  const handleDotSelect = useCallback((event) => {
    const rawIdx = event.currentTarget.getAttribute('data-slide-index');
    const idx = Number(rawIdx);
    if (!Number.isNaN(idx)) {
      setHeroIndex(idx);
    }
  }, []);

  // Pause auto-scroll when the user switches browser tabs
  useEffect(() => {
    const handleVisibilityChange = () => {
      setIsHeroPaused(document.hidden);
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, []);

  // Automatically scroll through HeroBannerImages slides every 4.5 seconds
  useEffect(() => {
    if (heroSlides.length <= 1 || isHeroPaused) return undefined;

    const slideTimer = window.setInterval(() => {
      setHeroIndex((prev) => (prev + 1) % heroSlides.length);
    }, 4500);

    return () => window.clearInterval(slideTimer);
  }, [heroSlides.length, isHeroPaused]);

  const fetchAnnouncements = useCallback(async () => {
    try {
      const response = await apiFetch('/api/announcements', {
        cache: 'no-store',
      });
      if (!response.ok) return;
      const data = await response.json();
      if (Array.isArray(data) && data.length > 0) {
        setAnnouncements(
          data.map((item) => ({
            name: item.name,
            url: resolveAnnouncementUrl(item.url),
          }))
        );
      }
    } catch (err) {
      // Keep existing/bundled announcements if API is unreachable
    }
  }, []);

  useEffect(() => {
    fetchAnnouncements();

    // Poll every 15 seconds for newly added images without requiring a redeploy
    const intervalId = setInterval(fetchAnnouncements, 15000);
    window.addEventListener('focus', fetchAnnouncements);

    return () => {
      clearInterval(intervalId);
      window.removeEventListener('focus', fetchAnnouncements);
    };
  }, [fetchAnnouncements]);

  // Display up to 2 announcement posters next to Branch 1
  const featuredAnnouncements = announcements.slice(0, 2);

  return (
    <div className="home-screen-wrapper">
      {/* Auto-Scrolling Hero Section using HeroBannerImages */}
      <div
        className="hero-banner-container"
        onMouseEnter={() => setIsHeroPaused(true)}
        onMouseLeave={() => setIsHeroPaused(false)}
      >
        <div className="hero-slides-track" aria-hidden="true">
          {heroSlides.map((slide, idx) => (
            <div
              key={`${slide.name}-${idx}`}
              className={`hero-slide-item ${idx === heroIndex ? 'is-active' : ''}`}
            >
              <img
                src={slide.url}
                alt={slide.alt}
                className="hero-slide-img"
                loading={idx === 0 ? 'eager' : 'lazy'}
                decoding="async"
              />
            </div>
          ))}
        </div>

        <div className="hero-overlay-content">
          <p className="welcome-tagline-small">WELCOME TO CHRIST BIBLE COLLEGE (CBC), BANGALORE</p>
          <h1 className="hero-main-title">Bible Training Course</h1>

          <p className="hero-bible-verse">
            &ldquo;Whoever wants to be my disciple must deny themselves and take up their cross daily and follow me.&rdquo;
            <span>LUKE 9:23</span>
          </p>

          <div className="hero-buttons-row">
            <a
              href={GOOGLE_REGISTRATION_FORM_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-free-registration"
            >
              Free Registration For Bible Training Course
            </a>
            <button
              type="button"
              onClick={() => setActiveScreen('courses')}
              className="btn-browse-sermons"
            >
              BROWSE COURSES
            </button>
          </div>
        </div>

        {heroSlides.length > 1 && (
          <>
            <button
              type="button"
              onClick={handlePrevHero}
              className="hero-slide-arrow is-prev"
              aria-label="Previous hero banner slide"
            >
              ‹
            </button>
            <button
              type="button"
              onClick={handleNextHero}
              className="hero-slide-arrow is-next"
              aria-label="Next hero banner slide"
            >
              ›
            </button>

            <div className="hero-slide-dots" role="tablist" aria-label="Hero slides">
              {heroSlides.map((slide, idx) => (
                <button
                  key={`hero-dot-${slide.name}-${idx}`}
                  type="button"
                  role="tab"
                  aria-selected={idx === heroIndex}
                  aria-label={`Hero slide ${idx + 1}: ${slide.name}`}
                  data-slide-index={idx}
                  onClick={handleDotSelect}
                  className={`hero-slide-dot ${idx === heroIndex ? 'is-active' : ''}`}
                />
              ))}
            </div>
          </>
        )}
      </div>

      {/* Branches & Announcements Section */}
      <section className="branches-section" aria-label="Our Branches and Announcements">
        <div className="branches-section-header">
          <div>
            <span className="branches-kicker">CAMPUS &amp; MINISTRY CENTERS</span>
            <h2 className="branches-heading">Our Branches &amp; Announcements</h2>
          </div>
          <p className="branches-subtext">
            Worship gatherings, campus locations, latest batch posters, and admission office contacts.
          </p>
        </div>

        {/* Top Row: Branch 1 (CBC) + 2 Announcement Images */}
        <div className="featured-branch-row">
          <BranchCard branch={PRIMARY_BRANCH} />

          {featuredAnnouncements.map((item, idx) => (
            <div
              key={item.name}
              className="announcement-poster-card"
              onClick={() => setLightboxImage(item)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') setLightboxImage(item);
              }}
              title="Click to view full poster"
            >
              <div className="announcement-poster-header">
                <span className="announcement-pill">Announcement {idx + 1}</span>
                <span className="announcement-zoom-label">🔍 Click to enlarge</span>
              </div>
              <div className="announcement-poster-frame">
                <img
                  src={item.url}
                  alt={`CBC Announcement ${idx + 1}`}
                  className="announcement-poster-img"
                />
              </div>
            </div>
          ))}
        </div>

        {/* Bottom Row: Branch 2 & Branch 3 */}
        <div className="secondary-branches-grid">
          {OTHER_BRANCHES.map((branch) => (
            <BranchCard key={branch.id} branch={branch} />
          ))}
        </div>
      </section>

      {/* Lightbox Modal for Enlarged Announcement Poster */}
      {lightboxImage && (
        <div
          className="announcement-lightbox-backdrop"
          onClick={() => setLightboxImage(null)}
        >
          <div
            className="announcement-lightbox-content"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              className="announcement-lightbox-close"
              onClick={() => setLightboxImage(null)}
              aria-label="Close announcement preview"
            >
              ✕
            </button>
            <img
              src={lightboxImage.url}
              alt={lightboxImage.name}
              className="announcement-lightbox-img"
            />
          </div>
        </div>
      )}
    </div>
  );
}
