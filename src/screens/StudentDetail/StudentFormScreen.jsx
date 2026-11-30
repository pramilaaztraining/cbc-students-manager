import React, { useState, useRef, useMemo } from 'react';
import './StudentFormScreen.css';
import { exportToPDF, exportToExcel } from '../../utils/exportUtils';

const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:5000';

const TITLE_OPTIONS = ['Bro.', 'Sis.'];
const COURSE_OPTIONS = ['C.Th', 'D.Th', 'B.Th', 'M.Min', 'M.Div', 'M.Th'];
const BATCH_OPTIONS = Array.from({ length: 100 }, (_, i) => `Batch ${i + 1}`);
const AVAILABLE_INTERESTS = ['Singing', 'Preaching', 'Testimony Sharing'];

function resolveAssetUrl(url) {
  if (!url) return '';
  if (/^https?:\/\//i.test(url)) return url;
  return `${API_BASE_URL}${url.startsWith('/') ? '' : '/'}${url}`;
}

export default function StudentFormScreen({
  formData,
  setFormData,
  isEditing,
  handleSubmit,
  handleFileChange,
  handleChange,
  rows,
  handleEdit,
  handleDelete,
  setIsEditing
}) {
  const [searchTerm, setSearchTerm] = useState('');
  const [filterBatch, setFilterBatch] = useState('ALL');
  const [filterCourse, setFilterCourse] = useState('ALL');
  const [sortBy, setSortBy] = useState('id-asc');

  const fileInputRef = useRef(null);
  const aadharInputRef = useRef(null);
  const educationDocInputRef = useRef(null);

  const [aadharFileName, setAadharFileName] = useState('');
  const [educationDocFileName, setEducationDocFileName] = useState('');

  const batchFilterOptions = useMemo(() => {
    const set = new Set(BATCH_OPTIONS);
    (rows || []).forEach((r) => {
      if (r.batch && String(r.batch).trim()) {
        set.add(String(r.batch).trim());
      }
    });
    return Array.from(set).sort((a, b) =>
      a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' })
    );
  }, [rows]);

  const courseFilterOptions = useMemo(() => {
    const set = new Set(COURSE_OPTIONS);
    (rows || []).forEach((r) => {
      if (r.course && String(r.course).trim()) {
        set.add(String(r.course).trim());
      }
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [rows]);

  const getInterestsArray = (val) => {
    if (Array.isArray(val)) return val;
    if (typeof val === 'string' && val.trim() !== '') {
      try {
        const parsed = JSON.parse(val);
        if (Array.isArray(parsed)) return parsed;
      } catch (e) {
        return val
          .split(',')
          .map((item) => item.trim())
          .filter(Boolean);
      }
    }
    return [];
  };

  const currentInterests = getInterestsArray(formData.interest);

  const handleCheckboxChange = (e) => {
    const { value, checked } = e.target;
    let updatedInterests = [...currentInterests];
    if (checked) {
      if (!updatedInterests.includes(value)) updatedInterests.push(value);
    } else {
      updatedInterests = updatedInterests.filter((i) => i !== value);
    }
    setFormData((prev) => ({ ...prev, interest: updatedInterests }));
  };

  const handleDocumentChange = (e, docType) => {
    const file = e.target.files?.[0] || null;
    if (docType === 'aadhar') {
      setAadharFileName(file ? file.name : '');
      setFormData((prev) => ({ ...prev, aadhar_card: file }));
    } else if (docType === 'education') {
      setEducationDocFileName(file ? file.name : '');
      setFormData((prev) => ({ ...prev, education_document: file }));
    }
    if (handleFileChange) {
      handleFileChange(e, docType);
    }
  };

  const clearFileRefs = () => {
    if (fileInputRef.current) fileInputRef.current.value = '';
    if (aadharInputRef.current) aadharInputRef.current.value = '';
    if (educationDocInputRef.current) educationDocInputRef.current.value = '';
    setAadharFileName('');
    setEducationDocFileName('');
  };

  const resetFormState = () => {
    setIsEditing(false);
    setFormData({
      id: null,
      title_prefix: '',
      first_name: '',
      last_name: '',
      email: '',
      course: '',
      batch: '',
      district: '',
      phone: '',
      interest: [],
      photo_url: '',
      aadhar_card: null,
      aadhar_card_url: '',
      education_document: null,
      education_doc_url: ''
    });
    clearFileRefs();
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();

    const payload = {
      ...formData,
      title_prefix: formData.title_prefix || null
    };

    await handleSubmit(e, payload);
    clearFileRefs();
  };

  const onEditClick = (row) => {
    clearFileRefs();
    if (handleEdit) {
      handleEdit({
        ...row,
        title_prefix: row.title_prefix || ''
      });
    } else {
      setIsEditing(true);
      setFormData({
        id: row.id,
        title_prefix: row.title_prefix || '',
        first_name: row.first_name || '',
        last_name: row.last_name || '',
        email: row.email || '',
        course: row.course || '',
        batch: row.batch || '',
        district: row.district || '',
        phone: row.phone || '',
        interest: row.interest || [],
        photo_url: row.photo_url || '',
        aadhar_card: null,
        aadhar_card_url: row.aadhar_card_url || '',
        education_document: null,
        education_doc_url: row.education_doc_url || ''
      });
    }
  };

  const filteredRows = (rows || []).filter((row) => {
    if (filterBatch !== 'ALL' && String(row.batch || '').trim() !== filterBatch) {
      return false;
    }
    if (filterCourse !== 'ALL' && String(row.course || '').trim() !== filterCourse) {
      return false;
    }

    const query = searchTerm.toLowerCase();
    const fullName = `${row.title_prefix || ''} ${row.first_name || ''} ${row.last_name || ''}`.toLowerCase();
    const district = (row.district || '').toLowerCase();
    const course = (row.course || '').toLowerCase();
    const batch = (row.batch || '').toLowerCase();
    const idStr = String(row.id || '');
    return (
      fullName.includes(query) ||
      district.includes(query) ||
      course.includes(query) ||
      batch.includes(query) ||
      idStr.includes(query)
    );
  });

  const sortedRows = [...filteredRows].sort((a, b) => {
    if (sortBy === 'id-asc') return (a.id || 0) - (b.id || 0);
    if (sortBy === 'id-desc') return (b.id || 0) - (a.id || 0);
    if (sortBy === 'name-asc') return (a.first_name || '').localeCompare(b.first_name || '');
    if (sortBy === 'district-asc') return (a.district || '').localeCompare(b.district || '');
    if (sortBy === 'course-asc') return (a.course || '').localeCompare(b.course || '');
    if (sortBy === 'batch-asc') return (a.batch || '').localeCompare(b.batch || '');
    return 0;
  });

  return (
    <div className="screen-section">
      <div className="section-intro">
        <h2>Section 1: Initial Student Detail Creation</h2>
        <p className="subtitle">
          Add or edit student demographics, courses, batch details, interests, profile photos, and verification documents.
        </p>
      </div>

      <form onSubmit={handleFormSubmit} className="form-card">
        <h3 className="form-card-title">
          {isEditing ? `Edit Student Profile [ID: ${formData.id}]` : 'Create New Student Profile'}
        </h3>

        <div className="form-grid-4col">
          <div className="form-group">
            <label className="form-label">Title *</label>
            <select
              name="title_prefix"
              value={formData.title_prefix || ''}
              onChange={handleChange}
              className="form-input"
              required
            >
              <option value="" disabled>Select title...</option>
              {TITLE_OPTIONS.map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label className="form-label">First Name *</label>
            <input
              type="text"
              name="first_name"
              value={formData.first_name || ''}
              onChange={handleChange}
              placeholder="Enter first name..."
              className="form-input"
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label">Last Name</label>
            <input
              type="text"
              name="last_name"
              value={formData.last_name || ''}
              onChange={handleChange}
              placeholder="Enter last name..."
              className="form-input"
            />
          </div>

          <div className="form-group">
            <label className="form-label">Email</label>
            <input
              type="email"
              name="email"
              value={formData.email || ''}
              onChange={handleChange}
              placeholder="Enter email..."
              className="form-input"
            />
          </div>

          <div className="form-group">
            <label className="form-label">Course *</label>
            <select
              name="course"
              value={formData.course || ''}
              onChange={handleChange}
              className="form-input"
              required
            >
              <option value="" disabled>Select course...</option>
              {COURSE_OPTIONS.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label className="form-label">Batch *</label>
            <select
              name="batch"
              value={formData.batch || ''}
              onChange={handleChange}
              className="form-input"
              required
            >
              <option value="" disabled>Select batch...</option>
              {BATCH_OPTIONS.map((b) => (
                <option key={b} value={b}>{b}</option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label className="form-label">District *</label>
            <input
              type="text"
              name="district"
              value={formData.district || ''}
              onChange={handleChange}
              placeholder="Enter district..."
              className="form-input"
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label">Phone Number</label>
            <input
              type="text"
              name="phone"
              value={formData.phone || ''}
              onChange={handleChange}
              placeholder="Enter phone..."
              className="form-input"
            />
          </div>

          <div className="form-group" style={{ gridColumn: 'span 2' }}>
            <label className="form-label">Areas of Interest</label>
            <div style={{ display: 'flex', gap: '15px', marginTop: '10px', flexWrap: 'wrap' }}>
              {AVAILABLE_INTERESTS.map((interestOption) => (
                <label
                  key={interestOption}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    cursor: 'pointer',
                    fontSize: '14px',
                    fontWeight: '500'
                  }}
                >
                  <input
                    type="checkbox"
                    value={interestOption}
                    checked={currentInterests.includes(interestOption)}
                    onChange={handleCheckboxChange}
                  />
                  {interestOption}
                </label>
              ))}
            </div>
          </div>

          <div className="form-group" style={{ gridColumn: 'span 2' }}>
            <label className="form-label">Upload Photo</label>
            <div className="upload-field-box">
              <input
                type="file"
                name="photo"
                accept="image/*"
                onChange={handleFileChange}
                ref={fileInputRef}
              />
            </div>
            {formData.photo_url && (
              <div className="photo-preview-container">
                <img
                  src={resolveAssetUrl(formData.photo_url)}
                  alt="Preview"
                  className="photo-preview-img"
                  onError={(e) => {
                    e.currentTarget.style.display = 'none';
                  }}
                />
              </div>
            )}
          </div>

          <div className="form-group" style={{ gridColumn: 'span 2' }}>
            <label className="form-label">Aadhaar Card</label>
            <div className="upload-field-box">
              <input
                type="file"
                name="aadhar_card"
                accept=".pdf,image/*"
                ref={aadharInputRef}
                onChange={(e) => handleDocumentChange(e, 'aadhar')}
                hidden
              />
              <button
                type="button"
                className="doc-upload-btn"
                onClick={() => aadharInputRef.current?.click()}
              >
                🪪 Add Aadhaar Card
              </button>
              <span className="upload-file-name">
                {aadharFileName || (formData.aadhar_card_url ? 'Aadhaar uploaded' : 'No file chosen')}
              </span>
              {formData.aadhar_card_url && !aadharFileName && (
                <a
                  href={resolveAssetUrl(formData.aadhar_card_url)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="doc-view-link"
                >
                  View
                </a>
              )}
            </div>
          </div>

          <div className="form-group" style={{ gridColumn: 'span 2' }}>
            <label className="form-label">Education Document</label>
            <div className="upload-field-box">
              <input
                type="file"
                name="education_document"
                accept=".pdf,.doc,.docx,image/*"
                ref={educationDocInputRef}
                onChange={(e) => handleDocumentChange(e, 'education')}
                hidden
              />
              <button
                type="button"
                className="doc-upload-btn"
                onClick={() => educationDocInputRef.current?.click()}
              >
                📄 Add Education Document
              </button>
              <span className="upload-file-name">
                {educationDocFileName ||
                  (formData.education_doc_url ? 'Document uploaded' : 'No file chosen')}
              </span>
              {formData.education_doc_url && !educationDocFileName && (
                <a
                  href={resolveAssetUrl(formData.education_doc_url)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="doc-view-link"
                >
                  View
                </a>
              )}
            </div>
          </div>
        </div>

        <div className="form-actions">
          <button
            type="submit"
            className="save-btn"
            style={{ backgroundColor: isEditing ? '#d97706' : '#2563eb' }}
          >
            {isEditing ? `Update Student Details [ID: ${formData.id}]` : 'Save Student Details'}
          </button>

          {isEditing && (
            <button type="button" onClick={resetFormState} className="cancel-btn">
              Cancel Edit
            </button>
          )}
        </div>
      </form>

      <div className="directory-section">
        <div className="directory-header">
          <h3 className="directory-title">Registered Students Directory</h3>
          <div className="directory-controls">
            <input
              type="text"
              placeholder="Search by name, district, ID..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="directory-search-input"
            />

            <select
              aria-label="Filter by Batch"
              value={filterBatch}
              onChange={(e) => setFilterBatch(e.target.value)}
              className="directory-filter-select"
            >
              <option value="ALL">All Batches</option>
              {batchFilterOptions.map((b) => (
                <option key={b} value={b}>{b}</option>
              ))}
            </select>

            <select
              aria-label="Filter by Course"
              value={filterCourse}
              onChange={(e) => setFilterCourse(e.target.value)}
              className="directory-filter-select"
            >
              <option value="ALL">All Courses</option>
              {courseFilterOptions.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>

            <select
              aria-label="Sort Students"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="directory-sort-select"
            >
              <option value="id-asc">Sort by ID (#)</option>
              <option value="id-desc">Sort by ID (Desc)</option>
              <option value="name-asc">Sort by First Name</option>
              <option value="district-asc">Sort by District</option>
              <option value="course-asc">Sort by Course</option>
              <option value="batch-asc">Sort by Batch</option>
            </select>

            <span className="records-badge">Records: {sortedRows.length}</span>

            <button onClick={() => exportToPDF(sortedRows)} className="download-pdf-btn">
              📥 Download PDF
            </button>
            <button onClick={() => exportToExcel(sortedRows)} className="download-excel-btn">
              📊 Download CSV / Excel
            </button>
          </div>
        </div>

        <div className="table-card">
          <div className="table-responsive">
            <table className="data-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Title</th>
                  <th>First Name</th>
                  <th>Last Name</th>
                  <th>District</th>
                  <th>Course</th>
                  <th>Batch</th>
                  <th>Photo</th>
                  <th>Documents</th>
                  <th className="text-center">Actions</th>
                </tr>
              </thead>
              <tbody>
                {sortedRows.map((row) => (
                  <tr key={row.id}>
                    <td>#{row.id}</td>
                    <td>{row.title_prefix || '—'}</td>
                    <td>{row.first_name}</td>
                    <td>{row.last_name || 'N/A'}</td>
                    <td>{row.district}</td>
                    <td>{row.course}</td>
                    <td>{row.batch}</td>
                    <td>
                      {row.photo_url ? (
                        <>
                          <img
                            src={resolveAssetUrl(row.photo_url)}
                            alt="Student"
                            className="table-student-photo"
                            onError={(e) => {
                              e.currentTarget.style.display = 'none';
                              if (e.currentTarget.nextSibling) {
                                e.currentTarget.nextSibling.style.display = 'inline';
                              }
                            }}
                          />
                          <span className="doc-missing-text" style={{ display: 'none' }}>
                            No Photo
                          </span>
                        </>
                      ) : (
                        <span className="doc-missing-text">No Photo</span>
                      )}
                    </td>
                    <td>
                      <div className="table-docs-links">
                        {row.aadhar_card_url ? (
                          <a
                            href={resolveAssetUrl(row.aadhar_card_url)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="doc-view-link"
                          >
                            Aadhaar
                          </a>
                        ) : null}
                        {row.education_doc_url ? (
                          <a
                            href={resolveAssetUrl(row.education_doc_url)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="doc-view-link"
                          >
                            Education
                          </a>
                        ) : null}
                        {!row.aadhar_card_url && !row.education_doc_url && (
                          <span className="doc-missing-text">—</span>
                        )}
                      </div>
                    </td>
                    <td className="text-center">
                      <button onClick={() => onEditClick(row)} className="edit-action-btn">
                        Edit
                      </button>
                      <button onClick={() => handleDelete(row.id)} className="delete-action-btn">
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}