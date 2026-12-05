/**
 * @file src/screens/FeePayments/FeeInstallmentDrawer.jsx
 * @description Payment drawer showing PhonePe QR / SBI transfer details and
 *              Admin installment entry form.
 */

import React from 'react';
import { ProfStefenSureshPhonepeQr } from '../../assets/images';
import { SEMESTERS } from './feeStructure';
import './FeeInstallmentDrawer.css';

export default function FeeInstallmentDrawer({
    isAdmin,
    installmentForm,
    setInstallmentForm,
    getSuggestedInstallmentAmount,
    onSubmit,
    onClose,
}) {
    return (
        <div className="lms-pay-drawer">
            <div className="lms-pay-drawer-top">
                <h4>
                    {isAdmin
                        ? 'Record Student Installment Payment'
                        : 'Scan PhonePe QR or Transfer via SBI to Pay Semester Fee'}
                </h4>
                <button type="button" className="lms-close-btn" onClick={onClose}>
                    ✕
                </button>
            </div>

            <div className="lms-pay-drawer-grid">
                <div className="lms-qr-preview">
                    <img src={ProfStefenSureshPhonepeQr} alt="PhonePe QR Scanner" />
                    <p>
                        <strong>SBI Account:</strong> 32055012211 (IFSC: SBIN0002765)
                    </p>
                </div>

                {isAdmin ? (
                    <form className="lms-inst-form" onSubmit={onSubmit}>
                        <label>
                            Semester
                            <select
                                value={installmentForm.semester_number}
                                onChange={(e) => {
                                    const nextSem = e.target.value;
                                    setInstallmentForm({
                                        ...installmentForm,
                                        semester_number: nextSem,
                                        amount: getSuggestedInstallmentAmount(nextSem),
                                    });
                                }}
                            >
                                {SEMESTERS.map((s) => (
                                    <option key={s} value={s}>
                                        Semester {s}
                                    </option>
                                ))}
                            </select>
                        </label>

                        <label>
                            Fee Category
                            <select
                                value={installmentForm.fee_category}
                                onChange={(e) =>
                                    setInstallmentForm({ ...installmentForm, fee_category: e.target.value })
                                }
                            >
                                <option value="Course Fee">Course Fee</option>
                                <option value="Application & Admission Fee">Application &amp; Admission Fee</option>
                                <option value="Tuition Fee (Monthly)">Tuition Fee (Monthly)</option>
                                <option value="Graduation & Certificate Fee">Graduation &amp; Certificate Fee</option>
                                <option value="Other">Other</option>
                            </select>
                        </label>

                        <label>
                            Amount (Rs.)
                            <input
                                type="number"
                                min="1"
                                step="0.01"
                                required
                                value={installmentForm.amount}
                                onChange={(e) =>
                                    setInstallmentForm({ ...installmentForm, amount: e.target.value })
                                }
                            />
                        </label>

                        <label>
                            Status
                            <select
                                value={installmentForm.status}
                                onChange={(e) =>
                                    setInstallmentForm({ ...installmentForm, status: e.target.value })
                                }
                            >
                                <option value="Paid">Paid</option>
                                <option value="Failed">Failed</option>
                                <option value="Pending">Pending</option>
                            </select>
                        </label>

                        <label>
                            Payment Date
                            <input
                                type="date"
                                required
                                value={installmentForm.payment_date}
                                onChange={(e) =>
                                    setInstallmentForm({ ...installmentForm, payment_date: e.target.value })
                                }
                            />
                        </label>

                        <label>
                            UPI / UTR Reference
                            <input
                                type="text"
                                placeholder="PhonePe / Bank Ref"
                                value={installmentForm.transaction_ref}
                                onChange={(e) =>
                                    setInstallmentForm({
                                        ...installmentForm,
                                        transaction_ref: e.target.value,
                                    })
                                }
                            />
                        </label>

                        <button type="submit" className="lms-primary-btn">
                            Save Installment Entry
                        </button>
                    </form>
                ) : (
                    <div className="lms-student-pay-note">
                        <p>
                            Scan the PhonePe QR code or transfer to the SBI account above, then share your
                            transaction screenshot/UTR with the CBC office to update your installment status.
                        </p>
                    </div>
                )}
            </div>
        </div>
    );
}