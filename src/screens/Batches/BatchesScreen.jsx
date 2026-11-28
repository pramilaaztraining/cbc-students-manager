import React, { useState, useEffect } from 'react';
import './BatchesScreen.css';
import { dynamicBatches } from '../../assets/images';

export default function BatchesScreen() {
  const [batches, setBatches] = useState(dynamicBatches);
  const [selectedBatch, setSelectedBatch] = useState('all');
  const [previewImage, setPreviewImage] = useState(null);

  useEffect(() => {
    setBatches(dynamicBatches);

    const handleBatchesUpdated = (e) => {
      const updated = e.detail || dynamicBatches;
      setBatches(updated);
      // Reset to 'all' if the currently selected batch folder was removed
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

  return (
    <div className="batches-page-wrapper">
      <div className="batches-intro-card">
        <span className="batches-intro-tag">BATCH GALLERY</span>
        <h1 className="batches-intro-title">Batch-Wise Pictures</h1>
        <p className="batches-intro-desc">
          Select a batch from the dropdown to view its pictures.
        </p>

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
                {batch.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {visibleBatches.map((batch) => (
        <div key={batch.id} className="batch-detail-card">
          <h2 className="batch-card-title">{batch.heading}</h2>

          <div className="batch-gallery-grid">
            {batch.images.map((imgSrc, index) => (
              <div
                key={index}
                className="batch-gallery-item"
                onClick={() =>
                  setPreviewImage({
                    src: imgSrc,
                    alt: `${batch.label} ${index + 1}`,
                  })
                }
              >
                <img
                  src={imgSrc}
                  alt={`${batch.label} ${index + 1}`}
                  className="batch-gallery-img"
                />
              </div>
            ))}
          </div>
        </div>
      ))}

      {previewImage && (
        <div
          className="batch-lightbox-backdrop"
          onClick={() => setPreviewImage(null)}
        >
          <div
            className="batch-lightbox-content"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              className="batch-lightbox-close"
              onClick={() => setPreviewImage(null)}
              aria-label="Close preview"
            >
              ✕
            </button>
            <img
              src={previewImage.src}
              alt={previewImage.alt}
              className="batch-lightbox-img"
            />
          </div>
        </div>
      )}
    </div>
  );
}