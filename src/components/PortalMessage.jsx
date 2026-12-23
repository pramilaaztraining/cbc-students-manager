/**
 * ============================================================================
 * @file src/components/PortalMessage.jsx
 * @description Shared UI message component for displaying empty-course/filter
 *              notices, informational callouts, warnings, and error banners
 *              consistently across CBC portal screens.
 * ============================================================================
 */

import React from 'react';
import './PortalMessage.css';

const VARIANT_ICONS = {
    info: 'ℹ️',
    success: '✅',
    warning: '⚠️',
    error: '⛔',
};

/**
 * Renders a standardized inline or floating alert/notice banner.
 *
 * @param {{
 *   variant?: 'info' | 'success' | 'warning' | 'error',
 *   layout?: 'inline' | 'toast',
 *   title?: string,
 *   secondaryTitle?: string,
 *   message?: string,
 *   secondaryMessage?: string,
 *   children?: React.ReactNode,
 *   actionLabel?: string,
 *   onAction?: () => void,
 *   onDismiss?: () => void,
 *   className?: string,
 * }} props
 */
export default function PortalMessage({
    variant = 'info',
    layout = 'inline',
    title = '',
    secondaryTitle = '',
    message = '',
    secondaryMessage = '',
    children = null,
    actionLabel = '',
    onAction,
    onDismiss,
    className = '',
}) {
    if (!title && !secondaryTitle && !message && !secondaryMessage && !children) return null;

    const safeVariant = VARIANT_ICONS[variant] ? variant : 'info';
    const role = safeVariant === 'error' || safeVariant === 'warning' ? 'alert' : 'status';
    const ariaLive = role === 'alert' ? 'assertive' : 'polite';

    return (
        <div
            className={`portal-msg portal-msg--${safeVariant} portal-msg--${layout} ${className}`.trim()}
            role={role}
            aria-live={ariaLive}
        >
            <span className="portal-msg__icon" aria-hidden="true">
                {VARIANT_ICONS[safeVariant]}
            </span>

            <div className="portal-msg__body">
                {title && <strong className="portal-msg__title">{title}</strong>}
                {secondaryTitle && (
                    <span className="portal-msg__title portal-msg__title--bi">
                        {secondaryTitle}
                    </span>
                )}
                {message && <p className="portal-msg__text">{message}</p>}
                {secondaryMessage && (
                    <p className="portal-msg__text portal-msg__text--bi">
                        {secondaryMessage}
                    </p>
                )}
                {children && <div className="portal-msg__extra">{children}</div>}
            </div>

            {(actionLabel && typeof onAction === 'function') || typeof onDismiss === 'function' ? (
                <div className="portal-msg__actions">
                    {actionLabel && typeof onAction === 'function' && (
                        <button
                            type="button"
                            className="portal-msg__action-btn"
                            onClick={onAction}
                        >
                            {actionLabel}
                        </button>
                    )}
                    {typeof onDismiss === 'function' && (
                        <button
                            type="button"
                            className="portal-msg__dismiss-btn"
                            onClick={onDismiss}
                            aria-label="Dismiss message"
                            title="Dismiss"
                        >
                            ×
                        </button>
                    )}
                </div>
            ) : null}
        </div>
    );
}

/**
 * Convenience wrapper for empty course / batch / search filter results so staff
 * immediately see when zero students exist without scanning empty tables.
 *
 * @param {{
 *   courseName?: string,
 *   batchName?: string,
 *   searchQuery?: string,
 *   semesterLabel?: string,
 *   filteredCount: number,
 *   onResetFilters?: () => void,
 *   className?: string,
 * }} props
 */
export function CourseEmptyMessage({
    courseName = '',
    batchName = '',
    searchQuery = '',
    semesterLabel = '',
    filteredCount,
    onResetFilters,
    className = '',
}) {
    if (!courseName || filteredCount > 0) return null;

    const hasBatch =
        batchName && !['ALL', 'ALL BATCHES'].includes(String(batchName).trim().toUpperCase());
    const hasSemester =
        semesterLabel &&
        !['ALL', 'ALL SEMESTERS'].includes(String(semesterLabel).trim().toUpperCase());
    const cleanSearch = String(searchQuery || '').trim();

    const qualifiers = [
        hasBatch ? `Batch: ${batchName}` : '',
        hasSemester ? `Semester: ${semesterLabel}` : '',
        cleanSearch ? `Search: "${cleanSearch}"` : '',
    ].filter(Boolean);

    const hasResettableFilter = Boolean(hasBatch || hasSemester || cleanSearch);

    return (
        <PortalMessage
            variant="info"
            layout="inline"
            className={className}
            title={`No students exist for ${courseName}${qualifiers.length > 0 ? ` (${qualifiers.join(' • ')})` : ''
                }.`}
            secondaryTitle={`${courseName} కోర్సు కోసం విద్యార్థుల వివరాలు లేవు.`}
            message="There are currently 0 student records matching this selection—no further check is needed. Select another course or clear active filters."
            secondaryMessage="ఈ ఎంపికకు సరిపోయే రికార్డులు ఏవీ లేవు. మరొక కోర్సును ఎంచుకోండి లేదా ఫిల్టర్‌లను క్లియర్ చేయండి."
            actionLabel={
                hasResettableFilter && typeof onResetFilters === 'function'
                    ? 'Reset Filters / రీసెట్'
                    : ''
            }
            onAction={onResetFilters}
        />
    );
}