/**
 * ============================================================================
 * @file src/screens/StudentDetail/DobDatePicker.jsx
 * @description Accessible, zero-dependency Date & Year Picker tailored for
 *              Date of Birth (Age 18–100). Replaces the browser's native
 *              `<input type="date">` popover—which can feel clunky when jumping
 *              across decades—with quick Year & Month selectors, a 7-column
 *              calendar grid, Today/Clear actions, keyboard Escape/click-outside
 *              dismissal, and ISO `YYYY-MM-DD` output. Zero inline CSS.
 * ============================================================================
 */

import React, { useState, useEffect, useRef, useMemo } from 'react';
import { MIN_ELIGIBLE_AGE, MAX_ELIGIBLE_AGE } from './StudentFormConstants';
import './DobDatePicker.css';

const MONTH_LABELS = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

const WEEKDAY_LABELS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

function parseIsoDate(iso) {
  const m = String(iso || '').trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  const dt = new Date(year, month - 1, day);
  if (
    Number.isNaN(dt.getTime()) ||
    dt.getFullYear() !== year ||
    dt.getMonth() !== month - 1 ||
    dt.getDate() !== day
  ) {
    return null;
  }
  return { year, month, day, date: dt };
}

function toIsoDate(year, month, day) {
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function formatDisplayDate(iso) {
  const parsed = parseIsoDate(iso);
  if (!parsed) return '';
  return `${String(parsed.day).padStart(2, '0')}/${String(parsed.month).padStart(2, '0')}/${parsed.year}`;
}

export default function DobDatePicker({
  id,
  name = 'date_of_birth',
  value = '',
  min,
  max,
  onChange,
  hasError = false,
  disabled = false,
  placeholder = 'Select Date of Birth (DD/MM/YYYY)',
}) {
  const containerRef = useRef(null);
  const [isOpen, setIsOpen] = useState(false);

  const minParsed = useMemo(() => parseIsoDate(min), [min]);
  const maxParsed = useMemo(() => parseIsoDate(max), [max]);
  const selectedParsed = useMemo(() => parseIsoDate(value), [value]);

  const defaultYear = useMemo(() => {
    if (selectedParsed) return selectedParsed.year;
    if (maxParsed) return Math.max(maxParsed.year - 10, minParsed ? minParsed.year : 1926);
    return new Date().getFullYear() - MIN_ELIGIBLE_AGE;
  }, [selectedParsed, maxParsed, minParsed]);

  const defaultMonth = selectedParsed ? selectedParsed.month : 1;

  const [viewYear, setViewYear] = useState(defaultYear);
  const [viewMonth, setViewMonth] = useState(defaultMonth);

  useEffect(() => {
    if (selectedParsed) {
      setViewYear(selectedParsed.year);
      setViewMonth(selectedParsed.month);
    }
  }, [selectedParsed]);

  useEffect(() => {
    if (!isOpen) return undefined;

    const handleOutsideClick = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };
    const handleEscape = (e) => {
      if (e.key === 'Escape') setIsOpen(false);
    };

    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [isOpen]);

  const yearOptions = useMemo(() => {
    const nowYear = new Date().getFullYear();
    const startYear = minParsed ? minParsed.year : nowYear - MAX_ELIGIBLE_AGE;
    const endYear = maxParsed ? maxParsed.year : nowYear - MIN_ELIGIBLE_AGE;
    const list = [];
    for (let y = endYear; y >= startYear; y -= 1) {
      list.push(y);
    }
    return list;
  }, [minParsed, maxParsed]);

  const calendarCells = useMemo(() => {
    const firstWeekday = new Date(viewYear, viewMonth - 1, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonth, 0).getDate();
    const cells = [];

    for (let i = 0; i < firstWeekday; i += 1) {
      cells.push({ type: 'empty', key: `empty-${i}` });
    }

    for (let day = 1; day <= daysInMonth; day += 1) {
      const iso = toIsoDate(viewYear, viewMonth, day);
      const isBeforeMin = Boolean(min && iso < min);
      const isAfterMax = Boolean(max && iso > max);
      const isDisabled = isBeforeMin || isAfterMax;
      const isSelected = value === iso;

      cells.push({
        type: 'day',
        key: iso,
        day,
        iso,
        isDisabled,
        isSelected,
      });
    }

    return cells;
  }, [viewYear, viewMonth, min, max, value]);

  const emitChange = (nextIso) => {
    if (typeof onChange === 'function') {
      onChange({ target: { name, value: nextIso } });
    }
  };

  const handleSelectDay = (cell) => {
    if (cell.isDisabled) return;
    emitChange(cell.iso);
    setIsOpen(false);
  };

  const handlePrevMonth = () => {
    if (viewMonth === 1) {
      setViewMonth(12);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 12) {
      setViewMonth(1);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const handleClear = (e) => {
    e.stopPropagation();
    emitChange('');
    setIsOpen(false);
  };

  const handleSelectMaxEligible = () => {
    if (!max) return;
    const parsed = parseIsoDate(max);
    if (parsed) {
      setViewYear(parsed.year);
      setViewMonth(parsed.month);
    }
    emitChange(max);
    setIsOpen(false);
  };

  const displayText = formatDisplayDate(value);

  return (
    <div ref={containerRef} className="ddp-root">
      <div
        className={`ddp-trigger-wrap ${isOpen ? 'is-open' : ''} ${
          hasError ? 'has-error' : ''
        } ${disabled ? 'is-disabled' : ''}`}
      >
        <button
          id={id}
          type="button"
          disabled={disabled}
          aria-expanded={isOpen}
          aria-haspopup="dialog"
          onClick={() => !disabled && setIsOpen((prev) => !prev)}
          className={`ddp-trigger ${displayText ? 'has-value' : ''}`}
        >
          <span className="ddp-trigger-text">{displayText || placeholder}</span>
          <span className="ddp-calendar-icon" aria-hidden="true">
            📅
          </span>
        </button>

        {value && !disabled && (
          <button
            type="button"
            onClick={handleClear}
            className="ddp-clear-btn"
            aria-label="Clear Date of Birth"
            title="Clear date"
          >
            ×
          </button>
        )}
      </div>

      {isOpen && !disabled && (
        <div
          className="ddp-popover"
          role="dialog"
          aria-label="Date of Birth calendar picker"
        >
          <div className="ddp-toolbar">
            <button
              type="button"
              onClick={handlePrevMonth}
              className="ddp-nav-btn"
              aria-label="Previous month"
            >
              ‹
            </button>

            <div className="ddp-selectors">
              <select
                aria-label="Month"
                value={viewMonth}
                onChange={(e) => setViewMonth(Number(e.target.value))}
                className="ddp-select"
              >
                {MONTH_LABELS.map((label, idx) => (
                  <option key={label} value={idx + 1}>
                    {label}
                  </option>
                ))}
              </select>

              <select
                aria-label="Year"
                value={viewYear}
                onChange={(e) => setViewYear(Number(e.target.value))}
                className="ddp-select ddp-year-select"
              >
                {yearOptions.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={handleNextMonth}
              className="ddp-nav-btn"
              aria-label="Next month"
            >
              ›
            </button>
          </div>

          <div className="ddp-weekdays" role="row">
            {WEEKDAY_LABELS.map((wd) => (
              <span key={wd} className="ddp-weekday">
                {wd}
              </span>
            ))}
          </div>

          <div className="ddp-grid" role="grid">
            {calendarCells.map((cell) => {
              if (cell.type === 'empty') {
                return <span key={cell.key} className="ddp-cell-empty" />;
              }
              return (
                <button
                  key={cell.key}
                  type="button"
                  disabled={cell.isDisabled}
                  onClick={() => handleSelectDay(cell)}
                  aria-pressed={cell.isSelected}
                  className={`ddp-day-btn ${cell.isSelected ? 'is-selected' : ''}`}
                >
                  {cell.day}
                </button>
              );
            })}
          </div>

          <div className="ddp-footer">
            <span className="ddp-range-note">
              Allowed: {min || '—'} to {max || '—'}
            </span>
            <div className="ddp-footer-actions">
              {max && (
                <button
                  type="button"
                  onClick={handleSelectMaxEligible}
                  className="ddp-footer-btn"
                >
                  Min Age (18)
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="ddp-footer-btn is-primary"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
