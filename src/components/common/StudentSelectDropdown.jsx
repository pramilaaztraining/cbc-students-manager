/**
 * ============================================================================
 * @file StudentSelectDropdown.jsx
 * @description Searchable student dropdown wrapper used by Academic Evaluations
 *              and other screens accepting `(rows, selectedStudentId,
 *              onStudentChange)`. Delegates search and ARIA listbox behavior to
 *              `StudentSearchSelect`.
 * ============================================================================
 */

import React from 'react';
import StudentSearchSelect from './StudentSearchSelect';
import './StudentSelectDropdown.css';

export default function StudentSelectDropdown({
  rows = [],
  selectedStudentId = '',
  onStudentChange,
  inputId = 'academic-student-select',
}) {
  return (
    <div className="student-select-group">
      <StudentSearchSelect
        inputId={inputId}
        label={
          <span className="student-select-label">
            Select Student from Directory{' '}
            <span className="telugu-label">జాబితా నుండి విద్యార్థిని ఎంచుకోండి</span>
          </span>
        }
        placeholder="-- Choose student from directory --"
        searchPlaceholder="Search by Roll No, name, or district..."
        students={Array.isArray(rows) ? rows : []}
        selectedStudentId={selectedStudentId}
        onSelectStudent={(id) => {
          onStudentChange?.(id);
        }}
      />
    </div>
  );
}