/**
 * ============================================================================
 * @file src/screens/Batches/BatchesScreen.jsx
 * @description Public "Batch-Wise Pictures" gallery screen for Christ Bible
 *              College (CBC), harmonized with Courses, Student Life,
 *              Contact Us, and Donate:
 *              - Full-bleed dark-navy hero banner + "Select a Batch Folder"
 *                thumbnail grid when browsing All Folders
 *              - Single dedicated "Batch Pictures" card when a folder is
 *                opened, featuring a sticky header bar (`← All Folders`,
 *                active batch title, folder dropdown switcher, and picture
 *                count pill) pinned cleanly below the site's sticky navbar so
 *                you can always return to All Folders or switch batches
 *              - Viewport-fitted presentation slide deck that automatically
 *                frames the full picture on screen whenever a folder or
 *                slide thumbnail is selected
 *
 * Architectural Standards:
 *  - Strictly zero inline CSS (no `style` attributes anywhere in JSX).
 *  - Strictly zero inline JSX arrow handlers (`data-*` attributes + memoized
 *    handlers used throughout).
 * ============================================================================
 */

import React, { useState, useEffect, useCallback, useRef, memo } from 'react';
import './BatchesScreen.css';
import { dynamicBatches } from '../../assets/images';

const POSTER_COVER_PATTERN = /(poster|banner|flyer|brochure|cover)/i;
const GRADUATION_COVER_PATTERN = /(graduation|grad|convocation|ceremony)/i;
const WATERMARK_INDICES = [0, 1, 2, 3, 4, 5, 6, 7];

function resolveImageSrc(src) {
  if (!src) return '';
  if (typeof src === 'string') return src;
  return src.url || src.src || src.default || '';
}

function getBatchFolderThumb(batch) {
  if (!batch) return null;

  if (batch.posterImage) return resolveImageSrc(batch.posterImage);
  if (batch.coverImage) return resolveImageSrc(batch.coverImage);
  if (batch.graduationImage) return resolveImageSrc(batch.graduationImage);

  const images = Array.isArray(batch.images) ? batch.images : [];
  if (images.length === 0) return null;

  // 1. Prioritize poster / cover images first
  const posterMatch = images.find((item) => {
    const src = resolveImageSrc(item);
    return src && POSTER_COVER_PATTERN.test(decodeURIComponent(src));
  });
  if (posterMatch) return resolveImageSrc(posterMatch);

  // 2. Fallback to graduation / ceremony photo
  const graduationMatch = images.find((item) => {
    const src = resolveImageSrc(item);
    return src && GRADUATION_COVER_PATTERN.test(decodeURIComponent(src));
  });

  return resolveImageSrc(graduationMatch || images[0]);
}

// Preload & decode an image off-screen so switching slides feels instant
const decodedCache = new Set();

function preloadAndDecodeImage(src) {
  if (!src || decodedCache.has(src)) return;
  const img = new Image();
  img.decoding = 'async';
  img.src = src;

  if (typeof img.decode === 'function') {
    img
      .decode()
      .then(() => {
        decodedCache.add(src);
      })
      .catch(() => {
        decodedCache.add(src);
      });
  } else {
    img.onload = () => {
      decodedCache.add(src);
    };
  }
}

const SorterThumbnail = memo(function SorterThumbnail({
  src,
  index,
  isActive,
  onSelect,
}) {
  const thumbRef = useRef(null);
  const [shouldLoad, setShouldLoad] = useState(isActive || index < 12);

  useEffect(() => {
    if (isActive) {
      setShouldLoad(true);
      preloadAndDecodeImage(src);
    }
  }, [isActive, src]);

  useEffect(() => {
    if (
      shouldLoad ||
      !thumbRef.current ||
      typeof IntersectionObserver === 'undefined'
    ) {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setShouldLoad(true);
          preloadAndDecodeImage(src);
          observer.disconnect();
        }
      },
      { rootMargin: '160px' }
    );

    observer.observe(thumbRef.current);
    return () => observer.disconnect();
  }, [shouldLoad, src]);

  const handleThumbClick = () => {
    onSelect(index);
  };

  return (
    <button
      ref={thumbRef}
      type="button"
      className={`ppt-sorter-thumb ${isActive ? 'active' : ''}`}
      onClick={handleThumbClick}
      title={`Slide ${index + 1}`}
    >
      {shouldLoad && src ? (
        <img
          src={src}
          alt=""
          aria-hidden="true"
          loading={index < 8 ? 'eager' : 'lazy'}
          decoding="async"
          className="ppt-sorter-img"
        />
      ) : (
        <div className="ppt-sorter-placeholder" aria-hidden="true" />
      )}
      <span className="ppt-sorter-num">#{index + 1}</span>
    </button>
  );
});

const BatchSlideDeck = memo(function BatchSlideDeck({
  batch,
  onEnsureViewerInFrame,
}) {
  const rawImages = Array.isArray(batch.images) ? batch.images : [];
  const images = rawImages.map(resolveImageSrc).filter(Boolean);

  const [slideIndex, setSlideIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [shieldActive, setShieldActive] = useState(false);
  const [isCurrentLoaded, setIsCurrentLoaded] = useState(false);

  useEffect(() => {
    setSlideIndex(0);
    setIsPlaying(false);
    setShieldActive(false);
  }, [batch.id, images.length]);

  const activeSrc = images[slideIndex] || '';

  useEffect(() => {
    if (!activeSrc) {
      setIsCurrentLoaded(false);
      return;
    }
    setIsCurrentLoaded(decodedCache.has(activeSrc));
  }, [activeSrc]);

  // Preload & decode adjacent slides ahead of time
  useEffect(() => {
    if (images.length <= 1) return;

    const offsets = [1, -1, 2];
    offsets.forEach((offset) => {
      const idx = (slideIndex + offset + images.length) % images.length;
      preloadAndDecodeImage(images[idx]);
    });
  }, [slideIndex, images]);

  const nextSlide = useCallback(() => {
    if (images.length === 0) return;
    setSlideIndex((prev) => (prev + 1) % images.length);
  }, [images.length]);

  const prevSlide = useCallback(() => {
    if (images.length === 0) return;
    setSlideIndex((prev) => (prev - 1 + images.length) % images.length);
  }, [images.length]);

  useEffect(() => {
    if (!isPlaying || images.length <= 1) return;
    const timer = setInterval(nextSlide, 3000);
    return () => clearInterval(timer);
  }, [isPlaying, images.length, nextSlide]);

  useEffect(() => {
    const triggerShield = () => {
      setShieldActive(true);
      setTimeout(() => setShieldActive(false), 1800);
    };

    const onKeyDown = (e) => {
      const key = e.key.toLowerCase();
      const isSaveOrInspect =
        (e.ctrlKey || e.metaKey) &&
        (key === 's' ||
          key === 'u' ||
          (e.shiftKey && (key === 'i' || key === 'j' || key === 'c')));

      if (e.key === 'ArrowRight') {
        e.preventDefault();
        setIsPlaying(false);
        nextSlide();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setIsPlaying(false);
        prevSlide();
      } else if (e.key === 'PrintScreen' || isSaveOrInspect) {
        e.preventDefault();
        triggerShield();
      }
    };

    const onKeyUp = (e) => {
      if (e.key === 'PrintScreen') {
        triggerShield();
      }
    };

    const onVisibilityChange = () => {
      if (document.hidden) {
        setShieldActive(true);
      } else {
        setShieldActive(false);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [nextSlide, prevSlide]);

  const handleSelectThumbnail = useCallback(
    (idx) => {
      setShieldActive(false);
      setIsPlaying(false);
      setSlideIndex(idx);
      if (typeof onEnsureViewerInFrame === 'function') {
        onEnsureViewerInFrame();
      }
    },
    [onEnsureViewerInFrame]
  );

  const handlePrevButtonClick = () => {
    setShieldActive(false);
    setIsPlaying(false);
    prevSlide();
  };

  /** Starts or pauses the slideshow while keeping the sticky header bar visible. */
  const handleTogglePlayClick = () => {
    setShieldActive(false);
    setIsPlaying((prev) => {
      const nextState = !prev;
      if (nextState && images.length > 1) {
        setSlideIndex((curr) => (curr + 1) % images.length);
      }
      return nextState;
    });
  };

  const handleNextButtonClick = () => {
    setShieldActive(false);
    setIsPlaying(false);
    nextSlide();
  };

  const handleSlideLoad = () => {
    decodedCache.add(activeSrc);
    setIsCurrentLoaded(true);
  };

  const handleSlideError = () => {
    setIsCurrentLoaded(true);
  };

  const blockAction = (e) => {
    e.preventDefault();
    return false;
  };

  if (images.length === 0) {
    return (
      <p className="batch-empty-note">
        No pictures found in {batch.label || batch.heading || 'this batch'}.
      </p>
    );
  }

  return (
    <div
      className="ppt-deck-container protected-media-zone"
      onContextMenu={blockAction}
      onDragStart={blockAction}
      onCopy={blockAction}
    >
      <div className="ppt-stage">
        {shieldActive && (
          <div className="ppt-privacy-shield" aria-hidden="true">
            <p>Protected Presentation View</p>
            <span>Return to the slide to continue viewing</span>
          </div>
        )}

        <div className="ppt-topbar">
          <div className="ppt-topbar-left">
            <span className="ppt-batch-badge">
              {batch.label || batch.heading}
            </span>
            {isPlaying && (
              <span className="ppt-protected-pill">
                ● Slideshow Playing • Protected View
              </span>
            )}
          </div>
          <span className="ppt-counter">
            Slide {slideIndex + 1} of {images.length}
          </span>
        </div>

        <div className="ppt-canvas">
          {!isCurrentLoaded && (
            <div className="ppt-slide-loading" aria-live="polite">
              <span className="ppt-spinner" />
              <span>Loading picture...</span>
            </div>
          )}

          <img
            key={`${batch.id}-${slideIndex}-${activeSrc}`}
            src={activeSrc}
            alt={`${batch.label || batch.heading} — Slide ${slideIndex + 1}`}
            loading="eager"
            decoding="async"
            fetchpriority="high"
            draggable={false}
            onLoad={handleSlideLoad}
            onError={handleSlideError}
            className={`ppt-slide-photo ${isCurrentLoaded ? 'is-loaded' : 'is-loading'}`}
          />

          <div className="ppt-watermark-grid" aria-hidden="true">
            {WATERMARK_INDICES.map((i) => (
              <span key={i} className="ppt-watermark-text">
                CBC BANGALORE • PROTECTED
              </span>
            ))}
          </div>
          <div className="ppt-input-shield" aria-hidden="true" />
        </div>

        <div className="ppt-footer">
          <div className="ppt-caption">
            <strong>
              {batch.label} — Picture {slideIndex + 1}
            </strong>
            <span>
              {isPlaying
                ? 'Slideshow active • Use the top bar anytime to switch batches or return to All Folders'
                : `Total in folder: ${images.length} ${images.length === 1 ? 'picture' : 'pictures'}`}
            </span>
          </div>

          <div className="ppt-controls">
            <button
              type="button"
              className="ppt-btn"
              onClick={handlePrevButtonClick}
            >
              ← Prev
            </button>
            <button
              type="button"
              className="ppt-btn ppt-btn-primary"
              onClick={handleTogglePlayClick}
            >
              {isPlaying ? '⏸ Pause' : '▶ Slideshow'}
            </button>
            <button
              type="button"
              className="ppt-btn"
              onClick={handleNextButtonClick}
            >
              Next →
            </button>
          </div>
        </div>
      </div>

      {/* Slide Sorter only for the currently selected batch */}
      <div className="ppt-slide-sorter" aria-label={`${batch.heading} slides`}>
        {images.map((src, idx) => (
          <SorterThumbnail
            key={`${batch.id}-slide-${idx}`}
            src={src}
            index={idx}
            isActive={idx === slideIndex}
            onSelect={handleSelectThumbnail}
          />
        ))}
      </div>
    </div>
  );
});

export default function BatchesScreen() {
  const [batches, setBatches] = useState(dynamicBatches);
  const [selectedBatchId, setSelectedBatchId] = useState(null);
  const rootRef = useRef(null);
  const picturesViewRef = useRef(null);

  useEffect(() => {
    setBatches(dynamicBatches);

    const handleBatchesUpdated = (e) => {
      const updated = e.detail || dynamicBatches;
      setBatches(updated);
      setSelectedBatchId((prevId) =>
        prevId && !updated.some((b) => String(b.id) === String(prevId))
          ? null
          : prevId
      );
    };

    window.addEventListener('cbc-batches-updated', handleBatchesUpdated);
    return () =>
      window.removeEventListener('cbc-batches-updated', handleBatchesUpdated);
  }, []);

  /** Scrolls the Batch Pictures card cleanly into view right below the site navbar. */
  const scrollViewerIntoFrame = useCallback(() => {
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        picturesViewRef.current?.scrollIntoView({
          behavior: 'smooth',
          block: 'start',
        });
      });
    });
  }, []);

  /**
   * Opens a batch folder by normalized string ID and scrolls cleanly to the
   * Batch Pictures viewer card so its sticky `← All Folders` + batch heading
   * bar and full picture remain visible right below the site navbar.
   */
  const openFolderPictures = useCallback(
    (batchId) => {
      const normalizedId = batchId ? String(batchId) : null;
      setSelectedBatchId(normalizedId);

      if (normalizedId) {
        scrollViewerIntoFrame();
      } else {
        requestAnimationFrame(() => {
          rootRef.current?.scrollIntoView({
            behavior: 'smooth',
            block: 'start',
          });
        });
      }
    },
    [scrollViewerIntoFrame]
  );

  const handleBatchDropdownChange = (e) => {
    openFolderPictures(e.target.value);
  };

  const handleFolderCardClick = (e) => {
    const batchId = e.currentTarget.getAttribute('data-batch-id');
    openFolderPictures(batchId);
  };

  const handleBackToAllFolders = useCallback(() => {
    openFolderPictures(null);
  }, [openFolderPictures]);

  const blockCardAction = (e) => {
    e.preventDefault();
  };

  const activeBatch =
    batches.find((batch) => String(batch.id) === String(selectedBatchId)) ||
    null;

  return (
    <div ref={rootRef} className="batches-screen-root">
      {/* ====================================================================
          1. Full-Bleed Hero Banner (Shown on the All Folders overview)
          ==================================================================== */}
      {!activeBatch && (
        <header
          className="batches-hero-banner"
          aria-labelledby="cbc-batches-hero-heading"
        >
          <div className="batches-hero-overlay" aria-hidden="true" />
          <div className="batches-hero-inner">
            <div className="batches-hero-content">
              <span className="batches-hero-eyebrow">
                BATCH GALLERY &amp; ALUMNI • బ్యాచ్ చిత్రాలు
              </span>
              <h1 id="cbc-batches-hero-heading" className="batches-hero-title">
                Batch-Wise Pictures
              </h1>
              <p className="batches-hero-tagline">
                Graduation Convocations, Classroom Memories &amp; Ministry
                Milestones
              </p>
              <p className="batches-hero-subtitle">
                Explore graduation ceremonies, group portraits, and shared
                fellowship moments from every training batch at Christ Bible
                College (CBC), Bangalore.
              </p>
            </div>
          </div>
        </header>
      )}

      {/* ====================================================================
          2. Main Batch Folders Grid OR Dedicated Batch Pictures Viewer Card
          ==================================================================== */}
      <div
        className={`batches-page-wrapper ${
          activeBatch ? 'is-viewing-batch' : ''
        }`}
      >
        {!activeBatch ? (
          <div className="batches-intro-card">
            <div className="batches-intro-top">
              <div>
                <span className="batches-intro-tag">
                  BATCH ARCHIVE • బ్యాచ్ ఫోల్డర్లు
                </span>
                <h2 className="batches-intro-title">Select a Batch Folder</h2>
                <p className="batches-intro-desc">
                  Click a batch folder or pick one from the dropdown to open its
                  pictures.
                </p>
              </div>

              <div className="batch-select-row">
                <label
                  htmlFor="batch-picture-select"
                  className="batch-select-label"
                >
                  Select Batch:
                </label>
                <select
                  id="batch-picture-select"
                  className="batch-select-dropdown"
                  value=""
                  onChange={handleBatchDropdownChange}
                >
                  <option value="">
                    -- Open a Batch Folder ({batches.length}) --
                  </option>
                  {batches.map((batch) => (
                    <option key={batch.id} value={String(batch.id)}>
                      {batch.label} (
                      {Array.isArray(batch.images) ? batch.images.length : 0})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div
              className="batch-folders-grid"
              role="list"
              aria-label="Batch folders"
            >
              {batches.map((batch) => {
                const count = Array.isArray(batch.images)
                  ? batch.images.length
                  : 0;
                const thumbSrc = getBatchFolderThumb(batch);

                return (
                  <button
                    key={batch.id}
                    type="button"
                    data-batch-id={String(batch.id)}
                    className="batch-folder-card"
                    onClick={handleFolderCardClick}
                    onContextMenu={blockCardAction}
                    onDragStart={blockCardAction}
                  >
                    <div className="batch-folder-thumb-wrap">
                      {thumbSrc ? (
                        <img
                          src={thumbSrc}
                          alt=""
                          aria-hidden="true"
                          loading="eager"
                          decoding="async"
                          draggable={false}
                          className="batch-folder-thumb"
                        />
                      ) : (
                        <div className="batch-folder-thumb-empty">📁</div>
                      )}
                      <span className="batch-folder-badge">OPEN FOLDER</span>
                    </div>
                    <div className="batch-folder-meta">
                      <strong className="batch-folder-name">{batch.label}</strong>
                      <span className="batch-folder-count">
                        {count} {count === 1 ? 'picture' : 'pictures'}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <section
            ref={picturesViewRef}
            key={String(activeBatch.id)}
            className="batch-detail-card"
            aria-labelledby="cbc-active-batch-heading"
          >
            {/* Sticky Header Bar pinned right below the site's sticky navbar */}
            <div className="batch-detail-header">
              <div className="batch-detail-title-group">
                <button
                  type="button"
                  className="batch-back-btn"
                  onClick={handleBackToAllFolders}
                >
                  ← All Folders
                </button>
                <h2
                  id="cbc-active-batch-heading"
                  className="batch-card-title"
                >
                  {activeBatch.heading || `${activeBatch.label} Pictures`}
                </h2>
              </div>

              <div className="batch-detail-actions">
                <select
                  aria-label="Switch batch folder"
                  className="batch-select-dropdown"
                  value={String(activeBatch.id)}
                  onChange={handleBatchDropdownChange}
                >
                  {batches.map((batch) => (
                    <option key={batch.id} value={String(batch.id)}>
                      {batch.label} (
                      {Array.isArray(batch.images) ? batch.images.length : 0})
                    </option>
                  ))}
                </select>
                <span className="batch-photo-pill">
                  {Array.isArray(activeBatch.images)
                    ? activeBatch.images.length
                    : 0}{' '}
                  Pictures
                </span>
              </div>
            </div>

            <BatchSlideDeck
              batch={activeBatch}
              onEnsureViewerInFrame={scrollViewerIntoFrame}
            />
          </section>
        )}
      </div>
    </div>
  );
}