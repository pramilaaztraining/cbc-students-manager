import React, { useEffect } from 'react';
import './ConfirmModal.css';

export default function ConfirmModal({
  isOpen,
  title = 'Confirm Action',
  secondaryTitle = '',
  message = '',
  secondaryMessage = '',
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  variant = 'primary', // 'primary' | 'danger'
  isBusy = false,
  onConfirm,
  onCancel,
}) {
  useEffect(() => {
    if (!isOpen) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape' && !isBusy) onCancel?.();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, isBusy, onCancel]);

  if (!isOpen) return null;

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
      <div className="cbc-modal-card">
        <div className="cbc-modal-header">
          <div id="cbc-modal-title" className="cbc-modal-title">
            <div>{title}</div>
            {secondaryTitle && (
              <div className="cbc-modal-subtitle-bi">{secondaryTitle}</div>
            )}
          </div>
          <button
            type="button"
            className="cbc-modal-close"
            onClick={onCancel}
            disabled={isBusy}
            aria-label="Close modal"
          >
            ✕
          </button>
        </div>

        <div className="cbc-modal-body">
          {typeof message === 'string' ? <p>{message}</p> : message}
          {secondaryMessage && (
            <p className="cbc-modal-text-bi">{secondaryMessage}</p>
          )}
        </div>

        <div className="cbc-modal-footer">
          {cancelLabel && (
            <button
              type="button"
              className="cbc-modal-btn is-secondary"
              onClick={onCancel}
              disabled={isBusy}
            >
              {cancelLabel}
            </button>
          )}
          <button
            type="button"
            className={`cbc-modal-btn is-${variant}`}
            onClick={onConfirm}
            disabled={isBusy}
          >
            {isBusy ? 'Please wait...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}