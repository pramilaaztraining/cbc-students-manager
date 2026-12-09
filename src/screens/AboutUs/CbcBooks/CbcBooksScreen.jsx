/**
 * ============================================================================
 * @file src/screens/AboutUs/CbcBooks/CbcBooksScreen.jsx
 * @description Public "CBC Digital Library • ఉచిత పుస్తకాలు" screen for free
 *              theological books, study guides, and Bible training resources.
 *              Applies the diagonal "CHRIST BIBLE COLLEGE (CBC)" watermark to
 *              both "Read Online" and "Download PDF".
 *              Contains zero inline CSS and zero inline JSX arrow handlers.
 * ============================================================================
 */

import React, { useState, useMemo } from 'react';
import './CbcBooksScreen.css';
import {
  downloadPdfWithWatermark,
  openPdfWithWatermark,
} from '../../../utils/pdfWatermark';

/** Catalog of free study handbooks and theological PDFs available in the library. */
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
    downloadUrl: '/books/CBC_BTC_Handbook_English.pdf',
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
    downloadUrl: '/books/CBC_BTC_Handbook_Telugu.pdf',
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
    downloadUrl: '/books/CBC_Old_Testament_Survey.pdf',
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
    downloadUrl: '/books/CBC_New_Testament_Survey.pdf',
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
    downloadUrl: '/books/CBC_Evangelism_Missions_Telugu.pdf',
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
    downloadUrl: '/books/CBC_Hermeneutics_Homiletics.pdf',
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

export default function CbcBooksScreen() {
  // Search and filter states
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [selectedLanguage, setSelectedLanguage] = useState('All');

  // Watermarked PDF action status states
  const [noticeMessage, setNoticeMessage] = useState('');
  const [busyBookKey, setBusyBookKey] = useState('');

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
   * Opens or downloads a watermarked copy of the selected PDF book while
   * preventing duplicate clicks while a PDF operation is in progress.
   */
  const handleBookActionClick = async (e) => {
    const url = e.currentTarget.getAttribute('href');
    const title = e.currentTarget.getAttribute('data-book-title') || '';
    const bookId = e.currentTarget.getAttribute('data-book-id') || '';
    const isDownload = e.currentTarget.hasAttribute('download');

    if (!url || busyBookKey) return;
    e.preventDefault();

    const actionKey = `${bookId}:${isDownload ? 'download' : 'read'}`;
    setBusyBookKey(actionKey);
    setNoticeMessage('');

    try {
      if (isDownload) {
        const safeFileName = `${title.replace(/[^a-z0-9]+/gi, '_')}_CBC.pdf`;
        const result = await downloadPdfWithWatermark(url, safeFileName);
        setNoticeMessage(
          result.ok
            ? `Downloaded "${title}" with the CHRIST BIBLE COLLEGE (CBC) watermark.`
            : result.message
        );
      } else {
        const result = await openPdfWithWatermark(url);
        if (!result.ok) {
          setNoticeMessage(result.message);
        }
      }
    } finally {
      setBusyBookKey('');
    }
  };

  /** Dismisses the status notification banner. */
  const handleCloseNotice = () => {
    setNoticeMessage('');
  };

  return (
    <div className="cbc-books-page-wrapper">
      {/* Hero Header Card & Filter Controls */}
      <section className="cbc-books-hero-card">
        <div className="cbc-books-hero-top">
          <div>
            <span className="cbc-books-eyebrow">
              FREE THEOLOGICAL RESOURCES • ఉచిత ఆత్మీయ పుస్తకాలు
            </span>
            <h1 className="cbc-books-title">
              CBC Digital Library • ఉచిత పుస్తకాలు
            </h1>
            <p className="cbc-books-subtitle">
              Free Bible study handbooks, theological notes, and ministry
              guides provided by Christ Bible College (CBC), Bangalore for
              students, pastors, and believers.
            </p>
          </div>
          <div className="cbc-books-count-badge">
            <span className="cbc-books-count-number">
              {CBC_DIGITAL_BOOKS.length}
            </span>
            <span className="cbc-books-count-label">Free Study Books</span>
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
              className={`cbc-books-pill ${
                selectedCategory === category ? 'is-active' : ''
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
            onClick={handleCloseNotice}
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
            const isReading = busyBookKey === `${book.id}:read`;
            const isDownloading = busyBookKey === `${book.id}:download`;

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
                    target="_blank"
                    rel="noopener noreferrer"
                    data-book-id={book.id}
                    data-book-title={book.title}
                    onClick={handleBookActionClick}
                    className="cbc-book-btn cbc-book-btn--read"
                  >
                    {isReading ? 'Opening...' : 'Read Online'}
                  </a>
                  <a
                    href={book.downloadUrl}
                    download
                    data-book-id={book.id}
                    data-book-title={book.title}
                    onClick={handleBookActionClick}
                    className="cbc-book-btn cbc-book-btn--download"
                  >
                    {isDownloading ? 'Preparing...' : 'Download PDF'}
                  </a>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}