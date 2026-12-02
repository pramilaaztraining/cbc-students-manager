/**
 * @file StudentFormScreen.jsx
 * @description Section 1: Initial Student Detail Creation & Directory Screen.
 * - Keeps the existing BTC registration flow completely unchanged.
 * - Dynamically displays and validates extended Admission Form fields (#2–#10)
 *   when any other course (`D.Th`, `B.Th`, `M.Min / M.Div`, or `M.Th`) is selected.
 * - Displays the boxed "FOR OFFICE USE ONLY" section strictly for Admin users.
 */

import React, { useState, useMemo, useEffect } from 'react';
import './StudentFormScreen.css';
import { API_BASE_URL } from '../../utils/api';

const TITLE_OPTIONS = ['Bro.', 'Sis.', 'Pr.', 'Rev.', 'Mr.', 'Mrs.', 'Ms.'];
const COURSE_OPTIONS = ['BTC', 'D.Th', 'B.Th', 'M.Min / M.Div', 'M.Th'];
const GENDER_OPTIONS = ['Male', 'Female'];
const MARITAL_STATUS_OPTIONS = ['Single', 'Engaged', 'Married', 'Widowed'];

// All 28 Indian States + 8 Union Territories
const INDIAN_STATES_AND_UTS = [
  'Andhra Pradesh',
  'Arunachal Pradesh',
  'Assam',
  'Bihar',
  'Chhattisgarh',
  'Goa',
  'Gujarat',
  'Haryana',
  'Himachal Pradesh',
  'Jharkhand',
  'Karnataka',
  'Kerala',
  'Madhya Pradesh',
  'Maharashtra',
  'Manipur',
  'Meghalaya',
  'Mizoram',
  'Nagaland',
  'Odisha',
  'Punjab',
  'Rajasthan',
  'Sikkim',
  'Tamil Nadu',
  'Telangana',
  'Tripura',
  'Uttar Pradesh',
  'Uttarakhand',
  'West Bengal',
  'Andaman and Nicobar Islands',
  'Chandigarh',
  'Dadra and Nagar Haveli and Daman and Diu',
  'Delhi',
  'Jammu and Kashmir',
  'Ladakh',
  'Lakshadweep',
  'Puducherry',
  'Other / Outside India',
];

const COUNTRY_OPTIONS = [
  'India',
  'Australia',
  'Bahrain',
  'Bangladesh',
  'Bhutan',
  'Canada',
  'Germany',
  'Kuwait',
  'Malaysia',
  'Myanmar',
  'Nepal',
  'New Zealand',
  'Oman',
  'Qatar',
  'Saudi Arabia',
  'Singapore',
  'South Africa',
  'Sri Lanka',
  'United Arab Emirates',
  'United Kingdom',
  'United States',
  'Other',
];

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

/** Returns true for D.Th, B.Th, M.Min / M.Div, and M.Th (all courses except BTC) */
const isExtendedCourse = (courseValue) => {
  const normalized = String(courseValue || '').trim().toUpperCase();
  return Boolean(normalized && normalized !== 'BTC');
};

/** Calculates completed years of age from a YYYY-MM-DD Date of Birth string */
const calculateAgeFromDob = (dobString) => {
  if (!dobString) return '';
  const parts = String(dobString).trim().split('-');
  if (parts.length !== 3) return '';
  const year = Number(parts[0]);
  const month = Number(parts[1]) - 1;
  const day = Number(parts[2]);
  const dob = new Date(year, month, day);
  if (Number.isNaN(dob.getTime())) return '';

  const today = new Date();
  let age = today.getFullYear() - dob.getFullYear();
  const monthDiff = today.getMonth() - dob.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < dob.getDate())) {
    age -= 1;
  }
  return age >= 0 ? String(age) : '';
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
  // Extended fields for non-BTC courses (D.Th, B.Th, M.Min / M.Div, M.Th)
  date_of_birth: '',
  age: '',
  mother_tongue: '',
  other_languages: '',
  gender: '',
  permanent_address: '',
  town: '',
  city: '',
  state: '',
  country: 'India',
  pin_code: '',
  nationality: 'Indian',
  father_name: '',
  mother_name: '',
  marital_status: '',
  spouse_name: '',
  spouse_occupation: '',
  children_count: '0',
  occupation: '',
  // Admin-only FOR OFFICE USE ONLY fields
  office_application_received: '',
  office_application_fee_received: '',
  office_photograph_received: '',
  office_reviewed_by: '',
  office_decision: 'Pending',
  office_decision_date: '',
  office_remarks: '',
  // Existing media & evaluation fields
  interest: [],
  photo: null,
  photoLink: '',
  photoUrl: '',
  photo_url: '',
  supporting_doc_type: 'document',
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

  // True when course is D.Th, B.Th, M.Min / M.Div, or M.Th (false for BTC)
  const showExtendedCourseFields = isExtendedCourse(formData.course);
  const showSpouseFields = ['Married', 'Engaged'].includes(
    String(formData.marital_status || '').trim()
  );

  // Max selectable DOB so that completed age is strictly greater than 18 years (at least 19)
  const maxEligibleDob = useMemo(() => {
    const today = new Date();
    const cutoff = new Date(
      today.getFullYear() - 19,
      today.getMonth(),
      today.getDate()
    );
    const yyyy = cutoff.getFullYear();
    const mm = String(cutoff.getMonth() + 1).padStart(2, '0');
    const dd = String(cutoff.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  }, []);

  const [errors, setErrors] = useState({});
  const [submitAttempted, setSubmitAttempted] = useState(false);

  // Per-row batch & course draft values for Admin batch admission
  const [admissionDrafts, setAdmissionDrafts] = useState({});

  // Directory filters (Admin & Faculty only)
  const [searchTerm, setSearchTerm] = useState('');
  const [batchFilter, setBatchFilter] = useState('ALL');
  const [courseFilter, setCourseFilter] = useState('ALL');

  /** Auto-calculates Age strictly from Date of Birth whenever DOB changes */
  const handleDobChange = (e) => {
    const nextDob = e.target.value;
    const computedAge = calculateAgeFromDob(nextDob);
    setFormData((prev) => ({
      ...prev,
      date_of_birth: nextDob,
      age: computedAge,
    }));
  };

  /** Updates Marital Status and clears Spouse details if set to Single/Widowed */
  const handleMaritalStatusChange = (e) => {
    const nextStatus = e.target.value;
    const keepSpouse = ['Married', 'Engaged'].includes(nextStatus);
    setFormData((prev) => ({
      ...prev,
      marital_status: nextStatus,
      spouse_name: keepSpouse ? prev.spouse_name || '' : '',
      spouse_occupation: keepSpouse ? prev.spouse_occupation || '' : '',
    }));
  };

  /** Handles Admin-only Approved / Rejected radio selection */
  const handleOfficeDecisionChange = (decisionValue) => {
    const todayStr = new Date().toISOString().slice(0, 10);
    setFormData((prev) => ({
      ...prev,
      office_decision: decisionValue,
      office_decision_date:
        decisionValue !== 'Pending' && !prev.office_decision_date
          ? todayStr
          : prev.office_decision_date || '',
    }));
  };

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

    // Extended validation ONLY when Course is not BTC
    if (isExtendedCourse(data.course)) {
      const dobVal = String(data.date_of_birth || '').trim();
      const calculatedAgeStr = calculateAgeFromDob(dobVal);
      const ageNum = calculatedAgeStr !== '' ? Number(calculatedAgeStr) : Number(data.age);

      if (!dobVal) {
        nextErrors.date_of_birth = 'Date of Birth is required.';
      } else if (!Number.isFinite(ageNum) || ageNum <= 18) {
        nextErrors.date_of_birth = 'Applicant must be older than 18 years (Age > 18).';
        nextErrors.age = 'Minimum age must be greater than 18 years.';
      } else if (ageNum > 100) {
        nextErrors.date_of_birth = 'Please enter a valid Date of Birth.';
        nextErrors.age = 'Age cannot exceed 100 years.';
      }

      if (!String(data.mother_tongue || '').trim()) {
        nextErrors.mother_tongue = 'Mother Tongue is required.';
      }
      if (!String(data.gender || '').trim()) {
        nextErrors.gender = 'Please select Gender.';
      }
      if (!String(data.permanent_address || '').trim()) {
        nextErrors.permanent_address = 'Permanent Address is required.';
      }
      if (!String(data.town || '').trim()) {
        nextErrors.town = 'Town is required.';
      }
      if (!String(data.city || '').trim()) {
        nextErrors.city = 'City is required.';
      }
      if (!String(data.state || '').trim()) {
        nextErrors.state = 'Please select a State.';
      }
      if (!String(data.country || '').trim()) {
        nextErrors.country = 'Please select a Country.';
      }
      if (!/^\d{5,6}$/.test(String(data.pin_code || '').trim())) {
        nextErrors.pin_code = 'Enter a valid 5 or 6-digit Pin Code.';
      }
      if (!String(data.nationality || '').trim()) {
        nextErrors.nationality = 'Nationality is required.';
      }
      if (!String(data.father_name || '').trim()) {
        nextErrors.father_name = "Father's Name is required.";
      }
      if (!String(data.mother_name || '').trim()) {
        nextErrors.mother_name = "Mother's Name is required.";
      }
      const mStatus = String(data.marital_status || '').trim();
      if (!mStatus) {
        nextErrors.marital_status = 'Please select Marital Status.';
      }
      if (['Married', 'Engaged'].includes(mStatus) && !String(data.spouse_name || '').trim()) {
        nextErrors.spouse_name = "Spouse's Name is required.";
      }
      if (!String(data.occupation || '').trim()) {
        nextErrors.occupation = 'Your Occupation is required.';
      }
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
      nextErrors.document = 'Please upload 1 Supporting Document (Aadhaar Card ID proof or Education Document).';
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
        String(row.city || '').toLowerCase().includes(term) ||
        String(row.state || '').toLowerCase().includes(term) ||
        String(row.country || '').toLowerCase().includes(term) ||
        String(row.id || '').includes(term)
      );
    });
  }, [rows, canManageDirectory, searchTerm, batchFilter, courseFilter]);

  const photoPreviewSrc = resolveMediaUrl(formData.photoUrl || formData.photo_url);

  const selectedDocName =
    formData.aadhar_card?.name ||
    formData.education_document?.name ||
    (formData.aadhar_card_url ? formData.aadhar_card_url.split('/').pop() : '') ||
    (formData.education_doc_url ? formData.education_doc_url.split('/').pop() : '');

  const errorList = Object.values(errors);

  return (
    <div className="sfs-page-wrapper">
      <div className="sfs-page-header">
        <div>
          <h1 className="sfs-page-title">Section 1: Initial Student Detail Creation</h1>
          <p className="sfs-page-subtitle">
            Add or edit student demographics, courses, batch details, and verification document.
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

        {/* Row 1: Title, First Name, Last Name, Email */}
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

        {/* Row 2: Course, Batch, District, Phone Number */}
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
              Phone Number (Mob) <span className="sfs-req">*</span>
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

        {/* ==================== EXTENDED ADMISSION DETAILS (NON-BTC COURSES ONLY) ==================== */}
        {showExtendedCourseFields && (
          <div className="sfs-extended-panel">
            <div className="sfs-extended-header">
              <h3 className="sfs-extended-title">
                Additional Admission Details ({formData.course})
              </h3>
              <span className="sfs-extended-badge">
                Required for D.Th, B.Th, M.Min / M.Div &amp; M.Th (Min Age &gt; 18 yrs)
              </span>
            </div>

            {/* Item 2 & 3: DOB, Auto-Calculated Age (> 18), Mother Tongue, Gender */}
            <div className="sfs-grid-4">
              <div className="sfs-field">
                <label className="sfs-label">
                  Date of Birth <span className="sfs-req">* (Age &gt; 18)</span>
                </label>
                <input
                  type="date"
                  name="date_of_birth"
                  max={maxEligibleDob}
                  value={formData.date_of_birth || ''}
                  onChange={handleDobChange}
                  className={`sfs-input ${errors.date_of_birth ? 'sfs-input-error' : ''}`}
                />
                {errors.date_of_birth && (
                  <span className="sfs-error-text">{errors.date_of_birth}</span>
                )}
              </div>

              <div className="sfs-field">
                <label className="sfs-label">
                  Age (Auto-calculated from DOB) <span className="sfs-req">*</span>
                </label>
                <input
                  type="number"
                  name="age"
                  value={formData.age || ''}
                  readOnly
                  placeholder="Select Date of Birth"
                  className={`sfs-input sfs-input-readonly ${errors.age ? 'sfs-input-error' : ''}`}
                />
                {errors.age && <span className="sfs-error-text">{errors.age}</span>}
              </div>

              <div className="sfs-field">
                <label className="sfs-label">
                  Mother Tongue <span className="sfs-req">*</span>
                </label>
                <input
                  type="text"
                  name="mother_tongue"
                  value={formData.mother_tongue || ''}
                  onChange={handleChange}
                  placeholder="e.g., Telugu, Kannada, Tamil..."
                  className={`sfs-input ${errors.mother_tongue ? 'sfs-input-error' : ''}`}
                />
                {errors.mother_tongue && (
                  <span className="sfs-error-text">{errors.mother_tongue}</span>
                )}
              </div>

              <div className="sfs-field">
                <label className="sfs-label">
                  Gender <span className="sfs-req">*</span>
                </label>
                <div className={`sfs-radio-group ${errors.gender ? 'sfs-input-error' : ''}`}>
                  {GENDER_OPTIONS.map((g) => (
                    <label key={g} className="sfs-radio-option">
                      <input
                        type="radio"
                        name="gender"
                        value={g}
                        checked={formData.gender === g}
                        onChange={handleChange}
                      />
                      <span>{g}</span>
                    </label>
                  ))}
                </div>
                {errors.gender && <span className="sfs-error-text">{errors.gender}</span>}
              </div>
            </div>

            {/* Item 2 (cont.) & 5: Other Languages, Nationality, Occupation */}
            <div className="sfs-grid-3">
              <div className="sfs-field">
                <label className="sfs-label">Other Languages That You Can Speak</label>
                <input
                  type="text"
                  name="other_languages"
                  value={formData.other_languages || ''}
                  onChange={handleChange}
                  placeholder="e.g., English, Hindi, Telugu..."
                  className="sfs-input"
                />
              </div>

              <div className="sfs-field">
                <label className="sfs-label">
                  Nationality <span className="sfs-req">*</span>
                </label>
                <input
                  type="text"
                  name="nationality"
                  value={formData.nationality ?? 'Indian'}
                  onChange={handleChange}
                  placeholder="Enter nationality..."
                  className={`sfs-input ${errors.nationality ? 'sfs-input-error' : ''}`}
                />
                {errors.nationality && (
                  <span className="sfs-error-text">{errors.nationality}</span>
                )}
              </div>

              <div className="sfs-field">
                <label className="sfs-label">
                  Your Occupation <span className="sfs-req">*</span>
                </label>
                <input
                  type="text"
                  name="occupation"
                  value={formData.occupation || ''}
                  onChange={handleChange}
                  placeholder="e.g., Pastor, Evangelist, Teacher, Student..."
                  className={`sfs-input ${errors.occupation ? 'sfs-input-error' : ''}`}
                />
                {errors.occupation && (
                  <span className="sfs-error-text">{errors.occupation}</span>
                )}
              </div>
            </div>

            {/* Item 4: Permanent Address, Town, City, State (All Indian States), Country, Pin Code */}
            <div className="sfs-field sfs-section-gap">
              <label className="sfs-label">
                Permanent Address (House No., Street, Landmark) <span className="sfs-req">*</span>
              </label>
              <input
                type="text"
                name="permanent_address"
                value={formData.permanent_address || ''}
                onChange={handleChange}
                placeholder="Enter full permanent street/door address..."
                className={`sfs-input ${errors.permanent_address ? 'sfs-input-error' : ''}`}
              />
              {errors.permanent_address && (
                <span className="sfs-error-text">{errors.permanent_address}</span>
              )}
            </div>

            <div className="sfs-grid-3">
              <div className="sfs-field">
                <label className="sfs-label">
                  Town <span className="sfs-req">*</span>
                </label>
                <input
                  type="text"
                  name="town"
                  value={formData.town || ''}
                  onChange={handleChange}
                  placeholder="Enter town / mandal..."
                  className={`sfs-input ${errors.town ? 'sfs-input-error' : ''}`}
                />
                {errors.town && <span className="sfs-error-text">{errors.town}</span>}
              </div>

              <div className="sfs-field">
                <label className="sfs-label">
                  City <span className="sfs-req">*</span>
                </label>
                <input
                  type="text"
                  name="city"
                  value={formData.city || ''}
                  onChange={handleChange}
                  placeholder="Enter city..."
                  className={`sfs-input ${errors.city ? 'sfs-input-error' : ''}`}
                />
                {errors.city && <span className="sfs-error-text">{errors.city}</span>}
              </div>

              <div className="sfs-field">
                <label className="sfs-label">
                  State (India) <span className="sfs-req">*</span>
                </label>
                <select
                  name="state"
                  value={formData.state || ''}
                  onChange={handleChange}
                  className={`sfs-input ${errors.state ? 'sfs-input-error' : ''}`}
                >
                  <option value="">Select State / Union Territory...</option>
                  {INDIAN_STATES_AND_UTS.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
                {errors.state && <span className="sfs-error-text">{errors.state}</span>}
              </div>
            </div>

            <div className="sfs-grid-2 sfs-section-gap">
              <div className="sfs-field">
                <label className="sfs-label">
                  Country <span className="sfs-req">*</span>
                </label>
                <select
                  name="country"
                  value={formData.country || 'India'}
                  onChange={handleChange}
                  className={`sfs-input ${errors.country ? 'sfs-input-error' : ''}`}
                >
                  <option value="">Select Country...</option>
                  {COUNTRY_OPTIONS.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                {errors.country && <span className="sfs-error-text">{errors.country}</span>}
              </div>

              <div className="sfs-field">
                <label className="sfs-label">
                  Pin Code <span className="sfs-req">*</span>
                </label>
                <input
                  type="text"
                  name="pin_code"
                  maxLength={6}
                  value={formData.pin_code || ''}
                  onChange={handleChange}
                  placeholder="Enter 6-digit Pin Code..."
                  className={`sfs-input ${errors.pin_code ? 'sfs-input-error' : ''}`}
                />
                {errors.pin_code && <span className="sfs-error-text">{errors.pin_code}</span>}
              </div>
            </div>

            {/* Item 6, 7 & 9: Father's Name, Mother's Name, Marital Status, Children Count */}
            <div className="sfs-grid-4">
              <div className="sfs-field">
                <label className="sfs-label">
                  Father&apos;s Name <span className="sfs-req">*</span>
                </label>
                <input
                  type="text"
                  name="father_name"
                  value={formData.father_name || ''}
                  onChange={handleChange}
                  placeholder="Enter father's full name..."
                  className={`sfs-input ${errors.father_name ? 'sfs-input-error' : ''}`}
                />
                {errors.father_name && (
                  <span className="sfs-error-text">{errors.father_name}</span>
                )}
              </div>

              <div className="sfs-field">
                <label className="sfs-label">
                  Mother&apos;s Name <span className="sfs-req">*</span>
                </label>
                <input
                  type="text"
                  name="mother_name"
                  value={formData.mother_name || ''}
                  onChange={handleChange}
                  placeholder="Enter mother's full name..."
                  className={`sfs-input ${errors.mother_name ? 'sfs-input-error' : ''}`}
                />
                {errors.mother_name && (
                  <span className="sfs-error-text">{errors.mother_name}</span>
                )}
              </div>

              <div className="sfs-field">
                <label className="sfs-label">
                  Marital Status <span className="sfs-req">*</span>
                </label>
                <select
                  name="marital_status"
                  value={formData.marital_status || ''}
                  onChange={handleMaritalStatusChange}
                  className={`sfs-input ${errors.marital_status ? 'sfs-input-error' : ''}`}
                >
                  <option value="">Select Marital Status...</option>
                  {MARITAL_STATUS_OPTIONS.map((status) => (
                    <option key={status} value={status}>
                      {status}
                    </option>
                  ))}
                </select>
                {errors.marital_status && (
                  <span className="sfs-error-text">{errors.marital_status}</span>
                )}
              </div>

              <div className="sfs-field">
                <label className="sfs-label">How Many Children Do You Have?</label>
                <input
                  type="number"
                  name="children_count"
                  min="0"
                  max="20"
                  value={formData.children_count ?? '0'}
                  onChange={handleChange}
                  placeholder="0"
                  className="sfs-input"
                />
              </div>
            </div>

            {/* Item 8: Spouse's Name & Occupation (shown when Married or Engaged) */}
            {showSpouseFields && (
              <div className="sfs-grid-2">
                <div className="sfs-field">
                  <label className="sfs-label">
                    Spouse&apos;s Name <span className="sfs-req">*</span>
                  </label>
                  <input
                    type="text"
                    name="spouse_name"
                    value={formData.spouse_name || ''}
                    onChange={handleChange}
                    placeholder="Enter spouse's full name..."
                    className={`sfs-input ${errors.spouse_name ? 'sfs-input-error' : ''}`}
                  />
                  {errors.spouse_name && (
                    <span className="sfs-error-text">{errors.spouse_name}</span>
                  )}
                </div>

                <div className="sfs-field">
                  <label className="sfs-label">Spouse&apos;s Occupation</label>
                  <input
                    type="text"
                    name="spouse_occupation"
                    value={formData.spouse_occupation || ''}
                    onChange={handleChange}
                    placeholder="Enter spouse's occupation..."
                    className="sfs-input"
                  />
                </div>
              </div>
            )}
          </div>
        )}

        {/* Areas of Interest */}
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

        {/* Passport Photo & Supporting Document Uploads */}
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
              Supporting Document{' '}
              <span className="sfs-req">
                * (Mandatory — Aadhaar Card ID proof or Education Document)
              </span>
            </label>
            <div className={`sfs-upload-box ${errors.document ? 'sfs-input-error' : ''}`}>
              <div className="sfs-upload-controls">
                <label className="sfs-upload-btn">
                  Add Supporting Document
                  <input
                    type="file"
                    accept="image/*,.pdf,.doc,.docx"
                    onChange={(e) => handleFileChange(e, 'document')}
                    hidden
                  />
                </label>
                <span className="sfs-file-status">
                  {selectedDocName || 'No file chosen (Aadhaar Card ID proof or Education Document)'}
                </span>
              </div>
            </div>
            {errors.document && <span className="sfs-error-text">{errors.document}</span>}
          </div>
        </div>

        {/* ==================== FOR OFFICE USE ONLY (ADMIN ONLY) ==================== */}
        {isAdmin && (
          <div className="sfs-office-use-box">
            <div className="sfs-office-use-header">
              <h3 className="sfs-office-use-title">FOR OFFICE USE ONLY</h3>
              <span className="sfs-office-use-badge">Admin Only</span>
            </div>

            <div className="sfs-grid-2">
              <div className="sfs-field">
                <label className="sfs-label">1. Student application received</label>
                <input
                  type="text"
                  name="office_application_received"
                  value={formData.office_application_received || ''}
                  onChange={handleChange}
                  placeholder="e.g., Yes / Received on DD-MM-YYYY..."
                  className="sfs-input"
                />
              </div>

              <div className="sfs-field">
                <label className="sfs-label">2. Application Fee received</label>
                <input
                  type="text"
                  name="office_application_fee_received"
                  value={formData.office_application_fee_received || ''}
                  onChange={handleChange}
                  placeholder="e.g., Yes / Receipt No. / Amount..."
                  className="sfs-input"
                />
              </div>
            </div>

            <div className="sfs-grid-2">
              <div className="sfs-field">
                <label className="sfs-label">3. Student Photograph received</label>
                <input
                  type="text"
                  name="office_photograph_received"
                  value={formData.office_photograph_received || ''}
                  onChange={handleChange}
                  placeholder="e.g., Yes / 2 Passport Photos verified..."
                  className="sfs-input"
                />
              </div>

              <div className="sfs-field">
                <label className="sfs-label">4. Reviewed By</label>
                <input
                  type="text"
                  name="office_reviewed_by"
                  value={formData.office_reviewed_by || ''}
                  onChange={handleChange}
                  placeholder="Enter reviewer name / designation..."
                  className="sfs-input"
                />
              </div>
            </div>

            <div className="sfs-grid-2">
              <div className="sfs-field">
                <label className="sfs-label">5. Application Decision</label>
                <div className="sfs-radio-group">
                  {['Approved', 'Rejected', 'Pending'].map((statusOpt) => (
                    <label key={statusOpt} className="sfs-radio-option">
                      <input
                        type="radio"
                        name="office_decision"
                        value={statusOpt}
                        checked={(formData.office_decision || 'Pending') === statusOpt}
                        onChange={() => handleOfficeDecisionChange(statusOpt)}
                      />
                      <span>{statusOpt}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="sfs-field">
                <label className="sfs-label">Date</label>
                <input
                  type="date"
                  name="office_decision_date"
                  value={formData.office_decision_date || ''}
                  onChange={handleChange}
                  className="sfs-input"
                />
              </div>
            </div>

            <div className="sfs-field">
              <label className="sfs-label">6. Remarks</label>
              <textarea
                name="office_remarks"
                rows={2}
                value={formData.office_remarks || ''}
                onChange={handleChange}
                placeholder="Enter official remarks..."
                className="sfs-input sfs-textarea"
              />
            </div>
          </div>
        )}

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
                placeholder="Search name, phone, district, state, country..."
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
                {isAdmin && <th>Office Review</th>}
                <th>District / City / State</th>
                <th>Country</th>
                <th>Document</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {displayedRows.length === 0 ? (
                <tr>
                  <td colSpan={isAdmin ? 12 : 11} className="sfs-empty-row">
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
                  const singleDocLink = resolveMediaUrl(
                    row.aadhar_card_url || row.education_doc_url
                  );

                  const defaultDraftBatch = isBatchBlocked(row.batch) ? '' : row.batch ?? '';
                  const draftBatch = admissionDrafts[row.id]?.batch ?? defaultDraftBatch;
                  const draftCourse = admissionDrafts[row.id]?.course ?? row.course ?? '';
                  const admitted = Boolean(row.is_batch_admitted);

                  const locationLabel = [row.district, row.city, row.state]
                    .filter(Boolean)
                    .join(', ');

                  const decision = row.office_decision || 'Pending';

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
                      <td className="sfs-bold">
                        {fullName}
                        {row.gender && (
                          <div className="sfs-subcell-meta">
                            {row.gender}
                            {row.age ? ` • ${row.age} yrs` : ''}
                            {row.marital_status ? ` • ${row.marital_status}` : ''}
                          </div>
                        )}
                      </td>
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
                      {isAdmin && (
                        <td>
                          <span
                            className={`sfs-office-status-pill status-${decision.toLowerCase()}`}
                          >
                            {decision}
                          </span>
                          {row.office_reviewed_by && (
                            <div className="sfs-subcell-meta">By: {row.office_reviewed_by}</div>
                          )}
                        </td>
                      )}
                      <td>{locationLabel || '—'}</td>
                      <td>{row.country || 'India'}</td>
                      <td>
                        {singleDocLink ? (
                          <a
                            href={singleDocLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="sfs-doc-link aadhar"
                          >
                            View Document
                          </a>
                        ) : (
                          <span className="sfs-muted">—</span>
                        )}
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