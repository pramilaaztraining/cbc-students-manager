/**
 * ============================================================================
 * @file src/screens/Batches/BatchesScreen.jsx
 * @description Public Gallery screen for Christ Bible College (CBC) with:
 *               - Tab 1 (`batches`): Batch Portraits (isolated `dynamicBatches`)
 *               - Tab 2 (`events`): Events & Celebrations (isolated `dynamicEvents`
 *                 with city filter chips, empty-folder states & Drive video link)
 *
 * Architectural Standards:
 *  - Zero inline CSS (`style` attributes).
 *  - Zero inline JSX arrow handlers (`data-*` attributes + memoized handlers).
 * ============================================================================
 */

import React, {
  useState,
  useEffect,
  useCallback,
  useMemo,
  useRef,
  memo,
} from 'react';
import './BatchesScreen.css';
import { dynamicBatches } from '../../assets/images';
import {
  dynamicEvents as manifestEvents,
  loadDynamicEvents,
} from '../../assets/images/eventsManifest';

const HYDERABAD_DRIVE_VIDEOS_URL =
  'https://drive.google.com/drive/folders/1QBaLMvQlmCSw4aIqMuKdzSOEpK9A5bIb';

const POSTER_COVER_PATTERN = /(poster|banner|flyer|brochure|cover)/i;
const GRADUATION_COVER_PATTERN = /(graduation|grad|convocation|ceremony)/i;
const WATERMARK_INDICES = [0, 1, 2, 3, 4, 5, 6, 7];

const GALLERY_TABS = [
  { id: 'batches', label: 'Batch Portraits' },
  { id: 'events', label: 'Events & Celebrations' },
];

const EVENT_CITY_FILTERS = [
  { id: 'all', label: 'All Events' },
  { id: 'bangalore', label: 'Bangalore' },
  { id: 'hyderabad', label: 'Hyderabad' },
  { id: 'outreach', label: 'Outreach & Carols' },
];

function resolveImageSrc(src) {
  if (!src) return '';
  if (typeof src === 'string') return src;
  return src.url || src.src || src.default || '';
}

function getFolderThumb(folder) {
  if (!folder) return null;

  if (folder.posterImage) return resolveImageSrc(folder.posterImage);
  if (folder.coverImage) return resolveImageSrc(folder.coverImage);
  if (folder.graduationImage) return resolveImageSrc(folder.graduationImage);

  const images = Array.isArray(folder.images) ? folder.images : [];
  if (images.length === 0) return null;

  const posterMatch = images.find((item) => {
    const src = resolveImageSrc(item);
    return src && POSTER_COVER_PATTERN.test(decodeURIComponent(src));
  });
  if (posterMatch) return resolveImageSrc(posterMatch);

  const graduationMatch = images.find((item) => {
    const src = resolveImageSrc(item);
    return src && GRADUATION_COVER_PATTERN.test(decodeURIComponent(src));
  });

  return resolveImageSrc(graduationMatch || images[0]);
}

function matchesCityFilter(folder, cityFilter) {
  if (!cityFilter || cityFilter === 'all') return true;
  const city = String(folder.city || '').toLowerCase();
  const id = String(folder.id || '').toLowerCase();
  if (cityFilter === 'bangalore') {
    return city === 'bangalore' || id.includes('bangalore');
  }
  if (cityFilter === 'hyderabad') {
    return city === 'hyderabad' || id.includes('hyderabad');
  }
  if (cityFilter === 'outreach') {
    return id.includes('outreach') || id.includes('carol');
  }
  return true;
}

const decodedCache = new Set();

function preloadAndDecodeImage(src) {
  if (!src || decodedCache.has(src)) return;
  const img = new Image();
  img.decoding = 'async';
  img.src = src;

  if (typeof img.decode === 'function') {
    img
      .decode()
      .then(() => decodedCache.add(src))
      .catch(() => decodedCache.add(src));
  } else {
    img.onload = () => decodedCache.add(src);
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

const GallerySlideDeck = memo(function GallerySlideDeck({
  folder,
  onEnsureViewerInFrame,
}) {
  const images = useMemo(
    () =>
      Array.isArray(folder.images)
        ? folder.images.map(resolveImageSrc).filter(Boolean)
        : [],
    [folder.images]
  );

  const [slideIndex, setSlideIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [shieldActive, setShieldActive] = useState(false);
  const [isCurrentLoaded, setIsCurrentLoaded] = useState(false);

  useEffect(() => {
    setSlideIndex(0);
    setIsPlaying(false);
    setShieldActive(false);
  }, [folder.id, images.length]);

  const activeSrc = images[slideIndex] || '';

  useEffect(() => {
    if (!activeSrc) {
      setIsCurrentLoaded(false);
      return;
    }
    setIsCurrentLoaded(decodedCache.has(activeSrc));
  }, [activeSrc]);

  useEffect(() => {
    if (images.length <= 1) return;
    [1, -1, 2].forEach((offset) => {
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
      if (e.key === 'PrintScreen') triggerShield();
    };

    const onVisibilityChange = () => {
      setShieldActive(document.hidden);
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
    const isHyderabad = String(folder.id || '').includes('hyderabad');
    const driveUrl = folder.driveUrl || (isHyderabad ? HYDERABAD_DRIVE_VIDEOS_URL : '');
    const videos = Array.isArray(folder.videos) ? folder.videos : [];

    return (
      <div className="batch-empty-state">
        <p className="batch-empty-note">
          Photos coming soon for {folder.label || folder.heading || 'this folder'}.
        </p>
        {folder.description && (
          <span className="batch-empty-sub">{folder.description}</span>
        )}
        {driveUrl && (
          <div className="batch-empty-actions">
            <a
              href={driveUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="ppt-btn ppt-btn-primary"
            >
              Open Event Videos (Google Drive) ↗
            </a>
          </div>
        )}
        {videos.length > 0 && (
          <div className="batch-videos-grid">
            {videos.map((vid) => (
              <div key={vid.src} className="batch-video-card">
                <iframe
                  src={vid.src}
                  title={vid.title}
                  loading="lazy"
                  allowFullScreen
                />
              </div>
            ))}
          </div>
        )}
      </div>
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
              {folder.label || folder.heading}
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
            key={`${folder.id}-${slideIndex}-${activeSrc}`}
            src={activeSrc}
            alt={`${folder.label || folder.heading} — Slide ${slideIndex + 1}`}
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
              {folder.label} — Picture {slideIndex + 1}
            </strong>
            <span>
              {isPlaying
                ? 'Slideshow active • Use the top bar anytime to switch folders'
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

      <div className="ppt-slide-sorter" aria-label={`${folder.heading} slides`}>
        {images.map((src, idx) => (
          <SorterThumbnail
            key={`${folder.id}-slide-${idx}`}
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
  const [eventsSource, setEventsSource] = useState(manifestEvents);
  const [activeTab, setActiveTab] = useState('batches');
  const [cityFilter, setCityFilter] = useState('all');
  const [selectedFolderId, setSelectedFolderId] = useState(null);
  const rootRef = useRef(null);
  const picturesViewRef = useRef(null);

  useEffect(() => {
    const handleBatchesUpdated = (e) => {
      const updated = e.detail || dynamicBatches;
      setBatches(updated);
      setSelectedFolderId((prevId) => {
        if (!prevId || activeTab !== 'batches') return prevId;
        return updated.some((b) => String(b.id) === String(prevId))
          ? prevId
          : null;
      });
    };

    const handleEventsUpdated = (e) => {
      const updated = Array.isArray(e.detail) ? e.detail : loadDynamicEvents();
      setEventsSource(updated);
    };

    window.addEventListener('cbc-batches-updated', handleBatchesUpdated);
    window.addEventListener('cbc-events-updated', handleEventsUpdated);
    return () => {
      window.removeEventListener('cbc-batches-updated', handleBatchesUpdated);
      window.removeEventListener('cbc-events-updated', handleEventsUpdated);
    };
  }, [activeTab]);

  const isEventsTab = activeTab === 'events';

  const visibleFolders = useMemo(() => {
    if (!isEventsTab) return batches;
    return eventsSource.filter((folder) => matchesCityFilter(folder, cityFilter));
  }, [isEventsTab, batches, eventsSource, cityFilter]);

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

  const openFolderPictures = useCallback(
    (folderId) => {
      const normalizedId = folderId ? String(folderId) : null;
      setSelectedFolderId(normalizedId);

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

  const handleTabClick = (e) => {
    const nextTab = e.currentTarget.getAttribute('data-tab');
    if (!nextTab) return;
    setActiveTab(nextTab);
    setCityFilter('all');
    setSelectedFolderId(null);
  };

  const handleCityFilterClick = (e) => {
    const nextCity = e.currentTarget.getAttribute('data-city');
    if (!nextCity) return;
    setCityFilter(nextCity);
    setSelectedFolderId(null);
  };

  const handleFolderDropdownChange = (e) => {
    openFolderPictures(e.target.value);
  };

  const handleFolderCardClick = (e) => {
    const folderId = e.currentTarget.getAttribute('data-folder-id');
    openFolderPictures(folderId);
  };

  const handleBackToAllFolders = useCallback(() => {
    openFolderPictures(null);
  }, [openFolderPictures]);

  const blockCardAction = (e) => {
    e.preventDefault();
  };

  const activeFolder =
    visibleFolders.find(
      (folder) => String(folder.id) === String(selectedFolderId)
    ) || null;

  return (
    <div ref={rootRef} className="batches-screen-root">
      {!activeFolder && (
        <header
          className="batches-hero-banner"
          aria-labelledby="cbc-batches-hero-heading"
        >
          <div className="batches-hero-overlay" aria-hidden="true" />
          <div className="batches-hero-inner">
            <div className="batches-hero-content">
              <span className="batches-hero-eyebrow">
                CAMPUS ARCHIVE • ఫోటో గ్యాలరీ
              </span>
              <h1 id="cbc-batches-hero-heading" className="batches-hero-title">
                CBC Photo Gallery
              </h1>
              <p className="batches-hero-tagline">
                Batches, Pre-Christmas Gatherings &amp; Ministry Moments
              </p>
              <p className="batches-hero-subtitle">
                {isEventsTab
                  ? 'Browse Pre-Christmas 2026 albums for Bangalore and Hyderabad, carol outreach, and convocation highlights.'
                  : 'Explore graduation ceremonies, group portraits, and shared fellowship moments from every training batch at Christ Bible College (CBC), Bangalore.'}
              </p>
            </div>
          </div>
        </header>
      )}

      <div
        className={`batches-page-wrapper ${
          activeFolder ? 'is-viewing-batch' : ''
        }`}
      >
        {!activeFolder ? (
          <div className="batches-intro-card">
            <div
              className="batches-gallery-tabs"
              role="tablist"
              aria-label="Gallery Categories"
            >
              {GALLERY_TABS.map((tab) => {
                const selected = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    data-tab={tab.id}
                    onClick={handleTabClick}
                    className={`batches-gallery-tab-btn ${selected ? 'is-active' : ''}`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {isEventsTab && (
              <div
                className="batches-city-filters"
                role="group"
                aria-label="Filter events by city or category"
              >
                {EVENT_CITY_FILTERS.map((chip) => {
                  const active = cityFilter === chip.id;
                  return (
                    <button
                      key={chip.id}
                      type="button"
                      data-city={chip.id}
                      onClick={handleCityFilterClick}
                      className={`batches-city-chip ${active ? 'is-active' : ''}`}
                    >
                      {chip.label}
                    </button>
                  );
                })}
              </div>
            )}

            <div className="batches-intro-top">
              <div>
                <span className="batches-intro-tag">
                  {isEventsTab
                    ? 'EVENTS & CELEBRATIONS • వేడుకల ఫోల్డర్లు'
                    : 'BATCH ARCHIVE • బ్యాచ్ ఫోల్డర్లు'}
                </span>
                <h2 className="batches-intro-title">
                  {isEventsTab
                    ? 'Select an Event Folder'
                    : 'Select a Batch Folder'}
                </h2>
                <p className="batches-intro-desc">
                  {isEventsTab
                    ? 'Bangalore and Hyderabad Pre-Christmas albums are kept in separate folders.'
                    : 'Click a batch folder or pick one from the dropdown to open its pictures.'}
                </p>
              </div>

              <div className="batch-select-row">
                <label
                  htmlFor="batch-picture-select"
                  className="batch-select-label"
                >
                  {isEventsTab ? 'Select Event:' : 'Select Batch:'}
                </label>
                <select
                  id="batch-picture-select"
                  className="batch-select-dropdown"
                  value=""
                  onChange={handleFolderDropdownChange}
                >
                  <option value="">
                    {isEventsTab
                      ? `-- Open an Event Folder (${visibleFolders.length}) --`
                      : `-- Open a Batch Folder (${visibleFolders.length}) --`}
                  </option>
                  {visibleFolders.map((folder) => (
                    <option key={folder.id} value={String(folder.id)}>
                      {folder.label} (
                      {Array.isArray(folder.images) ? folder.images.length : 0})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div
              className="batch-folders-grid"
              role="list"
              aria-label={isEventsTab ? 'Event folders' : 'Batch folders'}
            >
              {visibleFolders.map((folder) => {
                const count = Array.isArray(folder.images)
                  ? folder.images.length
                  : 0;
                const thumbSrc = getFolderThumb(folder);

                return (
                  <button
                    key={folder.id}
                    type="button"
                    data-folder-id={String(folder.id)}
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
                      <span className="batch-folder-badge">
                        {count === 0
                          ? 'COMING SOON'
                          : folder.badge || 'OPEN FOLDER'}
                      </span>
                    </div>
                    <div className="batch-folder-meta">
                      <strong className="batch-folder-name">{folder.label}</strong>
                      <span className="batch-folder-count">
                        {count === 0
                          ? 'Photos coming soon'
                          : `${count} ${count === 1 ? 'picture' : 'pictures'}`}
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
            key={`${activeTab}-${String(activeFolder.id)}`}
            className="batch-detail-card"
            aria-labelledby="cbc-active-batch-heading"
          >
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
                  {activeFolder.heading || `${activeFolder.label} Pictures`}
                </h2>
              </div>

              <div className="batch-detail-actions">
                <select
                  aria-label={
                    isEventsTab ? 'Switch event folder' : 'Switch batch folder'
                  }
                  className="batch-select-dropdown"
                  value={String(activeFolder.id)}
                  onChange={handleFolderDropdownChange}
                >
                  {visibleFolders.map((folder) => (
                    <option key={folder.id} value={String(folder.id)}>
                      {folder.label} (
                      {Array.isArray(folder.images) ? folder.images.length : 0})
                    </option>
                  ))}
                </select>
                <span className="batch-photo-pill">
                  {Array.isArray(activeFolder.images)
                    ? activeFolder.images.length
                    : 0}{' '}
                  Pictures
                </span>
              </div>
            </div>

            <GallerySlideDeck
              folder={activeFolder}
              onEnsureViewerInFrame={scrollViewerIntoFrame}
            />
          </section>
        )}
      </div>
    </div>
  );
}