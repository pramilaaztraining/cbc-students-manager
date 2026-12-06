/**
 * ============================================================================
 * @file src/screens/FeePayments/FeeStatusOverviewTable.jsx
 * @description Staff overview table of student payment statuses (Pending,
 *              Fully Paid, Plan Not Set).
 *
 *              - Displays Roll Number instead of ID in the first column.
 *              - Keeps Roll Number and Student Name in separate cells/elements.
 *              - Shows Batch labels/columns exclusively for BTC records.
 * ============================================================================
 */

import React from 'react';
import { getDisplayBatch, isBtcCourse } from '../../utils/courseBatchUtils';
import './FeeStatusOverviewTable.css';

export default function FeeStatusOverviewTable({
    activeSemester,
    selectedCourse,
    selectedBatch,
    overviewSearch,
    setOverviewSearch,
    overviewStatusFilter,
    setOverviewStatusFilter,
    overviewCounts,
    filteredOverviewRows,
    selectedStudentId,
    onSelectStudent,
    onExportOverviewPdf,
}) {
    const showBatchInfo =
        isBtcCourse(selectedCourse) ||
        filteredOverviewRows.some((row) => isBtcCourse(row.course));

    return (
        <div className="lms-overview-card lms-overview-card--bottom">
            <div className="lms-overview-header">
                <div>
                    <h3>Student Fee Payment Status Overview</h3>
                    <p className="lms-overview-subtitle">
                        Showing {activeSemester === 0 ? 'all 4 semesters combined' : `Semester ${activeSemester}`}{' '}
                        for {selectedCourse === 'ALL' ? 'all fee-applicable courses' : selectedCourse}
                        {isBtcCourse(selectedCourse) && selectedBatch !== 'ALL'
                            ? ` (${selectedBatch})`
                            : ''}
                        . Click any student row to view or record payments.
                    </p>
                </div>

                <div className="lms-overview-actions">
                    <input
                        type="search"
                        className="lms-overview-search"
                        placeholder="Filter list by name, roll no, phone..."
                        value={overviewSearch}
                        onChange={(e) => setOverviewSearch(e.target.value)}
                        aria-label="Filter student fee overview list"
                    />

                    <button
                        type="button"
                        className="lms-export-pdf-btn"
                        onClick={onExportOverviewPdf}
                        disabled={filteredOverviewRows.length === 0}
                    >
                        Export PDF
                    </button>
                </div>
            </div>

            <div className="lms-status-filter-pills" role="group" aria-label="Filter by payment status">
                <button
                    type="button"
                    className={`lms-filter-pill ${overviewStatusFilter === 'all' ? 'active' : ''}`}
                    onClick={() => setOverviewStatusFilter('all')}
                >
                    All Students ({overviewCounts.all})
                </button>
                <button
                    type="button"
                    className={`lms-filter-pill lms-filter-pill--pending ${overviewStatusFilter === 'pending' ? 'active' : ''
                        }`}
                    onClick={() => setOverviewStatusFilter('pending')}
                >
                    Pending ({overviewCounts.pending})
                </button>
                <button
                    type="button"
                    className={`lms-filter-pill lms-filter-pill--paid ${overviewStatusFilter === 'paid' ? 'active' : ''
                        }`}
                    onClick={() => setOverviewStatusFilter('paid')}
                >
                    Fully Paid ({overviewCounts.paid})
                </button>
                <button
                    type="button"
                    className={`lms-filter-pill lms-filter-pill--uninit ${overviewStatusFilter === 'uninitialized' ? 'active' : ''
                        }`}
                    onClick={() => setOverviewStatusFilter('uninitialized')}
                >
                    Plan Not Set ({overviewCounts.uninitialized})
                </button>
            </div>

            {filteredOverviewRows.length === 0 ? (
                <p className="lms-empty-note">
                    No students match the selected course or payment status filter.
                </p>
            ) : (
                <div className="lms-overview-table-wrap">
                    <table className="lms-overview-table">
                        <thead>
                            <tr>
                                <th>Roll No</th>
                                <th>Student Name</th>
                                <th>{showBatchInfo ? 'Course / Batch' : 'Course'}</th>
                                <th>Total Fee</th>
                                <th>Paid</th>
                                <th>Pending Balance</th>
                                <th>Status</th>
                                <th>Action</th>
                            </tr>
                        </thead>
                        <tbody>
                            {filteredOverviewRows.map((row) => {
                                const isSelected = String(row.id) === String(selectedStudentId);
                                const rowBatch = getDisplayBatch(row.course, row.batch, '');
                                return (
                                    <tr
                                        key={row.id}
                                        className={`lms-overview-row ${isSelected ? 'selected' : ''}`}
                                        onClick={() => onSelectStudent(row.student)}
                                    >
                                        <td className="lms-td-roll">{row.rollNumber}</td>
                                        <td className="lms-td-name">
                                            <strong>{row.fullName}</strong>
                                            <span>{row.phone}</span>
                                        </td>
                                        <td>
                                            <span className="lms-course-tag">{row.course}</span>
                                            {rowBatch && (
                                                <span className="lms-batch-sub">{rowBatch}</span>
                                            )}
                                        </td>
                                        <td className="lms-td-num">Rs. {row.total.toLocaleString('en-IN')}</td>
                                        <td className="lms-td-num lms-td-paid">
                                            Rs. {row.paid.toLocaleString('en-IN')}
                                        </td>
                                        <td className="lms-td-num lms-td-balance">
                                            Rs. {row.balance.toLocaleString('en-IN')}
                                        </td>
                                        <td>
                                            {row.paymentState === 'paid' && (
                                                <span className="lms-status-badge lms-status-badge--paid">Fully Paid</span>
                                            )}
                                            {row.paymentState === 'pending' && (
                                                <span className="lms-status-badge lms-status-badge--pending">
                                                    Pending ({row.instPending} left)
                                                </span>
                                            )}
                                            {row.paymentState === 'uninitialized' && (
                                                <span className="lms-status-badge lms-status-badge--uninit">Not Set</span>
                                            )}
                                        </td>
                                        <td>
                                            <button
                                                type="button"
                                                className="lms-row-select-btn"
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    onSelectStudent(row.student);
                                                }}
                                            >
                                                {isSelected ? 'Selected' : 'Manage'}
                                            </button>
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    );
}