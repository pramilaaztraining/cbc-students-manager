/**
 * ============================================================================
 * @file src/screens/StudentDetail/StudentNoticePopup.jsx
 * @description Bilingual (English + Telugu) popup notice for submission
 *              confirmations and grid/form errors. Supports row-anchored
 *              fixed positioning (via notice.anchorStyle) and centered modal
 *              fallback, portaled to document.body with pause-on-hover,
 *              countdown badge, progress bar, Escape dismissal, and high-contrast
 *              OK / సరే actions.
 * ============================================================================
 */

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
    AUTO_DISMISS_ERROR_MS,
    AUTO_DISMISS_SUCCESS_MS,
    POPUP_TICK_MS,
    buildBilingualErrorCopy,
    buildBilingualSuccessCopy,
    shouldShowBatchTagInSuccess,
} from './studentNoticeCopy';
import { useDismissablePopover } from '../../hooks/useDismissablePopover';
import './StudentNoticePopup.css';

export default function StudentNoticePopup({
    saveSuccessNotice = null,
    gridErrorNotice = null,
    onDismissSaveNotice,
    onDismissGridError,
    onNavigateToLogin,
}) {
    const activeNotice = gridErrorNotice || saveSuccessNotice || null;
    const hasActivePopup = Boolean(activeNotice);
    const anchorStyle = activeNotice?.anchorStyle || null;

    const [isPopupPaused, setIsPopupPaused] = useState(false);
    const [popupRemainingMs, setPopupRemainingMs] = useState(0);
    const [popupTotalMs, setPopupTotalMs] = useState(0);

    useEffect(() => {
        if (gridErrorNotice) {
            setPopupTotalMs(AUTO_DISMISS_ERROR_MS);
            setPopupRemainingMs(AUTO_DISMISS_ERROR_MS);
            return undefined;
        }
        if (saveSuccessNotice) {
            setPopupTotalMs(AUTO_DISMISS_SUCCESS_MS);
            setPopupRemainingMs(AUTO_DISMISS_SUCCESS_MS);
            return undefined;
        }
        setPopupTotalMs(0);
        setPopupRemainingMs(0);
        return undefined;
    }, [saveSuccessNotice, gridErrorNotice]);

    useEffect(() => {
        if (!hasActivePopup || popupTotalMs <= 0 || isPopupPaused) return undefined;
        const timer = window.setInterval(() => {
            setPopupRemainingMs((prev) => {
                const next = Math.max(0, prev - POPUP_TICK_MS);
                if (next === 0) {
                    window.clearInterval(timer);
                    if (gridErrorNotice) onDismissGridError?.();
                    else onDismissSaveNotice?.();
                }
                return next;
            });
        }, POPUP_TICK_MS);
        return () => window.clearInterval(timer);
    }, [
        hasActivePopup,
        popupTotalMs,
        isPopupPaused,
        gridErrorNotice,
        onDismissGridError,
        onDismissSaveNotice,
    ]);

    const dismissActiveNotice = useCallback(() => {
        if (gridErrorNotice) onDismissGridError?.();
        else onDismissSaveNotice?.();
    }, [gridErrorNotice, onDismissGridError, onDismissSaveNotice]);

    useDismissablePopover(hasActivePopup, dismissActiveNotice, [], {
        escapeKey: true,
        eventName: 'keydown',
    });

    const errorCopy = useMemo(
        () => buildBilingualErrorCopy(gridErrorNotice),
        [gridErrorNotice]
    );
    const successCopy = useMemo(
        () => buildBilingualSuccessCopy(saveSuccessNotice),
        [saveSuccessNotice]
    );

    const portalTarget = typeof document !== 'undefined' ? document.body : null;
    if (!hasActivePopup || !portalTarget) return null;

    const popupRemainingSec = Math.ceil(popupRemainingMs / 1000);
    const popupProgressPct =
        popupTotalMs > 0
            ? Math.max(0, Math.min(100, (popupRemainingMs / popupTotalMs) * 100))
            : 0;

    return createPortal(
        <div
            className={`sfs-modal-backdrop sfs-grid-toast-backdrop ${
                anchorStyle ? 'is-anchored' : ''
            }`}
            onClick={() => {
                if (gridErrorNotice) onDismissGridError?.();
                else onDismissSaveNotice?.();
            }}
        >
            {gridErrorNotice ? (
                <aside
                    className={`sfs-grid-toast is-error ${anchorStyle ? 'is-anchored' : ''}`}
                    style={anchorStyle || undefined}
                    role="alert"
                    aria-live="assertive"
                    onMouseEnter={() => setIsPopupPaused(true)}
                    onMouseLeave={() => setIsPopupPaused(false)}
                    onClick={(e) => e.stopPropagation()}
                >
                    <div className="sfs-inline-notice-icon is-error" aria-hidden="true">
                        ⚠️
                    </div>
                    <div className="sfs-inline-notice-body">
                        <div className="sfs-inline-notice-badges">
                            <span className="sfs-inline-pill is-error">
                                ACTION FAILED • చర్య విఫలమైంది
                            </span>
                            {AUTO_DISMISS_ERROR_MS > 0 && (
                                <span
                                    className="sfs-toast-timer-pill is-error"
                                    title="Auto-close timer / స్వయంచాలక టైమర్"
                                >
                                    {isPopupPaused ? 'Paused' : `${popupRemainingSec}s`}
                                </span>
                            )}
                        </div>
                        <h3 className="sfs-inline-notice-title is-error">{errorCopy.titleEn}</h3>
                        <p className="sfs-inline-notice-text is-error sfs-sentence-gap">
                            {errorCopy.titleTe}
                        </p>
                        <p className="sfs-inline-notice-text is-error sfs-sentence-gap">
                            {errorCopy.messageEn}
                        </p>
                        <p className="sfs-inline-notice-text is-error">{errorCopy.messageTe}</p>
                        {AUTO_DISMISS_ERROR_MS > 0 && (
                            <div className="sfs-toast-progress-track is-error" aria-hidden="true">
                                <div
                                    className="sfs-toast-progress-bar is-error"
                                    style={{ width: `${popupProgressPct}%` }}
                                />
                            </div>
                        )}
                    </div>
                    {onDismissGridError && (
                        <div className="sfs-inline-notice-actions">
                            <button
                                type="button"
                                className="sfs-inline-cta-btn is-error"
                                onClick={onDismissGridError}
                            >
                                OK / సరే
                            </button>
                            <button
                                type="button"
                                className="sfs-inline-dismiss-btn is-error"
                                onClick={onDismissGridError}
                                aria-label="Dismiss error message"
                                title="Dismiss"
                            >
                                ✕
                            </button>
                        </div>
                    )}
                </aside>
            ) : (
                <aside
                    className={`sfs-grid-toast is-success ${anchorStyle ? 'is-anchored' : ''}`}
                    style={anchorStyle || undefined}
                    role="status"
                    aria-live="polite"
                    onMouseEnter={() => setIsPopupPaused(true)}
                    onMouseLeave={() => setIsPopupPaused(false)}
                    onClick={(e) => e.stopPropagation()}
                >
                    <div className="sfs-inline-notice-icon" aria-hidden="true">
                        ✅
                    </div>
                    <div className="sfs-inline-notice-body">
                        <div className="sfs-inline-notice-badges">
                            <span className="sfs-inline-pill is-success">
                                {successCopy.pillEn} • {successCopy.pillTe}
                            </span>
                            <span
                                className="sfs-toast-timer-pill"
                                title="Auto-close timer / స్వయంచాలక టైమర్"
                            >
                                {isPopupPaused ? 'Paused' : `${popupRemainingSec}s`}
                            </span>
                            {saveSuccessNotice.rollNo && (
                                <span className="sfs-inline-tag is-success">
                                    Roll No / రోల్ నం: {saveSuccessNotice.rollNo}
                                </span>
                            )}
                            {saveSuccessNotice.course && (
                                <span className="sfs-inline-tag is-success">
                                    Course / కోర్సు: {saveSuccessNotice.course}
                                </span>
                            )}
                            {shouldShowBatchTagInSuccess(saveSuccessNotice) && (
                                <span className="sfs-inline-tag is-success">
                                    Batch / బ్యాచ్: {saveSuccessNotice.batch}
                                </span>
                            )}
                        </div>
                        <h3 className="sfs-inline-notice-title">{successCopy.titleEn}</h3>
                        <p className="sfs-inline-notice-text sfs-sentence-gap">
                            {successCopy.titleTe}
                        </p>
                        <p className="sfs-inline-notice-text sfs-sentence-gap">
                            {successCopy.bodyEn}
                        </p>
                        <p className="sfs-inline-notice-text">{successCopy.bodyTe}</p>
                        <div className="sfs-toast-progress-track" aria-hidden="true">
                            <div
                                className="sfs-toast-progress-bar"
                                style={{ width: `${popupProgressPct}%` }}
                            />
                        </div>
                    </div>
                    <div className="sfs-inline-notice-actions">
                        {saveSuccessNotice.source !== 'grid' &&
                            saveSuccessNotice.isGuest &&
                            onNavigateToLogin && (
                                <button
                                    type="button"
                                    className="sfs-inline-cta-btn is-success"
                                    onClick={onNavigateToLogin}
                                >
                                    Create Account / ఖాతా సృష్టించండి →
                                </button>
                            )}
                        {onDismissSaveNotice && (
                            <>
                                <button
                                    type="button"
                                    className="sfs-inline-cta-btn is-success"
                                    onClick={onDismissSaveNotice}
                                >
                                    OK / సరే
                                </button>
                                <button
                                    type="button"
                                    className="sfs-inline-dismiss-btn"
                                    onClick={onDismissSaveNotice}
                                    aria-label="Dismiss popup message"
                                    title="Dismiss"
                                >
                                    ✕
                                </button>
                            </>
                        )}
                    </div>
                </aside>
            )}
        </div>,
        portalTarget
    );
}