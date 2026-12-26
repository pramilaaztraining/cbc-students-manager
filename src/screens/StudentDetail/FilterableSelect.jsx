/**
 * ============================================================================
 * @file FilterableSelect.jsx
 * @description Accessible, searchable dropdown select component used for
 *              Country and State / Union Territory selection. Supports case-
 *              insensitive value matching, one-click clearing, outside-click
 *              dismissal, keyboard navigation, and Escape-key closing.
 * ============================================================================
 */

import React, { useState, useEffect, useRef, useMemo, useId } from 'react';
import './StudentFormScreen.css';

function normalizeOptions(rawOptions) {
  if (!Array.isArray(rawOptions)) return [];
  return rawOptions
    .filter((opt) => opt != null)
    .map((opt) => {
      if (typeof opt === 'string' || typeof opt === 'number') {
        const str = String(opt);
        return { value: str, label: str };
      }
      const value = opt.value ?? opt.code ?? opt.name ?? '';
      const label = opt.label ?? opt.name ?? String(value);
      return {
        ...opt,
        value: String(value),
        label: String(label),
      };
    })
    .filter((opt) => opt.value !== '' || opt.label !== '');
}

export default function FilterableSelect({
  options = [],
  value = '',
  onChange,
  placeholder = 'Select...',
  searchPlaceholder = 'Search...',
  hasError = false,
  disabled = false,
}) {
  const listboxId = useId();
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [activeIndex, setActiveIndex] = useState(-1);
  const wrapperRef = useRef(null);
  const searchInputRef = useRef(null);

  const normalizedOptions = useMemo(() => normalizeOptions(options), [options]);

  const normalizedValue = String(value ?? '').trim().toLowerCase();

  const selectedOption = useMemo(
    () =>
      normalizedOptions.find(
        (opt) => opt.value.trim().toLowerCase() === normalizedValue
      ) || null,
    [normalizedOptions, normalizedValue]
  );

  const filteredOptions = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    if (!query) return normalizedOptions;
    return normalizedOptions.filter(
      (opt) =>
        opt.label.toLowerCase().includes(query) ||
        opt.value.toLowerCase().includes(query)
    );
  }, [normalizedOptions, searchTerm]);

  useEffect(() => {
    if (disabled && isOpen) {
      setIsOpen(false);
    }
  }, [disabled, isOpen]);

  useEffect(() => {
    if (!isOpen) {
      setActiveIndex(-1);
      return undefined;
    }
    setSearchTerm('');
    setActiveIndex(0);
    const focusTimer = setTimeout(() => {
      searchInputRef.current?.focus();
    }, 0);
    return () => clearTimeout(focusTimer);
  }, [isOpen]);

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

  const handleSelect = (optValue) => {
    onChange?.(optValue);
    setIsOpen(false);
  };

  const handleClear = (e) => {
    e.preventDefault();
    e.stopPropagation();
    onChange?.('');
    setIsOpen(false);
  };

  const handleSearchKeyDown = (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (filteredOptions.length === 0) return;
      setActiveIndex((prev) => (prev + 1) % filteredOptions.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (filteredOptions.length === 0) return;
      setActiveIndex((prev) =>
        prev <= 0 ? filteredOptions.length - 1 : prev - 1
      );
    } else if (e.key === 'Enter' && activeIndex >= 0) {
      e.preventDefault();
      const chosen = filteredOptions[activeIndex];
      if (chosen) handleSelect(chosen.value);
    }
  };

  const activeOptionId =
    isOpen && activeIndex >= 0 && filteredOptions[activeIndex]
      ? `${listboxId}-opt-${activeIndex}`
      : undefined;

  return (
    <div className="sfs-fselect" ref={wrapperRef}>
      <div
        className={`sfs-fselect-trigger-wrap ${hasError ? 'sfs-input-error' : ''} ${
          isOpen ? 'is-open' : ''
        } ${disabled ? 'is-disabled' : ''}`}
      >
        <button
          type="button"
          role="combobox"
          disabled={disabled}
          aria-expanded={isOpen}
          aria-controls={listboxId}
          aria-activedescendant={activeOptionId}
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
            onChange={(e) => {
              setSearchTerm(e.target.value);
              setActiveIndex(0);
            }}
            onKeyDown={handleSearchKeyDown}
            placeholder={searchPlaceholder}
            aria-autocomplete="list"
            aria-controls={listboxId}
            className="sfs-fselect-search"
          />

          <ul id={listboxId} className="sfs-fselect-list" role="listbox">
            {filteredOptions.length === 0 ? (
              <li className="sfs-fselect-empty">No matches found</li>
            ) : (
              filteredOptions.map((opt, idx) => {
                const isSelected =
                  selectedOption &&
                  selectedOption.value.trim().toLowerCase() ===
                    opt.value.trim().toLowerCase();
                const isHighlighted = idx === activeIndex;
                return (
                  <li
                    key={`${opt.value}-${idx}`}
                    id={`${listboxId}-opt-${idx}`}
                    role="option"
                    aria-selected={Boolean(isSelected)}
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={() => handleSelect(opt.value)}
                    className={`sfs-fselect-option ${
                      isSelected ? 'is-selected' : ''
                    } ${isHighlighted ? 'is-highlighted' : ''}`}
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