/**
 * ============================================================================
 * @file src/components/HeroBannerCarousel.jsx
 * @description Auto-scrolling hero image banner for the Home screen that reads
 *              images from `src/assets/images/HeroBannerImages`, supports
 *              smooth crossfade transitions, pauses on hover/tab blur, and
 *              respects reduced-motion preferences.
 * ============================================================================
 */

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { getHeroBannerImages } from '../assets/images/heroBannerLoader';
import './HeroBannerCarousel.css';

export default function HeroBannerCarousel({
  intervalMs = 4500,
  eyebrow = 'CHRIST BIBLE COLLEGE • క్రీస్తు బైబిల్ కళాశాల',
  title = 'Equipping Believers for Word & Ministry',
  subtitle = 'Free Bible Training Course (BTC) & Theological Programmes across India.',
  children,
}) {
  const slides = useMemo(() => getHeroBannerImages(), []);
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  const goToNext = useCallback(() => {
    if (slides.length <= 1) return;
    setActiveIndex((prev) => (prev + 1) % slides.length);
  }, [slides.length]);

  const goToPrev = useCallback(() => {
    if (slides.length <= 1) return;
    setActiveIndex((prev) => (prev - 1 + slides.length) % slides.length);
  }, [slides.length]);

  const handleDotClick = useCallback((event) => {
    const rawIdx = event.currentTarget.getAttribute('data-index');
    const parsed = Number(rawIdx);
    if (!Number.isNaN(parsed)) {
      setActiveIndex(parsed);
    }
  }, []);

  // Pause auto-scroll when the browser tab is hidden
  useEffect(() => {
    const onVisibilityChange = () => {
      setIsPaused(document.hidden);
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => document.removeEventListener('visibilitychange', onVisibilityChange);
  }, []);

  // Auto-advance slides on interval
  useEffect(() => {
    if (slides.length <= 1 || isPaused) return undefined;

    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % slides.length);
    }, intervalMs);

    return () => window.clearInterval(timer);
  }, [slides.length, isPaused, intervalMs]);

  return (
    <section
      className="cbc-hero-carousel"
      aria-label="Homepage Hero Banner"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
    >
      <div className="cbc-hero-slides">
        {slides.map((slide, idx) => {
          const isActive = idx === activeIndex;
          return (
            <div
              key={`${slide.src}-${idx}`}
              className={`cbc-hero-slide ${isActive ? 'is-active' : ''}`}
              aria-hidden={!isActive}
            >
              <img
                src={slide.src}
                alt={slide.alt}
                className="cbc-hero-slide-img"
                loading={idx === 0 ? 'eager' : 'lazy'}
                decoding="async"
              />
            </div>
          );
        })}
      </div>

      <div className="cbc-hero-scrim" aria-hidden="true" />

      <div className="cbc-hero-content">
        {eyebrow && <span className="cbc-hero-pill">{eyebrow}</span>}
        <h1 className="cbc-hero-heading">{title}</h1>
        {subtitle && <p className="cbc-hero-subcopy">{subtitle}</p>}
        {children}
      </div>

      {slides.length > 1 && (
        <>
          <button
            type="button"
            onClick={goToPrev}
            aria-label="Previous hero banner image"
            className="cbc-hero-nav-btn is-prev"
          >
            ‹
          </button>
          <button
            type="button"
            onClick={goToNext}
            aria-label="Next hero banner image"
            className="cbc-hero-nav-btn is-next"
          >
            ›
          </button>

          <div className="cbc-hero-dots" role="tablist" aria-label="Slide indicators">
            {slides.map((slide, idx) => (
              <button
                key={`dot-${idx}`}
                type="button"
                role="tab"
                aria-selected={idx === activeIndex}
                aria-label={`Show banner ${idx + 1}: ${slide.alt}`}
                data-index={idx}
                onClick={handleDotClick}
                className={`cbc-hero-dot ${idx === activeIndex ? 'is-active' : ''}`}
              />
            ))}
          </div>
        </>
      )}
    </section>
  );
}