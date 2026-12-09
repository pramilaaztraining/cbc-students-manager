/**
 * ============================================================================
 * @file ContactScreen.jsx
 * @description Enhanced Contact page for Christ Bible College (CBC) aligned
 *              with the Courses & Student Life visual system:
 *              - Full-bleed dark-navy hero banner with gold bottom rule
 *              - Symmetrical two-column card grid (Get In Touch + Campus Map
 *                on the left; Send a Message form on the right)
 *              - Prayer Request section and deep-navy Key Contacts directory
 *              Zero inline CSS and zero inline JSX arrow functions.
 * ============================================================================
 */

import React, { useRef, useState } from 'react';
import PrayerRequestSection from './PrayerRequestSection';
import KeyContactsSection from './KeyContactsSection';
import './ContactScreen.css';

const INITIAL_FORM_STATE = {
  name: '',
  email: '',
  subject: '',
  message: '',
};

const TOOLBAR_WRAPPERS = {
  bold: { prefix: '**', suffix: '**', placeholder: 'bold text' },
  italic: { prefix: '*', suffix: '*', placeholder: 'italic text' },
  underline: { prefix: '<u>', suffix: '</u>', placeholder: 'underlined text' },
  strike: { prefix: '~~', suffix: '~~', placeholder: 'strikethrough text' },
  quote: { prefix: '> ', suffix: '', placeholder: 'Quoted note' },
  bullet: { prefix: '- ', suffix: '', placeholder: 'List item' },
  link: { prefix: '[', suffix: '](https://)', placeholder: 'link text' },
};

export default function ContactScreen({ onSubmitPrayerRequest }) {
  const [formData, setFormData] = useState(INITIAL_FORM_STATE);
  const [submitted, setSubmitted] = useState(false);
  const textareaRef = useRef(null);
  const historyStackRef = useRef([]);
  const redoStackRef = useRef([]);

  /** Updates individual contact form fields as the user types. */
  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  /** Applies simple formatting syntax around selected text in the message box. */
  const applyFormat = (formatKey) => {
    const spec = TOOLBAR_WRAPPERS[formatKey];
    const textarea = textareaRef.current;
    if (!spec || !textarea) return;

    const currentValue = formData.message || '';
    const start = textarea.selectionStart ?? currentValue.length;
    const end = textarea.selectionEnd ?? currentValue.length;
    const selected = currentValue.slice(start, end) || spec.placeholder;
    const inserted = `${spec.prefix}${selected}${spec.suffix}`;
    const nextValue =
      currentValue.slice(0, start) + inserted + currentValue.slice(end);

    historyStackRef.current.push(currentValue);
    redoStackRef.current = [];
    setFormData((prev) => ({ ...prev, message: nextValue }));

    const nextCursor = start + inserted.length;
    requestAnimationFrame(() => {
      textarea.focus();
      textarea.setSelectionRange(nextCursor, nextCursor);
    });
  };

  /** Undoes the last toolbar formatting change. */
  const handleUndoFormat = () => {
    const prevValue = historyStackRef.current.pop();
    if (prevValue === undefined) return;
    redoStackRef.current.push(formData.message);
    setFormData((prev) => ({ ...prev, message: prevValue }));
  };

  /** Redoes a previously undone toolbar formatting change. */
  const handleRedoFormat = () => {
    const nextValue = redoStackRef.current.pop();
    if (nextValue === undefined) return;
    historyStackRef.current.push(formData.message);
    setFormData((prev) => ({ ...prev, message: nextValue }));
  };

  /** Triggers toolbar formatting by reading `data-format` on the clicked button. */
  const handleToolbarClick = (e) => {
    const action = e.currentTarget.dataset.format;
    if (!action) return;
    if (action === 'undo') {
      handleUndoFormat();
      return;
    }
    if (action === 'redo') {
      handleRedoFormat();
      return;
    }
    applyFormat(action);
  };

  /** Handles contact inquiry submission and shows the confirmation view. */
  const handleSubmit = (e) => {
    e.preventDefault();
    setSubmitted(true);
  };

  /** Resets the contact form back to its initial state. */
  const handleResetForm = () => {
    setSubmitted(false);
    setFormData(INITIAL_FORM_STATE);
    historyStackRef.current = [];
    redoStackRef.current = [];
  };

  return (
    <div className="contact-page-wrapper">
      {/* 1. Full-Bleed Dark-Navy Hero Banner (matching Courses & Student Life) */}
      <header className="contact-hero-banner">
        <div className="contact-hero-overlay">
          <div className="contact-hero-inner">
            <span className="contact-hero-eyebrow">
              CHRIST BIBLE COLLEGE • సంప్రదించండి
            </span>
            <h1 className="contact-hero-title">Contact Us</h1>
            <p className="contact-hero-tagline">
              Connect with our faculty, admissions team, and prayer fellowship
            </p>
            <p className="contact-hero-subtitle">
              Connect with our faculty and admissions team, visit our campus, or
              share a prayer request with our fellowship.
            </p>
          </div>
        </div>
      </header>

      {/* 2. Main Two-Column Section */}
      <section
        className="contact-main-container"
        aria-label="Contact details, campus map, and inquiry form"
      >
        {/* Left Column: Contact Info & Campus Map */}
        <div className="contact-info-column">
          <div className="contact-info-block">
            <span className="section-pill">GET IN TOUCH</span>
            <h2 className="contact-heading">We Would Love to Hear From You</h2>
            <p className="contact-copy">
              Reach out for Bible training course inquiries, upcoming batch
              schedules, campus visits, or general ministry questions.
            </p>

            <div className="contact-details-list">
              <div className="contact-detail-row">
                <span className="detail-label">Email</span>
                <a
                  href="mailto:cbc4abc@gmail.com"
                  className="detail-value detail-link"
                >
                  cbc4abc@gmail.com
                </a>
              </div>
              <div className="contact-detail-row">
                <span className="detail-label">Phone / Admissions</span>
                <a
                  href="tel:+918074852725"
                  className="detail-value detail-link"
                >
                  +91 8074852725
                </a>
              </div>
              <div className="contact-detail-row">
                <span className="detail-label">Sunday Gathering</span>
                <span className="detail-value">Every Sunday • 9:00 AM</span>
              </div>
            </div>
          </div>

          <div className="contact-map-card">
            <div className="map-header-bar">
              <span className="map-kicker">CAMPUS LOCATION • చిరునామా</span>
              <h3 className="map-title">Yesu Kristhana Prathana Mandhira</h3>
            </div>
            <div className="map-frame-wrapper">
              <iframe
                title="Yesu Kristhana Prathana Mandhira Location Map"
                src="https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3879.4042!2d77.5131854!3d13.5555496!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x3bb1c0ff21f1255b%3A0x45cd5e413f18a5b9!2sYesu%20Kristhana%20Prathana%20Mandhira!5e0!3m2!1sen!2sin!4v1710000000000!5m2!1sen!2sin"
                className="contact-map-iframe"
                allowFullScreen=""
                loading="lazy"
              />
            </div>
          </div>
        </div>

        {/* Right Column: Send a Message Form */}
        <div className="contact-form-column">
          <div className="contact-form-card">
            <div className="form-card-header">
              <h2 className="form-card-title">Send a Message</h2>
              <p className="form-card-subtitle">
                Fill out the form below and our team will respond promptly.
              </p>
            </div>

            {submitted ? (
              <div className="success-message-card">
                <h3>Message Sent • ధన్యవాదాలు</h3>
                <p>
                  Thank you for contacting Christ Bible College. We have
                  received your message and will get back to you soon.
                </p>
                <button
                  type="button"
                  onClick={handleResetForm}
                  className="submit-btn"
                >
                  Send Another Message
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="contact-form">
                <div className="contact-form-row">
                  <div className="input-group">
                    <label htmlFor="contact-name">Full Name</label>
                    <input
                      id="contact-name"
                      type="text"
                      name="name"
                      placeholder="Your name"
                      value={formData.name}
                      onChange={handleChange}
                      required
                    />
                  </div>

                  <div className="input-group">
                    <label htmlFor="contact-email">Email Address</label>
                    <input
                      id="contact-email"
                      type="email"
                      name="email"
                      placeholder="name@example.com"
                      value={formData.email}
                      onChange={handleChange}
                      required
                    />
                  </div>
                </div>

                <div className="input-group">
                  <label htmlFor="contact-subject">Subject</label>
                  <input
                    id="contact-subject"
                    type="text"
                    name="subject"
                    placeholder="Admissions, course inquiry, or general message"
                    value={formData.subject}
                    onChange={handleChange}
                    required
                  />
                </div>

                <div className="input-group">
                  <label htmlFor="contact-message">Message</label>
                  <div className="rich-text-editor">
                    <div className="editor-toolbar">
                      <span className="toolbar-dropdown">Paragraph ▾</span>
                      <div className="toolbar-divider" />
                      <button
                        type="button"
                        data-format="bold"
                        onClick={handleToolbarClick}
                        className="tool-btn"
                        title="Bold"
                      >
                        <b>B</b>
                      </button>
                      <button
                        type="button"
                        data-format="italic"
                        onClick={handleToolbarClick}
                        className="tool-btn"
                        title="Italic"
                      >
                        <i>I</i>
                      </button>
                      <button
                        type="button"
                        data-format="underline"
                        onClick={handleToolbarClick}
                        className="tool-btn"
                        title="Underline"
                      >
                        <u>U</u>
                      </button>
                      <button
                        type="button"
                        data-format="strike"
                        onClick={handleToolbarClick}
                        className="tool-btn"
                        title="Strikethrough"
                      >
                        <s>S</s>
                      </button>
                      <button
                        type="button"
                        data-format="quote"
                        onClick={handleToolbarClick}
                        className="tool-btn"
                        title="Quote"
                      >
                        ❝
                      </button>
                      <div className="toolbar-divider" />
                      <button
                        type="button"
                        data-format="bullet"
                        onClick={handleToolbarClick}
                        className="tool-btn"
                        title="Bulleted list"
                      >
                        ≣
                      </button>
                      <button
                        type="button"
                        data-format="link"
                        onClick={handleToolbarClick}
                        className="tool-btn"
                        title="Insert link"
                      >
                        🔗
                      </button>
                      <div className="toolbar-divider" />
                      <button
                        type="button"
                        data-format="undo"
                        onClick={handleToolbarClick}
                        className="tool-btn"
                        title="Undo"
                      >
                        ↩
                      </button>
                      <button
                        type="button"
                        data-format="redo"
                        onClick={handleToolbarClick}
                        className="tool-btn"
                        title="Redo"
                      >
                        ↪
                      </button>
                    </div>
                    <textarea
                      ref={textareaRef}
                      id="contact-message"
                      name="message"
                      rows="6"
                      placeholder="Write your message in English or తెలుగు..."
                      value={formData.message}
                      onChange={handleChange}
                      required
                      className="editor-textarea"
                    />
                  </div>
                </div>

                <button type="submit" className="submit-btn">
                  Send Message
                </button>
              </form>
            )}
          </div>
        </div>
      </section>

      {/* 3. Prayer Request Section */}
      <PrayerRequestSection onSubmitRequest={onSubmitPrayerRequest} />

      {/* 4. Key Contacts Directory Section */}
      <KeyContactsSection />
    </div>
  );
}