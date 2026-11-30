import React, { useState, useEffect, useCallback, useRef, memo } from 'react';
import './BatchesScreen.css';
import { dynamicBatches } from '../../assets/images';

const POSTER_COVER_PATTERN = /(poster|banner|flyer|brochure|cover)/i;
const GRADUATION_COVER_PATTERN = /(graduation|grad|convocation|ceremony)/i;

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

  // 1. Prioritize poster / cover images first (e.g., batch6-poster.jpg)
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
        // Fallback if decode is aborted or unsupported for a given format
        decodedCache.add(src);
      });
  } else {
    img.onload = () => decodedCache.add(src);
  }
}

const SorterThumbnail = memo(function SorterThumbnail({
  src,
  index,
  batchId,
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
    if (shouldLoad || !thumbRef.current || typeof IntersectionObserver === 'undefined') {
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

  return (
    <button
      ref={thumbRef}
      key={`${batchId}-slide-${index}`}
      type="button"
      className={`ppt-sorter-thumb ${isActive ? 'active' : ''}`}
      onClick={() => onSelect(index)}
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

const BatchSlideDeck = memo(function BatchSlideDeck({ batch }) {
  const rawImages = Array.isArray(batch.images) ? batch.images : [];
  const images = rawImages.map(resolveImageSrc).filter(Boolean);

  const [slideIndex, setSlideIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [shieldActive, setShieldActive] = useState(false);
  const [isCurrentLoaded, setIsCurrentLoaded] = useState(false);

  useEffect(() => {
    setSlideIndex(0);
    setIsPlaying(false);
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
    const timer = setInterval(nextSlide, 3500);
    return () => clearInterval(timer);
  }, [isPlaying, images.length, nextSlide]);

  useEffect(() => {
    const triggerShield = () => {
      setShieldActive(true);
      setTimeout(() => setShieldActive(false), 2000);
    };

    const onKeyDown = (e) => {
      const key = e.key.toLowerCase();
      const isSaveOrInspect =
        (e.ctrlKey || e.metaKey) &&
        (key === 's' || key === 'u' || (e.shiftKey && (key === 'i' || key === 'j' || key === 'c')));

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
        setTimeout(() => setShieldActive(false), 500);
      }
    };

    const onWindowBlur = () => {
      setShieldActive(true);
    };

    const onWindowFocus = () => {
      setTimeout(() => setShieldActive(false), 500);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onWindowBlur);
    window.addEventListener('focus', onWindowFocus);
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onWindowBlur);
      window.removeEventListener('focus', onWindowFocus);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [nextSlide, prevSlide]);

  const handleSelectThumbnail = useCallback((idx) => {
    setIsPlaying(false);
    setSlideIndex(idx);
  }, []);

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
          <span className="ppt-batch-badge">{batch.label || batch.heading}</span>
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
            alt={`${batch.label || batch.heading} — Picture ${slideIndex + 1}`}
            loading="eager"
            decoding="async"
            fetchPriority="high"
            draggable={false}
            onLoad={() => {
              decodedCache.add(activeSrc);
              setIsCurrentLoaded(true);
            }}
            onError={() => setIsCurrentLoaded(true)}
            className={`ppt-slide-photo ${isCurrentLoaded ? 'is-loaded' : 'is-loading'}`}
          />

          <div className="ppt-watermark-grid" aria-hidden="true">
            {Array.from({ length: 8 }).map((_, i) => (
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
              Total in folder: {images.length} {images.length === 1 ? 'picture' : 'pictures'}
            </span>
          </div>

          <div className="ppt-controls">
            <button
              type="button"
              className="ppt-btn"
              onClick={() => {
                setIsPlaying(false);
                prevSlide();
              }}
            >
              ← Prev
            </button>
            <button
              type="button"
              className="ppt-btn ppt-btn-primary"
              onClick={() => setIsPlaying((prev) => !prev)}
            >
              {isPlaying ? '⏸ Pause' : '▶ Slideshow'}
            </button>
            <button
              type="button"
              className="ppt-btn"
              onClick={() => {
                setIsPlaying(false);
                nextSlide();
              }}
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
            batchId={batch.id}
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
  const picturesViewRef = useRef(null);

  useEffect(() => {
    setBatches(dynamicBatches);

    const handleBatchesUpdated = (e) => {
      const updated = e.detail || dynamicBatches;
      setBatches(updated);
      setSelectedBatchId((prevId) =>
        prevId && !updated.some((b) => b.id === prevId) ? null : prevId
      );
    };

    window.addEventListener('cbc-batches-updated', handleBatchesUpdated);
    return () => window.removeEventListener('cbc-batches-updated', handleBatchesUpdated);
  }, []);

  const openFolderPictures = useCallback((batchId) => {
    setSelectedBatchId(batchId || null);
    if (batchId) {
      requestAnimationFrame(() => {
        picturesViewRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    }
  }, []);

  const activeBatch =
    batches.find((batch) => String(batch.id) === String(selectedBatchId)) || null;

  return (
    <div className="batches-page-wrapper">
      {!activeBatch ? (
        <div className="batches-intro-card">
          <div className="batches-intro-top">
            <div>
              <span className="batches-intro-tag">BATCH GALLERY</span>
              <h1 className="batches-intro-title">Batch-Wise Pictures</h1>
              <p className="batches-intro-desc">
                Click a batch folder or pick one from the dropdown to open its pictures.
              </p>
            </div>

            <div className="batch-select-row">
              <label htmlFor="batch-picture-select" className="batch-select-label">
                Select Batch:
              </label>
              <select
                id="batch-picture-select"
                className="batch-select-dropdown"
                value=""
                onChange={(e) => openFolderPictures(e.target.value)}
              >
                <option value="">-- Open a Batch Folder ({batches.length}) --</option>
                {batches.map((batch) => (
                  <option key={batch.id} value={batch.id}>
                    {batch.label} ({Array.isArray(batch.images) ? batch.images.length : 0})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="batch-folders-grid" role="list" aria-label="Batch folders">
            {batches.map((batch) => {
              const count = Array.isArray(batch.images) ? batch.images.length : 0;
              const thumbSrc = getBatchFolderThumb(batch);

              return (
                <button
                  key={batch.id}
                  type="button"
                  className="batch-folder-card"
                  onClick={() => openFolderPictures(batch.id)}
                  onContextMenu={(e) => e.preventDefault()}
                  onDragStart={(e) => e.preventDefault()}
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
          key={activeBatch.id}
          className="batch-detail-card"
        >
          <div className="batch-detail-header">
            <div className="batch-detail-title-group">
              <button
                type="button"
                className="batch-back-btn"
                onClick={() => setSelectedBatchId(null)}
              >
                ← All Folders
              </button>
              <h2 className="batch-card-title">{activeBatch.heading || activeBatch.label}</h2>
            </div>

            <div className="batch-detail-actions">
              <select
                aria-label="Switch batch folder"
                className="batch-select-dropdown"
                value={String(activeBatch.id)}
                onChange={(e) => openFolderPictures(e.target.value)}
              >
                {batches.map((batch) => (
                  <option key={batch.id} value={batch.id}>
                    {batch.label} ({Array.isArray(batch.images) ? batch.images.length : 0})
                  </option>
                ))}
              </select>
              <span className="batch-photo-pill">
                {Array.isArray(activeBatch.images) ? activeBatch.images.length : 0} Pictures
              </span>
            </div>
          </div>

          <BatchSlideDeck batch={activeBatch} />
        </section>
      )}
    </div>
  );
}