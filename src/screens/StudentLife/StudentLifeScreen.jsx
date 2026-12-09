/**
 * ============================================================================
 * @file src/screens/StudentLife/StudentLifeScreen.jsx
 * @description Public "Student Life @ CBC" screen for Christ Bible College:
 *  - Band 1: Full-bleed dark-navy left-aligned editorial hero banner with gold
 *    bottom rule (matching the CoursesScreen hero architecture).
 *  - Band 2 (Light): "A Community That Feels Like Family" split layout with
 *    framed dynamic batch group photography and vision narrative.
 *  - Band 3 (Navy): "Formed Through Shared Life" 3-card spiritual formation
 *    pillar grid linking directly to Leadership, Courses, and Batches.
 *  - Band 4 (Light): "A Christ-Centred, Welcoming Community" bilingual
 *    inclusion checklist, The CBC Commons dining callout, and batch photo.
 *  - Band 5 (Navy): "Fellowship, Outreach & Recreation" 4-card grid (including
 *    field-ministry-outreach.jpg) and closing enrollment CTA banner.
 *
 * Architectural Standards:
 *  - Strictly uses external CSS classes in StudentLifeScreen.css (zero inline CSS).
 *  - Uses data-attribute event handlers (zero inline JSX arrow functions).
 *  - Dynamically resolves batch group photos from `src/assets/images` and
 *    subscribes to live HMR updates via `cbc-batches-updated`.
 * ============================================================================
 */

import React, { useState, useEffect } from 'react';
import './StudentLifeScreen.css';
import {
  heroBannerImage,
  dynamicBatches as initialBatches,
} from '../../assets/images';
import fieldMinistryPhoto from '../../assets/images/field-ministry-outreach.jpg';

/**
 * Three core spiritual formation pillars displayed in Band 3 (Navy).
 * Each card links directly to a relevant public screen via `targetView`.
 */
const FORMATION_PILLARS = [
  {
    id: 'oneness',
    icon: '✝️',
    title: 'Oneness in Christ',
    teluguTitle: 'క్రీస్తులో ఏకత్వం',
    description:
      'Fostering unity and spiritual identity rooted in the Gospel, bringing together believers from diverse regions, languages, and church backgrounds.',
    ctaLabel: 'SPIRITUAL FORMATION',
    targetView: 'leadership',
  },
  {
    id: 'service',
    icon: '🤝',
    title: 'Spirit of Service',
    teluguTitle: 'సేవా స్ఫూర్తి',
    description:
      'Empowering every student to serve the local church, proclaim the Gospel in villages, and minister with humility and biblical excellence.',
    ctaLabel: 'PRACTICAL MINISTRY',
    targetView: 'courses',
  },
  {
    id: 'reach',
    icon: '🌏',
    title: 'Kingdom Reach',
    teluguTitle: 'దేవుని రాజ్య వ్యాప్తి',
    description:
      'Building lifelong fellowship across Karnataka, Andhra Pradesh, Telangana, and beyond—living out our motto: Each One Reach One, Each One Teach One.',
    ctaLabel: 'BATCHES & ALUMNI',
    targetView: 'batches',
  },
];

/**
 * Bilingual inclusion highlights rendered as a checkmark list in Band 4 (Light).
 */
const INCLUSION_POINTS = [
  {
    id: 'men-women',
    label: 'Men and women called to serve Christ',
    telugu: 'క్రీస్తు సేవకు పిలువబడిన సహోదరులు మరియు సహోదరీలు',
  },
  {
    id: 'all-regions',
    label: 'Students from rural villages and cities across India',
    telugu: 'భారతదేశంలోని వివిధ గ్రామాలు మరియు పట్టణాల నుండి వచ్చిన విద్యార్థులు',
  },
  {
    id: 'zero-cost',
    label: '100% Free Tuition, Admission & Study Books for all',
    telugu: 'అందరికీ ఉచిత ప్రవేశం, బోధన మరియు అధ్యయన పుస్తకాలు',
  },
];

/**
 * Four fellowship, outreach, and recreation cards rendered in Band 5 (Navy).
 * Cards with an explicit `image` property override the dynamic batch photo fallback.
 */
const FELLOWSHIP_HIGHLIGHTS = [
  {
    id: 'prayer-worship',
    tag: 'DAILY DEVOTION • ప్రార్థన',
    title: 'MORNING PRAYER & WORSHIP',
    description:
      'Beginning every training day with Scripture reading, intercessory prayer, and Christ-exalting worship.',
  },
  {
    id: 'table-fellowship',
    tag: 'COMMONS • సహవాసం',
    title: 'SHARED MEALS & FELLOWSHIP',
    description:
      'Eating together around one table during residential sessions, building genuine family bonds in Christ.',
  },
  {
    id: 'gospel-outreach',
    tag: 'FIELD MINISTRY • సువార్త',
    title: 'VILLAGE OUTREACH & EVANGELISM',
    description:
      'Hands-on street and village evangelism, tract distribution, and practical pastoral mentoring.',
    image: fieldMinistryPhoto,
  },
  {
    id: 'recreation-sports',
    tag: 'RECREATION • ఆటలు',
    title: 'SPORTS & TEAM FELLOWSHIP',
    description:
      'Volleyball, cricket, badminton, and friendly outdoor games that refresh body, mind, and brotherhood.',
  },
];

/**
 * StudentLifeScreen Component
 *
 * @param {Object} props
 * @param {Function} props.onNavigate - Callback to switch active screen in App.js
 * @returns {JSX.Element}
 */
export default function StudentLifeScreen({ onNavigate }) {
  /** Dynamic batch folders loaded from `src/assets/images/batches`. */
  const [batches, setBatches] = useState(() => initialBatches || []);

  /** Subscribe to Webpack HMR updates when batch photos change on disk. */
  useEffect(() => {
    const handleBatchesUpdated = (event) => {
      if (Array.isArray(event.detail)) {
        setBatches(event.detail);
      }
    };

    window.addEventListener('cbc-batches-updated', handleBatchesUpdated);
    return () => {
      window.removeEventListener('cbc-batches-updated', handleBatchesUpdated);
    };
  }, []);

  /** Flatten all batch group photos (excluding promotional flyers/posters). */
  const allBatchPhotos = batches.flatMap((batch) => {
    const photoList =
      batch.groupImages && batch.groupImages.length > 0
        ? batch.groupImages
        : batch.images || [];

    return photoList.map((src) => ({
      src,
      label: batch.label,
    }));
  });

  /** Resolve distinct hero and split-section photos with graceful fallbacks. */
  const heroSrc = heroBannerImage || allBatchPhotos[0]?.src || '';
  const familyPhotoItem = allBatchPhotos[1] || {
    src: heroSrc,
    label: 'CBC Campus & Online Fellowship',
  };
  const communityPhotoItem = allBatchPhotos[2] || {
    src: heroSrc,
    label: 'Christ-Centred Community',
  };

  /**
   * Routes CTA button clicks to the screen specified in `data-view` and
   * snaps the viewport instantaneously to the top of the target screen.
   */
  const handleNavigateView = (event) => {
    const targetView = event.currentTarget.getAttribute('data-view');
    event.currentTarget.blur();
    if (targetView && typeof onNavigate === 'function') {
      onNavigate(targetView);
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    }
  };

  return (
    <div className="cbc-student-life-page">
      {/* ====================================================================
          BAND 1: Full-Bleed Dark Overlay Hero Banner (Courses-Aligned Layout)
          ==================================================================== */}
      <section
        className="csl-hero"
        aria-labelledby="cbc-student-life-hero-heading"
      >
        {heroSrc && (
          <img
            src={heroSrc}
            alt="Student Life at Christ Bible College (CBC)"
            className="csl-hero-bg"
            loading="eager"
            decoding="async"
          />
        )}
        <div className="csl-hero-overlay" aria-hidden="true" />
        <div className="csl-hero-inner">
          <div className="csl-hero-content">
            <span className="csl-hero-eyebrow">
              CAMPUS &amp; ONLINE FELLOWSHIP • విద్యార్థి జీవితం
            </span>
            <h1 id="cbc-student-life-hero-heading" className="csl-hero-title">
              Student Life @ CBC
            </h1>
            <p className="csl-hero-tagline">
              A community that learns, serves, and grows—together in Christ
            </p>
            <p className="csl-hero-subtitle">
              At Christ Bible College (CBC), student life is more than
              academics; it is about belonging, spiritual formation, and shared
              journeys in Christ.
            </p>
          </div>
        </div>
      </section>

      {/* ====================================================================
          BAND 2 (Light): A Community That Feels Like Family
          ==================================================================== */}
      <section className="csl-band csl-band--light">
        <div className="csl-container csl-split-grid">
          {/* Left Column: Framed Batch Group Photo with Caption Pill */}
          <div className="csl-photo-wrapper">
            <div className="csl-photo-frame">
              {familyPhotoItem.src ? (
                <img
                  src={familyPhotoItem.src}
                  alt="CBC Students and Faculty Family"
                  className="csl-split-photo"
                  loading="lazy"
                  decoding="async"
                />
              ) : (
                <div className="csl-photo-fallback">CBC Family Fellowship</div>
              )}
              {familyPhotoItem.label && (
                <span className="csl-photo-caption">{familyPhotoItem.label}</span>
              )}
            </div>
          </div>

          {/* Right Column: Narrative Vision Copy */}
          <div className="csl-split-copy">
            <span className="csl-section-tag csl-section-tag--gold">
              OUR VISION • మా దర్శనం
            </span>
            <h2 className="csl-heading csl-heading--dark">
              A Community That Feels Like Family
            </h2>
            <p className="csl-body-text">
              Christ Bible College (CBC) holds Christian fellowship central to
              its mission and values. Whether gathering on campus in
              Gauribidanur or connecting across India through our Online Bible
              Training Course (BTC), we cultivate a space where students,
              pastors, and faculty live and grow together in meaningful ways.
            </p>
            <p className="csl-body-text">
              Through classroom study, shared meals, prayer meetings, and
              personal mentoring, life at CBC is shaped by a deep sense of
              belonging—encouraging one another, serving together, and pursuing
              excellence in our calling to God and to people.
            </p>
          </div>
        </div>
      </section>

      {/* ====================================================================
          BAND 3 (Navy): Formed Through Shared Life (3 Formation Pillar Cards)
          ==================================================================== */}
      <section className="csl-band csl-band--navy">
        <div className="csl-container">
          <div className="csl-centered-header">
            <span className="csl-section-tag csl-section-tag--gold">
              SPIRITUAL PILLARS • ఆధ్యాత్మిక స్తంభాలు
            </span>
            <h2 className="csl-heading csl-heading--gold">
              Formed Through Shared Life
            </h2>
            <p className="csl-subheading--light">
              We believe that spiritual formation happens best in community
              through daily rhythms of prayer, Scripture, and shared ministry
              experiences.
            </p>
          </div>

          <div className="csl-pillars-grid">
            {FORMATION_PILLARS.map((pillar) => (
              <article key={pillar.id} className="csl-pillar-card">
                <div className="csl-pillar-icon-badge" aria-hidden="true">
                  {pillar.icon}
                </div>
                <h3 className="csl-pillar-title">{pillar.title}</h3>
                <span className="csl-pillar-telugu">{pillar.teluguTitle}</span>
                <p className="csl-pillar-desc">{pillar.description}</p>
                <button
                  type="button"
                  data-view={pillar.targetView}
                  onClick={handleNavigateView}
                  className="csl-pillar-btn"
                >
                  <span>{pillar.ctaLabel}</span>
                  <span aria-hidden="true">→</span>
                </button>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* ====================================================================
          BAND 4 (Light): Christ-Centred Community & The CBC Commons Callout
          ==================================================================== */}
      <section className="csl-band csl-band--light">
        <div className="csl-container csl-split-grid">
          {/* Left Column: Bilingual Checklist & Navy Commons Callout Card */}
          <div className="csl-split-copy">
            <span className="csl-section-tag csl-section-tag--gold">
              OPEN TO ALL BELIEVERS • అందరికీ ఆహ్వానం
            </span>
            <h2 className="csl-heading csl-heading--dark">
              A Christ-Centred, Welcoming Community
            </h2>
            <p className="csl-body-text">
              At CBC, we are committed to building a Bible-centred community
              that reflects the inclusive love of Jesus Christ. Every believer
              with a hunger to learn God’s Word is welcomed with equal honour
              and care, regardless of background or stage of life.
            </p>

            {/* Bilingual Inclusion Checklist */}
            <ul className="csl-checklist">
              {INCLUSION_POINTS.map((item) => (
                <li key={item.id} className="csl-checklist-item">
                  <span className="csl-check-badge" aria-hidden="true">
                    ✓
                  </span>
                  <div>
                    <strong className="csl-check-en">{item.label}</strong>
                    <span className="csl-check-te">{item.telugu}</span>
                  </div>
                </li>
              ))}
            </ul>

            {/* Navy Callout Card for Shared Dining & Fellowship */}
            <div className="csl-commons-callout">
              <h3 className="csl-commons-title">
                The CBC Commons &amp; Dining Fellowship
              </h3>
              <p className="csl-commons-text">
                “One of the expressions of this vision is our shared dining
                and fellowship hall—where students and teachers gather around
                the same table for meals, testimony, and prayer, reinforcing
                our commitment to unity, humility, and Christian brotherhood.”
              </p>
            </div>
          </div>

          {/* Right Column: Framed Community Group Photo */}
          <div className="csl-photo-wrapper">
            <div className="csl-photo-frame">
              {communityPhotoItem.src ? (
                <img
                  src={communityPhotoItem.src}
                  alt="CBC Students Outdoor Fellowship"
                  className="csl-split-photo"
                  loading="lazy"
                  decoding="async"
                />
              ) : (
                <div className="csl-photo-fallback">CBC Community Gathering</div>
              )}
              {communityPhotoItem.label && (
                <span className="csl-photo-caption">
                  {communityPhotoItem.label}
                </span>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* ====================================================================
          BAND 5 (Navy): Life Beyond the Classroom (4 Activity Cards)
          ==================================================================== */}
      <section className="csl-band csl-band--navy">
        <div className="csl-container">
          <div className="csl-recreation-header">
            <div>
              <span className="csl-section-tag csl-section-tag--gold">
                LIFE BEYOND THE CLASSROOM • తరగతి గది వెలుపల జీవితం
              </span>
              <h2 className="csl-heading csl-heading--gold">
                Fellowship, Outreach &amp; Recreation
              </h2>
              <p className="csl-subheading--light">
                An extension of our community life and spiritual formation
                throughout every training batch.
              </p>
            </div>
            <span className="csl-hashtag">#EachOneReachOne</span>
          </div>

          <div className="csl-cards-grid">
            {FELLOWSHIP_HIGHLIGHTS.map((card, index) => {
              /** Use explicit card photo when provided, otherwise cycle batch photos. */
              const cardPhoto =
                card.image ||
                allBatchPhotos[index % Math.max(allBatchPhotos.length, 1)]
                  ?.src ||
                heroSrc;

              return (
                <article key={card.id} className="csl-activity-card">
                  <div className="csl-activity-media">
                    {cardPhoto ? (
                      <img
                        src={cardPhoto}
                        alt={card.title}
                        className="csl-activity-img"
                        loading="lazy"
                        decoding="async"
                      />
                    ) : (
                      <div className="csl-activity-placeholder">CBC</div>
                    )}
                    <span className="csl-activity-tag">{card.tag}</span>
                  </div>
                  <div className="csl-activity-body">
                    <h3 className="csl-activity-title">{card.title}</h3>
                    <p className="csl-activity-desc">{card.description}</p>
                  </div>
                </article>
              );
            })}
          </div>

          {/* Closing Enrollment Call-to-Action Strip */}
          <div className="csl-cta-banner">
            <div className="csl-cta-copy">
              <span className="csl-cta-eyebrow">
                JOIN THE NEXT BATCH • తదుపరి బ్యాచ్‌లో చేరండి
              </span>
              <h3 className="csl-cta-title">
                Ready to Grow in God’s Word With Us?
              </h3>
              <p className="csl-cta-subtitle">
                100% Free Admission, Tuition &amp; Study Books for Online BTC and
                Campus Theological Programmes.
              </p>
            </div>
            <div className="csl-cta-actions">
              <button
                type="button"
                data-view="courses"
                onClick={handleNavigateView}
                className="csl-cta-btn csl-cta-btn--primary"
              >
                EXPLORE PROGRAMMES
              </button>
              <button
                type="button"
                data-view="contact"
                onClick={handleNavigateView}
                className="csl-cta-btn csl-cta-btn--outline"
              >
                CONTACT ADMISSIONS
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}