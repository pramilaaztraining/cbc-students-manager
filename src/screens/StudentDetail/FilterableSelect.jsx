/**
 * ============================================================================
 * @file FilterableSelect.jsx
 * @description Searchable dropdown select component used in student registration
 *              (Country and State/Region fields) with case-insensitive filtering,
 *              clear action, outside-click dismissal, and Escape/Enter shortcuts.
 * ============================================================================
 */

import React, { useState, useMemo, useEffect, useRef } from 'react';

export default function FilterableSelect({
  options = [],
  value = '',
  onChange,
  placeholder = 'Select...',
  searchPlaceholder = 'Filter options...',
  hasError = false,
  disabled = false,
  allowClear = true,
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [filterQuery, setFilterQuery] = useState('');
  const wrapperRef = useRef(null);
  const searchInputRef = useRef(null);

  // Dismiss dropdown when clicking outside the select container
  useEffect(() => {
    const handleOutsideClick = (event) => {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target)) {
        setIsOpen(false);
        setFilterQuery('');
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  // Automatically focus the filter input when the dropdown opens
  useEffect(() => {
    if (isOpen && searchInputRef.current) {
      searchInputRef.current.focus();
    }
  }, [isOpen]);

  // Filter available options case-insensitively by label
  const filteredOptions = useMemo(() => {
    const q = filterQuery.trim().toLowerCase();
    if (!q) return options;
    return options.filter((opt) => String(opt.label || '').toLowerCase().includes(q));
  }, [options, filterQuery]);

  const handleToggleOpen = () => {
    if (disabled) return;
    setIsOpen((prev) => {
      const next = !prev;
      if (!next) setFilterQuery('');
      return next;
    });
  };

  const handleSelectOption = (optionValue) => {
    onChange(optionValue);
    setIsOpen(false);
    setFilterQuery('');
  };

  const handleClearValue = (e) => {
    e.stopPropagation();
    if (disabled) return;
    onChange('');
    setFilterQuery('');
  };

  return (
    <div className="sfs-filter-dropdown" ref={wrapperRef}>
      {/* Dropdown Trigger Button */}
      <button
        type="button"
        disabled={disabled}
        onClick={handleToggleOpen}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        className={`sfs-input sfs-filter-trigger ${hasError ? 'sfs-input-error' : ''} ${
          isOpen ? 'is-open' : ''
        }`}
      >
        <span className={value ? 'sfs-filter-value' : 'sfs-filter-placeholder'}>
          {value || placeholder}
        </span>

        {allowClear && value && !disabled && (
          <span
            role="button"
            tabIndex={-1}
            aria-label="Clear selection"
            onClick={handleClearValue}
            className="sfs-filter-clear"
          >
            ✕
          </span>
        )}

        <span className="sfs-filter-arrow" aria-hidden="true">
          ▾
        </span>
      </button>

      {/* Searchable Option List */}
      {isOpen && (
        <div className="sfs-filter-menu" role="listbox">
          <div className="sfs-filter-search-wrap">
            <input
              ref={searchInputRef}
              type="text"
              value={filterQuery}
              onChange={(e) => setFilterQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  setIsOpen(false);
                  setFilterQuery('');
                } else if (e.key === 'Enter' && filteredOptions.length > 0) {
                  e.preventDefault();
                  handleSelectOption(filteredOptions[0].value);
                }
              }}
              placeholder={searchPlaceholder}
              className="sfs-filter-menu-input"
            />
          </div>

          <ul className="sfs-filter-list">
            {filteredOptions.length === 0 ? (
              <li className="sfs-filter-empty">No matching results</li>
            ) : (
              filteredOptions.map((opt) => {
                const isSelected =
                  String(opt.value || '').toLowerCase() ===
                  String(value || '').trim().toLowerCase();
                return (
                  <li
                    key={`${opt.isoCode || opt.value}`}
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => handleSelectOption(opt.value)}
                    className={`sfs-filter-option ${isSelected ? 'selected' : ''}`}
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