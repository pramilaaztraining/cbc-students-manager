/**
 * ============================================================================
 * @file StudentSearchSelect.jsx
 * @description Searchable student dropdown with a non-editable combobox
 *              trigger and an in-menu search input. Displays `Roll No — Full
 *              Name (District)` without exposing raw database IDs, while still
 *              returning `student.id` (or `'ALL'` when enabled).
 * ============================================================================
 */

import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import './StudentSearchSelect.css';

export default function StudentSearchSelect({
  inputId = 'student-search-select',
  label = 'Select Student',
  placeholder = '-- Choose student or search Roll No / name --',
  searchPlaceholder = 'Search Roll No, name, or district...',
  students = [],
  selectedStudentId = '',
  onSelectStudent,
  allowAllOption = false,
  allOptionLabel = 'ALL STUDENTS',
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const wrapperRef = useRef(null);
  const searchInputRef = useRef(null);

  const safeStudents = useMemo(
    () => (Array.isArray(students) ? students : []),
    [students]
  );

  const listboxId = `${inputId}-listbox`;

  const selectedStudent = useMemo(
    () => safeStudents.find((s) => String(s.id) === String(selectedStudentId)),
    [safeStudents, selectedStudentId]
  );

  const getRollNo = useCallback(
    (s) => String(s.roll_no || s.rollNo || s.roll_number || '').trim(),
    []
  );

  const getFullName = useCallback(
    (s) =>
      [s.title_prefix, s.first_name, s.last_name]
        .filter(Boolean)
        .join(' ')
        .trim() ||
      s.full_name ||
      s.name ||
      'Unnamed',
    []
  );

  const formatStudentOption = useCallback(
    (s) => {
      const rollNo = getRollNo(s);
      const fullName = getFullName(s);
      const districtPart = s.district
        ? ` (${String(s.district).replace(/[[\]()]/g, '').trim()})`
        : '';

      return rollNo
        ? `${rollNo} — ${fullName}${districtPart}`
        : `${fullName}${districtPart}`;
    },
    [getRollNo, getFullName]
  );

  const isAllSelected =
    allowAllOption &&
    (!selectedStudentId || String(selectedStudentId).toUpperCase() === 'ALL');

  const displayText = useMemo(() => {
    if (isAllSelected) return allOptionLabel;
    return selectedStudent ? formatStudentOption(selectedStudent) : '';
  }, [isAllSelected, allOptionLabel, selectedStudent, formatStudentOption]);

  const filteredStudents = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return safeStudents;
    return safeStudents.filter((s) => {
      const rollNo = getRollNo(s).toLowerCase();
      const fullName = getFullName(s).toLowerCase();
      return (
        rollNo.includes(q) ||
        fullName.includes(q) ||
        String(s.district || '')
          .toLowerCase()
          .includes(q) ||
        String(s.city || '')
          .toLowerCase()
          .includes(q) ||
        String(s.phone || '')
          .toLowerCase()
          .includes(q)
      );
    });
  }, [safeStudents, searchTerm, getRollNo, getFullName]);

  useEffect(() => {
    const handleOutsideClick = (event) => {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target)) {
        setIsOpen(false);
        setSearchTerm('');
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  useEffect(() => {
    if (isOpen && searchInputRef.current) {
      searchInputRef.current.focus();
    }
  }, [isOpen]);

  const handleChoose = (id) => {
    onSelectStudent?.(id);
    setIsOpen(false);
    setSearchTerm('');
  };

  const handleClear = (e) => {
    e.stopPropagation();
    onSelectStudent?.(allowAllOption ? 'ALL' : '');
    setSearchTerm('');
  };

  const canClear = allowAllOption ? !isAllSelected : Boolean(selectedStudentId);

  return (
    <div className="sss-wrapper" ref={wrapperRef}>
      {label && (
        <label htmlFor={inputId} className="sss-label">
          {label}
        </label>
      )}

      <div
        id={inputId}
        role="combobox"
        tabIndex={0}
        aria-controls={listboxId}
        aria-expanded={isOpen}
        aria-haspopup="listbox"
        onClick={() => setIsOpen((prev) => !prev)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            setIsOpen((prev) => !prev);
          } else if (e.key === 'Escape') {
            setIsOpen(false);
            setSearchTerm('');
          }
        }}
        className={`sss-trigger ${isOpen ? 'is-open' : ''}`}
      >
        <span
          className={`sss-display-text ${
            displayText ? 'has-value' : 'is-placeholder'
          }`}
        >
          {displayText || placeholder}
        </span>

        <div className="sss-trigger-actions">
          {canClear && (
            <button
              type="button"
              aria-label="Clear selected student"
              onClick={handleClear}
              className="sss-clear-btn"
            >
              ✕
            </button>
          )}
          <span className="sss-arrow" aria-hidden="true">
            ▾
          </span>
        </div>
      </div>

      {isOpen && (
        <div id={listboxId} role="listbox" className="sss-menu">
          <div className="sss-search-wrap">
            <input
              ref={searchInputRef}
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  setIsOpen(false);
                  setSearchTerm('');
                } else if (e.key === 'Enter' && filteredStudents.length > 0) {
                  e.preventDefault();
                  handleChoose(filteredStudents[0].id);
                }
              }}
              placeholder={searchPlaceholder}
              className="sss-search-input"
            />
          </div>

          <ul className="sss-list">
            {allowAllOption && (
              <li
                role="option"
                aria-selected={isAllSelected}
                onClick={() => handleChoose('ALL')}
                className={`sss-option sss-option--all ${
                  isAllSelected ? 'is-selected' : ''
                }`}
              >
                {allOptionLabel}
              </li>
            )}

            {filteredStudents.length === 0 ? (
              <li className="sss-empty">No matching students</li>
            ) : (
              filteredStudents.map((s) => {
                const isSelected = String(s.id) === String(selectedStudentId);
                return (
                  <li
                    key={s.id}
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => handleChoose(s.id)}
                    className={`sss-option ${isSelected ? 'is-selected' : ''}`}
                  >
                    {formatStudentOption(s)}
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