import React, { useState, useRef, useMemo } from 'react';
import './StudentFormScreen.css';
import { exportToPDF, exportToExcel } from '../../utils/exportUtils';

const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:5000';

const TITLE_OPTIONS = ['Bro.', 'Sis.'];
const COURSE_OPTIONS = ['C.Th', 'D.Th', 'B.Th', 'M.Min', 'M.Div', 'M.Th'];
const BATCH_OPTIONS = Array.from({ length: 100 }, (_, i) => `Batch ${i + 1}`);
const DISABLED_BATCHES = new Set([
  'Batch 1',
  'Batch 2',
  'Batch 3',
  'Batch 4',
  'Batch 5',
  'Batch 6',
  'Batch 7'
]);
const AVAILABLE_INTERESTS = ['Singing', 'Preaching', 'Testimony Sharing'];

function resolveAssetUrl(url) {
  if (!url) return '';
  const trimmed = String(url).trim();
  if (/^(https?:\/\/|data:|blob:)/i.test(trimmed)) return trimmed;
  return `${API_BASE_URL}${trimmed.startsWith('/') ? '' : '/'}${trimmed}`;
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

  const formCardRef = useRef(null);
  const fileInputRef = useRef(null);
  const supportingDocInputRef = useRef(null);

  const [selectedDocType, setSelectedDocType] = useState('aadhar');
  const [passportFileName, setPassportFileName] = useState('');
  const [supportingDocFileName, setSupportingDocFileName] = useState('');
  const [validationErrors, setValidationErrors] = useState({});

  const activeDocType =
    formData.supporting_doc_type ||
    (formData.education_doc_url && !formData.aadhar_card_url ? 'education' : selectedDocType);

  const hasPassportPhoto = Boolean(
    formData.photo instanceof File ||
      formData.photoUrl ||
      formData.photo_url ||
      formData.photoLink
  );
  const hasSupportingDocument = Boolean(
    formData.aadhar_card instanceof File ||
      formData.aadhar_card_url ||
      formData.education_document instanceof File ||
      formData.education_doc_url
  );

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

  const clearSingleError = (fieldKey) => {
    setValidationErrors((prev) => {
      if (!prev[fieldKey]) return prev;
      const updated = { ...prev };
      delete updated[fieldKey];
      return updated;
    });
  };

  const handleFieldChange = (e) => {
    const { name, value } = e.target;
    if (value && value.trim() !== '') {
      clearSingleError(name);
    }
    if (handleChange) {
      handleChange(e);
    }
  };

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

  const handlePhotoInputChange = (e) => {
    const file = e.target.files?.[0] || null;
    setPassportFileName(file ? file.name : '');
    if (file) {
      clearSingleError('photo');
    }
    if (handleFileChange) {
      handleFileChange(e);
    }
  };

  const handleDocTypeSwitch = (nextType) => {
    setSelectedDocType(nextType);
    setSupportingDocFileName('');
    clearSingleError('document');
    if (supportingDocInputRef.current) {
      supportingDocInputRef.current.value = '';
    }
    setFormData((prev) => ({
      ...prev,
      supporting_doc_type: nextType,
      aadhar_card: null,
      education_document: null
    }));
  };

  const handleDocumentChange = (e) => {
    const file = e.target.files?.[0] || null;
    setSupportingDocFileName(file ? file.name : '');

    if (file) {
      clearSingleError('document');
    }

    if (activeDocType === 'aadhar') {
      setFormData((prev) => ({
        ...prev,
        supporting_doc_type: 'aadhar',
        aadhar_card: file,
        education_document: null,
        education_doc_url: ''
      }));
    } else {
      setFormData((prev) => ({
        ...prev,
        supporting_doc_type: 'education',
        education_document: file,
        aadhar_card: null,
        aadhar_card_url: ''
      }));
    }

    if (handleFileChange) {
      handleFileChange(e, activeDocType);
    }
  };

  const clearFileRefs = () => {
    if (fileInputRef.current) fileInputRef.current.value = '';
    if (supportingDocInputRef.current) supportingDocInputRef.current.value = '';
    setPassportFileName('');
    setSupportingDocFileName('');
    setValidationErrors({});
  };

  const resetFormState = () => {
    setIsEditing(false);
    setSelectedDocType('aadhar');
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
      photo: null,
      photoLink: '',
      photoUrl: '',
      photo_url: '',
      supporting_doc_type: 'aadhar',
      aadhar_card: null,
      aadhar_card_url: '',
      education_document: null,
      education_doc_url: ''
    });
    clearFileRefs();
  };

  const validateForm = () => {
    const errors = {};

    if (!formData.title_prefix) {
      errors.title_prefix = 'Title is mandatory (select Bro. or Sis.).';
    }
    if (!formData.first_name || !String(formData.first_name).trim()) {
      errors.first_name = 'First Name is mandatory.';
    }
    if (!formData.course) {
      errors.course = 'Course is mandatory.';
    }
    if (!formData.batch) {
      errors.batch = 'Batch is mandatory.';
    } else if (DISABLED_BATCHES.has(formData.batch)) {
      errors.batch = 'Batches 1 to 7 are closed. Please select Batch 8 or higher.';
    }
    if (!formData.district || !String(formData.district).trim()) {
      errors.district = 'District is mandatory.';
    }
    if (!hasPassportPhoto) {
      errors.photo = 'Upload Passport Photo is mandatory. Please select an image.';
    }
    if (!hasSupportingDocument) {
      errors.document =
        'Supporting Document is mandatory. Upload either an Aadhaar Card or an Education Document.';
    }

    setValidationErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();

    if (!validateForm()) {
      if (formCardRef.current) {
        formCardRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
      return;
    }

    const payload = {
      ...formData,
      title_prefix: formData.title_prefix || null
    };

    await handleSubmit(e, payload);
    clearFileRefs();
  };

  const onEditClick = (row) => {
    clearFileRefs();
    const detectedType =
      row.education_doc_url && !row.aadhar_card_url ? 'education' : 'aadhar';
    setSelectedDocType(detectedType);

    if (handleEdit) {
      handleEdit({
        ...row,
        title_prefix: row.title_prefix || '',
        supporting_doc_type: detectedType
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
        photo: null,
        photoLink: '',
        photoUrl: row.photo_url || '',
        photo_url: row.photo_url || '',
        supporting_doc_type: detectedType,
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

  const existingDocUrl =
    activeDocType === 'aadhar' ? formData.aadhar_card_url : formData.education_doc_url;
  const errorMessagesList = Object.values(validationErrors).filter(Boolean);

  return (
    <div className="screen-section">
      <div className="section-intro">
        <h2>Section 1: Initial Student Detail Creation</h2>
        <p className="subtitle">
          Add or edit student demographics, courses, batch details, interests, passport photos, and verification documents.
        </p>
      </div>

      <form ref={formCardRef} onSubmit={handleFormSubmit} className="form-card" noValidate>
        <div className="form-card-header-row">
          <h3 className="form-card-title">
            {isEditing ? `Edit Student Profile [ID: ${formData.id}]` : 'Create New Student Profile'}
          </h3>
          <span className="mandatory-legend">
            Fields marked with <span className="required-star">*</span> are mandatory
          </span>
        </div>

        {/* Summary Block of All Validation Errors */}
        {errorMessagesList.length > 0 && (
          <div className="validation-summary-block" role="alert" aria-live="assertive">
            <div className="validation-summary-header">
              <span>
                ⚠️ Please fix the following {errorMessagesList.length}{' '}
                {errorMessagesList.length === 1 ? 'error' : 'errors'} before saving:
              </span>
              <button
                type="button"
                className="validation-summary-close"
                onClick={() => setValidationErrors({})}
                aria-label="Dismiss error summary"
              >
                ✕
              </button>
            </div>
            <ul className="validation-summary-list">
              {errorMessagesList.map((msg, idx) => (
                <li key={idx}>{msg}</li>
              ))}
            </ul>
          </div>
        )}

        <div className="form-grid-4col">
          <div className="form-group">
            <label className="form-label">
              Title <span className="required-star">*</span>
            </label>
            <select
              name="title_prefix"
              value={formData.title_prefix || ''}
              onChange={handleFieldChange}
              className={`form-input ${validationErrors.title_prefix ? 'form-input--error' : ''}`}
            >
              <option value="" disabled>Select title...</option>
              {TITLE_OPTIONS.map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
            {validationErrors.title_prefix && (
              <p className="field-error-text">{validationErrors.title_prefix}</p>
            )}
          </div>

          <div className="form-group">
            <label className="form-label">
              First Name <span className="required-star">*</span>
            </label>
            <input
              type="text"
              name="first_name"
              value={formData.first_name || ''}
              onChange={handleFieldChange}
              placeholder="Enter first name..."
              className={`form-input ${validationErrors.first_name ? 'form-input--error' : ''}`}
            />
            {validationErrors.first_name && (
              <p className="field-error-text">{validationErrors.first_name}</p>
            )}
          </div>

          <div className="form-group">
            <label className="form-label">Last Name</label>
            <input
              type="text"
              name="last_name"
              value={formData.last_name || ''}
              onChange={handleFieldChange}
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
              onChange={handleFieldChange}
              placeholder="Enter email..."
              className="form-input"
            />
          </div>

          <div className="form-group">
            <label className="form-label">
              Course <span className="required-star">*</span>
            </label>
            <select
              name="course"
              value={formData.course || ''}
              onChange={handleFieldChange}
              className={`form-input ${validationErrors.course ? 'form-input--error' : ''}`}
            >
              <option value="" disabled>Select course...</option>
              {COURSE_OPTIONS.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
            {validationErrors.course && (
              <p className="field-error-text">{validationErrors.course}</p>
            )}
          </div>

          <div className="form-group">
            <label className="form-label">
              Batch <span className="required-star">*</span>
            </label>
            <select
              name="batch"
              value={formData.batch || ''}
              onChange={handleFieldChange}
              className={`form-input ${validationErrors.batch ? 'form-input--error' : ''}`}
            >
              <option value="" disabled>Select batch...</option>
              {BATCH_OPTIONS.map((b) => {
                const disabled = DISABLED_BATCHES.has(b);
                return (
                  <option key={b} value={b} disabled={disabled}>
                    {disabled ? `${b} (Closed)` : b}
                  </option>
                );
              })}
            </select>
            {validationErrors.batch && (
              <p className="field-error-text">{validationErrors.batch}</p>
            )}
          </div>

          <div className="form-group">
            <label className="form-label">
              District <span className="required-star">*</span>
            </label>
            <input
              type="text"
              name="district"
              value={formData.district || ''}
              onChange={handleFieldChange}
              placeholder="Enter district..."
              className={`form-input ${validationErrors.district ? 'form-input--error' : ''}`}
            />
            {validationErrors.district && (
              <p className="field-error-text">{validationErrors.district}</p>
            )}
          </div>

          <div className="form-group">
            <label className="form-label">Phone Number</label>
            <input
              type="text"
              name="phone"
              value={formData.phone || ''}
              onChange={handleFieldChange}
              placeholder="Enter phone..."
              className="form-input"
            />
          </div>

          {/* Full-width Areas of Interest Row */}
          <div className="form-group form-span-full">
            <label className="form-label">Areas of Interest</label>
            <div className="interests-checkbox-row">
              {AVAILABLE_INTERESTS.map((interestOption) => (
                <label key={interestOption} className="interest-checkbox-label">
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

          {/* Left Half: Upload Passport Photo */}
          <div className="form-group form-span-2">
            <div className="upload-header-row">
              <label className="form-label">
                Upload Passport Photo <span className="required-star">* (Mandatory)</span>
              </label>
            </div>

            <div
              className={`upload-field-box ${
                validationErrors.photo ? 'upload-field-box--error' : ''
              }`}
            >
              <input
                type="file"
                name="photo"
                accept="image/*"
                onChange={handlePhotoInputChange}
                ref={fileInputRef}
                hidden
              />
              <button
                type="button"
                className="doc-upload-btn"
                onClick={() => fileInputRef.current?.click()}
              >
                🖼️ Choose Passport Photo
              </button>
              <span className="upload-file-name">
                {passportFileName ||
                  (formData.photo_url ? 'Passport photo uploaded' : 'No file chosen')}
              </span>
              {formData.photo_url && (
                <img
                  src={resolveAssetUrl(formData.photo_url)}
                  alt="Passport Preview"
                  className="photo-inline-thumb"
                  onError={(e) => {
                    e.currentTarget.style.display = 'none';
                  }}
                />
              )}
            </div>

            {validationErrors.photo && (
              <p className="field-error-text">⚠️ {validationErrors.photo}</p>
            )}
          </div>

          {/* Right Half: Supporting Document (Aadhaar OR Education) */}
          <div className="form-group form-span-2">
            <div className="upload-header-row">
              <label className="form-label">
                Supporting Document (Either Aadhaar or Education){' '}
                <span className="required-star">* (Mandatory)</span>
              </label>

              <div className="doc-type-radio-group">
                <label className="doc-type-radio-label">
                  <input
                    type="radio"
                    name="supporting_doc_type"
                    value="aadhar"
                    checked={activeDocType === 'aadhar'}
                    onChange={() => handleDocTypeSwitch('aadhar')}
                  />
                  🪪 Aadhaar Card
                </label>

                <label className="doc-type-radio-label">
                  <input
                    type="radio"
                    name="supporting_doc_type"
                    value="education"
                    checked={activeDocType === 'education'}
                    onChange={() => handleDocTypeSwitch('education')}
                  />
                  📄 Education Document
                </label>
              </div>
            </div>

            <div
              className={`upload-field-box ${
                validationErrors.document ? 'upload-field-box--error' : ''
              }`}
            >
              <input
                type="file"
                name={activeDocType === 'aadhar' ? 'aadhar_card' : 'education_document'}
                accept={activeDocType === 'aadhar' ? '.pdf,image/*' : '.pdf,.doc,.docx,image/*'}
                ref={supportingDocInputRef}
                onChange={handleDocumentChange}
                hidden
              />
              <button
                type="button"
                className="doc-upload-btn"
                onClick={() => supportingDocInputRef.current?.click()}
              >
                {activeDocType === 'aadhar'
                  ? '🪪 Add Aadhaar Card'
                  : '📄 Add Education Document'}
              </button>
              <span className="upload-file-name">
                {supportingDocFileName ||
                  (existingDocUrl
                    ? activeDocType === 'aadhar'
                      ? 'Aadhaar uploaded'
                      : 'Education document uploaded'
                    : 'No file chosen')}
              </span>
              {existingDocUrl && !supportingDocFileName && (
                <a
                  href={resolveAssetUrl(existingDocUrl)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="doc-view-link"
                >
                  View
                </a>
              )}
            </div>

            {validationErrors.document && (
              <p className="field-error-text">⚠️ {validationErrors.document}</p>
            )}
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
                  <th>Passport Photo</th>
                  <th>Document</th>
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