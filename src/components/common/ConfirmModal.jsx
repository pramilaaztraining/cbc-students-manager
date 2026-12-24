/**
 * ============================================================================
 * @file ConfirmModal.jsx
 * @description Reusable bilingual (English + Telugu) modal dialog supporting
 *              confirmation prompts, single-button alerts ("OK / సరే"), and an
 *              optional auto-dismiss countdown timer with pause-on-hover.
 * ============================================================================
 */

import React, { useEffect, useState } from 'react';
import './ConfirmModal.css';

export default function ConfirmModal({
  isOpen,
  mode = 'confirm', // 'confirm' | 'alert'
  title = 'Confirm Action',
  secondaryTitle = 'చర్యను నిర్ధారించండి',
  message = '',
  secondaryMessage = '',
  confirmLabel,
  secondaryConfirmLabel = '',
  cancelLabel,
  secondaryCancelLabel = '',
  busyLabel = 'Please wait... / దయచేసి వేచి ఉండండి...',
  variant = 'primary', // 'primary' | 'danger' | 'success'
  isBusy = false,
  autoCloseMs = 0, // e.g., 3500 for 3.5s auto-dismiss timer (0 = disabled)
  pauseOnHover = true,
  showCountdown = true,
  onConfirm,
  onCancel,
}) {
  const isAlert = mode === 'alert' || cancelLabel === '';
  const resolvedConfirmLabel =
    confirmLabel || (isAlert ? 'OK / సరే' : 'Confirm / నిర్ధారించు');
  const resolvedCancelLabel =
    cancelLabel === '' ? '' : cancelLabel || 'Cancel / రద్దు చేయి';

  const [remainingMs, setRemainingMs] = useState(0);
  const [isHovered, setIsHovered] = useState(false);

  // Initialize / reset countdown timer when modal opens or duration changes
  useEffect(() => {
    if (!isOpen || !autoCloseMs || autoCloseMs <= 0) {
      setRemainingMs(0);
      return undefined;
    }
    setRemainingMs(autoCloseMs);
  }, [isOpen, autoCloseMs]);

  // Tick countdown timer (pauses on hover or while busy)
  useEffect(() => {
    if (!isOpen || !autoCloseMs || autoCloseMs <= 0) return undefined;
    if (isBusy || (pauseOnHover && isHovered)) return undefined;

    const intervalMs = 100;
    const id = window.setInterval(() => {
      setRemainingMs((prev) => {
        const next = Math.max(0, prev - intervalMs);
        if (next === 0) {
          window.clearInterval(id);
          // Trigger dismiss/confirm callback on timer completion
          if (isAlert && onConfirm) {
            onConfirm();
          } else {
            onCancel?.();
          }
        }
        return next;
      });
    }, intervalMs);

    return () => window.clearInterval(id);
  }, [
    isOpen,
    autoCloseMs,
    isBusy,
    pauseOnHover,
    isHovered,
    isAlert,
    onConfirm,
    onCancel,
  ]);

  // Escape key dismissal
  useEffect(() => {
    if (!isOpen) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape' && !isBusy) onCancel?.();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, isBusy, onCancel]);

  if (!isOpen) return null;

  const totalMs = autoCloseMs > 0 ? autoCloseMs : 0;
  const remainingSeconds = totalMs > 0 ? Math.ceil(remainingMs / 1000) : 0;
  const progressPct =
    totalMs > 0 ? Math.max(0, Math.min(100, (remainingMs / totalMs) * 100)) : 0;

  return (
    <div
      className="cbc-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cbc-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isBusy) onCancel?.();
      }}
    >
      <div
        className={`cbc-modal-card is-${variant}`}
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
      >
        <div className={`cbc-modal-header is-${variant}`}>
          <div id="cbc-modal-title" className="cbc-modal-title">
            <div>{title}</div>
            {secondaryTitle && (
              <div className="cbc-modal-subtitle-bi">{secondaryTitle}</div>
            )}
          </div>

          <div className="cbc-modal-header-actions">
            {totalMs > 0 && showCountdown && (
              <span
                className="cbc-modal-timer-pill"
                title="Auto-close timer / స్వయంచాలక టైమర్"
              >
                {remainingSeconds}s
              </span>
            )}
            <button
              type="button"
              className="cbc-modal-close"
              onClick={onCancel}
              disabled={isBusy}
              aria-label="Close modal / మూసివేయండి"
            >
              ✕
            </button>
          </div>
        </div>

        {totalMs > 0 && (
          <div className="cbc-modal-progress-track" aria-hidden="true">
            <div
              className={`cbc-modal-progress-bar is-${variant}`}
              style={{ width: `${progressPct}%` }}
            />
          </div>
        )}

        <div className="cbc-modal-body">
          {typeof message === 'string' ? <p>{message}</p> : message}
          {secondaryMessage && (
            <p className="cbc-modal-text-bi">{secondaryMessage}</p>
          )}
        </div>

        <div className="cbc-modal-footer">
          {!isAlert && resolvedCancelLabel && (
            <button
              type="button"
              className="cbc-modal-btn is-secondary"
              onClick={onCancel}
              disabled={isBusy}
            >
              <span>{resolvedCancelLabel}</span>
              {secondaryCancelLabel && (
                <span className="cbc-modal-btn-sub">{secondaryCancelLabel}</span>
              )}
            </button>
          )}
          <button
            type="button"
            className={`cbc-modal-btn is-${variant}`}
            onClick={onConfirm}
            disabled={isBusy}
          >
            {isBusy ? (
              <span>{busyLabel}</span>
            ) : (
              <>
                <span>{resolvedConfirmLabel}</span>
                {secondaryConfirmLabel && (
                  <span className="cbc-modal-btn-sub">{secondaryConfirmLabel}</span>
                )}
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}