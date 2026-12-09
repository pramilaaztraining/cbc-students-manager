/**
 * ============================================================================
 * @file PrayerRequestSection.jsx
 * @description Prayer Request submission section for the Christ Bible College
 *              (CBC) Contact page. Features a top header bar, privacy toggle,
 *              deduplicated bilingual (pure English & pure Telugu) prayer
 *              categories with English-only keys, validation, and alerts.
 *              Strictly uses external CSS (PrayerRequestSection.css) with zero
 *              inline CSS and zero inline JSX arrow handlers.
 * ============================================================================
 */

import React, { useState } from 'react';
import './PrayerRequestSection.css';

/**
 * Master list of prayer categories with unique English-only `value` keys
 * and pure English • pure Telugu labels.
 */
const RAW_PRAYER_CATEGORIES = [
  {
    value: 'healing',
    label:
      'Healing & Strength for the Sick • అనారోగ్యంతో ఉన్నవారి స్వస్థత మరియు బలము కోసం',
  },
  {
    value: 'family',
    label:
      'Family Unity, Peace & Relationships • కుటుంబ ఐక్యత, శాంతి మరియు సంబంధాల కోసం',
  },
  {
    value: 'children_future',
    label:
      "Children's Education, Career & Future • పిల్లల చదువు, ఉద్యోగం, వివాహం మరియు భవిష్యత్తు కోసం",
  },
  {
    value: 'job_business',
    label:
      'Employment & Business Growth • ఉద్యోగం మరియు వ్యాపార అభివృద్ధి కోసం',
  },
  {
    value: 'financial_relief',
    label:
      'Financial Needs & Debt Relief • ఆర్థిక అవసరాలు మరియు అప్పుల నుండి విడుదల కోసం',
  },
  {
    value: 'ministry_studies',
    label:
      'Ministry & Bible Studies • పరిచర్య మరియు బైబిల్ అధ్యయనం కోసం',
  },
  {
    value: 'nation_churches',
    label:
      'Nation, Peace, Leaders & Churches • దేశం, శాంతి, నాయకులు మరియు సంఘాల కోసం',
  },
  {
    value: 'peace_of_mind',
    label:
      'Peace of Mind & Freedom from Fear • మానసిక ప్రశాంతత, భయం మరియు ఆందోళన నుండి విడుదల కోసం',
  },
  {
    value: 'marriage',
    label:
      'Marriage & Life Partner • వివాహం మరియు మంచి జీవిత భాగస్వామి కోసం',
  },
  {
    value: 'salvation',
    label:
      'Salvation of Loved Ones & New Believers • ప్రియమైన వారి మరియు కొత్త విశ్వాసుల ఆత్మీయ రక్షణ కోసం',
  },
  {
    value: 'church_evangelism',
    label:
      'Church Planting & Evangelism • సంఘ స్థాపన మరియు సువార్త పరిచర్య కోసం',
  },
  {
    value: 'exams_graduation',
    label:
      'Examinations & Ordination • పరీక్షలు మరియు అభిషేకం కోసం',
  },
  {
    value: 'guidance',
    label:
      'Divine Guidance & Provision • దైవ మార్గదర్శనం మరియు అవసరాల కోసం',
  },
  {
    value: 'thanksgiving',
    label:
      'Thanksgiving & Praise • కృతజ్ఞత మరియు స్తుతి కోసం',
  },
  {
    value: 'other',
    label:
      'General / Other Requests • ఇతర ప్రార్థన అంశములు',
  },
];

/**
 * Filters out any duplicate category entries by normalized `value` or `label`
 * so dropdown options never repeat.
 *
 * @param {Array<{ value: string, label: string }>} items
 * @returns {Array<{ value: string, label: string }>}
 */
function deduplicatePrayerCategories(items) {
  const seenValues = new Set();
  const seenLabels = new Set();

  return items.filter((item) => {
    const normValue = String(item?.value || '').trim().toLowerCase();
    const normLabel = String(item?.label || '').trim().toLowerCase();
    if (!normValue || !normLabel) return false;
    if (seenValues.has(normValue) || seenLabels.has(normLabel)) return false;

    seenValues.add(normValue);
    seenLabels.add(normLabel);
    return true;
  });
}

/** Deduplicated prayer category options rendered in the select dropdown. */
const PRAYER_CATEGORIES = deduplicatePrayerCategories(RAW_PRAYER_CATEGORIES);

/** Default selected category key matching the first item in PRAYER_CATEGORIES. */
const DEFAULT_CATEGORY = PRAYER_CATEGORIES[0]?.value || 'healing';

export default function PrayerRequestSection({ onSubmitRequest }) {
  // Form input states
  const [requesterName, setRequesterName] = useState('');
  const [contactInfo, setContactInfo] = useState('');
  const [category, setCategory] = useState(DEFAULT_CATEGORY);
  const [prayerText, setPrayerText] = useState('');
  const [isAnonymous, setIsAnonymous] = useState(false);

  // Request lifecycle and feedback banner states
  const [submitting, setSubmitting] = useState(false);
  const [submittedNote, setSubmittedNote] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  /**
   * Toggles anonymous/private mode and clears personal contact inputs
   * when privacy mode is turned on.
   */
  const handleAnonymousToggle = (e) => {
    const checked = e.target.checked;
    setIsAnonymous(checked);
    if (checked) {
      setRequesterName('');
      setContactInfo('');
    }
  };

  /** Updates the requester's name input state. */
  const handleNameChange = (e) => {
    setRequesterName(e.target.value);
  };

  /** Updates the optional phone or email contact input state. */
  const handleContactChange = (e) => {
    setContactInfo(e.target.value);
  };

  /** Updates the selected prayer category state. */
  const handleCategoryChange = (e) => {
    setCategory(e.target.value);
  };

  /** Updates the prayer request message textarea state. */
  const handlePrayerTextChange = (e) => {
    setPrayerText(e.target.value);
  };

  /**
   * Validates the prayer request message and submits the payload either to a
   * parent-supplied `onSubmitRequest` callback or directly to `/api/prayer-requests`.
   */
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
            data?.error ||
              'Could not submit your prayer request. Please try again.'
          );
        }
      }

      // Reset form fields and display confirmation banner
      setSubmittedNote(
        'Your prayer request has been received. Our prayer team at CBC will lift it up.'
      );
      setRequesterName('');
      setContactInfo('');
      setCategory(DEFAULT_CATEGORY);
      setPrayerText('');
      setIsAnonymous(false);
    } catch (err) {
      setErrorMsg(
        err?.message ||
          'Could not submit your prayer request. Please try again.'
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
        {/* Section Header & Privacy Toggle */}
        <div className="prayer-top-banner">
          <div>
            <span className="prayer-request-kicker">
              PRAYER &amp; INTERCESSION • ప్రార్థన అభ్యర్థనలు
            </span>
            <h2 id="prayer-request-heading">Submit a Prayer Request</h2>
            <p className="prayer-request-subtitle">
              Whether you are seeking healing, guidance, or strength for your
              family or ministry, submit your request below—our CBC prayer team
              will stand with you in prayer.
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

        {/* Submission Status & Validation Banners */}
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

        {/* Prayer Request Form */}
        <form onSubmit={handleSubmit} className="prayer-request-form" noValidate>
          <div className="prayer-form-grid">
            <div className="prayer-field">
              <label htmlFor="prayer-name">Name</label>
              <input
                id="prayer-name"
                type="text"
                disabled={isAnonymous}
                placeholder={
                  isAnonymous
                    ? 'Kept private • గుప్తంగా ఉంచబడింది'
                    : 'Your name'
                }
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