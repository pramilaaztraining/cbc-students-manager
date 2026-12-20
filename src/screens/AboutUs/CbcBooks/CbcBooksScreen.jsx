/**
 * ============================================================================
 * @file src/screens/AboutUs/CbcBooks/CbcBooksScreen.jsx
 * @description Authenticated "CBC Digital Library • ఉచిత పుస్తకాలు" screen for
 *              approved CBC students, faculty, and administrators. Uses the
 *              shared `usePdfPreviewModal` hook and `PdfPreviewModal` component
 *              for in-app watermarked PDF reading and clean-filename downloads.
 *              Passes `token` and `authorizedApiFetch` so JWT/approval checks
 *              are sent strictly on authenticated `/api/library/books/...` PDF
 *              requests (without static fallback retries), and guarded
 *              client-side via `canAccessLibrary`. Contains zero inline CSS and
 *              zero inline JSX arrow handlers.
 * ============================================================================
 */

import React, { useState, useMemo, useCallback } from 'react';
import './CbcBooksScreen.css';
import PdfPreviewModal from '../../../components/PdfPreviewModal/PdfPreviewModal';
import usePdfPreviewModal from '../../../hooks/usePdfPreviewModal';
import { useAuth } from '../../../context/AuthContext';
import { apiFetch } from '../../../utils/api';

/** Catalog of free study handbooks and theological PDFs available to approved students. */
const CBC_DIGITAL_BOOKS = [
  {
    id: 'btc-handbook-en',
    title: 'Bible Training Course (BTC) – Complete Study Handbook',
    teluguTitle: 'బైబిల్ ట్రైనింగ్ కోర్సు (BTC) – పూర్తి అధ్యయన పుస్తకం',
    author: 'Prof. Stephen Suresh Babu & CBC Faculty',
    category: 'BTC Core Curriculum',
    language: 'English',
    pages: '148 Pages',
    description:
      'Foundational doctrines of the Holy Bible, salvation, Christian living, and practical evangelism prepared for BTC students.',
    downloadUrl: '/api/library/books/btc-handbook-en/file',
  },
  {
    id: 'btc-handbook-te',
    title: 'Bible Training Course (BTC) – Telugu Study Guide',
    teluguTitle: 'బైబిల్ ట్రైనింగ్ కోర్సు (BTC) – తెలుగు అధ్యయన కరదీపిక',
    author: 'Prof. Stephen Suresh Babu & CBC Faculty',
    category: 'BTC Core Curriculum',
    language: 'Telugu',
    pages: '162 Pages',
    description:
      'బైబిల్ ప్రాథమిక సిద్ధాంతాలు, రక్షణ, క్రైస్తవ జీవితం మరియు సువార్త పరిచర్యపై పూర్తి తెలుగు పాఠ్యపుస్తకం.',
    downloadUrl: '/api/library/books/btc-handbook-te/file',
  },
  {
    id: 'ot-survey',
    title: 'Old Testament Survey: Genesis to Malachi',
    teluguTitle: 'పాత నిబంధన సర్వే: ఆదికాండము నుండి మలాకీ వరకు',
    author: 'CBC Theological Department',
    category: 'Biblical Studies',
    language: 'English & Telugu',
    pages: '112 Pages',
    description:
      'Book-by-book overview, historical timeline, key themes, and Christ-centered typology across the 39 Old Testament books.',
    downloadUrl: '/api/library/books/ot-survey/file',
  },
  {
    id: 'nt-survey',
    title: 'New Testament Survey: Gospels to Revelation',
    teluguTitle: 'క్రొత్త నిబంధన సర్వే: సువార్తల నుండి ప్రకటన గ్రంథము వరకు',
    author: 'CBC Theological Department',
    category: 'Biblical Studies',
    language: 'English & Telugu',
    pages: '104 Pages',
    description:
      'Comprehensive study of the life of Christ, Acts of the Apostles, Pauline epistles, and New Testament church order.',
    downloadUrl: '/api/library/books/nt-survey/file',
  },
  {
    id: 'evangelism-missions',
    title: 'Personal Evangelism & Village Church Planting',
    teluguTitle: 'వ్యక్తిగత సువార్త మరియు గ్రామ సంఘ స్థాపన',
    author: 'Rev. G. Ruben Ravi Kumar',
    category: 'Ministry & Missions',
    language: 'Telugu',
    pages: '84 Pages',
    description:
      'Practical field guide for sharing the Gospel, prayerful outreach, discipleship follow-up, and nurturing local congregations.',
    downloadUrl: '/api/library/books/evangelism-missions/file',
  },
  {
    id: 'homiletics-guide',
    title: 'Biblical Hermeneutics & Sermon Preparation',
    teluguTitle: 'బైబిల్ వ్యాఖ్యాన శాస్త్రము మరియు ప్రసంగ సిద్ధపాటు',
    author: 'Prof. Ratna Raju',
    category: 'Pastoral Leadership',
    language: 'English',
    pages: '96 Pages',
    description:
      'Step-by-step principles for sound scripture interpretation, expository outlining, and effective pulpit preaching.',
    downloadUrl: '/api/library/books/homiletics-guide/file',
  },
];

/** Category filter pill options. */
const CATEGORIES = [
  'All',
  'BTC Core Curriculum',
  'Biblical Studies',
  'Ministry & Missions',
  'Pastoral Leadership',
];

/** Language filter dropdown options. */
const LANGUAGES = ['All', 'English', 'Telugu', 'English & Telugu'];

export default function CbcBooksScreen({
  canAccessLibrary = false,
  authorizedApiFetch: propAuthorizedApiFetch,
}) {
  const { token } = useAuth();

  const authorizedApiFetch = useCallback(
    (url, options = {}) => {
      if (typeof propAuthorizedApiFetch === 'function') {
        return propAuthorizedApiFetch(url, options);
      }
      const isApiEndpoint = /\/api\//i.test(String(url || ''));
      const headers = {
        ...(options.headers || {}),
        ...(isApiEndpoint && token ? { Authorization: `Bearer ${token}` } : {}),
      };
      return apiFetch(url, { ...options, headers });
    },
    [propAuthorizedApiFetch, token]
  );

  // Search and filter states
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [selectedLanguage, setSelectedLanguage] = useState('All');

  // Shared watermarked PDF modal and download state
  const {
    previewModalData,
    busyActionKey,
    noticeMessage,
    dismissNotice,
    closePreviewModal,
    openOrDownloadWatermarkedPdf,
  } = usePdfPreviewModal({ token, authorizedApiFetch });

  // Memoized book list matching active search text, category, and language
  const filteredBooks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return CBC_DIGITAL_BOOKS.filter((book) => {
      const matchesCategory =
        selectedCategory === 'All' || book.category === selectedCategory;
      const matchesLanguage =
        selectedLanguage === 'All' || book.language === selectedLanguage;
      const matchesSearch =
        !q ||
        book.title.toLowerCase().includes(q) ||
        book.teluguTitle.toLowerCase().includes(q) ||
        book.author.toLowerCase().includes(q) ||
        book.description.toLowerCase().includes(q);
      return matchesCategory && matchesLanguage && matchesSearch;
    });
  }, [searchQuery, selectedCategory, selectedLanguage]);

  if (!canAccessLibrary || !token) {
    return (
      <div className="cbc-books-page-wrapper">
        <section className="cbc-books-empty-card">
          <h3>Approved Student Login Required</h3>
          <p>
            CBC Digital Library resources are available only to approved CBC
            students, faculty, and administrators.
          </p>
        </section>
      </div>
    );
  }

  /** Updates the search query string as the user types. */
  const handleSearchChange = (e) => {
    setSearchQuery(e.target.value);
  };

  /** Selects a category pill from `data-category`. */
  const handleCategoryClick = (e) => {
    const category = e.currentTarget.getAttribute('data-category');
    if (category) {
      setSelectedCategory(category);
    }
  };

  /** Updates the selected language filter. */
  const handleLanguageChange = (e) => {
    setSelectedLanguage(e.target.value);
  };

  /** Resets search input, category pill, and language filter back to defaults. */
  const handleResetFilters = () => {
    setSearchQuery('');
    setSelectedCategory('All');
    setSelectedLanguage('All');
  };

  /**
   * Delegates "Read Online" or "Download PDF" clicks to the shared
   * `usePdfPreviewModal` hook after confirming library access and token.
   * Ignores duplicate clicks while another PDF request is already in flight.
   */
  const handleBookActionClick = async (e) => {
    const baseUrl = e.currentTarget.getAttribute('href');
    const title = e.currentTarget.getAttribute('data-book-title') || '';
    const teluguTitle =
      e.currentTarget.getAttribute('data-book-telugu-title') || '';
    const bookId = e.currentTarget.getAttribute('data-book-id') || '';
    const isDownload = e.currentTarget.hasAttribute('download');

    if (!baseUrl) return;
    e.preventDefault();
    if (!canAccessLibrary || !token || busyActionKey) return;

    const separator = baseUrl.includes('?') ? '&' : '?';
    const fileUrl = isDownload ? `${baseUrl}${separator}download=1` : baseUrl;

    await openOrDownloadWatermarkedPdf({
      actionKey: `${bookId}:${isDownload ? 'download' : 'read'}`,
      fileUrl,
      headers: { Authorization: `Bearer ${token}` },
      isDownload,
      modalTitle: title,
      teluguTitle,
      badgeLabel: 'CHRIST BIBLE COLLEGE (CBC) • DIGITAL LIBRARY READER',
      fileNameSeed: `${title}_CBC`,
      fallbackBase: 'CBC_Book',
    });
  };

  return (
    <div className="cbc-books-page-wrapper">
      {/* Hero Header Card & Filter Controls */}
      <section className="cbc-books-hero-card">
        <div className="cbc-books-hero-top">
          <div>
            <span className="cbc-books-eyebrow">
              STUDENT THEOLOGICAL RESOURCES • ఉచిత ఆత్మీయ పుస్తకాలు
            </span>
            <h1 className="cbc-books-title">
              CBC Digital Library • ఉచిత పుస్తకాలు
            </h1>
            <p className="cbc-books-subtitle">
              Bible study handbooks, theological notes, and ministry guides
              provided by Christ Bible College (CBC), Bangalore for approved
              students and faculty.
            </p>
          </div>
          <div className="cbc-books-count-badge">
            <span className="cbc-books-count-number">
              {CBC_DIGITAL_BOOKS.length}
            </span>
            <span className="cbc-books-count-label">Study Books</span>
          </div>
        </div>

        {/* Search & Language Filter Toolbar */}
        <div className="cbc-books-toolbar">
          <input
            type="text"
            className="cbc-books-search-input"
            placeholder="Search by book title, Telugu title, topic, or author..."
            value={searchQuery}
            onChange={handleSearchChange}
            aria-label="Search CBC Digital Library books"
          />

          <select
            className="cbc-books-language-select"
            value={selectedLanguage}
            onChange={handleLanguageChange}
            aria-label="Filter by book language"
          >
            {LANGUAGES.map((lang) => (
              <option key={lang} value={lang}>
                {lang === 'All' ? 'All Languages / అన్ని భాషలు' : lang}
              </option>
            ))}
          </select>
        </div>

        {/* Category Filter Pills */}
        <div className="cbc-books-category-pills">
          {CATEGORIES.map((category) => (
            <button
              key={category}
              type="button"
              data-category={category}
              onClick={handleCategoryClick}
              className={`cbc-books-pill ${selectedCategory === category ? 'is-active' : ''
                }`}
            >
              {category}
            </button>
          ))}
        </div>
      </section>

      {/* Download / Read Status Banner */}
      {noticeMessage && (
        <div className="cbc-books-notice-banner" role="status">
          <span>📖 {noticeMessage}</span>
          <button
            type="button"
            className="cbc-books-notice-close"
            onClick={dismissNotice}
            aria-label="Dismiss notification"
          >
            ✕
          </button>
        </div>
      )}

      {/* Filtered Books Grid or Empty State */}
      {filteredBooks.length === 0 ? (
        <div className="cbc-books-empty-card">
          <h3>No matching books found</h3>
          <p>
            Try clearing your search text or selecting another category or
            language filter.
          </p>
          <button
            type="button"
            className="cbc-books-reset-btn"
            onClick={handleResetFilters}
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="cbc-books-grid">
          {filteredBooks.map((book) => {
            const isReading = busyActionKey === `${book.id}:read`;
            const isDownloading = busyActionKey === `${book.id}:download`;

            return (
              <article key={book.id} className="cbc-book-card">
                <div className="cbc-book-card-top">
                  <span className="cbc-book-category-tag">{book.category}</span>
                  <span className="cbc-book-lang-tag">{book.language}</span>
                </div>

                <div className="cbc-book-icon-row">
                  <div className="cbc-book-cover-badge" aria-hidden="true">
                    PDF
                  </div>
                  <div className="cbc-book-headings">
                    <h2 className="cbc-book-title">{book.title}</h2>
                    <p className="cbc-book-telugu-title">{book.teluguTitle}</p>
                  </div>
                </div>

                <p className="cbc-book-description">{book.description}</p>

                <div className="cbc-book-meta">
                  <span>✍️ {book.author}</span>
                  <span>📄 {book.pages}</span>
                </div>

                <div className="cbc-book-actions">
                  <a
                    href={book.downloadUrl}
                    data-book-id={book.id}
                    data-book-title={book.title}
                    data-book-telugu-title={book.teluguTitle}
                    onClick={handleBookActionClick}
                    aria-disabled={Boolean(busyActionKey)}
                    className={`cbc-book-btn cbc-book-btn--read${isReading ? ' is-busy' : ''
                      }`}
                  >
                    {isReading ? 'Opening...' : 'Read Online'}
                  </a>
                  <a
                    href={book.downloadUrl}
                    download
                    data-book-id={book.id}
                    data-book-title={book.title}
                    data-book-telugu-title={book.teluguTitle}
                    onClick={handleBookActionClick}
                    aria-disabled={Boolean(busyActionKey)}
                    className={`cbc-book-btn cbc-book-btn--download${isDownloading ? ' is-busy' : ''
                      }`}
                  >
                    {isDownloading ? 'Preparing...' : 'Download PDF'}
                  </a>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Shared In-App Watermarked PDF Reader Modal */}
      <PdfPreviewModal
        previewData={previewModalData}
        onClose={closePreviewModal}
      />
    </div>
  );
}