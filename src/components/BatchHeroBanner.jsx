import React, { useState, useEffect, useCallback } from 'react';
import './BatchHeroBanner.css';
import { heroBannerSlides as initialBannerSlides } from '../assets/images';

export default function BatchHeroBanner({
  slides,
  intervalMs = 4500,
  onRegisterClick,
  onBrowseCoursesClick,
}) {
  const [bannerSlides, setBannerSlides] = useState(
    () => slides || initialBannerSlides || []
  );
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  useEffect(() => {
    if (slides) {
      setBannerSlides(slides);
      return undefined;
    }

    const handleBatchesUpdated = () => {
      import('../assets/images').then((mod) => {
        if (Array.isArray(mod.heroBannerSlides)) {
          setBannerSlides(mod.heroBannerSlides);
        }
      });
    };

    window.addEventListener('cbc-batches-updated', handleBatchesUpdated);
    return () =>
      window.removeEventListener('cbc-batches-updated', handleBatchesUpdated);
  }, [slides]);

  const validSlides = bannerSlides.filter((slide) => Boolean(slide?.src));
  const totalSlides = validSlides.length;

  const goToNext = useCallback(() => {
    if (totalSlides <= 1) return;
    setActiveIndex((prev) => (prev + 1) % totalSlides);
  }, [totalSlides]);

  const goToPrev = useCallback(() => {
    if (totalSlides <= 1) return;
    setActiveIndex((prev) => (prev - 1 + totalSlides) % totalSlides);
  }, [totalSlides]);

  useEffect(() => {
    if (totalSlides <= 1 || isPaused) return undefined;
    const timer = window.setInterval(goToNext, intervalMs);
    return () => window.clearInterval(timer);
  }, [totalSlides, isPaused, intervalMs, goToNext]);

  const handleMouseEnter = () => setIsPaused(true);
  const handleMouseLeave = () => setIsPaused(false);

  const handleDotClick = (e) => {
    const nextIdx = Number(e.currentTarget.getAttribute('data-index'));
    if (!Number.isNaN(nextIdx)) {
      setActiveIndex(nextIdx);
    }
  };

  const currentSlide = validSlides[activeIndex] || null;

  return (
    <section
      className="cbc-hero-banner"
      aria-roledescription="carousel"
      aria-label="Christ Bible College Batch Group Pictures"
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      <div className="cbc-hero-track">
        {validSlides.map((slide, index) => {
          const isActive = index === activeIndex;
          return (
            <div
              key={slide.id || index}
              className={`cbc-hero-slide ${isActive ? 'is-active' : ''}`}
              aria-hidden={!isActive}
            >
              <img
                src={slide.src}
                alt={slide.batchLabel || slide.caption || 'CBC Batch Group'}
                className="cbc-hero-image"
                loading={index === 0 ? 'eager' : 'lazy'}
                decoding="async"
              />
            </div>
          );
        })}
      </div>

      <div className="cbc-hero-scrim" aria-hidden="true" />

      <div className="cbc-hero-content">
        <span className="cbc-hero-eyebrow">
          WELCOME TO CHRIST BIBLE COLLEGE (CBC), BANGALORE
        </span>
        <h1 className="cbc-hero-title">Bible Training Course</h1>
        <p className="cbc-hero-quote">
          <em>
            &ldquo;Whoever wants to be my disciple must deny themselves and take
            up their cross daily and follow me.&rdquo;
          </em>{' '}
          <span className="cbc-hero-verse">LUKE 9:23</span>
        </p>

        <div className="cbc-hero-actions">
          <button
            type="button"
            className="cbc-hero-btn cbc-hero-btn--primary"
            onClick={onRegisterClick}
          >
            Free Registration For Bible Training Course
          </button>
          <button
            type="button"
            className="cbc-hero-btn cbc-hero-btn--secondary"
            onClick={onBrowseCoursesClick}
          >
            BROWSE COURSES
          </button>
        </div>
      </div>

      {currentSlide?.caption && (
        <div className="cbc-hero-batch-tag">{currentSlide.caption}</div>
      )}

      {totalSlides > 1 && (
        <>
          <button
            type="button"
            className="cbc-hero-arrow cbc-hero-arrow--prev"
            onClick={goToPrev}
            aria-label="Previous batch group picture"
          >
            ‹
          </button>
          <button
            type="button"
            className="cbc-hero-arrow cbc-hero-arrow--next"
            onClick={goToNext}
            aria-label="Next batch group picture"
          >
            ›
          </button>

          <div className="cbc-hero-dots" role="tablist" aria-label="Select batch">
            {validSlides.map((slide, index) => (
              <button
                key={slide.id || index}
                type="button"
                role="tab"
                aria-selected={index === activeIndex}
                aria-label={slide.batchLabel || `Slide ${index + 1}`}
                data-index={index}
                onClick={handleDotClick}
                className={`cbc-hero-dot ${
                  index === activeIndex ? 'is-active' : ''
                }`}
              />
            ))}
          </div>
        </>
      )}
    </section>
  );
}