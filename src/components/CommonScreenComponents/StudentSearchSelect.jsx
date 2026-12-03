/**
 * ============================================================================
 * @file StudentSearchSelect.jsx
 * @description Searchable student selector with a non-editable display trigger
 *              and a search input inside the dropdown list.
 * ============================================================================
 */

import React, { useState, useMemo, useRef, useEffect } from 'react';
import './StudentSearchSelect.css';

export default function StudentSearchSelect({
    inputId = 'student-search-select',
    label = 'Select Student',
    placeholder = 'Select a student...',
    searchPlaceholder = 'Search by name or ID...',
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

    const listboxId = `${inputId}-listbox`;

    const selectedStudent = useMemo(
        () => students.find((s) => String(s.id) === String(selectedStudentId)),
        [students, selectedStudentId]
    );

    const formatStudentOption = (s) => {
        const fullName = [s.title_prefix, s.first_name, s.last_name]
            .filter(Boolean)
            .join(' ')
            .trim();
        const districtPart = s.district
            ? ` (${String(s.district).replace(/[[\]()]/g, '').trim()})`
            : '';
        return `ID: ${s.id} - ${fullName || 'Unnamed'}${districtPart}`;
    };

    const isAllSelected =
        allowAllOption && (!selectedStudentId || String(selectedStudentId).toUpperCase() === 'ALL');

    const displayText = useMemo(() => {
        if (isAllSelected) {
            return allOptionLabel;
        }
        return selectedStudent ? formatStudentOption(selectedStudent) : '';
    }, [isAllSelected, allOptionLabel, selectedStudent]);

    const filteredStudents = useMemo(() => {
        const q = searchTerm.trim().toLowerCase();
        if (!q) return students;
        return students.filter((s) => {
            const fullName = [s.title_prefix, s.first_name, s.last_name]
                .filter(Boolean)
                .join(' ')
                .toLowerCase();
            return (
                String(s.id).toLowerCase().includes(q) ||
                fullName.includes(q) ||
                String(s.district || '').toLowerCase().includes(q) ||
                String(s.city || '').toLowerCase().includes(q) ||
                String(s.state || '').toLowerCase().includes(q) ||
                String(s.country || '').toLowerCase().includes(q) ||
                String(s.phone || '').toLowerCase().includes(q) ||
                String(s.email || '').toLowerCase().includes(q)
            );
        });
    }, [students, searchTerm]);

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
        onSelectStudent(id);
        setIsOpen(false);
        setSearchTerm('');
    };

    const handleClear = (e) => {
        e.stopPropagation();
        onSelectStudent(allowAllOption ? 'ALL' : '');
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

            {/* Non-editable display box: prevents typing/editing directly in the selected value */}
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
                <span className={`sss-display-text ${displayText ? 'has-value' : 'is-placeholder'}`}>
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

            {/* Dropdown menu with search input inside */}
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
                                className={`sss-option sss-option--all ${isAllSelected ? 'is-selected' : ''}`}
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