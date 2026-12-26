/**
 * ============================================================================
 * @file StudentOfficeUseSection.jsx
 * @description Admin-only "Office Use Only" section for StudentFormScreen:
 *              - BTC: hides Application Fee Received, Photograph Received, and
 *                Supporting Document Received indicators.
 *              - Non-BTC: shows Fee Details (Application, Monthly Tuition,
 *                Graduation, Total Fee) and Document Attached Details (file,
 *                size, preview link) plus verification checkboxes.
 *              - Enhanced Admin UI with track/decision pills, summary cards,
 *                and lifecycle status synchronization.
 * ============================================================================
 */

import React, { useMemo } from 'react';
import {
  getAdmissionStatuses,
  isBtcCourse,
  resolveAdmissionStatusMeta,
} from './StudentFormConstants';

function formatMoney(rawValue, currency = 'INR') {
  if (rawValue === null || rawValue === undefined || rawValue === '') return '—';
  if (typeof rawValue === 'string' && /[₹$]/.test(rawValue)) return rawValue;
  const cleaned = String(rawValue).replace(/[^0-9.]/g, '');
  const num = Number(cleaned);
  if (!Number.isFinite(num) || num <= 0) return '—';
  const symbol = String(currency || 'INR').toUpperCase() === 'USD' ? '$' : '₹';
  return `${symbol}${num.toLocaleString('en-IN')}/-`;
}

export default function StudentOfficeUseSection({
  formData = {},
  setFormData,
  onFieldChange,
  admissionStatuses = [],
  onDecisionChange,
  onAdmissionStatusChange,
  isReadOnly = false,
  course = '',
  courseMeta = null,
  attachmentMeta = null,
}) {
  const effectiveStatuses =
    Array.isArray(admissionStatuses) && admissionStatuses.length > 0
      ? admissionStatuses
      : getAdmissionStatuses();

  const currentStatusMeta = resolveAdmissionStatusMeta(formData, effectiveStatuses);
  const effectiveCourse = String(course || formData.course || '').trim();
  const isBtc = isBtcCourse(effectiveCourse);

  const decisionValue = formData.office_decision || 'Pending';
  const decisionBadgeClass =
    decisionValue === 'Approved'
      ? 'is-approved'
      : decisionValue === 'Rejected'
        ? 'is-rejected'
        : 'is-pending';

  const feeSummary = useMemo(() => {
    const currency = courseMeta?.currency || formData.currency || 'INR';
    const appFee =
      courseMeta?.applicationFee ??
      courseMeta?.application_fee ??
      formData.application_fee ??
      null;
    const tuitionFee =
      courseMeta?.monthlyTuitionFee ??
      courseMeta?.monthly_tuition_fee ??
      formData.monthly_tuition_fee ??
      null;
    const gradFee =
      courseMeta?.graduationFee ??
      courseMeta?.graduation_fee ??
      formData.graduation_fee ??
      null;
    const totalFee =
      courseMeta?.totalFee ??
      courseMeta?.total_fee ??
      formData.total_fee ??
      null;

    return {
      applicationFee: formatMoney(appFee, currency),
      monthlyTuitionFee:
        tuitionFee !== null && tuitionFee !== undefined && String(tuitionFee) !== ''
          ? `${formatMoney(tuitionFee, currency)} / mo`
          : '—',
      graduationFee: formatMoney(gradFee, currency),
      totalFee: formatMoney(totalFee, currency),
      requirement: String(
        courseMeta?.requirement || courseMeta?.eligibility_requirement || ''
      ).trim(),
    };
  }, [courseMeta, formData]);

  const docSummary = useMemo(() => {
    const fileName =
      attachmentMeta?.fileName ||
      (formData.aadhar_card instanceof File && formData.aadhar_card.name) ||
      (formData.education_document instanceof File && formData.education_document.name) ||
      (formData.aadhar_card_url && String(formData.aadhar_card_url).split('/').pop()) ||
      (formData.education_doc_url && String(formData.education_doc_url).split('/').pop()) ||
      '';
    const sizeLabel = attachmentMeta?.sizeLabel || '';
    const previewUrl = attachmentMeta?.previewUrl || '';
    const hasPhoto = Boolean(
      attachmentMeta?.hasPhoto ||
        formData.photo instanceof File ||
        formData.photo_url ||
        formData.photoUrl
    );
    const hasDoc = Boolean(fileName || previewUrl);

    return { fileName, sizeLabel, previewUrl, hasPhoto, hasDoc };
  }, [attachmentMeta, formData]);

  const onAdmissionStatusSelectChange = (e) => {
    const selectedId = Number(e.target.value);
    const matched = effectiveStatuses.find((s) => Number(s.id) === selectedId);
    if (!matched) return;

    if (typeof onAdmissionStatusChange === 'function') {
      onAdmissionStatusChange(matched);
      return;
    }

    setFormData((prev) => ({
      ...prev,
      admission_status_id: matched.id,
      admission_status_code: matched.code,
      admission_status_en: matched.label_en,
      admission_status_te: matched.label_te || '',
      can_take_exam: Boolean(matched.can_take_exam),
      is_read_only: Boolean(matched.is_read_only),
    }));
  };

  const toggleFlag = (fieldName) => (e) => {
    const checked = Boolean(e.target.checked);
    setFormData((prev) => ({
      ...prev,
      [fieldName]: checked ? 'Yes' : '',
    }));
  };

  return (
    <section className="sfs-category-card sfs-office-card" aria-label="Office Use Only">
      <div className="sfs-category-header sfs-office-header">
        <div>
          <h3 className="sfs-category-title">Office Use Only (Admin)</h3>
          <span className="sfs-category-hint">
            Application verification, lifecycle status &amp; admission decision
          </span>
        </div>

        <div className="sfs-office-badges">
          <span className="sfs-office-track-pill">
            {isBtc ? 'BTC Track' : 'Non-BTC Track'}
          </span>
          <span className={`sfs-office-decision-pill ${decisionBadgeClass}`}>
            {decisionValue}
          </span>
        </div>
      </div>

      <div className="sfs-grid-3">
        <div className="sfs-field">
          <label className="sfs-label" htmlFor="office_application_received">
            Application Received Date
          </label>
          <input
            id="office_application_received"
            type="date"
            name="office_application_received"
            readOnly={isReadOnly}
            value={String(formData.office_application_received || '').slice(0, 10)}
            onChange={onFieldChange}
            className={`sfs-input ${isReadOnly ? 'sfs-input-readonly' : ''}`}
          />
        </div>

        <div className="sfs-field">
          <label className="sfs-label" htmlFor="office_decision_date">
            Decision Date
          </label>
          <input
            id="office_decision_date"
            type="date"
            name="office_decision_date"
            readOnly={isReadOnly}
            value={String(formData.office_decision_date || '').slice(0, 10)}
            onChange={onFieldChange}
            className={`sfs-input ${isReadOnly ? 'sfs-input-readonly' : ''}`}
          />
        </div>

        <div className="sfs-field">
          <label className="sfs-label" htmlFor="office_reviewed_by">
            Reviewed By
          </label>
          <input
            id="office_reviewed_by"
            type="text"
            name="office_reviewed_by"
            readOnly={isReadOnly}
            value={formData.office_reviewed_by || ''}
            onChange={onFieldChange}
            placeholder="Admin / Reviewer name"
            className={`sfs-input ${isReadOnly ? 'sfs-input-readonly' : ''}`}
          />
        </div>
      </div>

      <div className="sfs-grid-2 sfs-row-gap">
        <div className="sfs-field">
          <label className="sfs-label" htmlFor="office_decision">
            Office Decision
          </label>
          <select
            id="office_decision"
            name="office_decision"
            disabled={isReadOnly}
            value={decisionValue}
            onChange={(e) => {
              if (typeof onDecisionChange === 'function') {
                onDecisionChange(e.target.value);
              } else {
                onFieldChange(e);
              }
            }}
            className="sfs-input"
          >
            <option value="Pending">Pending</option>
            <option value="Approved">Approved</option>
            <option value="Rejected">Rejected</option>
          </select>
        </div>

        <div className="sfs-field">
          <label className="sfs-label" htmlFor="admission_status_id">
            Admission Lifecycle Status
          </label>
          <select
            id="admission_status_id"
            name="admission_status_id"
            disabled={isReadOnly}
            value={currentStatusMeta?.id ?? effectiveStatuses[0]?.id ?? ''}
            onChange={onAdmissionStatusSelectChange}
            className="sfs-input"
          >
            {effectiveStatuses.map((status) => (
              <option key={status.code || status.id} value={status.id}>
                {status.step_order ? `${status.step_order}. ` : ''}
                {status.label_en}
              </option>
            ))}
          </select>
        </div>
      </div>

      {!isBtc && (
        <div className="sfs-office-nonbtc-panel sfs-row-gap">
          <div className="sfs-office-panel-grid">
            <div className="sfs-office-info-box">
              <div className="sfs-office-box-head">
                <span className="sfs-office-box-title">Fee Details (Non-BTC)</span>
                <span className="sfs-office-box-tag">
                  {effectiveCourse || 'Programme'}
                </span>
              </div>
              <dl className="sfs-office-fee-list">
                <div>
                  <dt>Application Fee</dt>
                  <dd>{feeSummary.applicationFee}</dd>
                </div>
                <div>
                  <dt>Monthly Tuition</dt>
                  <dd>{feeSummary.monthlyTuitionFee}</dd>
                </div>
                <div>
                  <dt>Graduation Fee</dt>
                  <dd>{feeSummary.graduationFee}</dd>
                </div>
                <div>
                  <dt>Total Fee</dt>
                  <dd className="is-strong">{feeSummary.totalFee}</dd>
                </div>
              </dl>
              {feeSummary.requirement && (
                <p className="sfs-office-note">
                  Eligibility: {feeSummary.requirement}
                </p>
              )}
            </div>

            <div className="sfs-office-info-box">
              <div className="sfs-office-box-head">
                <span className="sfs-office-box-title">Document Attached Details</span>
                <span
                  className={`sfs-office-doc-pill ${
                    docSummary.hasDoc ? 'is-attached' : 'is-missing'
                  }`}
                >
                  {docSummary.hasDoc ? 'Attached' : 'Not Attached'}
                </span>
              </div>

              {docSummary.hasDoc ? (
                <div className="sfs-office-doc-meta">
                  <div className="sfs-office-doc-name" title={docSummary.fileName}>
                    {docSummary.fileName || 'Supporting Document'}
                  </div>
                  {docSummary.sizeLabel && (
                    <div className="sfs-office-doc-size">{docSummary.sizeLabel}</div>
                  )}
                  {docSummary.previewUrl && (
                    <a
                      href={docSummary.previewUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="sfs-office-doc-link"
                    >
                      Open Document ↗
                    </a>
                  )}
                </div>
              ) : (
                <p className="sfs-office-note">
                  No supporting certificate or ID document attached yet.
                </p>
              )}
            </div>
          </div>

          <div className="sfs-office-checks-row">
            <label className="sfs-checkbox-row">
              <input
                type="checkbox"
                name="office_application_fee_received"
                disabled={isReadOnly}
                checked={Boolean(formData.office_application_fee_received)}
                onChange={toggleFlag('office_application_fee_received')}
              />
              <span>Application Fee Received</span>
            </label>

            <label className="sfs-checkbox-row">
              <input
                type="checkbox"
                name="office_photograph_received"
                disabled={isReadOnly}
                checked={Boolean(
                  formData.office_photograph_received || docSummary.hasPhoto
                )}
                onChange={toggleFlag('office_photograph_received')}
              />
              <span>Photograph Received</span>
            </label>

            <label className="sfs-checkbox-row">
              <input
                type="checkbox"
                name="office_document_received"
                disabled={isReadOnly}
                checked={Boolean(
                  formData.office_document_received || docSummary.hasDoc
                )}
                onChange={toggleFlag('office_document_received')}
              />
              <span>Supporting Document Received</span>
            </label>
          </div>
        </div>
      )}

      <div className="sfs-field sfs-row-gap">
        <label className="sfs-label" htmlFor="office_remarks">
          Office Remarks
        </label>
        <textarea
          id="office_remarks"
          name="office_remarks"
          rows={2}
          readOnly={isReadOnly}
          value={formData.office_remarks || ''}
          onChange={onFieldChange}
          placeholder="Internal verification notes or admission remarks..."
          className={`sfs-input sfs-textarea ${isReadOnly ? 'sfs-input-readonly' : ''}`}
        />
      </div>
    </section>
  );
}