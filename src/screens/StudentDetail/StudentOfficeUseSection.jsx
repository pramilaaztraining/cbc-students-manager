/**
 * ============================================================================
 * @file StudentOfficeUseSection.jsx
 * @description Admin-only "Office Use Only" section for StudentFormScreen:
 *              application receipt dates, fee/photo checkboxes, reviewer name,
 *              approval decision (Approved / Pending / Rejected), lifecycle
 *              admission status selector, and office remarks.
 * ============================================================================
 */

import React from 'react';
import {
  getAdmissionStatuses,
  resolveAdmissionStatusMeta,
} from './StudentFormConstants';

export default function StudentOfficeUseSection({
  formData,
  setFormData,
  onFieldChange,
  admissionStatuses = [],
  onDecisionChange,
  onAdmissionStatusChange,
  isReadOnly = false,
}) {
  const effectiveStatuses =
    Array.isArray(admissionStatuses) && admissionStatuses.length > 0
      ? admissionStatuses
      : getAdmissionStatuses();

  const currentStatusMeta = resolveAdmissionStatusMeta(formData, effectiveStatuses);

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

  return (
    <section className="sfs-category-card sfs-office-card">
      <div className="sfs-category-header">
        <h3 className="sfs-category-title">Office Use Only (Admin)</h3>
        <span className="sfs-category-hint">
          Application verification, lifecycle status &amp; admission decision
        </span>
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
            value={formData.office_application_received || ''}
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
            value={formData.office_decision_date || ''}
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

      <div className="sfs-grid-2">
        <div className="sfs-field">
          <label className="sfs-label" htmlFor="office_decision">
            Office Decision
          </label>
          <select
            id="office_decision"
            name="office_decision"
            disabled={isReadOnly}
            value={formData.office_decision || 'Pending'}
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

      <div className="sfs-grid-2">
        <label className="sfs-checkbox-row">
          <input
            type="checkbox"
            name="office_application_fee_received"
            disabled={isReadOnly}
            checked={Boolean(formData.office_application_fee_received)}
            onChange={(e) =>
              setFormData((prev) => ({
                ...prev,
                office_application_fee_received: e.target.checked ? 'Yes' : '',
              }))
            }
          />
          <span>Application Fee Received</span>
        </label>

        <label className="sfs-checkbox-row">
          <input
            type="checkbox"
            name="office_photograph_received"
            disabled={isReadOnly}
            checked={Boolean(formData.office_photograph_received)}
            onChange={(e) =>
              setFormData((prev) => ({
                ...prev,
                office_photograph_received: e.target.checked ? 'Yes' : '',
              }))
            }
          />
          <span>Photograph Received</span>
        </label>
      </div>

      <div className="sfs-field">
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