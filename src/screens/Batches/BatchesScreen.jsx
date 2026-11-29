import React, { useState, useEffect, useCallback } from 'react';
import './BatchesScreen.css';
import { dynamicBatches } from '../../assets/images';

function BatchSlideDeck({ batch }) {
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

    const onKeyUp = (e) => {
      if (e.key === 'PrintScreen') {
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
    window.addEventListener('keyup', onKeyUp);
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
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
            {Array.from({ length: 12 }).map((_, i) => (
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

      {/* All slides in this batch for quick selection */}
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
}

export default function BatchesScreen() {
  const [batches, setBatches] = useState(dynamicBatches);
  const [selectedBatch, setSelectedBatch] = useState('all');

  useEffect(() => {
    setBatches(dynamicBatches);

    const handleBatchesUpdated = (e) => {
      const updated = e.detail || dynamicBatches;
      setBatches(updated);
      if (selectedBatch !== 'all' && !updated.some((b) => b.id === selectedBatch)) {
        setSelectedBatch('all');
      }
    };

    window.addEventListener('cbc-batches-updated', handleBatchesUpdated);
    return () => window.removeEventListener('cbc-batches-updated', handleBatchesUpdated);
  }, [selectedBatch]);

  const visibleBatches =
    selectedBatch === 'all'
      ? batches
      : batches.filter((batch) => batch.id === selectedBatch);

  const totalPictures = batches.reduce(
    (sum, b) => sum + (Array.isArray(b.images) ? b.images.length : 0),
    0
  );

  return (
    <div className="batches-page-wrapper">
      <div className="batches-intro-card">
        <div className="batches-intro-top">
          <div>
            <span className="batches-intro-tag">BATCH GALLERY</span>
            <h1 className="batches-intro-title">Batch-Wise Pictures</h1>
            <p className="batches-intro-desc">
              Choose a batch folder below or from the dropdown to view its pictures in presentation mode.
            </p>
          </div>

          <div className="batch-select-row">
            <label htmlFor="batch-picture-select" className="batch-select-label">
              Select Batch:
            </label>
            <select
              id="batch-picture-select"
              className="batch-select-dropdown"
              value={selectedBatch}
              onChange={(e) => setSelectedBatch(e.target.value)}
            >
              <option value="all">All Batches ({batches.length})</option>
              {batches.map((batch) => (
                <option key={batch.id} value={batch.id}>
                  {batch.label} ({Array.isArray(batch.images) ? batch.images.length : 0})
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Folder Cards with Screen Thumbnails */}
        <div className="batch-folders-grid" role="list" aria-label="Batch folders">
          <button
            type="button"
            className={`batch-folder-card ${selectedBatch === 'all' ? 'is-selected' : ''}`}
            onClick={() => setSelectedBatch('all')}
          >
            <div className="batch-folder-thumb-wrap">
              <div className="batch-folder-collage">
                {batches.slice(0, 4).map((b, i) => {
                  const thumb = b.images && b.images[0];
                  return (
                    <div
                      key={b.id || i}
                      className="batch-collage-cell"
                      style={thumb ? { backgroundImage: `url("${thumb}")` } : undefined}
                    />
                  );
                })}
              </div>
              <span className="batch-folder-badge">ALL FOLDERS</span>
            </div>
            <div className="batch-folder-meta">
              <strong className="batch-folder-name">All Batches</strong>
              <span className="batch-folder-count">
                {batches.length} batches • {totalPictures} photos
              </span>
            </div>
          </button>

          {batches.map((batch) => {
            const count = Array.isArray(batch.images) ? batch.images.length : 0;
            const thumbSrc = count > 0 ? batch.images[0] : null;
            const isSelected = selectedBatch === batch.id;

            return (
              <button
                key={batch.id}
                type="button"
                className={`batch-folder-card ${isSelected ? 'is-selected' : ''}`}
                onClick={() => setSelectedBatch(batch.id)}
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

      {visibleBatches.map((batch) => (
        <section key={batch.id} className="batch-detail-card">
          <div className="batch-detail-header">
            <h2 className="batch-card-title">{batch.heading}</h2>
            <span className="batch-photo-pill">
              {Array.isArray(batch.images) ? batch.images.length : 0} Slides
            </span>
          </div>

          <BatchSlideDeck batch={batch} />
        </section>
      ))}
    </div>
  );
}