/**
 * ============================================================================
 * @file PrayerRequestSection.jsx
 * @description Clean, spacious Prayer Request submission section for the CBC
 *              Contact page with a top header bar, streamlined form controls,
 *              privacy toggle, category selection, and status alerts.
 *              Zero inline CSS and zero inline JSX arrow functions.
 * ============================================================================
 */

import React, { useState } from 'react';
import './PrayerRequestSection.css';

const PRAYER_CATEGORIES = [
  { value: 'healing', label: 'Healing & Strength • స్వస్థత & బలము' },
  { value: 'family', label: 'Family & Relationships • కుటుంబం' },
  {
    value: 'ministry_studies',
    label: 'Ministry & Bible Studies • పరిచర్య & చదువు',
  },
  {
    value: 'church_evangelism',
    label: 'Church Planting & Evangelism • సంఘ స్థాపన & సువార్త',
  },
  {
    value: 'exams_graduation',
    label: 'Exams & Ordination • పరీక్షలు & అభిషేకం',
  },
  { value: 'guidance', label: 'Guidance & Provision • మార్గదర్శనం & అవసరం' },
  { value: 'salvation', label: 'Salvation of Loved Ones • ఆత్మీయ రక్షణ' },
  { value: 'thanksgiving', label: 'Thanksgiving & Praise • కృతజ్ఞత' },
  { value: 'other', label: 'General / Other • ఇతర ప్రార్థన అంశములు' },
];

export default function PrayerRequestSection({ onSubmitRequest }) {
    const [requesterName, setRequesterName] = useState('');
    const [contactInfo, setContactInfo] = useState('');
    const [category, setCategory] = useState('healing');
    const [prayerText, setPrayerText] = useState('');
    const [isAnonymous, setIsAnonymous] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [submittedNote, setSubmittedNote] = useState('');
    const [errorMsg, setErrorMsg] = useState('');

    /** Toggles private mode and clears personal contact fields when enabled. */
    const handleAnonymousToggle = (e) => {
        const checked = e.target.checked;
        setIsAnonymous(checked);
        if (checked) {
            setRequesterName('');
            setContactInfo('');
        }
    };

    /** Updates requester name state. */
    const handleNameChange = (e) => {
        setRequesterName(e.target.value);
    };

    /** Updates optional phone or email contact state. */
    const handleContactChange = (e) => {
        setContactInfo(e.target.value);
    };

    /** Updates prayer category state. */
    const handleCategoryChange = (e) => {
        setCategory(e.target.value);
    };

    /** Updates prayer request textarea state. */
    const handlePrayerTextChange = (e) => {
        setPrayerText(e.target.value);
    };

    /** Validates and submits the prayer request payload. */
    const handleSubmit = async (e) => {
        e.preventDefault();
        setErrorMsg('');
        setSubmittedNote('');

        const cleanedRequest = prayerText.trim();
        if (!cleanedRequest) {
            setErrorMsg('Please enter your prayer request before submitting.');
            return;
        }

        const payload = {
            name: isAnonymous ? 'Anonymous' : requesterName.trim() || 'Believer',
            contact: isAnonymous ? '' : contactInfo.trim(),
            category,
            prayer_request: cleanedRequest,
            is_anonymous: isAnonymous,
            submitted_at: new Date().toISOString(),
        };

        setSubmitting(true);
        try {
            if (typeof onSubmitRequest === 'function') {
                await onSubmitRequest(payload);
            } else {
                const apiBase = (
                    process.env.REACT_APP_API_URL ||
                    process.env.VITE_API_URL ||
                    'http://localhost:5000'
                ).replace(/\/+$/, '');

                const response = await fetch(`${apiBase}/api/prayer-requests`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(payload),
                });

                const data = await response.json().catch(() => ({}));
                if (!response.ok) {
                    throw new Error(
                        data?.error || 'Could not submit your prayer request. Please try again.'
                    );
                }
            }

            setSubmittedNote(
                'Your prayer request has been received. Our prayer team at CBC will lift it up.'
            );
            setRequesterName('');
            setContactInfo('');
            setPrayerText('');
            setIsAnonymous(false);
        } catch (err) {
            setErrorMsg(
                err?.message || 'Could not submit your prayer request. Please try again.'
            );
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <section
            className="prayer-request-section"
            aria-labelledby="prayer-request-heading"
        >
            <div className="prayer-request-card">
                <div className="prayer-top-banner">
                    <div>
                        <span className="prayer-request-kicker">
                            PRAYER &amp; INTERCESSION • ప్రార్థన అభ్యర్థనలు
                        </span>
                        <h2 id="prayer-request-heading">Share a Prayer Request</h2>
                        <p className="prayer-request-subtitle">
                            Need prayer for healing, family, ministry, or guidance? Share your
                            request below and our prayer fellowship will pray for you.
                        </p>
                    </div>

                    <label className="prayer-checkbox-label">
                        <input
                            type="checkbox"
                            checked={isAnonymous}
                            onChange={handleAnonymousToggle}
                        />
                        <span>Keep my details private • నా వివరాలు గుప్తంగా ఉంచండి</span>
                    </label>
                </div>

                {submittedNote && (
                    <div className="prayer-feedback prayer-feedback--success" role="status">
                        <strong>✓ Request Sent:</strong> {submittedNote}
                    </div>
                )}

                {errorMsg && (
                    <div className="prayer-feedback prayer-feedback--error" role="alert">
                        {errorMsg}
                    </div>
                )}

                <form onSubmit={handleSubmit} className="prayer-request-form" noValidate>
                    <div className="prayer-form-grid">
                        <div className="prayer-field">
                            <label htmlFor="prayer-name">Name</label>
                            <input
                                id="prayer-name"
                                type="text"
                                disabled={isAnonymous}
                                placeholder={isAnonymous ? 'Kept private • గుప్తంగా ఉంచబడింది' : 'Your name'}
                                value={requesterName}
                                onChange={handleNameChange}
                            />
                        </div>

                        <div className="prayer-field">
                            <label htmlFor="prayer-contact">Phone or Email (Optional)</label>
                            <input
                                id="prayer-contact"
                                type="text"
                                disabled={isAnonymous}
                                placeholder={
                                    isAnonymous
                                        ? 'Kept private • గుప్తంగా ఉంచబడింది'
                                        : 'Optional phone or email'
                                }
                                value={contactInfo}
                                onChange={handleContactChange}
                            />
                        </div>

                        <div className="prayer-field">
                            <label htmlFor="prayer-category">Prayer Category</label>
                            <select
                                id="prayer-category"
                                value={category}
                                onChange={handleCategoryChange}
                            >
                                {PRAYER_CATEGORIES.map((item) => (
                                    <option key={item.value} value={item.value}>
                                        {item.label}
                                    </option>
                                ))}
                            </select>
                        </div>
                    </div>

                    <div className="prayer-field">
                        <label htmlFor="prayer-message">Prayer Request *</label>
                        <textarea
                            id="prayer-message"
                            rows={4}
                            required
                            placeholder="Write what you would like us to pray for (English or తెలుగు)..."
                            value={prayerText}
                            onChange={handlePrayerTextChange}
                        />
                    </div>

                    <div className="prayer-submit-row">
                        <button
                            type="submit"
                            className="prayer-submit-btn"
                            disabled={submitting}
                        >
                            {submitting ? 'Sending Request...' : 'Send Prayer Request'}
                        </button>
                    </div>
                </form>
            </div>
        </section>
    );
}