/**
 * ============================================================================
 * @file FilterableSelect.jsx
 * @description Accessible, searchable dropdown select component used for
 *              Country and State / Union Territory selection.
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
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const wrapperRef = useRef(null);
  const searchInputRef = useRef(null);

  const selectedOption = useMemo(
    () =>
      options.find(
        (opt) =>
          String(opt.value || '').toLowerCase() ===
          String(value || '').trim().toLowerCase()
      ) || null,
    [options, value]
  );

  const filteredOptions = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    if (!query) return options;
    return options.filter((opt) =>
      String(opt.label || opt.value || '')
        .toLowerCase()
        .includes(query)
    );
  }, [options, searchTerm]);

  useEffect(() => {
    if (isOpen) {
      setSearchTerm('');
      setTimeout(() => searchInputRef.current?.focus(), 0);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const handleOutsideClick = (event) => {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [isOpen]);

  const handleSelect = (optValue) => {
    onChange?.(optValue);
    setIsOpen(false);
  };

  const handleClear = (e) => {
    e.stopPropagation();
    onChange?.('');
    setIsOpen(false);
  };

  return (
    <div className="sfs-fselect" ref={wrapperRef}>
      <button
        type="button"
        disabled={disabled}
        aria-expanded={isOpen}
        onClick={() => !disabled && setIsOpen((prev) => !prev)}
        className={`sfs-fselect-trigger ${selectedOption ? 'has-value' : ''} ${isOpen ? 'is-open' : ''
          } ${hasError ? 'sfs-input-error' : ''}`}
      >
        <span className="sfs-fselect-value">
          {selectedOption ? selectedOption.label : placeholder}
        </span>

        <span className="sfs-fselect-icons">
          {selectedOption && !disabled && (
            <span
              role="button"
              tabIndex={-1}
              aria-label="Clear selection"
              className="sfs-fselect-clear"
              onClick={handleClear}
            >
              ×
            </span>
          )}
          <span className="sfs-fselect-caret" aria-hidden="true">
            ▼
          </span>
        </span>
      </button>

      {isOpen && (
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
                    className={`sfs-fselect-option ${isSelected ? 'is-selected' : ''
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