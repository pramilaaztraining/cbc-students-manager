/**
 * ============================================================================
 * @file FilterableSelect.jsx
 * @description Accessible, searchable dropdown select component used for
 *              Country and State / Union Territory selection. Supports case-
 *              insensitive value matching, one-click clearing, outside-click
 *              dismissal, and Escape-key closing.
 * ============================================================================
 */

import React, { useState, useEffect, useRef, useMemo } from 'react';
import './StudentFormScreen.css';

export default function FilterableSelect({
  options = [],
  value = '',
  onChange,
  placeholder = 'Select...',
  searchPlaceholder = 'Search...',
  hasError = false,
  disabled = false,
}) {
  // Dropdown open state and live search input text
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const wrapperRef = useRef(null);
  const searchInputRef = useRef(null);

  // Match current value case-insensitively against provided options
  const selectedOption = useMemo(
    () =>
      options.find(
        (opt) =>
          String(opt.value || '').toLowerCase() ===
          String(value || '').trim().toLowerCase()
      ) || null,
    [options, value]
  );

  // Filter option list by label or value using the search term
  const filteredOptions = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    if (!query) return options;
    return options.filter((opt) =>
      String(opt.label || opt.value || '')
        .toLowerCase()
        .includes(query)
    );
  }, [options, searchTerm]);

  // Reset search query and defer focus until the menu input mounts
  useEffect(() => {
    if (!isOpen) return undefined;
    setSearchTerm('');
    const focusTimer = setTimeout(() => {
      searchInputRef.current?.focus();
    }, 0);
    return () => clearTimeout(focusTimer);
  }, [isOpen]);

  // Close dropdown on outside mousedown or Escape key press
  useEffect(() => {
    if (!isOpen) return undefined;

    const handleOutsideClick = (event) => {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };

    const handleEscape = (event) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [isOpen]);

  // Commit chosen option and close menu
  const handleSelect = (optValue) => {
    onChange?.(optValue);
    setIsOpen(false);
  };

  // Clear active selection without toggling the dropdown open
  const handleClear = (e) => {
    e.preventDefault();
    e.stopPropagation();
    onChange?.('');
    setIsOpen(false);
  };

  return (
    <div className="sfs-fselect" ref={wrapperRef}>
      <div
        className={`sfs-fselect-trigger-wrap ${hasError ? 'sfs-input-error' : ''} ${
          isOpen ? 'is-open' : ''
        } ${disabled ? 'is-disabled' : ''}`}
      >
        <button
          type="button"
          disabled={disabled}
          aria-expanded={isOpen}
          onClick={() => !disabled && setIsOpen((prev) => !prev)}
          className={`sfs-fselect-trigger ${selectedOption ? 'has-value' : ''}`}
        >
          <span className="sfs-fselect-value">
            {selectedOption ? selectedOption.label : placeholder}
          </span>
          <span className="sfs-fselect-caret" aria-hidden="true">
            ▼
          </span>
        </button>

        {selectedOption && !disabled && (
          <span
            role="button"
            tabIndex={0}
            title="Clear selection"
            aria-label="Clear selection"
            onMouseDown={(e) => e.stopPropagation()}
            onClick={handleClear}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') handleClear(e);
            }}
            className="sfs-fselect-clear"
          >
            ×
          </span>
        )}
      </div>

      {isOpen && !disabled && (
        <div className="sfs-fselect-menu">
          <input
            ref={searchInputRef}
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder={searchPlaceholder}
            className="sfs-fselect-search"
          />

          <ul className="sfs-fselect-list" role="listbox">
            {filteredOptions.length === 0 ? (
              <li className="sfs-fselect-empty">No matches found</li>
            ) : (
              filteredOptions.map((opt) => {
                const isSelected =
                  selectedOption && selectedOption.value === opt.value;
                return (
                  <li
                    key={opt.value}
                    role="option"
                    aria-selected={Boolean(isSelected)}
                    onClick={() => handleSelect(opt.value)}
                    className={`sfs-fselect-option ${
                      isSelected ? 'is-selected' : ''
                    }`}
                  >
                    {opt.label}
                  </li>
                );
              })
            )}
          </ul>
        </div>
      )}
    </div>
  );
}