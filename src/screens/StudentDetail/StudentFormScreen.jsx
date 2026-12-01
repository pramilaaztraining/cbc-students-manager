import React, { useState, useMemo, useEffect } from 'react';
import './StudentFormScreen.css';
import { API_BASE_URL } from '../../utils/api';

const TITLE_OPTIONS = ['Bro.', 'Sis.', 'Pr.', 'Rev.', 'Mr.', 'Mrs.', 'Ms.'];
const COURSE_OPTIONS = ['C.Th', 'D.Th', 'B.Th', 'M.Div', 'Free Bible Training'];
const BLOCKED_BATCH_NUMBERS = new Set([1, 2, 3, 4, 5, 6, 7]);
const ALL_BATCH_ITEMS = Array.from({ length: 20 }, (_, i) => {
  const num = i + 1;
  const label = `Batch ${num}`;
  return {
    value: label,
    label,
    isBlocked: BLOCKED_BATCH_NUMBERS.has(num),
  };
});
const INTEREST_OPTIONS = ['Singing', 'Preaching', 'Testimony Sharing'];

const isBatchBlocked = (batchValue) => {
  const normalized = String(batchValue || '').trim();
  const match = normalized.match(/^batch\s*(\d+)$/i);
  if (!match) return false;
  return BLOCKED_BATCH_NUMBERS.has(Number(match[1]));
};

const EMPTY_RESET_STATE = {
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
  education_doc_url: '',
  is_batch_admitted: false,
  admitted_at: null,
  evaluations: [],
};

const resolveMediaUrl = (url) => {
  if (!url) return '';
  if (url.startsWith('data:') || url.startsWith('blob:') || /^https?:\/\//i.test(url)) {
    return url;
  }
  return `${API_BASE_URL || ''}${url.startsWith('/') ? url : `/${url}`}`;
};

export default function StudentFormScreen({
  formData,
  setFormData,
  isEditing,
  handleSubmit,
  handleFileChange,
  handleChange,
  rows = [],
  handleEdit,
  handleDelete,
  handleAdmitStudentToBatch,
  setIsEditing,
  currentUser,
  lookupOwnProfile,
}) {
  const userRole = (
    currentUser?.role || (currentUser?.is_anonymous ? 'anonymous' : '')
  ).toLowerCase();

  const canManageDirectory = ['admin', 'faculty'].includes(userRole);
  const canSubmitEdit = canManageDirectory || Boolean(isEditing && formData.id);
  const isAdmin = userRole === 'admin';

  const [errors, setErrors] = useState({});
  const [submitAttempted, setSubmitAttempted] = useState(false);

  // Per-row batch & course draft values for Admin batch admission
  const [admissionDrafts, setAdmissionDrafts] = useState({});

  // Directory filters (Admin & Faculty only)
  const [searchTerm, setSearchTerm] = useState('');
  const [batchFilter, setBatchFilter] = useState('ALL');
  const [courseFilter, setCourseFilter] = useState('ALL');

  const validateFields = (data) => {
    const nextErrors = {};

    if (!String(data.title_prefix || '').trim()) {
      nextErrors.title_prefix = 'Please select a Title.';
    }
    if (!String(data.first_name || '').trim()) {
      nextErrors.first_name = 'First Name is required.';
    }
    if (data.email && String(data.email).trim() !== '') {
      const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(data.email).trim());
      if (!emailOk) {
        nextErrors.email = 'Please enter a valid email address.';
      }
    }
    if (!String(data.course || '').trim()) {
      nextErrors.course = 'Please select a Course.';
    }
    if (!String(data.batch || '').trim()) {
      nextErrors.batch = 'Please select a Batch.';
    } else if (isBatchBlocked(data.batch)) {
      nextErrors.batch = `${data.batch} is closed/blocked. Please select Batch 8 or later.`;
    }
    if (!String(data.district || '').trim()) {
      nextErrors.district = 'District is required.';
    }

    const phoneDigits = String(data.phone || '').replace(/\D/g, '');
    if (!phoneDigits) {
      nextErrors.phone = 'Phone Number is required.';
    } else if (phoneDigits.length < 7) {
      nextErrors.phone = 'Enter a valid Phone Number (at least 7 digits).';
    }

    const hasPhoto = Boolean(
      data.photo instanceof File || data.photoUrl || data.photo_url || data.photoLink
    );
    if (!hasPhoto) {
      nextErrors.photo = 'Passport Photo is mandatory.';
    }

    const hasDocument = Boolean(
      data.aadhar_card instanceof File ||
        data.aadhar_card_url ||
        data.education_document instanceof File ||
        data.education_doc_url
    );
    if (!hasDocument) {
      nextErrors.document = 'Please upload either an Aadhaar Card or an Education Document.';
    }

    return nextErrors;
  };

  useEffect(() => {
    if (!submitAttempted) return;
    setErrors(validateFields(formData));
  }, [formData, submitAttempted]);

  const onFormSubmit = async (e) => {
    e.preventDefault();
    setSubmitAttempted(true);

    const validationErrors = validateFields(formData);
    setErrors(validationErrors);

    if (Object.keys(validationErrors).length > 0) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    await handleSubmit(e);
    setSubmitAttempted(false);
    setErrors({});
  };

  const handleInterestToggle = (interestLabel) => {
    const currentInterests = Array.isArray(formData.interest) ? formData.interest : [];
    const exists = currentInterests.includes(interestLabel);
    const updatedInterests = exists
      ? currentInterests.filter((item) => item !== interestLabel)
      : [...currentInterests, interestLabel];

    setFormData((prev) => ({
      ...prev,
      interest: updatedInterests,
    }));
  };

  const handleDocTypeChange = (docType) => {
    setFormData((prev) => ({
      ...prev,
      supporting_doc_type: docType,
      ...(docType === 'aadhar'
        ? { education_document: null, education_doc_url: '' }
        : { aadhar_card: null, aadhar_card_url: '' }),
    }));
  };

  const handleCancelEdit = () => {
    setIsEditing(false);
    setSubmitAttempted(false);
    setErrors({});
    setFormData({
      ...EMPTY_RESET_STATE,
      ...(userRole === 'student' && currentUser?.email ? { email: currentUser.email } : {}),
    });
  };

  const handleAdmissionDraftChange = (row, field, value) => {
    setAdmissionDrafts((prev) => ({
      ...prev,
      [row.id]: {
        batch: prev[row.id]?.batch ?? (isBatchBlocked(row.batch) ? '' : row.batch ?? ''),
        course: prev[row.id]?.course ?? row.course ?? '',
        [field]: value,
      },
    }));
  };

  const displayedRows = useMemo(() => {
    if (!canManageDirectory) {
      return Array.isArray(rows) ? rows : [];
    }

    const term = searchTerm.trim().toLowerCase();

    return rows.filter((row) => {
      if (batchFilter !== 'ALL' && (row.batch || '') !== batchFilter) return false;
      if (courseFilter !== 'ALL' && (row.course || '') !== courseFilter) return false;

      if (!term) return true;
      const fullName = [row.title_prefix, row.first_name, row.last_name]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();

      return (
        fullName.includes(term) ||
        String(row.phone || '').toLowerCase().includes(term) ||
        String(row.email || '').toLowerCase().includes(term) ||
        String(row.district || '').toLowerCase().includes(term) ||
        String(row.id || '').includes(term)
      );
    });
  }, [rows, canManageDirectory, searchTerm, batchFilter, courseFilter]);

  const activeDocType =
    formData.supporting_doc_type ||
    (formData.education_document || formData.education_doc_url ? 'education' : 'aadhar');

  const photoPreviewSrc = resolveMediaUrl(formData.photoUrl || formData.photo_url);

  const selectedDocName =
    activeDocType === 'aadhar'
      ? formData.aadhar_card?.name ||
        (formData.aadhar_card_url ? formData.aadhar_card_url.split('/').pop() : '')
      : formData.education_document?.name ||
        (formData.education_doc_url ? formData.education_doc_url.split('/').pop() : '');

  const errorList = Object.values(errors);

  return (
    <div className="sfs-page-wrapper">
      <div className="sfs-page-header">
        <div>
          <h1 className="sfs-page-title">Section 1: Initial Student Detail Creation</h1>
          <p className="sfs-page-subtitle">
            Add or edit student demographics, courses, batch details, and verification documents.
          </p>
        </div>
        <span className={`sfs-role-badge role-${userRole || 'guest'}`}>
          {userRole === 'anonymous'
            ? 'Guest Mode — Self Profile'
            : `Access: ${(userRole || 'USER').toUpperCase()}`}
        </span>
      </div>

      {/* ==================== STUDENT PROFILE FORM CARD ==================== */}
      <form noValidate onSubmit={onFormSubmit} className="sfs-form-card">
        <div className="sfs-card-header">
          <div className="sfs-card-title-group">
            <h2 className="sfs-card-title">
              {isEditing && canSubmitEdit
                ? `Edit Student Profile (ID: ${formData.id})`
                : 'Create New Student Profile'}
            </h2>
            {isEditing && canSubmitEdit && (
              <span className="sfs-editing-pill">Editing Existing Record</span>
            )}
          </div>
          <span className="sfs-mandatory-note">
            Fields marked with <span className="sfs-req">*</span> are mandatory
          </span>
        </div>

        {submitAttempted && errorList.length > 0 && (
          <div className="sfs-validation-banner" role="alert">
            <strong>Please fix the following {errorList.length} field(s) before saving:</strong>
            <ul>
              {errorList.map((msg, idx) => (
                <li key={idx}>{msg}</li>
              ))}
            </ul>
          </div>
        )}

        <div className="sfs-grid-4">
          <div className="sfs-field">
            <label className="sfs-label">
              Title <span className="sfs-req">*</span>
            </label>
            <select
              name="title_prefix"
              value={formData.title_prefix || ''}
              onChange={handleChange}
              className={`sfs-input ${errors.title_prefix ? 'sfs-input-error' : ''}`}
            >
              <option value="">Select Title...</option>
              {TITLE_OPTIONS.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
            {errors.title_prefix && <span className="sfs-error-text">{errors.title_prefix}</span>}
          </div>

          <div className="sfs-field">
            <label className="sfs-label">
              First Name <span className="sfs-req">*</span>
            </label>
            <input
              type="text"
              name="first_name"
              value={formData.first_name || ''}
              onChange={handleChange}
              placeholder="Enter first name..."
              className={`sfs-input ${errors.first_name ? 'sfs-input-error' : ''}`}
            />
            {errors.first_name && <span className="sfs-error-text">{errors.first_name}</span>}
          </div>

          <div className="sfs-field">
            <label className="sfs-label">Last Name</label>
            <input
              type="text"
              name="last_name"
              value={formData.last_name || ''}
              onChange={handleChange}
              placeholder="Enter last name..."
              className="sfs-input"
            />
          </div>

          <div className="sfs-field">
            <label className="sfs-label">Email</label>
            <input
              type="email"
              name="email"
              value={formData.email || ''}
              onChange={handleChange}
              placeholder="Enter email..."
              readOnly={userRole === 'student' && Boolean(currentUser?.email)}
              className={`sfs-input ${errors.email ? 'sfs-input-error' : ''} ${
                userRole === 'student' && Boolean(currentUser?.email) ? 'sfs-input-readonly' : ''
              }`}
            />
            {errors.email && <span className="sfs-error-text">{errors.email}</span>}
          </div>
        </div>

        <div className="sfs-grid-4">
          <div className="sfs-field">
            <label className="sfs-label">
              Course <span className="sfs-req">*</span>
            </label>
            <select
              name="course"
              value={formData.course || ''}
              onChange={handleChange}
              className={`sfs-input ${errors.course ? 'sfs-input-error' : ''}`}
            >
              <option value="">Select Course...</option>
              {COURSE_OPTIONS.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            {errors.course && <span className="sfs-error-text">{errors.course}</span>}
          </div>

          <div className="sfs-field">
            <label className="sfs-label">
              Batch <span className="sfs-req">*</span>
            </label>
            <select
              name="batch"
              value={formData.batch || ''}
              onChange={handleChange}
              className={`sfs-input ${errors.batch ? 'sfs-input-error' : ''}`}
            >
              <option value="">Select Batch (Batch 8 – Batch 20)...</option>
              {ALL_BATCH_ITEMS.map((b) => (
                <option key={b.value} value={b.value} disabled={b.isBlocked}>
                  {b.isBlocked ? `${b.label} (Closed)` : b.label}
                </option>
              ))}
            </select>
            {errors.batch && <span className="sfs-error-text">{errors.batch}</span>}
          </div>

          <div className="sfs-field">
            <label className="sfs-label">
              District <span className="sfs-req">*</span>
            </label>
            <input
              type="text"
              name="district"
              value={formData.district || ''}
              onChange={handleChange}
              placeholder="Enter district..."
              className={`sfs-input ${errors.district ? 'sfs-input-error' : ''}`}
            />
            {errors.district && <span className="sfs-error-text">{errors.district}</span>}
          </div>

          <div className="sfs-field">
            <label className="sfs-label">
              Phone Number <span className="sfs-req">*</span>
            </label>
            <input
              type="tel"
              name="phone"
              value={formData.phone || ''}
              onChange={handleChange}
              placeholder="Enter 10-digit phone..."
              className={`sfs-input ${errors.phone ? 'sfs-input-error' : ''}`}
            />
            {errors.phone && <span className="sfs-error-text">{errors.phone}</span>}
          </div>
        </div>

        <div className="sfs-field sfs-section-gap">
          <label className="sfs-label">Areas of Interest</label>
          <div className="sfs-interest-box">
            {INTEREST_OPTIONS.map((item) => {
              const checked = Array.isArray(formData.interest)
                ? formData.interest.includes(item)
                : false;
              return (
                <label
                  key={item}
                  className={`sfs-checkbox-pill ${checked ? 'checked' : ''}`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => handleInterestToggle(item)}
                  />
                  <span>{item}</span>
                </label>
              );
            })}
          </div>
        </div>

        <div className="sfs-grid-2 sfs-section-gap">
          <div className="sfs-field">
            <label className="sfs-label">
              Upload Passport Photo <span className="sfs-req">* (Mandatory)</span>
            </label>
            <div className={`sfs-upload-box ${errors.photo ? 'sfs-input-error' : ''}`}>
              <div className="sfs-upload-controls">
                <label className="sfs-upload-btn">
                  Choose Passport Photo
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => handleFileChange(e)}
                    hidden
                  />
                </label>
                <span className="sfs-file-status">
                  {photoPreviewSrc ? 'Passport photo ready' : 'No photo chosen'}
                </span>
              </div>

              {photoPreviewSrc && (
                <img
                  src={photoPreviewSrc}
                  alt="Passport Preview"
                  className="sfs-photo-preview"
                />
              )}
            </div>
            {errors.photo && <span className="sfs-error-text">{errors.photo}</span>}
          </div>

          <div className="sfs-field">
            <label className="sfs-label">
              Supporting Document (Either Aadhaar or Education){' '}
              <span className="sfs-req">* (Mandatory)</span>
            </label>
            <div className={`sfs-upload-box sfs-doc-box ${errors.document ? 'sfs-input-error' : ''}`}>
              <div className="sfs-radio-row">
                <label className="sfs-radio-label">
                  <input
                    type="radio"
                    name="supporting_doc_type"
                    checked={activeDocType === 'aadhar'}
                    onChange={() => handleDocTypeChange('aadhar')}
                  />
                  <span>Aadhaar Card</span>
                </label>

                <label className="sfs-radio-label">
                  <input
                    type="radio"
                    name="supporting_doc_type"
                    checked={activeDocType === 'education'}
                    onChange={() => handleDocTypeChange('education')}
                  />
                  <span>Education Document</span>
                </label>
              </div>

              <div className="sfs-upload-controls">
                <label className="sfs-upload-btn">
                  {activeDocType === 'aadhar' ? 'Add Aadhaar Card' : 'Add Education Document'}
                  <input
                    type="file"
                    accept="image/*,.pdf,.doc,.docx"
                    onChange={(e) => handleFileChange(e, activeDocType)}
                    hidden
                  />
                </label>
                <span className="sfs-file-status">
                  {selectedDocName || 'No file chosen'}
                </span>
              </div>
            </div>
            {errors.document && <span className="sfs-error-text">{errors.document}</span>}
          </div>
        </div>

        <div className="sfs-actions-row">
          <button
            type="submit"
            className={`sfs-submit-btn ${isEditing && canSubmitEdit ? 'update-mode' : ''}`}
          >
            {isEditing && canSubmitEdit ? 'Update Student Details' : 'Save Student Details'}
          </button>

          {isEditing && canSubmitEdit && canManageDirectory && (
            <button type="button" onClick={handleCancelEdit} className="sfs-cancel-btn">
              Cancel Edit
            </button>
          )}
        </div>
      </form>

      {/* ==================== RECORD GRID UNDERNEATH FORM ==================== */}
      <div className="sfs-directory-card">
        <div className="sfs-directory-toolbar">
          <div>
            <h3 className="sfs-directory-title">
              {canManageDirectory
                ? `Registered Student Directory (${displayedRows.length})`
                : `Your Student Record (${displayedRows.length})`}
            </h3>
            {!canManageDirectory && (
              <p className="sfs-directory-subnote">
                Your saved record appears below. Click <strong>Edit</strong> to load it into the form above and update your details.
              </p>
            )}
          </div>

          {canManageDirectory ? (
            <div className="sfs-filter-group">
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search name, phone, district..."
                className="sfs-input sfs-filter-search"
              />

              <select
                value={batchFilter}
                onChange={(e) => setBatchFilter(e.target.value)}
                className="sfs-input sfs-filter-select"
              >
                <option value="ALL">All Batches</option>
                {ALL_BATCH_ITEMS.map((b) => (
                  <option key={b.value} value={b.value}>
                    {b.label}
                  </option>
                ))}
              </select>

              <select
                value={courseFilter}
                onChange={(e) => setCourseFilter(e.target.value)}
                className="sfs-input sfs-filter-select"
              >
                <option value="ALL">All Courses</option>
                {COURSE_OPTIONS.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div className="sfs-filter-group">
              <button
                type="button"
                className="sfs-btn-edit"
                onClick={async () => {
                  if (!lookupOwnProfile) return;
                  const found = await lookupOwnProfile({
                    phone: formData.phone || '',
                    first_name: formData.first_name || '',
                  });
                  if (!found) {
                    alert(
                      'No existing student profile found yet. Enter your Phone Number above and click "Find My Existing Record", or fill out the form to create your profile.'
                    );
                  }
                }}
              >
                Find My Existing Record
              </button>
            </div>
          )}
        </div>

        <div className="sfs-table-scroll">
          <table className="sfs-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Photo</th>
                <th>Full Name</th>
                <th>Phone</th>
                <th>Email</th>
                <th>Course / Batch</th>
                <th>Admission Status</th>
                <th>District</th>
                <th>Documents</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {displayedRows.length === 0 ? (
                <tr>
                  <td colSpan={10} className="sfs-empty-row">
                    {canManageDirectory
                      ? 'No student records found.'
                      : 'No student profile saved yet. Fill out the form above and click "Save Student Details" (or enter your registered Phone Number and click "Find My Existing Record").'}
                  </td>
                </tr>
              ) : (
                displayedRows.map((row) => {
                  const fullName = [row.title_prefix, row.first_name, row.last_name]
                    .filter(Boolean)
                    .join(' ')
                    .trim();
                  const rowPhoto = resolveMediaUrl(row.photo_url);
                  const aadharLink = resolveMediaUrl(row.aadhar_card_url);
                  const eduLink = resolveMediaUrl(row.education_doc_url);

                  const defaultDraftBatch = isBatchBlocked(row.batch) ? '' : row.batch ?? '';
                  const draftBatch = admissionDrafts[row.id]?.batch ?? defaultDraftBatch;
                  const draftCourse = admissionDrafts[row.id]?.course ?? row.course ?? '';
                  const admitted = Boolean(row.is_batch_admitted);

                  return (
                    <tr
                      key={row.id}
                      className={Number(formData.id) === Number(row.id) ? 'sfs-active-row' : ''}
                    >
                      <td>{row.id}</td>
                      <td>
                        {rowPhoto ? (
                          <img src={rowPhoto} alt={fullName} className="sfs-table-avatar" />
                        ) : (
                          <span className="sfs-muted">—</span>
                        )}
                      </td>
                      <td className="sfs-bold">{fullName}</td>
                      <td>{row.phone || '—'}</td>
                      <td>{row.email || '—'}</td>
                      <td>
                        {row.course} ({row.batch})
                      </td>
                      <td>
                        {admitted ? (
                          <span className="sfs-editing-pill">Admitted ({row.batch})</span>
                        ) : (
                          <span className="sfs-muted">Pending Admission</span>
                        )}
                      </td>
                      <td>{row.district || '—'}</td>
                      <td>
                        {aadharLink && (
                          <a
                            href={aadharLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="sfs-doc-link aadhar"
                          >
                            Aadhaar
                          </a>
                        )}
                        {eduLink && (
                          <a
                            href={eduLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="sfs-doc-link edu"
                          >
                            Education
                          </a>
                        )}
                        {!aadharLink && !eduLink && <span className="sfs-muted">—</span>}
                      </td>
                      <td>
                        <div className="sfs-table-actions">
                          <button
                            type="button"
                            onClick={() => handleEdit(row)}
                            className="sfs-btn-edit"
                          >
                            Edit
                          </button>

                          {isAdmin && handleAdmitStudentToBatch && (
                            <>
                              <select
                                value={draftBatch}
                                onChange={(e) =>
                                  handleAdmissionDraftChange(row, 'batch', e.target.value)
                                }
                                className="sfs-input sfs-filter-select"
                                aria-label={`Select batch for ${fullName}`}
                              >
                                <option value="">Batch (8–20)...</option>
                                {ALL_BATCH_ITEMS.map((b) => (
                                  <option key={b.value} value={b.value} disabled={b.isBlocked}>
                                    {b.isBlocked ? `${b.label} (Closed)` : b.label}
                                  </option>
                                ))}
                              </select>
                              <button
                                type="button"
                                onClick={() =>
                                  handleAdmitStudentToBatch(row.id, {
                                    batch: draftBatch,
                                    course: draftCourse,
                                  })
                                }
                                className="sfs-submit-btn"
                                style={{ padding: '5px 10px', fontSize: '12px' }}
                              >
                                {admitted ? 'Update Batch' : 'Admit'}
                              </button>
                            </>
                          )}

                          {isAdmin && (
                            <button
                              type="button"
                              onClick={() => handleDelete(row.id)}
                              className="sfs-btn-delete"
                            >
                              Delete
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}