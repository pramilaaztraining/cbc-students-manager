/**
 * ============================================================================
 * @file src/screens/StudentDetail/StudentOfficeUseSection.jsx
 * @description Admin-only "FOR OFFICE USE ONLY" review, decision, and
 *              lifecycle status controls extracted from StudentFormScreen.
 * ============================================================================
 */

import React from 'react';

export default function StudentOfficeUseSection({
    formData,
    todayIsoDate,
    effectiveOfficeDecision,
    currentStatusMeta,
    effectiveStatuses = [],
    onFieldChange,
    onOfficeDecisionChange,
    onAdmissionStatusSelectChange,
}) {
    return (
        <div className="sfs-office-use-box">
            <div className="sfs-office-use-header">
                <h3 className="sfs-office-use-title">FOR OFFICE USE ONLY</h3>
                <span className="sfs-office-use-badge">Admin Only</span>
            </div>

            <div className="sfs-grid-2">
                <div className="sfs-field">
                    <label className="sfs-label">1. Student application received</label>
                    <input
                        type="date"
                        name="office_application_received"
                        value={formData.office_application_received || todayIsoDate}
                        readOnly
                        className="sfs-input sfs-input-readonly"
                    />
                </div>

                <div className="sfs-field">
                    <label className="sfs-label">2. Application Fee received</label>
                    <input
                        type="text"
                        name="office_application_fee_received"
                        value={formData.office_application_fee_received || ''}
                        onChange={onFieldChange}
                        className="sfs-input"
                    />
                </div>
            </div>

            <div className="sfs-grid-2">
                <div className="sfs-field">
                    <label className="sfs-label">3. Student Photograph received</label>
                    <input
                        type="text"
                        name="office_photograph_received"
                        value={formData.office_photograph_received || ''}
                        onChange={onFieldChange}
                        className="sfs-input"
                    />
                </div>

                <div className="sfs-field">
                    <label className="sfs-label">4. Reviewed By</label>
                    <input
                        type="text"
                        name="office_reviewed_by"
                        value={formData.office_reviewed_by || ''}
                        onChange={onFieldChange}
                        className="sfs-input"
                    />
                </div>
            </div>

            <div className="sfs-grid-2">
                <div className="sfs-field">
                    <label className="sfs-label">5. Application Decision</label>
                    <div className="sfs-radio-group">
                        {['Approved', 'Rejected', 'Pending'].map((statusOpt) => (
                            <label key={statusOpt} className="sfs-radio-option">
                                <input
                                    type="radio"
                                    name="office_decision"
                                    value={statusOpt}
                                    checked={effectiveOfficeDecision === statusOpt}
                                    onChange={() => onOfficeDecisionChange(statusOpt)}
                                />
                                <span>{statusOpt}</span>
                            </label>
                        ))}
                    </div>
                </div>

                <div className="sfs-field">
                    <label className="sfs-label">Date</label>
                    <input
                        type="date"
                        name="office_decision_date"
                        value={formData.office_decision_date || todayIsoDate}
                        readOnly
                        className="sfs-input sfs-input-readonly"
                    />
                </div>
            </div>

            <div className="sfs-grid-2">
                <div className="sfs-field">
                    <label className="sfs-label">6. Student Lifecycle Status</label>
                    <select
                        name="admission_status_id"
                        value={Number(currentStatusMeta?.id || 2)}
                        onChange={onAdmissionStatusSelectChange}
                        className="sfs-input"
                    >
                        {effectiveStatuses.map((st) => (
                            <option key={st.id} value={st.id}>
                                {st.step_order}. {st.label_en} • {st.label_te}
                            </option>
                        ))}
                    </select>
                </div>

                <div className="sfs-field">
                    <label className="sfs-label">7. Remarks</label>
                    <textarea
                        name="office_remarks"
                        rows={2}
                        value={formData.office_remarks || ''}
                        onChange={onFieldChange}
                        className="sfs-input sfs-textarea"
                    />
                </div>
            </div>
        </div>
    );
}