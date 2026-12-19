import React from 'react';
import { evaluateEligibility } from '../utils/courseEligibility';
import './EligibilityCheckBox.css';

export default function EligibilityCheckBox({
  course,
  checkedIds = [],
  onToggleRequirement,
  confirmed = false,
  onToggleConfirmed,
  isAdminOverride = false,
  onToggleAdminOverride,
  canOverride = false,
}) {
  if (!course) return null;

  const { status, missingCount, totalCount, rule } = evaluateEligibility(
    course,
    checkedIds
  );
  if (!rule) return null;

  const isReady = status === 'eligible' && confirmed;

  return (
    <div className="cbc-elig-card" role="region" aria-label="Course Eligibility Check">
      <div className="cbc-elig-header">
        <div>
          <h4 className="cbc-elig-title">Eligibility Check — {course}</h4>
          <p className="cbc-elig-summary">{rule.summary}</p>
        </div>
        <span
          className={`cbc-elig-badge ${
            isReady ? 'is-ok' : isAdminOverride ? 'is-override' : 'is-warn'
          }`}
        >
          {isReady
            ? 'Eligible & Confirmed'
            : isAdminOverride
              ? 'Admin Override'
              : `${totalCount - missingCount}/${totalCount} Checked`}
        </span>
      </div>

      <ul className="cbc-elig-list">
        {rule.requirements.map((req) => {
          const checked = checkedIds.includes(req.id);
          return (
            <li key={req.id}>
              <label className="cbc-elig-item">
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => onToggleRequirement(req.id)}
                />
                <span>{req.label}</span>
              </label>
            </li>
          );
        })}
      </ul>

      <label className="cbc-elig-confirm">
        <input
          type="checkbox"
          checked={confirmed}
          disabled={status !== 'eligible'}
          onChange={(e) => onToggleConfirmed(e.target.checked)}
        />
        <span>
          I confirm I meet all eligibility requirements for <strong>{course}</strong>{' '}
          and my submitted documents will match.
        </span>
      </label>

      {canOverride && !isReady && (
        <label className="cbc-elig-override">
          <input
            type="checkbox"
            checked={isAdminOverride}
            onChange={(e) => onToggleAdminOverride(e.target.checked)}
          />
          <span>Staff override: allow registration pending verification</span>
        </label>
      )}
    </div>
  );
}