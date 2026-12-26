/**
 * ============================================================================
 * @file src/screens/StudentDetail/NonBtcEligibilityPrompt.jsx
 * @description Inline eligibility checklist & acknowledgment card shown inside
 *              Section 1 (Course Enrollment) for non-BTC courses. Reads
 *              eligibility criteria, required qualification, document label, and
 *              fee schedule exclusively from DB-backed `dbEligibility` (no
 *              hardcoded course criteria or fee maps), and presents fees and
 *              requirements in plain, layman-friendly language.
 * ============================================================================
 */

import React from 'react';
import {
  MAX_ELIGIBLE_AGE,
  MIN_ELIGIBLE_AGE,
  isBtcCourse,
} from './StudentFormConstants';
import { hasSupportingDocument, isAgeInRange } from './studentFormValidation';

function normalizeDocLabel(rawLabel) {
  const clean = String(rawLabel || '').trim();
  if (!clean) return '';
  if (/^not\s+required\b/i.test(clean)) return '';
  return clean;
}

function parseFeeNumber(rawValue) {
  if (rawValue === null || rawValue === undefined || rawValue === '') return null;
  if (typeof rawValue === 'number') return Number.isFinite(rawValue) ? rawValue : null;
  const cleaned = String(rawValue).replace(/[^0-9.]/g, '');
  if (!cleaned) return null;
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : null;
}

function formatMoney(num, currencyPrefix) {
  if (num === null || num === undefined || !Number.isFinite(num)) return '';
  const formatted = Number.isInteger(num)
    ? num.toLocaleString('en-IN')
    : num.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return `${currencyPrefix}${formatted}/-`;
}

function qualificationMatchesDbRequirement(qualifications, requirementText) {
  const rows = Array.isArray(qualifications) ? qualifications : [];
  const completed = rows.filter(
    (q) => q && String(q.degree || '').trim() && String(q.year || '').trim()
  );
  if (completed.length === 0) return false;

  const req = String(requirementText || '').toLowerCase();
  if (!req) return true;

  const degrees = completed.map((q) => String(q.degree || '').toLowerCase());

  if (req.includes('m.th') || (req.includes('m.a.') && req.includes('m.div'))) {
    return degrees.some((d) =>
      ['pg', 'post', 'm.a', 'm.sc', 'm.com', 'm.div', 'm.th', 'ph.d'].some((k) =>
        d.includes(k)
      )
    );
  }
  if (req.includes('m.div') || req.includes('degree / b.th')) {
    return degrees.some((d) =>
      ['degree', 'b.th', 'pg', 'post', 'm.div', 'm.th', 'ph.d'].some((k) =>
        d.includes(k)
      )
    );
  }
  if (req.includes('12th') || req.includes('diploma')) {
    return degrees.some((d) =>
      ['12th', 'inter', 'diploma', 'degree', 'pg', 'post', 'b.th', 'm.div', 'm.th', 'ph.d'].some(
        (k) => d.includes(k)
      )
    );
  }
  return true;
}

export default function NonBtcEligibilityPrompt({
  course = '',
  dbEligibility = null,
  formData = {},
  acknowledged = false,
  onAcknowledgeChange,
  showValidationError = false,
  onJumpToSection,
  children,
}) {
  const trimmedCourse = String(course || '').trim();
  if (!trimmedCourse || isBtcCourse(trimmedCourse)) return null;

  const title =
    dbEligibility?.label || dbEligibility?.course_name || trimmedCourse;
  const requirement = String(
    dbEligibility?.requirement ?? dbEligibility?.eligibility_requirement ?? ''
  ).trim();
  const certLabel = normalizeDocLabel(
    dbEligibility?.supportingDocLabel ?? dbEligibility?.supporting_doc_label ?? ''
  );
  const minMinistryYears = Number(
    dbEligibility?.minMinistryYears ?? dbEligibility?.min_ministry_years ?? 0
  );

  const appFeeNum = parseFeeNumber(
    dbEligibility?.applicationFee ?? dbEligibility?.application_fee ?? null
  );
  const tuitionFeeNum = parseFeeNumber(
    dbEligibility?.monthlyTuitionFee ?? dbEligibility?.monthly_tuition_fee ?? null
  );
  const gradFeeNum = parseFeeNumber(
    dbEligibility?.graduationFee ?? dbEligibility?.graduation_fee ?? null
  );
  const totalFeeNum = parseFeeNumber(
    dbEligibility?.totalFee ??
      dbEligibility?.total_fee ??
      dbEligibility?.total_course_fee ??
      null
  );

  const currencyPrefix =
    String(dbEligibility?.currency || 'INR').toUpperCase() === 'INR'
      ? '₹'
      : `${String(dbEligibility?.currency || '').trim()} `;

  const ageMet = isAgeInRange(formData?.date_of_birth, formData?.age);
  const educationMet = qualificationMatchesDbRequirement(
    formData?.qualifications,
    requirement
  );
  const docMet = hasSupportingDocument(formData);

  const appPlusGrad =
    appFeeNum !== null && gradFeeNum !== null ? appFeeNum + gradFeeNum : null;
  const feeMismatchNote =
    totalFeeNum !== null && appPlusGrad !== null && totalFeeNum !== appPlusGrad
      ? `Note: Application (${formatMoney(appFeeNum, currencyPrefix)}) + Graduation (${formatMoney(
          gradFeeNum,
          currencyPrefix
        )}) = ${formatMoney(appPlusGrad, currencyPrefix)}, while the schedule lists Total Fee as ${formatMoney(
          totalFeeNum,
          currencyPrefix
        )}. Please confirm with the admissions office whether Monthly Tuition (${
          tuitionFeeNum !== null ? formatMoney(tuitionFeeNum, currencyPrefix) : 'as listed'
        }/month) is billed separately.`
      : '';

  const feeRows = [
    appFeeNum !== null && {
      key: 'app',
      label: 'Application Fee',
      when: 'At application',
      amount: formatMoney(appFeeNum, currencyPrefix),
      note: 'One-time processing fee to apply.',
    },
    gradFeeNum !== null && {
      key: 'grad',
      label: 'Graduation Fee',
      when: 'At completion',
      amount: formatMoney(gradFeeNum, currencyPrefix),
      note: 'One-time fee for degree/certificate issuance.',
    },
    tuitionFeeNum !== null && {
      key: 'tuition',
      label: 'Monthly Tuition',
      when: 'Every month',
      amount: `${formatMoney(tuitionFeeNum, currencyPrefix)} / mo`,
      note: 'Ongoing class fee; confirm if billed outside the total.',
    },
    totalFeeNum !== null && {
      key: 'total',
      label: 'Total Fee (Listed)',
      when: 'Course summary',
      amount: formatMoney(totalFeeNum, currencyPrefix),
      note: 'Schedule total shown in the database.',
    },
  ].filter(Boolean);

  const unmetItems = [
    !ageMet && {
      key: 'dob',
      label: `Date of Birth (Age ${MIN_ELIGIBLE_AGE}–${MAX_ELIGIBLE_AGE})`,
      tab: 'personal',
    },
    requirement &&
      !educationMet && {
        key: 'edu',
        label: `${requirement} & Year`,
        tab: 'education',
      },
    certLabel &&
      !docMet && {
        key: 'doc',
        label: certLabel,
        tab: 'ministry',
      },
  ].filter(Boolean);

  return (
    <div
      className="sfs-eligibility-rule-box sfs-row-gap"
      role="region"
      aria-label="Programme Eligibility Criteria"
    >
      <div className="sfs-eligibility-rule-top">
        <span className="sfs-eligibility-rule-badge">Eligibility Required</span>
        <span className="sfs-eligibility-rule-title">
          {title} — Plain-Language Guide
        </span>
      </div>

      {requirement && (
        <div className="sfs-eligibility-rule-main">
          <span className="sfs-eligibility-rule-kicker">Who Can Apply</span>
          <p className="sfs-eligibility-rule-text">
            You need a prior qualification of <strong>{requirement}</strong>, age between{' '}
            <strong>
              {MIN_ELIGIBLE_AGE} and {MAX_ELIGIBLE_AGE}
            </strong>
            {minMinistryYears > 0 ? (
              <>
                , and at least <strong>{minMinistryYears}+ years</strong> of ministry experience
              </>
            ) : null}
            .
          </p>
        </div>
      )}

      <div className="sfs-eligibility-rule-chips">
        <span className="sfs-rule-chip">
          Age {MIN_ELIGIBLE_AGE}–{MAX_ELIGIBLE_AGE} {ageMet ? '✓' : '•'}
        </span>
        {minMinistryYears > 0 && (
          <span className="sfs-rule-chip">
            Ministry Experience: {minMinistryYears}+ yrs
          </span>
        )}
        {requirement && (
          <span className="sfs-rule-chip">
            {requirement} {educationMet ? '✓' : '•'}
          </span>
        )}
        {certLabel && (
          <span className="sfs-rule-chip">
            {certLabel} {docMet ? '✓' : '•'}
          </span>
        )}
      </div>

      {feeRows.length > 0 && (
        <div className="sfs-fee-breakdown-box" aria-label="Course Fee Breakdown">
          <div className="sfs-eligibility-rule-kicker">Fees Explained Simply</div>
          <div className="sfs-fee-breakdown-grid">
            {feeRows.map((row) => (
              <div key={row.key} className="sfs-fee-breakdown-item">
                <div className="sfs-fee-breakdown-head">
                  <strong>{row.label}</strong>
                  <span>{row.amount}</span>
                </div>
                <div className="sfs-fee-breakdown-meta">
                  {row.when} — {row.note}
                </div>
              </div>
            ))}
          </div>
          {feeMismatchNote && (
            <p className="sfs-field-hint" role="note">
              {feeMismatchNote}
            </p>
          )}
        </div>
      )}

      {children}

      {unmetItems.length > 0 && (
        <div className="sfs-eligibility-checklist" role="status">
          <span className="sfs-checklist-title">Still needed for {title}:</span>
          <ul className="sfs-checklist-list">
            {unmetItems.map((item) => (
              <li key={item.key}>
                {item.label}
                {typeof onJumpToSection === 'function' && (
                  <>
                    {' '}
                    <button
                      type="button"
                      className="sfs-doc-link"
                      onClick={() => onJumpToSection(item.tab)}
                    >
                      Go to tab
                    </button>
                  </>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      <label className="sfs-eligibility-confirm">
        <input
          type="checkbox"
          checked={Boolean(acknowledged)}
          onChange={(e) => onAcknowledgeChange?.(e.target.checked)}
        />
        <span>
          I confirm I have reviewed the eligibility criteria and fee breakdown for{' '}
          <strong>{title}</strong>.
        </span>
      </label>

      {showValidationError && !acknowledged && (
        <div className="sfs-eligibility-alert is-error" role="alert">
          Please confirm the {title} eligibility requirements above before continuing.
        </div>
      )}
    </div>
  );
}