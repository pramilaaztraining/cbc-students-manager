import React, { useState, useEffect, useCallback, memo } from 'react';
import './BatchesScreen.css';
import { dynamicBatches } from '../../assets/images';

const BatchSlideDeck = memo(function BatchSlideDeck({ batch, onBackToFolders }) {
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
    const onKeyDown = (e) => {
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        nextSlide();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        prevSlide();
      } else if (e.key === 'PrintScreen') {
        setShieldActive(true);
        setTimeout(() => setShieldActive(false), 1800);
      }
    };

    const onVisibilityChange = () => {
      if (document.hidden) {
        setShieldActive(true);
      } else {
        setTimeout(() => setShieldActive(false), 400);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [nextSlide, prevSlide]);

  const blockAction = (e) => {
    e.preventDefault();
    return false;
  };

  if (images.length === 0) {
    return (
      <div className="batch-empty-box">
        <p className="batch-empty-note">
          No pictures found in {batch.label || batch.heading || 'this batch'}.
        </p>
        <button type="button" className="ppt-btn" onClick={onBackToFolders}>
          ← Back to Folders
        </button>
      </div>
    );
  }

  const activeSrc = images[slideIndex];

  return (
    <div
      className="ppt-deck-container protected-media-zone"
      onContextMenu={blockAction}
      onDragStart={blockAction}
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
          <img
            src={activeSrc}
            alt={`${batch.label} ${slideIndex + 1}`}
            className="ppt-slide-img"
            decoding="async"
            loading="eager"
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
            <img
              src={src}
              alt=""
              aria-hidden="true"
              className="ppt-sorter-img-tag"
              loading="lazy"
              decoding="async"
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
  // Start with no folder selected so only batch folders render initially
  const [selectedBatchId, setSelectedBatchId] = useState(null);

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

  const activeBatch =
    batches.find((batch) => String(batch.id) === String(selectedBatchId)) || null;

  return (
    <div className="batches-page-wrapper">
      <div className="batches-intro-card">
        <div className="batches-intro-top">
          <div>
            <span className="batches-intro-tag">BATCH GALLERY</span>
            <h1 className="batches-intro-title">Batch-Wise Pictures</h1>
            <p className="batches-intro-desc">
              Select a batch folder or choose from the dropdown to open its presentation slides.
            </p>
          </div>

          <div className="batch-select-row">
            <label htmlFor="batch-picture-select" className="batch-select-label">
              Select Batch:
            </label>
            <select
              id="batch-picture-select"
              className="batch-select-dropdown"
              value={selectedBatchId ?? ''}
              onChange={(e) => setSelectedBatchId(e.target.value || null)}
            >
              <option value="">-- Choose a Batch Folder ({batches.length}) --</option>
              {batches.map((batch) => (
                <option key={batch.id} value={batch.id}>
                  {batch.label} ({Array.isArray(batch.images) ? batch.images.length : 0})
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Display ONLY Batch Folders First */}
        <div className="batch-folders-grid" role="list" aria-label="Batch folders">
          {batches.map((batch) => {
            const count = Array.isArray(batch.images) ? batch.images.length : 0;
            const thumbSrc = count > 0 ? batch.images[0] : null;
            const isSelected = String(batch.id) === String(selectedBatchId);

            return (
              <button
                key={batch.id}
                type="button"
                className={`batch-folder-card ${isSelected ? 'is-selected' : ''}`}
                onClick={() => setSelectedBatchId(batch.id)}
              >
                <div className="batch-folder-thumb-wrap">
                  {thumbSrc ? (
                    <img
                      src={thumbSrc}
                      alt=""
                      aria-hidden="true"
                      className="batch-folder-thumb-img"
                      loading="lazy"
                      decoding="async"
                    />
                  ) : (
                    <div className="batch-folder-thumb-empty">📁</div>
                  )}
                  <span className="batch-folder-badge">FOLDER</span>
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

      {/* Render ONLY the Selected Batch's Slides */}
      {activeBatch && (
        <section key={activeBatch.id} className="batch-detail-card">
          <div className="batch-detail-header">
            <div>
              <h2 className="batch-card-title">{activeBatch.heading}</h2>
              <span className="batch-photo-pill">
                {Array.isArray(activeBatch.images) ? activeBatch.images.length : 0} Slides
              </span>
            </div>

            <button
              type="button"
              className="batch-close-folder-btn"
              onClick={() => setSelectedBatchId(null)}
            >
              ✕ Close Folder
            </button>
          </div>

          <BatchSlideDeck
            batch={activeBatch}
            onBackToFolders={() => setSelectedBatchId(null)}
          />
        </section>
      )}
    </div>
  );
}