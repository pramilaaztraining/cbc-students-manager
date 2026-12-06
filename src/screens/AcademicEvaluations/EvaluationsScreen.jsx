/**
 * ============================================================================
 * @file EvaluationsScreen.jsx
 * @description Standalone Practical Morning Devotion & Academic Evaluations
 *              save view supporting bilingual labels and formatted Roll No /
 *              Student ID display.
 * ============================================================================
 */

import React from 'react';
import './EvaluationsScreen.css';

export default function EvaluationsScreen({
  selectedStudentId,
  selectedRollNo = '',
  evalData,
  setEvalData,
  handleSubmit,
  readOnly = false,
  submitting = false,
}) {
  const devotion = evalData?.morning_devotion || {
    preaching: false,
    hosting: false,
    singing: false,
    attendance_score: 0,
  };

  const handleDevotionChange = (field, value) => {
    if (readOnly) return;
    setEvalData((prev) => ({
      ...prev,
      morning_devotion: {
        ...(prev?.morning_devotion || {
          preaching: false,
          hosting: false,
          singing: false,
          attendance_score: 0,
        }),
        [field]: value,
      },
    }));
  };

  const scoreInputId = 'eval-screen-devotion-score';
  const displayIdentifier =
    selectedRollNo || (selectedStudentId ? `#${selectedStudentId}` : '');

  return (
    <div className="evaluations-container">
      {/* Practical - Morning Devotion */}
      <div className="devotion-practical-card">
        <h3 className="devotion-practical-title">
          🌅 Practical - Morning Devotion{' '}
          <span className="telugu-subtext">
            (ఉదయం ప్రార్థనా ఆరాధన ప్రాక్టికల్స్)
          </span>
        </h3>
        <p className="devotion-practical-subtitle">
          Record participation in morning devotion duties and attendance scoring.
        </p>

        <div className="devotion-grid">
          {/* Duties Checkboxes */}
          <div className="devotion-checkboxes">
            <label className="devotion-checkbox-label">
              <input
                type="checkbox"
                checked={Boolean(devotion.preaching)}
                disabled={readOnly}
                onChange={(e) => handleDevotionChange('preaching', e.target.checked)}
              />
              <span>Preaching / ప్రసంగం</span>
            </label>

            <label className="devotion-checkbox-label">
              <input
                type="checkbox"
                checked={Boolean(devotion.hosting)}
                disabled={readOnly}
                onChange={(e) => handleDevotionChange('hosting', e.target.checked)}
              />
              <span>Hosting / నిర్వహణ</span>
            </label>

            <label className="devotion-checkbox-label">
              <input
                type="checkbox"
                checked={Boolean(devotion.singing)}
                disabled={readOnly}
                onChange={(e) => handleDevotionChange('singing', e.target.checked)}
              />
              <span>Singing / పాటలు</span>
            </label>
          </div>

          {/* Attendance Marks Input */}
          <div className="devotion-attendance-box">
            <label htmlFor={scoreInputId}>Attendance Score / Marks (0-20):</label>
            <input
              id={scoreInputId}
              type="number"
              min="0"
              max="20"
              value={devotion.attendance_score ?? 0}
              disabled={readOnly}
              onChange={(e) => {
                const raw = e.target.value;
                if (raw === '') {
                  handleDevotionChange('attendance_score', 0);
                  return;
                }
                const clamped = Math.min(20, Math.max(0, Number(raw)));
                handleDevotionChange(
                  'attendance_score',
                  Number.isNaN(clamped) ? 0 : clamped
                );
              }}
              className="devotion-attendance-input"
            />
          </div>
        </div>
      </div>

      {/* Main Save Button */}
      {!readOnly && (
        <div className="save-eval-footer">
          <button
            type="button"
            onClick={handleSubmit}
            disabled={submitting}
            className="save-eval-btn"
          >
            {submitting
              ? 'Saving Evaluations...'
              : `Save Academic Evaluations ${
                  displayIdentifier ? `(${displayIdentifier})` : ''
                }`}
          </button>
        </div>
      )}
    </div>
  );
}