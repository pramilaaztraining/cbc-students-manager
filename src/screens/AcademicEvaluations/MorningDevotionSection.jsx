/**
 * ============================================================================
 * @file MorningDevotionSection.jsx
 * @description Renders bilingual English & Telugu checkboxes for Morning
 *              Devotion duties (Preaching, Hosting, Singing) and a bounded
 *              (0–20) attendance score input, supporting read-only student view
 *              and zero inline CSS.
 * ============================================================================
 */

import React from 'react';
import './MorningDevotionSection.css';

export default function MorningDevotionSection({
  devotion,
  onChange,
  readOnly = false,
}) {
  const scoreId = 'morning-devotion-attendance-score';

  return (
    <div className="devotion-card">
      <h3 className="devotion-title">
        Practical - Morning Devotion{' '}
        <span className="devotion-telugu-text">
          (ఉదయం ప్రార్థనా ఆరాధన ప్రాక్టికల్స్)
        </span>
      </h3>
      <p className="devotion-subtitle">
        {readOnly
          ? 'Recorded participation in morning devotion duties and attendance score.'
          : 'Record participation in morning devotion duties and attendance scoring.'}
      </p>

      <div className="devotion-grid">
        {/* Duties Checkboxes */}
        <div className="devotion-checkboxes-group">
          <label
            className={`devotion-checkbox-label ${readOnly ? 'is-readonly' : ''}`}
          >
            <input
              type="checkbox"
              checked={!!devotion?.preaching}
              disabled={readOnly}
              onChange={(e) => onChange('preaching', e.target.checked)}
            />
            <span>Preaching / ప్రసంగం</span>
          </label>

          <label
            className={`devotion-checkbox-label ${readOnly ? 'is-readonly' : ''}`}
          >
            <input
              type="checkbox"
              checked={!!devotion?.hosting}
              disabled={readOnly}
              onChange={(e) => onChange('hosting', e.target.checked)}
            />
            <span>Hosting / నిర్వహణ</span>
          </label>

          <label
            className={`devotion-checkbox-label ${readOnly ? 'is-readonly' : ''}`}
          >
            <input
              type="checkbox"
              checked={!!devotion?.singing}
              disabled={readOnly}
              onChange={(e) => onChange('singing', e.target.checked)}
            />
            <span>Singing / పాటలు</span>
          </label>
        </div>

        {/* Attendance Score Input (0–20) */}
        <div className="devotion-score-group">
          <label htmlFor={scoreId} className="devotion-score-label">
            Attendance Score / Marks (0-20):
          </label>
          <input
            id={scoreId}
            type="number"
            min="0"
            max="20"
            value={devotion?.attendance_score ?? 0}
            disabled={readOnly}
            onChange={(e) => {
              const raw = e.target.value;
              if (raw === '') {
                onChange('attendance_score', 0);
                return;
              }
              const clamped = Math.min(20, Math.max(0, Number(raw)));
              onChange('attendance_score', Number.isNaN(clamped) ? 0 : clamped);
            }}
            className="devotion-score-input"
          />
        </div>
      </div>
    </div>
  );
}