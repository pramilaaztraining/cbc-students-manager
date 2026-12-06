/**
 * ============================================================================
 * @file StudentFormScreen.jsx
 * @description Section 1: Initial Student Detail Creation & Self-Profile Screen,
 *              supporting new student registration, self-record editing for
 *              students/guests, admin office-use review, and formatted roll
 *              numbers (BTC_<BATCH>_<SEQ> or CBC_<COURSE>_<YEAR>_<SEQ>).
 * ============================================================================
 */

import React, { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import { State } from 'country-state-city';
import FilterableSelect from './FilterableSelect';
import StudentDirectoryTable from './StudentDirectoryTable';
import StudentEducationSection, {
  validateEducationDetails,
} from './StudentEducationSection';
import StudentPhoneField, {
  validateCountryPhoneNumber,
  resolveDialCodeEntry,
  getPostalCodeRule,
  validatePostalCodeByCountry,
} from './StudentPhoneField';
import {
  TITLE_OPTIONS,
  COURSE_OPTIONS,
  GENDER_OPTIONS,
  MARITAL_STATUS_OPTIONS,
  INTEREST_OPTIONS,
  ALL_BATCH_ITEMS,
  COUNTRY_SELECT_OPTIONS,
  isBatchBlocked,
  isExtendedCourse,
  calculateAgeFromDob,
  resolveMediaUrl,
  getSpouseFieldLabels,
  resolveEffectiveOfficeDecision,
  formatStudentRollNo,
  EMPTY_RESET_STATE,
} from './StudentFormConstants';
import './StudentFormScreen.css';

// Returns current local date as YYYY-MM-DD for HTML date inputs
function getTodayIsoDate() {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

// Returns current local date as DD-MM-YYYY for human-readable status notes
function getTodayDisplayDate() {
  const now = new Date();
  const dd = String(now.getDate()).padStart(2, '0');
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const yyyy = now.getFullYear();
  return `${dd}-${mm}-${yyyy}`;
}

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
  const isExistingRecord = Boolean(isEditing && formData.id);

  // Formatted roll number / ID for existing student records being edited
  const activeRollNo = useMemo(() => {
    if (!isExistingRecord) return '';
    return (
      formatStudentRollNo(formData, { useYearForNonBtc: true }) || String(formData.id)
    );
  }, [isExistingRecord, formData]);

  const selectedCountryName = formData.country || 'India';
  const activeDialCode = formData.phone_country_code || '+91';

  const selectedCountryOption = useMemo(() => {
    return (
      COUNTRY_SELECT_OPTIONS.find(
        (c) => c.value.toLowerCase() === selectedCountryName.trim().toLowerCase()
      ) || COUNTRY_SELECT_OPTIONS[0]
    );
  }, [selectedCountryName]);

  const stateSelectOptions = useMemo(() => {
    if (!selectedCountryOption?.isoCode) return [];
    return State.getStatesOfCountry(selectedCountryOption.isoCode).map((s) => ({
      value: s.name,
      label: s.name,
      isoCode: s.isoCode,
    }));
  }, [selectedCountryOption]);

  const postalRule = useMemo(
    () =>
      getPostalCodeRule({
        countryName: selectedCountryName,
        dialCode: activeDialCode,
      }),
    [selectedCountryName, activeDialCode]
  );

  const effectiveOfficeDecision = useMemo(
    () =>
      resolveEffectiveOfficeDecision({
        is_batch_admitted: formData.is_batch_admitted,
        batch: formData.batch,
        office_decision: formData.office_decision,
      }),
    [formData.is_batch_admitted, formData.batch, formData.office_decision]
  );

  const showExtendedCourseFields = isExtendedCourse(formData.course);

  // Sequential section numbers based on whether Family & Marital Details (Section 3) is shown
  const addressSectionNum = showExtendedCourseFields ? '4' : '3';
  const educationSectionNum = showExtendedCourseFields ? '5' : '4';
  const ministrySectionNum = showExtendedCourseFields ? '6' : '5';

  const showSpouseFields = ['Married', 'Widowed'].includes(
    String(formData.marital_status || '').trim()
  );
  const spouseLabels = useMemo(
    () => getSpouseFieldLabels(formData.gender),
    [formData.gender]
  );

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
  const didSanitizeNewEmailRef = useRef(false);

  const hasPhotoSelected = Boolean(
    formData.photo instanceof File ||
      formData.photoUrl ||
      formData.photo_url ||
      formData.photoLink
  );

  // Enforce India (+91) as the default country & phone dial code
  useEffect(() => {
    if (!formData.country || !formData.phone_country_code) {
      const nextCountry = formData.country || 'India';
      const dialEntry = resolveDialCodeEntry({
        countryName: nextCountry,
        dialCode: formData.phone_country_code || '',
      });
      setFormData((prev) => ({
        ...prev,
        country: nextCountry,
        phone_country_code: dialEntry?.dialCode || '+91',
      }));
    }
  }, [formData.country, formData.phone_country_code, setFormData]);

  // Sync office_decision to 'Approved' when an admitted student record is loaded into the form
  useEffect(() => {
    const resolved = resolveEffectiveOfficeDecision({
      is_batch_admitted: formData.is_batch_admitted,
      batch: formData.batch,
      office_decision: formData.office_decision,
    });
    if (resolved === 'Approved' && formData.office_decision !== 'Approved') {
      setFormData((prev) => ({
        ...prev,
        office_decision: 'Approved',
      }));
    }
  }, [
    formData.id,
    formData.is_batch_admitted,
    formData.batch,
    formData.office_decision,
    setFormData,
  ]);

  // Auto-populate Office Use dates ("Student application received" & "Date") with current date
  useEffect(() => {
    const todayIso = getTodayIsoDate();
    if (!formData.office_application_received || !formData.office_decision_date) {
      setFormData((prev) => ({
        ...prev,
        office_application_received: prev.office_application_received || todayIso,
        office_decision_date: prev.office_decision_date || todayIso,
      }));
    }
  }, [formData.office_application_received, formData.office_decision_date, setFormData]);

  // Auto-sync "3. Student Photograph received" as soon as a photo is uploaded/present above
  useEffect(() => {
    if (hasPhotoSelected && !String(formData.office_photograph_received || '').trim()) {
      setFormData((prev) => ({
        ...prev,
        office_photograph_received: `Yes (Uploaded on ${getTodayDisplayDate()})`,
      }));
    }
  }, [hasPhotoSelected, formData.office_photograph_received, setFormData]);

  // Clear browser autofilled login email on brand-new forms when creating another student
  useEffect(() => {
    if (didSanitizeNewEmailRef.current) return;
    if (
      canManageDirectory &&
      !isExistingRecord &&
      currentUser?.email &&
      formData.email === currentUser.email
    ) {
      didSanitizeNewEmailRef.current = true;
      setFormData((prev) => ({
        ...prev,
        email: '',
      }));
    }
  }, [canManageDirectory, isExistingRecord, currentUser?.email, formData.email, setFormData]);

  const handlePhotoUploadChange = (e) => {
    handleFileChange(e);
    const chosenFile = e.target?.files?.[0];
    if (chosenFile) {
      setFormData((prev) => ({
        ...prev,
        office_photograph_received: `Yes (Uploaded on ${getTodayDisplayDate()})`,
      }));
    }
  };

  const handleDobChange = (e) => {
    const nextDob = e.target.value;
    const computedAge = calculateAgeFromDob(nextDob);
    setFormData((prev) => ({
      ...prev,
      date_of_birth: nextDob,
      age: computedAge,
    }));
  };

  const handleCountryChange = (val) => {
    const nextCountry = val || 'India';
    const dialEntry = resolveDialCodeEntry({ countryName: nextCountry });
    setFormData((prev) => ({
      ...prev,
      country: nextCountry,
      state: '',
      phone_country_code: dialEntry?.dialCode || '+91',
    }));
  };

  const handleMaritalStatusChange = (e) => {
    const nextStatus = e.target.value;
    const keepSpouse = ['Married', 'Widowed'].includes(nextStatus);
    setFormData((prev) => ({
      ...prev,
      marital_status: nextStatus,
      spouse_name: keepSpouse ? prev.spouse_name || '' : '',
      spouse_occupation: keepSpouse ? prev.spouse_occupation || '' : '',
    }));
  };

  const handleOfficeDecisionChange = (decisionValue) => {
    const todayStr = getTodayIsoDate();
    setFormData((prev) => ({
      ...prev,
      office_decision: decisionValue,
      office_decision_date: prev.office_decision_date || todayStr,
    }));
  };

  const validateFields = useCallback((data) => {
    const nextErrors = {};

    // Section 1: Course & Batch
    if (!String(data.course || '').trim()) {
      nextErrors.course = 'Please select a Course.';
    }
    if (!String(data.batch || '').trim()) {
      nextErrors.batch = 'Please select a Batch.';
    } else if (isBatchBlocked(data.batch)) {
      nextErrors.batch = `${data.batch} is closed/blocked. Please select Batch 8 or later.`;
    }

    // Section 2: Base Personal Identity
    if (!String(data.title_prefix || '').trim()) {
      nextErrors.title_prefix = 'Please select a Title.';
    }
    if (!String(data.first_name || '').trim()) {
      nextErrors.first_name = 'First Name is required.';
    }

    // Non-BTC Extended Validations (Personal Identity + Family & Marital Details)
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

      if (!String(data.gender || '').trim()) {
        nextErrors.gender = 'Please select Gender.';
      }
      if (!String(data.nationality || '').trim()) {
        nextErrors.nationality = 'Nationality is required.';
      }
      if (!String(data.mother_tongue || '').trim()) {
        nextErrors.mother_tongue = 'Mother Tongue is required.';
      }
      if (!String(data.occupation || '').trim()) {
        nextErrors.occupation = 'Your Occupation is required.';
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
      if (['Married', 'Widowed'].includes(mStatus) && !String(data.spouse_name || '').trim()) {
        nextErrors.spouse_name = getSpouseFieldLabels(data.gender).requiredMsg;
      }
    }

    // Contact (Country-Specific 10–12 Digit Phone) & Full Residential Address (All Courses)
    const phoneError = validateCountryPhoneNumber({
      phone: data.phone,
      countryName: data.country || 'India',
      dialCode: data.phone_country_code || '+91',
    });
    if (phoneError) {
      nextErrors.phone = phoneError;
    }

    if (data.email && String(data.email).trim() !== '') {
      const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(data.email).trim());
      if (!emailOk) {
        nextErrors.email = 'Please enter a valid email address.';
      }
    }
    if (!String(data.country || 'India').trim()) {
      nextErrors.country = 'Please select a Country.';
    }
    if (!String(data.state || '').trim()) {
      nextErrors.state = 'Please select a State / Region.';
    }
    if (!String(data.district || '').trim()) {
      nextErrors.district = 'District is required.';
    }
    if (!String(data.city || '').trim()) {
      nextErrors.city = 'City is required.';
    }
    if (!String(data.town || '').trim()) {
      nextErrors.town = 'Town is required.';
    }

    // Country / Dial-Code Specific Pin / Postal Code Validation
    const pinError = validatePostalCodeByCountry({
      pinCode: data.pin_code,
      countryName: data.country || 'India',
      dialCode: data.phone_country_code || '+91',
      required: true,
    });
    if (pinError) {
      nextErrors.pin_code = pinError;
    }

    if (!String(data.permanent_address || '').trim()) {
      nextErrors.permanent_address = 'Permanent Address is required.';
    }

    // Educational Qualifications & College Reference
    Object.assign(
      nextErrors,
      validateEducationDetails(data, {
        requireAtLeastOne: isExtendedCourse(data.course),
      })
    );

    // Mandatory Photo & Supporting Document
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
      nextErrors.document =
        'Please upload 1 Supporting Document (ID proof or Education Document).';
    }

    return nextErrors;
  }, []);

  useEffect(() => {
    if (!submitAttempted) return;
    setErrors(validateFields(formData));
  }, [formData, submitAttempted, validateFields]);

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
    const todayIso = getTodayIsoDate();
    setFormData((prev) =>
      !prev.id
        ? {
            ...prev,
            email: '',
            country: 'India',
            phone_country_code: '+91',
            office_application_received: todayIso,
            office_decision_date: todayIso,
            office_photograph_received: '',
          }
        : prev
    );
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
    const todayIso = getTodayIsoDate();
    setFormData({
      ...EMPTY_RESET_STATE,
      country: 'India',
      phone_country_code: '+91',
      office_application_received: todayIso,
      office_decision_date: todayIso,
      office_photograph_received: '',
    });
  };

  const photoPreviewSrc = resolveMediaUrl(formData.photoUrl || formData.photo_url);

  const selectedDocName =
    formData.aadhar_card?.name ||
    formData.education_document?.name ||
    (formData.aadhar_card_url ? formData.aadhar_card_url.split('/').pop() : '') ||
    (formData.education_doc_url ? formData.education_doc_url.split('/').pop() : '');

  const errorList = Object.values(errors);

  return (
    <div className="sfs-page-wrapper">
      {/* ==================== PAGE HEADER & ROLE BADGE ==================== */}
      <div className="sfs-page-header">
        <div>
          <h1 className="sfs-page-title">Section 1: Initial Student Detail Creation</h1>
          <p className="sfs-page-subtitle">
            Complete the categorized sections below to register or update student details.
          </p>
        </div>
        <span className={`sfs-role-badge role-${userRole || 'guest'}`}>
          {userRole === 'anonymous'
            ? 'Guest Mode — Self Profile'
            : `Access: ${(userRole || 'USER').toUpperCase()}`}
        </span>
      </div>

      {/* ==================== STUDENT PROFILE FORM CARD ==================== */}
      <form noValidate autoComplete="off" onSubmit={onFormSubmit} className="sfs-form-card">
        <div className="sfs-card-header">
          <div className="sfs-card-title-group">
            <h2 className="sfs-card-title">
              {isEditing && canSubmitEdit
                ? `Edit Student Profile (Roll No / ID: ${activeRollNo})`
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

        {/* Validation Error Summary Banner */}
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

        {/* ====================================================================
            1. COURSE & BATCH ENROLLMENT
           ==================================================================== */}
        <section className="sfs-category-card">
          <div className="sfs-category-header">
            <h3 className="sfs-category-title">1. Course &amp; Batch Enrollment</h3>
            <span className="sfs-category-hint">Select program and active batch (Batch 8–20)</span>
          </div>

          <div className="sfs-grid-2">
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
          </div>
        </section>

        {/* ====================================================================
            2. PERSONAL & IDENTITY DETAILS
           ==================================================================== */}
        <section className="sfs-category-card">
          <div className="sfs-category-header">
            <h3 className="sfs-category-title">2. Personal &amp; Identity Details</h3>
            {showExtendedCourseFields && (
              <span className="sfs-extended-badge">
                Includes {formData.course} Identity &amp; Language Details (Min Age &gt; 18 yrs)
              </span>
            )}
          </div>

          <div className="sfs-grid-3">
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
              {errors.title_prefix && (
                <span className="sfs-error-text">{errors.title_prefix}</span>
              )}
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
          </div>

          {showExtendedCourseFields && (
            <>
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
                    className={`sfs-input sfs-input-readonly ${
                      errors.age ? 'sfs-input-error' : ''
                    }`}
                  />
                  {errors.age && <span className="sfs-error-text">{errors.age}</span>}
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
              </div>

              <div className="sfs-grid-3">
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
            </>
          )}
        </section>

        {/* ====================================================================
            3. FAMILY & MARITAL DETAILS (NON-BTC COURSES ONLY)
           ==================================================================== */}
        {showExtendedCourseFields && (
          <section className="sfs-category-card">
            <div className="sfs-category-header">
              <h3 className="sfs-category-title">3. Family &amp; Marital Details</h3>
              <span className="sfs-extended-badge">Required for {formData.course}</span>
            </div>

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

            {showSpouseFields && (
              <div className="sfs-grid-2">
                <div className="sfs-field">
                  <label className="sfs-label">
                    {spouseLabels.nameLabel} <span className="sfs-req">*</span>
                  </label>
                  <input
                    type="text"
                    name="spouse_name"
                    value={formData.spouse_name || ''}
                    onChange={handleChange}
                    placeholder={spouseLabels.namePlaceholder}
                    className={`sfs-input ${errors.spouse_name ? 'sfs-input-error' : ''}`}
                  />
                  {errors.spouse_name && (
                    <span className="sfs-error-text">{errors.spouse_name}</span>
                  )}
                </div>

                <div className="sfs-field">
                  <label className="sfs-label">{spouseLabels.occLabel}</label>
                  <input
                    type="text"
                    name="spouse_occupation"
                    value={formData.spouse_occupation || ''}
                    onChange={handleChange}
                    placeholder={spouseLabels.occPlaceholder}
                    className="sfs-input"
                  />
                </div>
              </div>
            )}
          </section>
        )}

        {/* ====================================================================
            4. CONTACT & RESIDENTIAL ADDRESS (ALL COURSES - REVERSE ORDER)
           ==================================================================== */}
        <section className="sfs-category-card">
          <div className="sfs-category-header">
            <h3 className="sfs-category-title">
              {addressSectionNum}. Contact &amp; Residential Address
            </h3>
            <span className="sfs-category-hint">
              Full address for all courses (Reverse order: Country to Street)
            </span>
          </div>

          <div className="sfs-grid-2">
            <StudentPhoneField
              phone={formData.phone || ''}
              dialCode={activeDialCode}
              countryName={selectedCountryName}
              onPhoneChange={(digits) =>
                setFormData((prev) => ({
                  ...prev,
                  phone: digits,
                }))
              }
              onDialCodeChange={(code) =>
                setFormData((prev) => ({
                  ...prev,
                  phone_country_code: code || '+91',
                }))
              }
              error={errors.phone}
              required
            />

            <div className="sfs-field">
              <label className="sfs-label">Email</label>
              <input
                type="email"
                name="email"
                autoComplete="new-password"
                value={formData.email || ''}
                onChange={handleChange}
                placeholder="Enter student email (optional)..."
                className={`sfs-input ${errors.email ? 'sfs-input-error' : ''}`}
              />
              {errors.email && <span className="sfs-error-text">{errors.email}</span>}
            </div>
          </div>

          <div className="sfs-grid-3">
            <div className="sfs-field">
              <label className="sfs-label">
                Country <span className="sfs-req">*</span>
              </label>
              <FilterableSelect
                options={COUNTRY_SELECT_OPTIONS}
                value={selectedCountryName}
                onChange={handleCountryChange}
                placeholder="Select Country..."
                searchPlaceholder="Filter country..."
                hasError={Boolean(errors.country)}
              />
              {errors.country && <span className="sfs-error-text">{errors.country}</span>}
            </div>

            <div className="sfs-field">
              <label className="sfs-label">
                {selectedCountryName === 'India' ? 'State (India)' : 'State / Region'}{' '}
                <span className="sfs-req">*</span>
              </label>
              <FilterableSelect
                options={stateSelectOptions}
                value={formData.state || ''}
                onChange={(val) =>
                  setFormData((prev) => ({
                    ...prev,
                    state: val,
                  }))
                }
                placeholder="Select State / Union Territory..."
                searchPlaceholder="Filter state / union territory..."
                hasError={Boolean(errors.state)}
              />
              {errors.state && <span className="sfs-error-text">{errors.state}</span>}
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
          </div>

          <div className="sfs-grid-3">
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
                Pin Code <span className="sfs-req">*</span>
              </label>
              <input
                type="text"
                name="pin_code"
                inputMode={postalRule.inputMode}
                maxLength={postalRule.maxLength}
                value={formData.pin_code || ''}
                onChange={handleChange}
                placeholder={
                  postalRule.isoCode === 'IN'
                    ? 'Enter 6-digit Pin Code...'
                    : `Enter ${postalRule.label} (e.g., ${postalRule.example})...`
                }
                className={`sfs-input ${errors.pin_code ? 'sfs-input-error' : ''}`}
              />
              {errors.pin_code && <span className="sfs-error-text">{errors.pin_code}</span>}
            </div>
          </div>

          <div className="sfs-field sfs-row-gap">
            <label className="sfs-label">
              Permanent Address (House No., Street, Landmark){' '}
              <span className="sfs-req">*</span>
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
        </section>

        {/* ====================================================================
            5. EDUCATIONAL QUALIFICATION & COLLEGE REFERENCE (DEDICATED COMPONENT)
           ==================================================================== */}
        <StudentEducationSection
          sectionNumber={educationSectionNum}
          formData={formData}
          setFormData={setFormData}
          errors={errors}
          isExtendedCourse={showExtendedCourseFields}
        />

        {/* ====================================================================
            6. MINISTRY INTERESTS & VERIFICATION DOCUMENTS
           ==================================================================== */}
        <section className="sfs-category-card">
          <div className="sfs-category-header">
            <h3 className="sfs-category-title">
              {ministrySectionNum}. Ministry Interests &amp; Verification Documents
            </h3>
            <span className="sfs-category-hint">
              Passport photo &amp; 1 supporting document required
            </span>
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

          <div className="sfs-grid-2">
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
                      onChange={handlePhotoUploadChange}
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
                  * (Mandatory — ID proof or Education Document)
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
                    {selectedDocName || 'No file chosen (ID proof or Education Document)'}
                  </span>
                </div>
              </div>
              {errors.document && <span className="sfs-error-text">{errors.document}</span>}
            </div>
          </div>
        </section>

        {/* ====================================================================
            FOR OFFICE USE ONLY (ADMIN ONLY)
           ==================================================================== */}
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
                  type="date"
                  name="office_application_received"
                  value={formData.office_application_received || getTodayIsoDate()}
                  readOnly
                  className="sfs-input sfs-input-readonly"
                />
              </div>

              <div className="sfs-field">
                <label className="sfs-label">
                  2. Application Fee received (Optional / Update Later)
                </label>
                <input
                  type="text"
                  name="office_application_fee_received"
                  value={formData.office_application_fee_received || ''}
                  onChange={handleChange}
                  placeholder="Optional — update later (e.g., Yes / Receipt No. / Amount)..."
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
                  placeholder="Auto-updates when passport photo is uploaded above..."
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
                        checked={effectiveOfficeDecision === statusOpt}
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
                  value={formData.office_decision_date || getTodayIsoDate()}
                  readOnly
                  className="sfs-input sfs-input-readonly"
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

        {/* ==================== FORM SUBMIT & CANCEL BUTTONS ==================== */}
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
      <StudentDirectoryTable
        rows={rows}
        activeStudentId={formData.id}
        canManageDirectory={canManageDirectory}
        isAdmin={isAdmin}
        formData={formData}
        handleEdit={handleEdit}
        handleDelete={handleDelete}
        handleAdmitStudentToBatch={handleAdmitStudentToBatch}
        lookupOwnProfile={lookupOwnProfile}
      />
    </div>
  );
}