import React, { useState, useEffect, useCallback, useRef, memo } from 'react';
import './BatchesScreen.css';
import { dynamicBatches } from '../../assets/images';

const POSTER_COVER_PATTERN = /(poster|banner|flyer|brochure|cover)/i;
const GRADUATION_COVER_PATTERN = /(graduation|grad|convocation|ceremony)/i;

function getBatchFolderThumb(batch) {
  if (!batch) return null;

  if (batch.posterImage) return batch.posterImage;
  if (batch.coverImage) return batch.coverImage;
  if (batch.graduationImage) return batch.graduationImage;

  const images = Array.isArray(batch.images) ? batch.images : [];
  if (images.length === 0) return null;

  // 1. Prioritize poster / cover images first (e.g., batch6-poster.jpg)
  const posterMatch = images.find((src) => {
    if (typeof src !== 'string') return false;
    return POSTER_COVER_PATTERN.test(decodeURIComponent(src));
  });
  if (posterMatch) return posterMatch;

  // 2. Fallback to graduation / ceremony photo
  const graduationMatch = images.find((src) => {
    if (typeof src !== 'string') return false;
    return GRADUATION_COVER_PATTERN.test(decodeURIComponent(src));
  });

  return graduationMatch || images[0];
}

const BatchSlideDeck = memo(function BatchSlideDeck({ batch }) {
  const images = Array.isArray(batch.images) ? batch.images : [];
  const [slideIndex, setSlideIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [shieldActive, setShieldActive] = useState(false);

  useEffect(() => {
    setSlideIndex(0);
    setIsPlaying(false);
  }, [batch.id, images.length]);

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

  const activeSrc = images[slideIndex];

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
          <div
            className="ppt-slide-photo"
            role="img"
            aria-label={`${batch.label} ${slideIndex + 1}`}
            style={{ backgroundImage: `url("${activeSrc}")` }}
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
          <button
            key={`${batch.id}-slide-${idx}`}
            type="button"
            className={`ppt-sorter-thumb ${idx === slideIndex ? 'active' : ''}`}
            onClick={() => {
              setIsPlaying(false);
              setSlideIndex(idx);
            }}
            title={`Slide ${idx + 1}`}
          >
            <div
              className="ppt-sorter-img"
              style={{ backgroundImage: `url("${src}")` }}
            />
            <span className="ppt-sorter-num">#{idx + 1}</span>
          </button>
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
                      <div
                        className="batch-folder-thumb"
                        style={{ backgroundImage: `url("${thumbSrc}")` }}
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
