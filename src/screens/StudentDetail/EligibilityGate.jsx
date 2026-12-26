/**
 * ============================================================================
 * @file src/screens/StudentDetail/EligibilityGate.jsx
 * @description Pre-registration eligibility gate shown before opening the
 *              tabbed student form. Enforces course selection ("Course"),
 *              strictly numeric-only (digits 0–9) input for Years of Ministry
 *              Experience (BTC / C.Th), live age calculation & age 18–100 check
 *              via DobDatePicker for extended programmes, file/content
 *              verification via certificateVerifier.js (including WebP),
 *              guaranteed blob-URL cleanup via useObjectUrl, inline preview
 *              with key-forced remounting on file change, checklist, and
 *              hard-disabled CTA until every condition is satisfied.
 * ============================================================================
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import DobDatePicker from './DobDatePicker';
import {
  COURSE_OPTIONS,
  MAX_ELIGIBLE_AGE,
  MAX_MINISTRY_YEARS_EXCLUSIVE,
  MIN_ELIGIBLE_AGE,
  PENDING_BATCH_VALUE,
  calculateAgeFromDob,
  evaluateCourseEligibility,
  getCourseEligibilityRule,
  getMaxEligibleDob,
  getMinEligibleDob,
  isExtendedCourse,
  resolveMediaUrl,
} from './StudentFormConstants';
import {
  MAX_CERTIFICATE_SIZE_BYTES,
  formatFileSize,
  inspectCertificateFile,
} from './certificateVerifier';
import { hasSupportingDocument as hasSupportingDocumentInForm } from './studentFormValidation';
import { useObjectUrl } from '../../hooks/useObjectUrl';
import './EligibilityGate.css';

// Derived digit ceiling from MAX_MINISTRY_YEARS_EXCLUSIVE to avoid hardcoding lengths.
const MAX_MINISTRY_YEARS_DIGITS = String(
  Math.max(1, Number(MAX_MINISTRY_YEARS_EXCLUSIVE) - 1)
).length;
const UPLOAD_ATTACH_TIMEOUT_MS = 300;

const LAYMAN_UPLOAD_ISSUE_MESSAGE =
  "We couldn't attach your file because the form didn't accept it cleanly—it may be empty, too large (over 10 MB), a poster, study note, or export rather than an official certificate, or blocked by the browser before saving. Please rename it simply (like certificate.pdf), upload a clear PDF, JPG, PNG, or WebP copy, confirm you see the preview, and try again.";

const ALLOWED_NAVIGATION_KEYS = new Set([
  'Backspace',
  'Delete',
  'Tab',
  'Escape',
  'Enter',
  'ArrowLeft',
  'ArrowRight',
  'ArrowUp',
  'ArrowDown',
  'Home',
  'End',
]);

/**
 * Strips all non-digit characters and caps length to MAX_MINISTRY_YEARS_DIGITS.
 */
function sanitizeNumericOnly(rawValue) {
  return String(rawValue ?? '')
    .replace(/\D/g, '')
    .slice(0, MAX_MINISTRY_YEARS_DIGITS);
}

/**
 * Extracts a safe lowercase pathname from a URL or filename for preview detection.
 */
function getSafePath(target) {
  const raw = String(target || '').trim();
  if (!raw) return '';
  try {
    return new URL(raw, 'http://localhost').pathname.toLowerCase();
  } catch {
    return raw.split('?')[0].toLowerCase();
  }
}

export default function EligibilityGate({
  formData,
  isBatchLockedForGuest = false,
  isExistingRecord = false,
  courseOptions = COURSE_OPTIONS,
  courseCatalog = [],
  onFieldChange,
  onDobChange,
  onCertificateChange,
  onClearCertificate,
  onProceed,
}) {
  const [ministryYears, setMinistryYears] = useState(() =>
    formData?.ministry_experience_years != null
      ? String(formData.ministry_experience_years)
      : ''
  );
  const [eligibilityConfirmed, setEligibilityConfirmed] = useState(false);
  const [previewConfirmed, setPreviewConfirmed] = useState(false);
  const [proceedAttempted, setProceedAttempted] = useState(false);
  const [gateBlockedMessage, setGateBlockedMessage] = useState('');
  const [uploadAttachIssue, setUploadAttachIssue] = useState('');
  const [pendingSelectionName, setPendingSelectionName] = useState('');
  const [certInspection, setCertInspection] = useState(null);
  const [isInspectingCert, setIsInspectingCert] = useState(false);

  useEffect(() => {
    const incoming = formData?.ministry_experience_years;
    const normalized =
      incoming === undefined || incoming === null ? '' : String(incoming);
    setMinistryYears((prev) => (prev === normalized ? prev : normalized));
  }, [formData?.ministry_experience_years]);

  const activeRule = useMemo(() => {
    const rawCourse = String(formData?.course || '').trim();
    if (!rawCourse) return null;

    const rule = getCourseEligibilityRule(rawCourse);
    const catalogMatch = (Array.isArray(courseCatalog) ? courseCatalog : []).find(
      (row) => {
        if (!row || typeof row !== 'object') return false;
        const aliases = Array.isArray(row.course_aliases) ? row.course_aliases : [];
        const names = [
          row.course_name,
          row.title,
          row.course_code,
          row.track_key,
          row.value,
          ...aliases,
        ];
        return names.some(
          (n) => String(n || '').trim().toLowerCase() === rawCourse.toLowerCase()
        );
      }
    );

    if (rule) {
      return {
        ...rule,
        label:
          catalogMatch?.course_name ||
          catalogMatch?.title ||
          rule.label ||
          rawCourse,
        requirement:
          catalogMatch?.eligibility_requirement ||
          rule.requirement ||
          'Eligibility criteria apply.',
        certificateLabel:
          catalogMatch?.supporting_doc_label ||
          rule.certificateLabel ||
          'Supporting Document',
        minMinistryYears:
          catalogMatch?.min_ministry_years ?? rule.minMinistryYears ?? 0,
        requiresMinistryExperience: Boolean(
          catalogMatch?.min_ministry_years > 0 || rule.requiresMinistryExperience
        ),
      };
    }

    if (catalogMatch) {
      const minYrs = Number(catalogMatch.min_ministry_years ?? 0);
      return {
        label: catalogMatch.course_name || catalogMatch.title || rawCourse,
        requirement:
          catalogMatch.eligibility_requirement ||
          'Meet course admission requirements.',
        certificateLabel:
          catalogMatch.supporting_doc_label || 'Supporting Document',
        minMinistryYears: minYrs,
        requiresMinistryExperience: minYrs > 0,
      };
    }

    return {
      label: rawCourse,
      requirement: 'Meet course admission requirements.',
      certificateLabel: 'Supporting Document',
      minMinistryYears: 0,
      requiresMinistryExperience: false,
    };
  }, [formData?.course, courseCatalog]);

  const showExtendedCourseFields = isExtendedCourse(formData?.course);
  const minEligibleDob = useMemo(() => getMinEligibleDob(), []);
  const maxEligibleDob = useMemo(() => getMaxEligibleDob(), []);

  const activeCertFile =
    formData?.education_document instanceof File
      ? formData.education_document
      : formData?.aadhar_card instanceof File
        ? formData.aadhar_card
        : null;

  const existingCertUrl = useMemo(() => {
    const candidates = [
      formData?.education_doc_url,
      formData?.aadhar_card_url,
      formData?.document_url,
      formData?.supporting_doc_url,
    ];
    const found = candidates.find(
      (val) => typeof val === 'string' && val.trim() !== ''
    );
    return found ? found.trim() : '';
  }, [
    formData?.education_doc_url,
    formData?.aadhar_card_url,
    formData?.document_url,
    formData?.supporting_doc_url,
  ]);

  // Reset confirmation checkboxes when switching between existing server documents.
  useEffect(() => {
    if (!activeCertFile && existingCertUrl) {
      setPreviewConfirmed(false);
      setEligibilityConfirmed(false);
    }
  }, [activeCertFile, existingCertUrl]);

  // Manage object URL creation and deterministic revocation via useObjectUrl.
  const blobPreviewUrl = useObjectUrl(activeCertFile);
  const prevCertFileRef = useRef(null);

  useEffect(() => {
    if (prevCertFileRef.current !== activeCertFile) {
      prevCertFileRef.current = activeCertFile;
      if (activeCertFile) {
        setUploadAttachIssue('');
        setPendingSelectionName('');
      }
    }
  }, [activeCertFile]);

  // Surface a friendly error if the browser/parent fails to attach a selected file in time.
  useEffect(() => {
    if (!pendingSelectionName || activeCertFile) return undefined;
    const timer = setTimeout(() => {
      setUploadAttachIssue(LAYMAN_UPLOAD_ISSUE_MESSAGE);
    }, UPLOAD_ATTACH_TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, [pendingSelectionName, activeCertFile]);

  const previewUrl =
    blobPreviewUrl || (existingCertUrl ? resolveMediaUrl(existingCertUrl) : '');

  const previewPath = getSafePath(previewUrl || activeCertFile?.name || '');

  const isPdfPreview =
    activeCertFile?.type === 'application/pdf' || previewPath.endsWith('.pdf');

  const isImagePreview =
    Boolean(activeCertFile?.type?.startsWith('image/')) ||
    /\.(png|jpe?g|webp|gif)$/.test(previewPath);

  // Run asynchronous binary-header and PDF keyword verification on newly selected files.
  useEffect(() => {
    let cancelled = false;
    if (!activeCertFile) {
      setCertInspection(null);
      setIsInspectingCert(false);
      return () => {
        cancelled = true;
      };
    }

    setIsInspectingCert(true);
    setPreviewConfirmed(false);
    setEligibilityConfirmed(false);
    inspectCertificateFile(activeCertFile, activeRule?.certificateLabel || '')
      .then((result) => {
        if (!cancelled) setCertInspection(result);
      })
      .catch(() => {
        if (!cancelled) {
          setCertInspection({
            status: 'warning',
            reasons: [],
            warnings: [LAYMAN_UPLOAD_ISSUE_MESSAGE],
            signals: {},
          });
        }
      })
      .finally(() => {
        if (!cancelled) setIsInspectingCert(false);
      });

    return () => {
      cancelled = true;
    };
  }, [activeCertFile, activeRule?.certificateLabel]);

  const computedAgeStr = useMemo(() => {
    const fromDob = calculateAgeFromDob(formData?.date_of_birth);
    if (fromDob !== '') return fromDob;
    const rawAge = String(formData?.age ?? '').trim();
    return rawAge !== '' && Number.isFinite(Number(rawAge)) ? rawAge : '';
  }, [formData?.date_of_birth, formData?.age]);

  const computedAgeNum = computedAgeStr !== '' ? Number(computedAgeStr) : null;
  const isAgeEligible =
    computedAgeNum !== null &&
    Number.isFinite(computedAgeNum) &&
    computedAgeNum >= MIN_ELIGIBLE_AGE &&
    computedAgeNum <= MAX_ELIGIBLE_AGE;

  const hasCertificate =
    Boolean(activeCertFile || existingCertUrl) ||
    hasSupportingDocumentInForm(formData);
  const selectedCertName =
    activeCertFile?.name ||
    (existingCertUrl ? existingCertUrl.split('/').pop() : '');
  const certSizeLabel = activeCertFile ? formatFileSize(activeCertFile.size) : '';

  const trimmedYears = String(ministryYears ?? '').trim();
  const parsedYears = Number(trimmedYears);
  const minRequiredYears = activeRule?.minMinistryYears ?? 0;

  const hasInvalidMinistryYears =
    Boolean(activeRule?.requiresMinistryExperience) &&
    trimmedYears !== '' &&
    (!/^\d+$/.test(trimmedYears) ||
      !Number.isFinite(parsedYears) ||
      parsedYears < minRequiredYears ||
      parsedYears >= MAX_MINISTRY_YEARS_EXCLUSIVE);

  const ministryYearsError = !activeRule?.requiresMinistryExperience
    ? ''
    : trimmedYears === ''
      ? proceedAttempted
        ? `Enter at least ${minRequiredYears} years of ministry experience.`
        : ''
      : !/^\d+$/.test(trimmedYears)
        ? 'Enter numbers only (0–9).'
        : !Number.isFinite(parsedYears)
          ? 'Enter a valid number of years.'
          : parsedYears < minRequiredYears
            ? `At least ${minRequiredYears} years of ministry experience is required.`
            : parsedYears >= MAX_MINISTRY_YEARS_EXCLUSIVE
              ? `Must be less than ${MAX_MINISTRY_YEARS_EXCLUSIVE} years.`
              : '';

  const eligibility = useMemo(
    () =>
      evaluateCourseEligibility({
        course: formData?.course,
        dateOfBirth: formData?.date_of_birth,
        batch: isBatchLockedForGuest ? PENDING_BATCH_VALUE : formData?.batch,
        ministryYears,
        eligibilityConfirmed,
        hasCertificate,
        isExistingRecord,
        qualifications: formData?.qualifications,
      }),
    [
      formData?.course,
      formData?.date_of_birth,
      formData?.batch,
      formData?.qualifications,
      ministryYears,
      eligibilityConfirmed,
      hasCertificate,
      isBatchLockedForGuest,
      isExistingRecord,
    ]
  );

  const hasCertHardError = certInspection?.status === 'error';
  const requiresPreviewCheck = hasCertificate && !isExistingRecord;

  const isGateEligible = Boolean(
    activeRule &&
      eligibility.eligible &&
      !hasInvalidMinistryYears &&
      !hasCertHardError &&
      !isInspectingCert &&
      (!requiresPreviewCheck || previewConfirmed)
  );

  const checklistItems = useMemo(() => {
    if (!activeRule) return [];
    const items = [];

    if (showExtendedCourseFields) {
      items.push({
        key: 'dob',
        done: isAgeEligible,
        label: `Enter Date of Birth (age ${MIN_ELIGIBLE_AGE}–${MAX_ELIGIBLE_AGE})`,
      });
    }

    if (activeRule.requiresMinistryExperience) {
      const yearsOk =
        trimmedYears !== '' &&
        !hasInvalidMinistryYears &&
        parsedYears >= minRequiredYears;
      items.push({
        key: 'ministry',
        done: yearsOk,
        label: `Enter ministry experience (${minRequiredYears}+ years)`,
      });
    }

    items.push({
      key: 'cert',
      done: hasCertificate && !hasCertHardError && !isInspectingCert,
      label: `Upload ${activeRule.certificateLabel}`,
    });

    if (requiresPreviewCheck) {
      items.push({
        key: 'preview',
        done: previewConfirmed && !hasCertHardError,
        label: 'Check the document preview',
      });
    }

    items.push({
      key: 'confirm',
      done: eligibilityConfirmed,
      label: 'Tick the eligibility confirmation box',
    });

    return items;
  }, [
    activeRule,
    showExtendedCourseFields,
    isAgeEligible,
    trimmedYears,
    hasInvalidMinistryYears,
    parsedYears,
    minRequiredYears,
    hasCertificate,
    hasCertHardError,
    isInspectingCert,
    requiresPreviewCheck,
    previewConfirmed,
    eligibilityConfirmed,
  ]);

  const remainingChecklist = checklistItems.filter((item) => !item.done);

  const handleCourseSelect = (e) => {
    setEligibilityConfirmed(false);
    setPreviewConfirmed(false);
    setProceedAttempted(false);
    setMinistryYears('');
    setGateBlockedMessage('');
    setUploadAttachIssue('');
    setPendingSelectionName('');
    onFieldChange?.(e);
  };

  const handleDobInputChange = (e) => {
    const nextVal = e.target.value;
    setGateBlockedMessage('');

    if (!nextVal) {
      onDobChange?.(e);
      return;
    }

    if (nextVal < minEligibleDob || nextVal > maxEligibleDob) {
      setGateBlockedMessage(
        `Only ages ${MIN_ELIGIBLE_AGE}–${MAX_ELIGIBLE_AGE} are allowed (${minEligibleDob} to ${maxEligibleDob}).`
      );
      const fallback =
        formData?.date_of_birth &&
        formData.date_of_birth >= minEligibleDob &&
        formData.date_of_birth <= maxEligibleDob
          ? formData.date_of_birth
          : '';
      onDobChange?.({ target: { name: 'date_of_birth', value: fallback } });
      return;
    }

    onDobChange?.(e);
  };

  const handleMinistryYearsKeyDown = (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (ALLOWED_NAVIGATION_KEYS.has(e.key)) return;
    if (!/^[0-9]$/.test(e.key)) e.preventDefault();
  };

  const handleMinistryYearsPaste = (e) => {
    e.preventDefault();
    const digitsOnly = sanitizeNumericOnly(e.clipboardData?.getData('text') || '');
    setMinistryYears(digitsOnly);
    setGateBlockedMessage('');
    const nextNum = Number(digitsOnly);
    if (
      activeRule?.requiresMinistryExperience &&
      digitsOnly !== '' &&
      (!Number.isFinite(nextNum) ||
        nextNum < minRequiredYears ||
        nextNum >= MAX_MINISTRY_YEARS_EXCLUSIVE)
    ) {
      setEligibilityConfirmed(false);
    }
  };

  const handleMinistryYearsChange = (e) => {
    const digitsOnly = sanitizeNumericOnly(e.target.value);
    setMinistryYears(digitsOnly);
    setGateBlockedMessage('');
    const nextNum = Number(digitsOnly);
    if (
      activeRule?.requiresMinistryExperience &&
      digitsOnly !== '' &&
      (!Number.isFinite(nextNum) ||
        nextNum < minRequiredYears ||
        nextNum >= MAX_MINISTRY_YEARS_EXCLUSIVE)
    ) {
      setEligibilityConfirmed(false);
    }
  };

  const handleCertificateFile = (e) => {
    const chosenFile = e.target?.files?.[0];
    setGateBlockedMessage('');
    setEligibilityConfirmed(false);
    setPreviewConfirmed(false);

    if (!chosenFile) {
      setPendingSelectionName('');
      setUploadAttachIssue(LAYMAN_UPLOAD_ISSUE_MESSAGE);
      return;
    }

    setPendingSelectionName(chosenFile.name);
    setUploadAttachIssue('');

    try {
      onCertificateChange?.(e);
    } catch {
      setUploadAttachIssue(LAYMAN_UPLOAD_ISSUE_MESSAGE);
    }
  };

  const handleProceedClick = () => {
    setProceedAttempted(true);
    if (!isGateEligible) {
      const reason =
        (isInspectingCert && 'Please wait while we finish checking your file.') ||
        (hasCertHardError && LAYMAN_UPLOAD_ISSUE_MESSAGE) ||
        (!hasCertificate && uploadAttachIssue) ||
        (requiresPreviewCheck && !previewConfirmed
          ? 'Please review the preview above and tick the box to confirm it is your certificate.'
          : null) ||
        eligibility.reasons[0] ||
        'Please finish the remaining items above before starting the form.';
      setGateBlockedMessage(reason);
      return;
    }
    setGateBlockedMessage('');
    onProceed?.({
      ministryYears: activeRule?.requiresMinistryExperience ? parsedYears : null,
      eligibilityConfirmed: true,
    });
  };

  const resolvedCourseOptions = Array.isArray(courseOptions)
    ? courseOptions
    : COURSE_OPTIONS;

  return (
    <section
      className="sfs-category-card sfs-eligibility-gate"
      aria-label="Pre-Registration Eligibility Check"
    >
      <div className="sfs-category-header">
        <h3 className="sfs-category-title">
          Quick Eligibility Check Before You Start
        </h3>
        <span className="sfs-category-hint">Takes under 1 minute</span>
      </div>

      <div className={activeRule ? 'sfs-grid-2' : 'sfs-grid-1'}>
        <div className="sfs-field">
          <label className="sfs-label" htmlFor="gate-course-select">
            Course <span className="sfs-req">*</span>
          </label>
          <select
            id="gate-course-select"
            name="course"
            value={formData?.course || ''}
            onChange={handleCourseSelect}
            className="sfs-input"
          >
            <option value="">Select Course...</option>
            {resolvedCourseOptions.map((courseItem) => {
              const courseValue =
                typeof courseItem === 'string'
                  ? courseItem
                  : courseItem?.code || courseItem?.value || '';
              const courseLabel =
                typeof courseItem === 'string'
                  ? courseItem === 'BTC'
                    ? 'BTC / C.Th (Certificate in Theology)'
                    : courseItem
                  : courseItem?.label || courseValue;
              if (!courseValue) return null;
              return (
                <option key={courseValue} value={courseValue}>
                  {courseLabel}
                </option>
              );
            })}
          </select>
        </div>

        {showExtendedCourseFields && (
          <div className="sfs-field">
            <label className="sfs-label" htmlFor="gate-dob-input">
              Date of Birth{' '}
              <span className="sfs-req">
                * (Age {MIN_ELIGIBLE_AGE}–{MAX_ELIGIBLE_AGE})
              </span>
            </label>
            <DobDatePicker
              id="gate-dob-input"
              name="date_of_birth"
              min={minEligibleDob}
              max={maxEligibleDob}
              value={formData?.date_of_birth || ''}
              onChange={handleDobInputChange}
              hasError={Boolean(formData?.date_of_birth && !isAgeEligible)}
            />
            {computedAgeStr !== '' && (
              <span
                className={`sfs-eligibility-age-badge ${
                  isAgeEligible ? '' : 'is-ineligible'
                }`}
                role="status"
                aria-live="polite"
              >
                Age: {computedAgeStr} years
                {isAgeEligible
                  ? ' — Eligible'
                  : ` — Must be ${MIN_ELIGIBLE_AGE}–${MAX_ELIGIBLE_AGE}`}
              </span>
            )}
          </div>
        )}

        {activeRule?.requiresMinistryExperience && (
          <div className="sfs-field">
            <label className="sfs-label" htmlFor="gate-ministry-years">
              Years of Ministry Experience{' '}
              <span className="sfs-req">
                * ({minRequiredYears}–{MAX_MINISTRY_YEARS_EXCLUSIVE - 1} yrs)
              </span>
            </label>
            <input
              id="gate-ministry-years"
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              maxLength={MAX_MINISTRY_YEARS_DIGITS}
              autoComplete="off"
              value={ministryYears}
              onKeyDown={handleMinistryYearsKeyDown}
              onPaste={handleMinistryYearsPaste}
              onChange={handleMinistryYearsChange}
              placeholder={`e.g., ${minRequiredYears}`}
              aria-invalid={Boolean(ministryYearsError)}
              className={`sfs-input ${ministryYearsError ? 'sfs-input-error' : ''}`}
            />
            {ministryYearsError && (
              <span className="sfs-error-text" role="alert">
                {ministryYearsError}
              </span>
            )}
          </div>
        )}
      </div>

      {activeRule && (
        <>
          <div
            className="sfs-eligibility-rule-box"
            role="region"
            aria-label="Course Eligibility Summary"
          >
            <div className="sfs-eligibility-rule-top">
              <span className="sfs-eligibility-rule-badge">Eligibility Criteria</span>
              <span className="sfs-eligibility-rule-title">{activeRule.label}</span>
            </div>

            <div className="sfs-eligibility-rule-main">
              <span className="sfs-eligibility-rule-kicker">Admission Requirement</span>
              <p className="sfs-eligibility-rule-text">{activeRule.requirement}</p>
            </div>

            <div className="sfs-eligibility-rule-chips">
              <span className="sfs-rule-chip">
                Document: {activeRule.certificateLabel}
              </span>
              {showExtendedCourseFields && (
                <span className="sfs-rule-chip">
                  Age: {MIN_ELIGIBLE_AGE}–{MAX_ELIGIBLE_AGE} years
                </span>
              )}
              {activeRule.requiresMinistryExperience && (
                <span className="sfs-rule-chip">
                  Ministry: {minRequiredYears}–{MAX_MINISTRY_YEARS_EXCLUSIVE - 1} yrs
                </span>
              )}
            </div>
          </div>

          <div className="sfs-field">
            <label className="sfs-label">
              Upload {activeRule.certificateLabel} <span className="sfs-req">*</span>
            </label>
            <div className="sfs-upload-box">
              <div className="sfs-upload-controls">
                <div className="sfs-upload-btn-row">
                  <label className="sfs-upload-btn">
                    Upload Certificate
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,application/pdf"
                      onChange={handleCertificateFile}
                      hidden
                    />
                  </label>
                  {hasCertificate && typeof onClearCertificate === 'function' && (
                    <button
                      type="button"
                      className="sfs-clear-file-btn"
                      onClick={() => {
                        setPreviewConfirmed(false);
                        setCertInspection(null);
                        setUploadAttachIssue('');
                        setPendingSelectionName('');
                        onClearCertificate();
                      }}
                    >
                      Remove
                    </button>
                  )}
                </div>
                <span className="sfs-file-status">
                  {isInspectingCert
                    ? `Checking ${selectedCertName}...`
                    : selectedCertName || 'No file chosen yet'}
                  {certSizeLabel ? ` (${certSizeLabel})` : ''}
                </span>
                <span className="sfs-upload-format-hint">
                  PDF, JPG, PNG, or WebP up to {formatFileSize(MAX_CERTIFICATE_SIZE_BYTES)} •
                  Qualification details are entered on the Education tab
                </span>
              </div>
            </div>

            {hasCertificate && previewUrl && (
              <div className="sfs-cert-preview-card">
                <div className="sfs-cert-preview-head">
                  <span>Preview: {selectedCertName}</span>
                  <div className="sfs-cert-preview-meta">
                    {certSizeLabel && (
                      <span className="sfs-cert-meta-pill">{certSizeLabel}</span>
                    )}
                    {certInspection?.signals?.pageCount != null && (
                      <span className="sfs-cert-meta-pill">
                        {certInspection.signals.pageCount} page(s)
                      </span>
                    )}
                    <a
                      href={previewUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="sfs-cert-open-link"
                    >
                      Open
                    </a>
                  </div>
                </div>
                {isImagePreview && (
                  <img
                    key={previewUrl}
                    src={previewUrl}
                    alt="Uploaded certificate preview"
                    className="sfs-cert-preview-img"
                  />
                )}
                {isPdfPreview && (
                  <iframe
                    key={previewUrl}
                    src={previewUrl}
                    title="Uploaded certificate PDF preview"
                    className="sfs-cert-preview-frame"
                  />
                )}
              </div>
            )}
          </div>

          {uploadAttachIssue && !hasCertificate && (
            <div className="sfs-eligibility-alert is-error" role="alert">
              <strong>File not attached:</strong> {uploadAttachIssue}
            </div>
          )}

          {hasCertHardError && (
            <div className="sfs-eligibility-alert is-error" role="alert">
              <strong>File not accepted:</strong>{' '}
              {certInspection?.reasons?.join(' ') || LAYMAN_UPLOAD_ISSUE_MESSAGE}
            </div>
          )}

          {certInspection?.warnings?.length > 0 && (
            <div className="sfs-eligibility-alert is-warning" role="status">
              <strong>Quick check:</strong> {certInspection.warnings.join(' ')}
            </div>
          )}

          {requiresPreviewCheck && (
            <label
              className={`sfs-eligibility-confirm ${
                hasCertHardError || isInspectingCert ? 'is-disabled' : ''
              }`}
            >
              <input
                type="checkbox"
                checked={previewConfirmed}
                disabled={hasCertHardError || isInspectingCert}
                onChange={(e) => {
                  setGateBlockedMessage('');
                  setPreviewConfirmed(e.target.checked);
                }}
              />
              <span>
                I checked the preview above — this is my{' '}
                <strong>{activeRule.certificateLabel}</strong> (not a poster, report,
                study note, invoice, or unrelated file).
              </span>
            </label>
          )}

          <label
            className={`sfs-eligibility-confirm ${
              hasInvalidMinistryYears ? 'is-disabled' : ''
            }`}
          >
            <input
              type="checkbox"
              checked={eligibilityConfirmed}
              disabled={hasInvalidMinistryYears}
              onChange={(e) => {
                setGateBlockedMessage('');
                setEligibilityConfirmed(e.target.checked);
              }}
            />
            <span>
              I meet the <strong>{activeRule.requirement}</strong> rule for{' '}
              <strong>{activeRule.label}</strong> and uploaded a clear copy.
            </span>
          </label>
        </>
      )}

      <div className="sfs-eligibility-notices">
        {proceedAttempted && gateBlockedMessage ? (
          <div className="sfs-eligibility-alert is-error" role="alert">
            <strong>Almost there:</strong> {gateBlockedMessage}
          </div>
        ) : (
          activeRule &&
          remainingChecklist.length > 0 && (
            <div className="sfs-eligibility-checklist" role="status">
              <span className="sfs-checklist-title">To continue:</span>
              <ul className="sfs-checklist-list">
                {remainingChecklist.map((item) => (
                  <li key={item.key}>{item.label}</li>
                ))}
              </ul>
            </div>
          )
        )}
      </div>

      <div className="sfs-eligibility-actions">
        <button
          type="button"
          className={`sfs-submit-btn ${!isGateEligible ? 'is-disabled-gate' : ''}`}
          disabled={!isGateEligible}
          onClick={handleProceedClick}
          aria-disabled={!isGateEligible}
        >
          Validate &amp; Start Application Form →
        </button>
      </div>
    </section>
  );
}