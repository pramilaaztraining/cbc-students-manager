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

function sanitizeAnchorStyle(anchorStyle) {
    if (!anchorStyle || typeof anchorStyle !== 'object') return undefined;
    const next = { ...anchorStyle };
    // Prevent stale/narrow --sfs-viewer-width from collapsing the popup into a strip.
    if (next['--sfs-viewer-width']) {
        const parsed = parseFloat(String(next['--sfs-viewer-width']));
        if (Number.isFinite(parsed) && parsed < 320) {
            delete next['--sfs-viewer-width'];
        }
    }
    return next;
}

export default function StudentNoticePopup({
    saveSuccessNotice = null,
    gridErrorNotice = null,
    onDismissSaveNotice,
    onDismissGridError,
    onNavigateToLogin,
}) {
    const activeNotice = gridErrorNotice || saveSuccessNotice || null;
    const hasActivePopup = Boolean(activeNotice);
    const isError = Boolean(gridErrorNotice);
    const anchorStyle = useMemo(
        () => sanitizeAnchorStyle(activeNotice?.anchorStyle),
        [activeNotice?.anchorStyle]
    );

    const [isPopupPaused, setIsPopupPaused] = useState(false);
    const [popupRemainingMs, setPopupRemainingMs] = useState(0);
    const [popupTotalMs, setPopupTotalMs] = useState(0);

    const dismissActiveNotice = useCallback(() => {
        if (isError) onDismissGridError?.();
        else onDismissSaveNotice?.();
    }, [isError, onDismissGridError, onDismissSaveNotice]);

    useEffect(() => {
        if (isError) {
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
    }, [isError, saveSuccessNotice]);

    useEffect(() => {
        if (!hasActivePopup || popupTotalMs <= 0 || isPopupPaused) return undefined;
        const timer = window.setInterval(() => {
            setPopupRemainingMs((prev) => {
                const next = Math.max(0, prev - POPUP_TICK_MS);
                if (next === 0) {
                    window.clearInterval(timer);
                    dismissActiveNotice();
                }
                return next;
            });
        }, POPUP_TICK_MS);
        return () => window.clearInterval(timer);
    }, [hasActivePopup, popupTotalMs, isPopupPaused, dismissActiveNotice]);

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

    const showDismissControls = isError
        ? Boolean(onDismissGridError)
        : Boolean(onDismissSaveNotice);

    const showCreateAccountCta =
        !isError &&
        saveSuccessNotice?.source !== 'grid' &&
        saveSuccessNotice?.isGuest &&
        typeof onNavigateToLogin === 'function';

    return createPortal(
        <div
            className={`sfs-modal-backdrop sfs-grid-toast-backdrop ${
                anchorStyle ? 'is-anchored' : ''
            }`}
            onClick={dismissActiveNotice}
        >
            <aside
                className={`sfs-grid-toast ${isError ? 'is-error' : 'is-success'} ${
                    anchorStyle ? 'is-anchored' : ''
                }`}
                style={anchorStyle}
                role={isError ? 'alert' : 'status'}
                aria-live={isError ? 'assertive' : 'polite'}
                onMouseEnter={() => setIsPopupPaused(true)}
                onMouseLeave={() => setIsPopupPaused(false)}
                onClick={(e) => e.stopPropagation()}
            >
                <div className="sfs-grid-toast-top">
                    <div
                        className={`sfs-inline-notice-icon ${isError ? 'is-error' : ''}`}
                        aria-hidden="true"
                    >
                        {isError ? '⚠️' : '✅'}
                    </div>

                    <div className="sfs-inline-notice-body">
                        <div className="sfs-inline-notice-badges">
                            <span
                                className={`sfs-inline-pill ${
                                    isError ? 'is-error' : 'is-success'
                                }`}
                            >
                                {isError
                                    ? 'ACTION FAILED • చర్య విఫలమైంది'
                                    : `${successCopy.pillEn} • ${successCopy.pillTe}`}
                            </span>

                            {((isError && AUTO_DISMISS_ERROR_MS > 0) || !isError) && (
                                <span
                                    className={`sfs-toast-timer-pill ${
                                        isError ? 'is-error' : ''
                                    }`}
                                    title="Auto-close timer / స్వయంచాలక టైమర్"
                                >
                                    {isPopupPaused ? 'Paused' : `${popupRemainingSec}s`}
                                </span>
                            )}

                            {!isError && saveSuccessNotice?.rollNo && (
                                <span className="sfs-inline-tag is-success">
                                    Roll No / రోల్ నం: {saveSuccessNotice.rollNo}
                                </span>
                            )}
                            {!isError && saveSuccessNotice?.course && (
                                <span className="sfs-inline-tag is-success">
                                    Course / కోర్సు: {saveSuccessNotice.course}
                                </span>
                            )}
                            {!isError && shouldShowBatchTagInSuccess(saveSuccessNotice) && (
                                <span className="sfs-inline-tag is-success">
                                    Batch / బ్యాచ్: {saveSuccessNotice.batch}
                                </span>
                            )}
                        </div>

                        <h3
                            className={`sfs-inline-notice-title ${
                                isError ? 'is-error' : ''
                            }`}
                        >
                            {isError ? errorCopy.titleEn : successCopy.titleEn}
                        </h3>

                        <p
                            className={`sfs-inline-notice-text sfs-sentence-gap ${
                                isError ? 'is-error' : ''
                            }`}
                        >
                            {isError ? errorCopy.titleTe : successCopy.titleTe}
                        </p>

                        <p
                            className={`sfs-inline-notice-text sfs-sentence-gap ${
                                isError ? 'is-error' : ''
                            }`}
                        >
                            {isError ? errorCopy.messageEn : successCopy.bodyEn}
                        </p>

                        <p
                            className={`sfs-inline-notice-text ${
                                isError ? 'is-error' : ''
                            }`}
                        >
                            {isError ? errorCopy.messageTe : successCopy.bodyTe}
                        </p>

                        {((isError && AUTO_DISMISS_ERROR_MS > 0) || !isError) && (
                            <div
                                className={`sfs-toast-progress-track ${
                                    isError ? 'is-error' : ''
                                }`}
                                aria-hidden="true"
                            >
                                <div
                                    className={`sfs-toast-progress-bar ${
                                        isError ? 'is-error' : ''
                                    }`}
                                    style={{ width: `${popupProgressPct}%` }}
                                />
                            </div>
                        )}
                    </div>
                </div>

                {(showCreateAccountCta || showDismissControls) && (
                    <div className="sfs-inline-notice-actions sfs-grid-toast-actions">
                        {showCreateAccountCta && (
                            <button
                                type="button"
                                className="sfs-inline-cta-btn is-success"
                                onClick={onNavigateToLogin}
                            >
                                Create Account / ఖాతా సృష్టించండి →
                            </button>
                        )}
                        {showDismissControls && (
                            <>
                                <button
                                    type="button"
                                    className={`sfs-inline-cta-btn ${
                                        isError ? 'is-error' : 'is-success'
                                    }`}
                                    onClick={dismissActiveNotice}
                                >
                                    OK / సరే
                                </button>
                                <button
                                    type="button"
                                    className={`sfs-inline-dismiss-btn ${
                                        isError ? 'is-error' : ''
                                    }`}
                                    onClick={dismissActiveNotice}
                                    aria-label={
                                        isError
                                            ? 'Dismiss error message'
                                            : 'Dismiss popup message'
                                    }
                                    title="Dismiss"
                                >
                                    ✕
                                </button>
                            </>
                        )}
                    </div>
                )}
            </aside>
        </div>,
        portalTarget
    );
}