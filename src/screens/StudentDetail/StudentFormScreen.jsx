/**
 * ============================================================================
 * @file src/screens/StudentDetail/StudentFormScreen.jsx
 * @description Unified single-block Student Registration & Profile screen
 *              combining the status/welcome banner, pre-registration
 *              EligibilityGate (course eligibility & certificate validation),
 *              section-tabbed form, DobDatePicker integration, normalized
 *              `admission_statuses` lifecycle controls, supporting document
 *              preview/warnings, envelope-safe & normalized-schema-compatible
 *              `verifiedGridRows` (preserves non-BTC and pending-batch records),
 *              local object-URL cleanup (`photoBlobUrl` & `docBlobUrl`), and
 *              the role-scoped Student Profile table inside one clean card.
 *              Zero inline CSS.
 * ============================================================================
 */

import React, { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import { State } from 'country-state-city';
import FilterableSelect from './FilterableSelect';
import DobDatePicker from './DobDatePicker';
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
import EligibilityGate from './EligibilityGate';
import {
  MAX_CERTIFICATE_SIZE_BYTES,
  formatFileSize,
  isSuspiciousCertificateFilename,
} from './certificateVerifier';
import {
  TITLE_OPTIONS,
  GENDER_OPTIONS,
  MARITAL_STATUS_OPTIONS,
  INTEREST_OPTIONS,
  ALL_BATCH_ITEMS,
  PENDING_BATCH_VALUE,
  PENDING_BATCH_LABEL,
  COUNTRY_SELECT_OPTIONS,
  DEFAULT_ADMISSION_STATUSES,
  isBtcCourse,
  isBatchBlocked,
  isPendingBatchAssignment,
  isExtendedCourse,
  calculateAgeFromDob,
  getMinEligibleDob,
  getMaxEligibleDob,
  resolveMediaUrl,
  getSpouseFieldLabels,
  resolveAdmissionStatusMeta,
  resolveEffectiveOfficeDecision,
  formatStudentRollNo,
  EMPTY_RESET_STATE,
} from './StudentFormConstants';
import { useCurriculum, normalizeCourseKey } from '../../context/CurriculumContext';
import { useBatches } from '../../context/BatchesContext';
import './StudentFormScreen.css';

/* --------------------------------------------------------------------------
 * Date & string helpers
 * -------------------------------------------------------------------------- */

function getTodayIsoDate() {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function getTodayDisplayDate() {
  const now = new Date();
  const dd = String(now.getDate()).padStart(2, '0');
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const yyyy = now.getFullYear();
  return `${dd}-${mm}-${yyyy}`;
}

function sanitizeEmailValue(rawEmail) {
  const val = String(rawEmail || '').trim();
  if (!val || /^anon_/i.test(val)) return '';
  return val;
}

/** Matches a raw course value against DB options using exact, CI, and key matching. */
function resolveCourseSelectValue(rawValue, options = []) {
  const target = String(rawValue || '').trim();
  if (!target) return '';

  const exact = options.find((opt) => opt === target);
  if (exact) return exact;

  const lower = target.toLowerCase();
  const ci = options.find((opt) => String(opt).toLowerCase() === lower);
  if (ci) return ci;

  const targetKey = normalizeCourseKey(target);
  if (targetKey) {
    const byKey = options.find((opt) => normalizeCourseKey(opt) === targetKey);
    if (byKey) return byKey;
  }

  return '';
}

const SECTION_ERROR_KEYS = {
  course: ['course', 'batch'],
  personal: [
    'title_prefix',
    'first_name',
    'date_of_birth',
    'age',
    'gender',
    'nationality',
    'mother_tongue',
    'occupation',
  ],
  family: ['father_name', 'mother_name', 'marital_status', 'spouse_name'],
  address: [
    'phone',
    'email',
    'country',
    'state',
    'district',
    'city',
    'town',
    'pin_code',
    'permanent_address',
  ],
  education: ['education_level', 'education_institution', 'education_year'],
  ministry: ['photo', 'document'],
};

export default function StudentFormScreen({
  formData,
  setFormData,
  isEditing,
  handleSubmit,
  handleFileChange,
  handleChange,
  rows = [],
  admissionStatuses = DEFAULT_ADMISSION_STATUSES,
  handleEdit,
  handleDelete,
  handleAdmitStudentToBatch,
  onRefreshStudents,
  setIsEditing,
  currentUser,
  lookupOwnProfile,
  isReadOnly = false,
  saveSuccessNotice = null,
  onDismissSaveNotice,
  gridErrorNotice = null,
  onDismissGridError,
  onTriggerGridError,
  guestCourseWelcome = null,
  onDismissGuestWelcome,
  onNavigateToLogin,
}) {
  const { courseOptions: ctxCourseOptions = [], btcBatches: ctxBtcBatches = [] } =
    useCurriculum();
  const { activeBatches: ctxActiveBatches = [] } = useBatches();

  /* ------------------------------------------------------------------------
   * DB-only course catalog (key-deduplicated) & batch catalog
   * ------------------------------------------------------------------------ */
  const effectiveCourseOptions = useMemo(() => {
    const map = new Map();

    (Array.isArray(ctxCourseOptions) ? ctxCourseOptions : []).forEach((opt) => {
      const label =
        typeof opt === 'string'
          ? opt.trim()
          : String(opt?.value || opt?.course_name || opt?.name || '').trim();
      if (!label) return;

      const key = normalizeCourseKey(label) || label.toLowerCase();
      if (!map.has(key)) {
        map.set(key, label);
      }
    });

    return Array.from(map.values());
  }, [ctxCourseOptions]);

  const effectiveBatchItems = useMemo(() => {
    const items = [];
    const seen = new Set();

    const addItem = (value, label, isBlocked = false) => {
      const cleanVal = String(value || '').trim();
      if (!cleanVal) return;
      const key = cleanVal.toLowerCase();
      if (seen.has(key)) return;
      seen.add(key);
      items.push({
        value: cleanVal,
        label: String(label || cleanVal).trim(),
        isBlocked: Boolean(isBlocked),
      });
    };

    if (Array.isArray(ctxActiveBatches) && ctxActiveBatches.length > 0) {
      ctxActiveBatches.forEach((b) => {
        const name = String(b?.batch_name || b?.batch_code || b?.batch || '').trim();
        if (!name) return;
        const closed =
          Boolean(b?.is_closed) ||
          String(b?.status || '').toLowerCase() === 'closed';
        addItem(name, name, closed);
      });
    } else if (Array.isArray(ctxBtcBatches) && ctxBtcBatches.length > 0) {
      ctxBtcBatches.forEach((name) => addItem(name, name, false));
    } else {
      ALL_BATCH_ITEMS.forEach((b) => addItem(b.value, b.label, b.isBlocked));
    }

    if (formData?.batch && !isPendingBatchAssignment(formData.batch)) {
      addItem(formData.batch, formData.batch, false);
    }

    return items;
  }, [ctxActiveBatches, ctxBtcBatches, formData?.batch]);

  const resolvedCourseSelectValue = useMemo(
    () => resolveCourseSelectValue(formData.course, effectiveCourseOptions),
    [formData.course, effectiveCourseOptions]
  );

  /* ------------------------------------------------------------------------
   * Role & permission flags
   * ------------------------------------------------------------------------ */
  const userRole = (
    currentUser?.role || (currentUser?.is_anonymous ? 'anonymous' : '')
  ).toLowerCase();

  const canManageDirectory = ['admin', 'faculty'].includes(userRole);
  const canSubmitEdit =
    !isReadOnly && (canManageDirectory || Boolean(isEditing && formData.id));
  const isAdmin = userRole === 'admin';
  const isGuestUser = userRole === 'anonymous' || Boolean(currentUser?.is_anonymous);
  const isSelfApplicantRole = isGuestUser || userRole === 'student';
  const isExistingRecord = Boolean(isEditing && formData.id);

  /* ------------------------------------------------------------------------
   * Gate, preview, and auto-dismiss notice state
   * ------------------------------------------------------------------------ */
  const [eligibilityGateDismissed, setEligibilityGateDismissed] = useState(false);
  const [docPreviewOpen, setDocPreviewOpen] = useState(false);
  const [docBlobUrl, setDocBlobUrl] = useState('');
  const [photoBlobUrl, setPhotoBlobUrl] = useState('');

  const showEligibilityGate =
    !isExistingRecord && !canManageDirectory && !eligibilityGateDismissed;

  useEffect(() => {
    if (!saveSuccessNotice || saveSuccessNotice.source !== 'grid') return undefined;
    const timer = setTimeout(() => {
      onDismissSaveNotice?.();
    }, 5000);
    return () => clearTimeout(timer);
  }, [saveSuccessNotice, onDismissSaveNotice]);

  useEffect(() => {
    if (!gridErrorNotice) return undefined;
    const timer = setTimeout(() => {
      onDismissGridError?.();
    }, 5000);
    return () => clearTimeout(timer);
  }, [gridErrorNotice, onDismissGridError]);

  /* ------------------------------------------------------------------------
   * Admission status catalog
   * ------------------------------------------------------------------------ */
  const effectiveStatuses = useMemo(
    () =>
      Array.isArray(admissionStatuses) && admissionStatuses.length > 0
        ? admissionStatuses
        : DEFAULT_ADMISSION_STATUSES,
    [admissionStatuses]
  );

  const currentStatusMeta = useMemo(
    () => resolveAdmissionStatusMeta(formData, effectiveStatuses),
    [formData, effectiveStatuses]
  );

  const isBatchLockedForGuest = isGuestUser;
  const showBatchField = isBtcCourse(resolvedCourseSelectValue || formData.course);

  const activeRollNo = useMemo(() => {
    if (!isExistingRecord) return '';
    return formatStudentRollNo(formData, { useYearForNonBtc: true }) || '—';
  }, [isExistingRecord, formData]);

  /* ------------------------------------------------------------------------
   * Location, phone & postal rule lookups
   * ------------------------------------------------------------------------ */
  const selectedCountryName = formData.country || 'India';
  const activeDialCode = formData.phone_country_code || '+91';

  const selectedCountryOption = useMemo(
    () =>
      COUNTRY_SELECT_OPTIONS.find(
        (c) => c.value.toLowerCase() === selectedCountryName.trim().toLowerCase()
      ) || COUNTRY_SELECT_OPTIONS[0],
    [selectedCountryName]
  );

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
        admission_status_code: currentStatusMeta?.code,
      }),
    [
      formData.is_batch_admitted,
      formData.batch,
      formData.office_decision,
      currentStatusMeta,
    ]
  );

  /* ------------------------------------------------------------------------
   * Section tabs
   * ------------------------------------------------------------------------ */
  const showExtendedCourseFields = isExtendedCourse(
    resolvedCourseSelectValue || formData.course
  );

  const sectionTabs = useMemo(() => {
    if (showExtendedCourseFields) {
      return [
        { key: 'course', num: 1, label: showBatchField ? '1. Course & Batch' : '1. Course' },
        { key: 'personal', num: 2, label: '2. Personal & Identity' },
        { key: 'family', num: 3, label: '3. Family & Marital' },
        { key: 'address', num: 4, label: '4. Contact & Address' },
        { key: 'education', num: 5, label: '5. Education & Reference' },
        { key: 'ministry', num: 6, label: '6. Ministry & Documents' },
      ];
    }
    return [
      { key: 'course', num: 1, label: showBatchField ? '1. Course & Batch' : '1. Course' },
      { key: 'personal', num: 2, label: '2. Personal & Identity' },
      { key: 'address', num: 3, label: '3. Contact & Address' },
      { key: 'education', num: 4, label: '4. Education & Reference' },
      { key: 'ministry', num: 5, label: '5. Ministry & Documents' },
    ];
  }, [showExtendedCourseFields, showBatchField]);

  const [activeTabKey, setActiveTabKey] = useState('course');
  const [validatedTabs, setValidatedTabs] = useState({});

  const resolvedActiveTabKey = useMemo(() => {
    const exists = sectionTabs.some((t) => t.key === activeTabKey);
    return exists ? activeTabKey : 'course';
  }, [sectionTabs, activeTabKey]);

  const activeTabIndex = useMemo(
    () => sectionTabs.findIndex((t) => t.key === resolvedActiveTabKey),
    [sectionTabs, resolvedActiveTabKey]
  );

  const educationSectionNum = showExtendedCourseFields ? '5' : '4';
  const ministrySectionNum = showExtendedCourseFields ? '6' : '5';
  const addressSectionNum = showExtendedCourseFields ? '4' : '3';

  const showSpouseFields = ['Married', 'Widowed'].includes(
    String(formData.marital_status || '').trim()
  );
  const spouseLabels = useMemo(
    () => getSpouseFieldLabels(formData.gender),
    [formData.gender]
  );

  const minEligibleDob = useMemo(() => getMinEligibleDob(), []);
  const maxEligibleDob = useMemo(() => getMaxEligibleDob(), []);

  /* ------------------------------------------------------------------------
   * Validation & form submission state
   * ------------------------------------------------------------------------ */
  const [errors, setErrors] = useState({});
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const didSanitizeNewEmailRef = useRef(false);
  const lastSanitizedAnonEmailRef = useRef('');

  const hasPhotoSelected = Boolean(
    formData.photo instanceof File ||
      formData.photoUrl ||
      formData.photo_url ||
      formData.photoLink
  );

  const activeDocFile =
    formData.education_document instanceof File
      ? formData.education_document
      : formData.aadhar_card instanceof File
        ? formData.aadhar_card
        : null;

  const existingDocUrl =
    formData.education_doc_url ||
    formData.aadhar_card_url ||
    formData.document_url ||
    formData.supporting_doc_url ||
    '';

  useEffect(() => {
    if (!(formData.photo instanceof File)) {
      setPhotoBlobUrl('');
      return undefined;
    }
    const url = URL.createObjectURL(formData.photo);
    setPhotoBlobUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [formData.photo]);

  useEffect(() => {
    if (!activeDocFile) {
      setDocBlobUrl('');
      setDocPreviewOpen(false);
      return undefined;
    }
    const url = URL.createObjectURL(activeDocFile);
    setDocBlobUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [activeDocFile]);

  const verifiedGridRows = useMemo(() => {
    const sourceRows = Array.isArray(rows)
      ? rows
      : rows && Array.isArray(rows.students)
        ? rows.students
        : rows && Array.isArray(rows.data)
          ? rows.data
          : rows && Array.isArray(rows.rows)
            ? rows.rows
            : [];

    const seenIds = new Set();
    return sourceRows.filter((r) => {
      if (
        !r ||
        r.id === null ||
        r.id === undefined ||
        String(r.id).trim() === '' ||
        String(r.first_name || '').trim() === ''
      ) {
        return false;
      }
      if (seenIds.has(r.id)) return false;
      seenIds.add(r.id);
      return true;
    });
  }, [rows]);

  /* ------------------------------------------------------------------------
   * Form synchronization effects
   * ------------------------------------------------------------------------ */
  useEffect(() => {
    const rawEmail = String(formData.email || '').trim();
    if (!/^anon_/i.test(rawEmail)) {
      lastSanitizedAnonEmailRef.current = '';
      return;
    }
    if (lastSanitizedAnonEmailRef.current === rawEmail) return;
    lastSanitizedAnonEmailRef.current = rawEmail;
    setFormData((prev) => ({ ...prev, email: '' }));
  }, [formData.email, setFormData]);

  useEffect(() => {
    if (!String(formData.course || '').trim()) return;
    if (!showBatchField) {
      if (!isExistingRecord && String(formData.batch || '').trim() !== '') {
        setFormData((prev) => ({ ...prev, batch: '' }));
      }
      return;
    }

    if (isGuestUser && !isExistingRecord) {
      if (formData.batch !== PENDING_BATCH_VALUE) {
        setFormData((prev) => ({ ...prev, batch: PENDING_BATCH_VALUE }));
      }
      return;
    }

    if (
      userRole === 'student' &&
      !isExistingRecord &&
      !String(formData.batch || '').trim()
    ) {
      setFormData((prev) => ({ ...prev, batch: PENDING_BATCH_VALUE }));
    }
  }, [
    formData.course,
    formData.batch,
    showBatchField,
    isGuestUser,
    userRole,
    isExistingRecord,
    setFormData,
  ]);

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

  useEffect(() => {
    const resolved = resolveEffectiveOfficeDecision({
      is_batch_admitted: formData.is_batch_admitted,
      batch: formData.batch,
      office_decision: formData.office_decision,
      admission_status_code: currentStatusMeta?.code,
    });
    if (resolved === 'Approved' && formData.office_decision !== 'Approved') {
      setFormData((prev) => ({ ...prev, office_decision: 'Approved' }));
    }
  }, [
    formData.id,
    formData.is_batch_admitted,
    formData.batch,
    formData.office_decision,
    currentStatusMeta,
    setFormData,
  ]);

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

  useEffect(() => {
    if (
      hasPhotoSelected &&
      !String(formData.office_photograph_received || '').trim()
    ) {
      setFormData((prev) => ({
        ...prev,
        office_photograph_received: `Yes (Uploaded on ${getTodayDisplayDate()})`,
      }));
    }
  }, [hasPhotoSelected, formData.office_photograph_received, setFormData]);

  useEffect(() => {
    if (isExistingRecord) {
      didSanitizeNewEmailRef.current = false;
      return;
    }
    if (didSanitizeNewEmailRef.current) return;
    if (
      canManageDirectory &&
      currentUser?.email &&
      formData.email === currentUser.email
    ) {
      didSanitizeNewEmailRef.current = true;
      setFormData((prev) => ({ ...prev, email: '' }));
    }
  }, [canManageDirectory, isExistingRecord, currentUser?.email, formData.email, setFormData]);

  /* ------------------------------------------------------------------------
   * Field & upload handlers
   * ------------------------------------------------------------------------ */

  const clearFieldError = useCallback((fieldName) => {
    if (!fieldName) return;
    setErrors((prev) => {
      if (!prev[fieldName]) return prev;
      const next = { ...prev };
      delete next[fieldName];
      return next;
    });
  }, []);

  const onFieldChange = useCallback(
    (e) => {
      const fieldName = e.target?.name;
      if (fieldName) {
        clearFieldError(fieldName);
        if (fieldName === 'course' && !isBtcCourse(e.target.value)) {
          clearFieldError('batch');
        }
      }
      handleChange(e);
    },
    [clearFieldError, handleChange]
  );

  const handlePhotoUploadChange = (e) => {
    const chosenFile = e.target?.files?.[0];
    if (chosenFile && chosenFile.size > MAX_CERTIFICATE_SIZE_BYTES) {
      setErrors((prev) => ({
        ...prev,
        photo: `Passport photo must be ${formatFileSize(MAX_CERTIFICATE_SIZE_BYTES)} or smaller.`,
      }));
      e.target.value = '';
      return;
    }
    clearFieldError('photo');
    handleFileChange(e);
    if (chosenFile) {
      setFormData((prev) => ({
        ...prev,
        office_photograph_received: `Yes (Uploaded on ${getTodayDisplayDate()})`,
      }));
    }
  };

  const handleClearPhoto = useCallback(() => {
    clearFieldError('photo');
    setFormData((prev) => ({
      ...prev,
      photo: null,
      photoUrl: '',
      photo_url: '',
      photoLink: '',
      office_photograph_received: '',
    }));
  }, [clearFieldError, setFormData]);

  const handleDocumentUploadChange = (e) => {
    const chosenFile = e.target?.files?.[0];
    if (chosenFile && chosenFile.size > MAX_CERTIFICATE_SIZE_BYTES) {
      setErrors((prev) => ({
        ...prev,
        document: `Supporting document must be ${formatFileSize(MAX_CERTIFICATE_SIZE_BYTES)} or smaller.`,
      }));
      e.target.value = '';
      return;
    }
    clearFieldError('document');
    setDocPreviewOpen(false);
    handleFileChange(e, 'document');
  };

  const handleClearCertificate = useCallback(() => {
    clearFieldError('document');
    setDocPreviewOpen(false);
    setFormData((prev) => ({
      ...prev,
      aadhar_card: null,
      aadhar_card_url: '',
      education_document: null,
      education_doc_url: '',
      document_url: '',
      supporting_doc_url: '',
    }));
  }, [clearFieldError, setFormData]);

  const handleDobChange = (e) => {
    const nextDob = e.target.value;
    const computedAge = calculateAgeFromDob(nextDob);
    clearFieldError('date_of_birth');
    clearFieldError('age');
    setFormData((prev) => ({
      ...prev,
      date_of_birth: nextDob,
      age: computedAge,
    }));
  };

  const handleCountryChange = (val) => {
    const nextCountry = val || 'India';
    const dialEntry = resolveDialCodeEntry({ countryName: nextCountry });
    clearFieldError('country');
    clearFieldError('state');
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
    clearFieldError('marital_status');
    clearFieldError('spouse_name');
    setFormData((prev) => ({
      ...prev,
      marital_status: nextStatus,
      spouse_name: keepSpouse ? prev.spouse_name || '' : '',
      spouse_occupation: keepSpouse ? prev.spouse_occupation || '' : '',
    }));
  };

  /* ------------------------------------------------------------------------
   * Admin office-use lifecycle handlers
   * ------------------------------------------------------------------------ */

  const handleOfficeDecisionChange = (decisionValue) => {
    const todayStr = getTodayIsoDate();
    const targetCode =
      decisionValue === 'Approved'
        ? isExtendedCourse(formData.course)
          ? 'ADMITTED_FEE_PENDING'
          : 'ACTIVE_ENROLLED'
        : decisionValue === 'Rejected'
          ? 'ON_HOLD'
          : 'PENDING_ADMISSION';
    const matchedStatus = effectiveStatuses.find((s) => s.code === targetCode);

    setFormData((prev) => ({
      ...prev,
      office_decision: decisionValue,
      office_decision_date: prev.office_decision_date || todayStr,
      admission_status_id: matchedStatus ? matchedStatus.id : prev.admission_status_id,
      admission_status_code: matchedStatus ? matchedStatus.code : prev.admission_status_code,
      admission_status_en: matchedStatus ? matchedStatus.label_en : prev.admission_status_en,
      admission_status_te: matchedStatus ? matchedStatus.label_te : prev.admission_status_te,
    }));
  };

  const handleAdmissionStatusSelectChange = (e) => {
    const selectedId = Number(e.target.value);
    const matchedStatus = effectiveStatuses.find((s) => Number(s.id) === selectedId);
    if (!matchedStatus) return;

    const todayStr = getTodayIsoDate();
    const admittedCodes = new Set([
      'ADMITTED_FEE_PENDING',
      'ACTIVE_ENROLLED',
      'EXAM_ELIGIBLE',
      'EXAM_COMPLETED',
      'GRADUATION_CLEARED',
      'PASSED_OUT',
    ]);
    const nextDecision = admittedCodes.has(matchedStatus.code)
      ? 'Approved'
      : matchedStatus.code === 'ON_HOLD'
        ? 'Rejected'
        : 'Pending';

    setFormData((prev) => ({
      ...prev,
      admission_status_id: matchedStatus.id,
      admission_status_code: matchedStatus.code,
      admission_status_en: matchedStatus.label_en,
      admission_status_te: matchedStatus.label_te,
      can_take_exam: Boolean(matchedStatus.can_take_exam),
      is_read_only: Boolean(matchedStatus.is_read_only),
      office_decision: nextDecision,
      office_decision_date: prev.office_decision_date || todayStr,
    }));
  };

  /* ------------------------------------------------------------------------
   * Per-section & full-form validation
   * ------------------------------------------------------------------------ */

  const getSectionErrors = useCallback(
    (sectionKey, data) => {
      const sectionErrs = {};

      if (sectionKey === 'course') {
        if (!String(data.course || '').trim()) {
          sectionErrs.course = 'Please select a Course.';
        }
        if (isBtcCourse(data.course)) {
          const effectiveBatch = isBatchLockedForGuest
            ? PENDING_BATCH_VALUE
            : String(data.batch || '').trim();
          if (!effectiveBatch) {
            sectionErrs.batch = 'Please select a Batch or "To Be Assigned by Office".';
          } else if (isBatchBlocked(effectiveBatch) && !data.id) {
            sectionErrs.batch = `${effectiveBatch} is closed/blocked. Please select Batch 8 or later.`;
          }
        }
      }

      if (sectionKey === 'personal') {
        if (!String(data.title_prefix || '').trim()) {
          sectionErrs.title_prefix = 'Please select a Title.';
        }
        if (!String(data.first_name || '').trim()) {
          sectionErrs.first_name = 'First Name is required.';
        }

        if (isExtendedCourse(data.course)) {
          const dobVal = String(data.date_of_birth || '').trim();
          const calculatedAgeStr = calculateAgeFromDob(dobVal);
          const ageNum =
            calculatedAgeStr !== '' ? Number(calculatedAgeStr) : Number(data.age);

          if (!dobVal) {
            sectionErrs.date_of_birth = 'Date of Birth is required.';
          } else if (!Number.isFinite(ageNum) || ageNum < 18) {
            sectionErrs.date_of_birth =
              'Applicant must be at least 18 years old (Age 18–100).';
            sectionErrs.age = 'Minimum age is 18 years.';
          } else if (ageNum > 100) {
            sectionErrs.date_of_birth = 'Please enter a valid Date of Birth.';
            sectionErrs.age = 'Age cannot exceed 100 years.';
          }

          if (!String(data.gender || '').trim()) {
            sectionErrs.gender = 'Please select Gender.';
          }
          if (!String(data.nationality || '').trim()) {
            sectionErrs.nationality = 'Nationality is required.';
          }
          if (!String(data.mother_tongue || '').trim()) {
            sectionErrs.mother_tongue = 'Mother Tongue is required.';
          }
          if (!String(data.occupation || '').trim()) {
            sectionErrs.occupation = 'Your Occupation is required.';
          }
        }
      }

      if (sectionKey === 'family' && isExtendedCourse(data.course)) {
        if (!String(data.father_name || '').trim()) {
          sectionErrs.father_name = "Father's Name is required.";
        }
        if (!String(data.mother_name || '').trim()) {
          sectionErrs.mother_name = "Mother's Name is required.";
        }
        const mStatus = String(data.marital_status || '').trim();
        if (!mStatus) {
          sectionErrs.marital_status = 'Please select Marital Status.';
        }
        if (
          ['Married', 'Widowed'].includes(mStatus) &&
          !String(data.spouse_name || '').trim()
        ) {
          sectionErrs.spouse_name = getSpouseFieldLabels(data.gender).requiredMsg;
        }
      }

      if (sectionKey === 'address') {
        const phoneError = validateCountryPhoneNumber({
          phone: data.phone,
          countryName: data.country || 'India',
          dialCode: data.phone_country_code || '+91',
        });
        if (phoneError) sectionErrs.phone = phoneError;

        const cleanEmail = sanitizeEmailValue(data.email);
        if (cleanEmail !== '' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
          sectionErrs.email = 'Please enter a valid email address.';
        }

        if (!String(data.country || 'India').trim()) {
          sectionErrs.country = 'Please select a Country.';
        }
        if (!String(data.state || '').trim()) {
          sectionErrs.state = 'Please select a State / Region.';
        }
        if (!String(data.district || '').trim()) {
          sectionErrs.district = 'District is required.';
        }
        if (!String(data.city || '').trim()) {
          sectionErrs.city = 'City is required.';
        }
        if (!String(data.town || '').trim()) {
          sectionErrs.town = 'Town is required.';
        }

        const pinError = validatePostalCodeByCountry({
          pinCode: data.pin_code,
          countryName: data.country || 'India',
          dialCode: data.phone_country_code || '+91',
          required: true,
        });
        if (pinError) sectionErrs.pin_code = pinError;

        if (!String(data.permanent_address || '').trim()) {
          sectionErrs.permanent_address = 'Permanent Address is required.';
        }
      }

      if (sectionKey === 'education') {
        Object.assign(
          sectionErrs,
          validateEducationDetails(data, {
            requireAtLeastOne: isExtendedCourse(data.course),
          })
        );
      }

      if (sectionKey === 'ministry') {
        const hasPhoto = Boolean(
          data.photo instanceof File ||
            data.photoUrl ||
            data.photo_url ||
            data.photoLink
        );
        if (!hasPhoto) sectionErrs.photo = 'Passport Photo is mandatory.';

        const hasDocument = Boolean(
          data.aadhar_card instanceof File ||
            data.aadhar_card_url ||
            data.education_document instanceof File ||
            data.education_doc_url ||
            data.document_url ||
            data.supporting_doc_url
        );
        if (!hasDocument) {
          sectionErrs.document =
            'Please upload 1 Supporting Document (ID proof or Education Document).';
        }
      }

      return sectionErrs;
    },
    [isBatchLockedForGuest]
  );

  const perTabErrorMap = useMemo(() => {
    const map = {};
    sectionTabs.forEach((t) => {
      map[t.key] = getSectionErrors(t.key, formData);
    });
    return map;
  }, [sectionTabs, formData, getSectionErrors]);

  const validateFields = useCallback(
    (data) => {
      const nextErrors = {};
      sectionTabs.forEach((t) => {
        Object.assign(nextErrors, getSectionErrors(t.key, data));
      });
      return nextErrors;
    },
    [sectionTabs, getSectionErrors]
  );

  useEffect(() => {
    if (!submitAttempted) return;
    setErrors(validateFields(formData));
  }, [formData, submitAttempted, validateFields]);

  /* ------------------------------------------------------------------------
   * Tab navigation & form submit
   * ------------------------------------------------------------------------ */

  const handleSelectTab = (targetKey) => {
    if (targetKey === resolvedActiveTabKey) return;

    const departingKey = resolvedActiveTabKey;
    const departingErrs = getSectionErrors(departingKey, formData);
    setValidatedTabs((prev) => ({ ...prev, [departingKey]: true }));

    setErrors((prev) => {
      const next = { ...prev };
      const trackedKeys = SECTION_ERROR_KEYS[departingKey] || [];
      trackedKeys.forEach((k) => {
        if (!departingErrs[k]) delete next[k];
      });
      return { ...next, ...departingErrs };
    });

    setActiveTabKey(targetKey);
  };

  const handleNextTab = () => {
    const currentErrs = getSectionErrors(resolvedActiveTabKey, formData);
    setValidatedTabs((prev) => ({ ...prev, [resolvedActiveTabKey]: true }));

    if (Object.keys(currentErrs).length > 0) {
      setErrors((prev) => ({ ...prev, ...currentErrs }));
      return;
    }

    if (activeTabIndex >= 0 && activeTabIndex < sectionTabs.length - 1) {
      setActiveTabKey(sectionTabs[activeTabIndex + 1].key);
    }
  };

  const onFormSubmit = async (e) => {
    e.preventDefault();
    setSubmitAttempted(true);

    const validationErrors = {};
    let firstInvalidTabKey = null;

    sectionTabs.forEach((t) => {
      const tabErrs = getSectionErrors(t.key, formData);
      if (Object.keys(tabErrs).length > 0) {
        Object.assign(validationErrors, tabErrs);
        if (!firstInvalidTabKey) firstInvalidTabKey = t.key;
      }
    });

    setErrors(validationErrors);

    if (firstInvalidTabKey) {
      setActiveTabKey(firstInvalidTabKey);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await handleSubmit(e);
      if (result !== false) {
        setSubmitAttempted(false);
        setErrors({});
        setValidatedTabs({});
        didSanitizeNewEmailRef.current = false;
        const todayIso = getTodayIsoDate();
        const pendingStatus =
          effectiveStatuses.find((s) => s.code === 'PENDING_ADMISSION') ||
          effectiveStatuses[0] ||
          {};
        setFormData((prev) =>
          !prev.id
            ? {
                ...prev,
                email: '',
                batch:
                  isBtcCourse(prev.course) && isSelfApplicantRole
                    ? PENDING_BATCH_VALUE
                    : '',
                country: 'India',
                phone_country_code: '+91',
                admission_status_id: pendingStatus.id ?? null,
                admission_status_code: pendingStatus.code ?? 'PENDING_ADMISSION',
                admission_status_en: pendingStatus.label_en ?? 'Pending Admission',
                admission_status_te: pendingStatus.label_te ?? 'అడ్మిషన్ పెండింగ్',
                office_application_received: todayIso,
                office_decision_date: todayIso,
                office_photograph_received: '',
              }
            : prev
        );
        if (!isExistingRecord) setActiveTabKey('course');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleInterestToggle = (interestLabel) => {
    const currentInterests = Array.isArray(formData.interest) ? formData.interest : [];
    const exists = currentInterests.includes(interestLabel);
    setFormData((prev) => ({
      ...prev,
      interest: exists
        ? currentInterests.filter((item) => item !== interestLabel)
        : [...currentInterests, interestLabel],
    }));
  };

  const handleCancelEdit = () => {
    setIsEditing(false);
    setSubmitAttempted(false);
    setErrors({});
    setValidatedTabs({});
    didSanitizeNewEmailRef.current = false;
    setActiveTabKey('course');
    const todayIso = getTodayIsoDate();
    setFormData({
      ...EMPTY_RESET_STATE,
      batch: isSelfApplicantRole ? PENDING_BATCH_VALUE : '',
      country: 'India',
      phone_country_code: '+91',
      office_application_received: todayIso,
      office_decision_date: todayIso,
      office_photograph_received: '',
    });
  };

  const handleEditRowAndResetTabs = (row) => {
    setErrors({});
    setSubmitAttempted(false);
    setValidatedTabs({});
    setActiveTabKey('course');
    handleEdit(row);
  };

  const handleGridActionError = useCallback(
    (errorPayload) => {
      if (typeof onTriggerGridError !== 'function') return;
      if (typeof errorPayload === 'string') {
        onTriggerGridError({ title: 'Grid Update Failed', message: errorPayload });
      } else if (errorPayload && typeof errorPayload === 'object') {
        onTriggerGridError({
          title: errorPayload.title || 'Grid Update Failed',
          message:
            errorPayload.message ||
            'Something went wrong while updating the student record. Please try again.',
        });
      }
    },
    [onTriggerGridError]
  );

  /* ------------------------------------------------------------------------
   * Derived preview metadata
   * ------------------------------------------------------------------------ */
  const previewVersion = formData.updated_at || formData.id || '';
  const photoPreviewSrc =
    photoBlobUrl ||
    resolveMediaUrl(
      formData.photoUrl || formData.photo_url || formData.photoLink,
      {
        cacheBust: Boolean(
          previewVersion && !(formData.photoUrl || '').startsWith('blob:')
        ),
        version: previewVersion,
      }
    );

  const photoSizeLabel =
    formData.photo instanceof File ? formatFileSize(formData.photo.size) : '';

  const selectedDocName =
    activeDocFile?.name ||
    (existingDocUrl ? existingDocUrl.split('/').pop() : '');

  const docSizeLabel = activeDocFile ? formatFileSize(activeDocFile.size) : '';

  const docPreviewSrc =
    docBlobUrl || (existingDocUrl ? resolveMediaUrl(existingDocUrl) : '');

  const isDocPdf =
    activeDocFile?.type === 'application/pdf' ||
    /\.pdf(\?|$)/i.test(docPreviewSrc || selectedDocName);

  const isDocImage =
    Boolean(activeDocFile?.type?.startsWith('image/')) ||
    /\.(png|jpe?g|webp|gif)(\?|$)/i.test(docPreviewSrc || selectedDocName);

  const isSuspiciousDocName = isSuspiciousCertificateFilename(selectedDocName);

  const hasSupportingDocument = Boolean(activeDocFile || existingDocUrl);

  const showPendingBatchNote =
    showBatchField &&
    !isBatchLockedForGuest &&
    isPendingBatchAssignment(formData.batch) &&
    !Boolean(formData.is_batch_admitted);
  const showProfileGrid = !isGuestUser || verifiedGridRows.length > 0;
  const displayedEmailValue = sanitizeEmailValue(formData.email);

  const isTopSectionNotice = Boolean(
    saveSuccessNotice && saveSuccessNotice.source !== 'grid'
  );
  const isGridToastNotice = Boolean(
    saveSuccessNotice && saveSuccessNotice.source === 'grid'
  );

  return (
    <div className="sfs-page-wrapper">
      {isGridToastNotice && (
        <aside
          className="sfs-grid-toast is-success"
          role="status"
          aria-live="polite"
        >
          <div className="sfs-inline-notice-icon" aria-hidden="true">
            ✅
          </div>
          <div className="sfs-inline-notice-body">
            <div className="sfs-inline-notice-badges">
              <span className="sfs-inline-pill is-success">
                {saveSuccessNotice.type === 'rejected'
                  ? 'APPLICATION REJECTED'
                  : saveSuccessNotice.type === 'deleted'
                    ? 'RECORD DELETED'
                    : 'PROFILE UPDATED'}
              </span>
              {saveSuccessNotice.rollNo && (
                <span className="sfs-inline-tag is-success">
                  Roll No: {saveSuccessNotice.rollNo}
                </span>
              )}
              {saveSuccessNotice.course && (
                <span className="sfs-inline-tag is-success">
                  Course: {saveSuccessNotice.course}
                </span>
              )}
              {isBtcCourse(saveSuccessNotice.course) && saveSuccessNotice.batch && (
                <span className="sfs-inline-tag is-success">
                  Batch: {saveSuccessNotice.batch}
                </span>
              )}
            </div>

            <h3 className="sfs-inline-notice-title">
              {saveSuccessNotice.type === 'rejected'
                ? `${saveSuccessNotice.studentName}'s application has been marked as Rejected.`
                : saveSuccessNotice.type === 'deleted'
                  ? `${saveSuccessNotice.studentName}'s profile has been deleted.`
                  : `Thank you! ${saveSuccessNotice.studentName}'s profile changes have been saved.`}
            </h3>

            <p className="sfs-inline-notice-text">
              The student directory table below has been updated automatically.
            </p>
          </div>

          {onDismissSaveNotice && (
            <div className="sfs-inline-notice-actions">
              <button
                type="button"
                className="sfs-inline-dismiss-btn"
                onClick={onDismissSaveNotice}
                aria-label="Dismiss popup message"
                title="Dismiss"
              >
                ✕
              </button>
            </div>
          )}
        </aside>
      )}

      {gridErrorNotice && (
        <aside
          className="sfs-grid-toast is-error"
          role="alert"
          aria-live="assertive"
        >
          <div className="sfs-inline-notice-icon is-error" aria-hidden="true">
            ⚠️
          </div>
          <div className="sfs-inline-notice-body">
            <div className="sfs-inline-notice-badges">
              <span className="sfs-inline-pill is-error">ACTION FAILED</span>
            </div>

            <h3 className="sfs-inline-notice-title is-error">
              {gridErrorNotice.title || 'Unable to Save Changes'}
            </h3>

            <p className="sfs-inline-notice-text is-error">
              {gridErrorNotice.message}
            </p>
          </div>

          {onDismissGridError && (
            <div className="sfs-inline-notice-actions">
              <button
                type="button"
                className="sfs-inline-dismiss-btn is-error"
                onClick={onDismissGridError}
                aria-label="Dismiss error message"
                title="Dismiss"
              >
                ✕
              </button>
            </div>
          )}
        </aside>
      )}

      <div className="sfs-unified-shell">
        <div className="sfs-unified-top">
          <div>
            <h1 className="sfs-page-title">Student Registration &amp; Profile</h1>
            <p className="sfs-page-subtitle">
              Complete the sections below to submit or update student details.
            </p>
          </div>
          <span className={`sfs-role-badge role-${userRole || 'guest'}`}>
            {isGuestUser
              ? 'Guest Mode — Self Profile'
              : `Access: ${(userRole || 'USER').toUpperCase()}`}
          </span>
        </div>

        {isTopSectionNotice && (
          <section
            className="sfs-inline-notice is-success"
            role="status"
            aria-live="polite"
          >
            <div className="sfs-inline-notice-icon" aria-hidden="true">
              ✅
            </div>
            <div className="sfs-inline-notice-body">
              <div className="sfs-inline-notice-badges">
                <span className="sfs-inline-pill is-success">
                  {saveSuccessNotice.type === 'updated'
                    ? 'PROFILE UPDATED'
                    : 'APPLICATION SUBMITTED'}
                </span>
                {saveSuccessNotice.rollNo && (
                  <span className="sfs-inline-tag is-success">
                    Roll No: {saveSuccessNotice.rollNo}
                  </span>
                )}
                {saveSuccessNotice.course && (
                  <span className="sfs-inline-tag is-success">
                    Course: {saveSuccessNotice.course}
                  </span>
                )}
                {isBtcCourse(saveSuccessNotice.course) && saveSuccessNotice.batch && (
                  <span className="sfs-inline-tag is-success">
                    Batch: {saveSuccessNotice.batch}
                  </span>
                )}
              </div>

              <h3 className="sfs-inline-notice-title">
                {saveSuccessNotice.type === 'updated'
                  ? `Thank you, ${saveSuccessNotice.studentName}! Your profile changes have been saved.`
                  : `Thank you, ${saveSuccessNotice.studentName}! Your ${saveSuccessNotice.course} application has been received.`}
              </h3>

              <p className="sfs-inline-notice-text">
                {saveSuccessNotice.isGuest ? (
                  <>
                    Your application is safely saved and visible in{' '}
                    <strong>My Student Profile</strong> below.{' '}
                    <strong>Next Step:</strong> Create a free Student Account now so you
                    can log back in anytime to check your{' '}
                    <strong>Office Approval status</strong>
                    {isBtcCourse(saveSuccessNotice.course) ? (
                      <>
                        , assigned <strong>Batch</strong>
                      </>
                    ) : null}{' '}
                    and <strong>Fee Payments</strong>.
                  </>
                ) : (
                  <>
                    Your profile details are saved in the table below where you can review
                    or update them anytime. Our admissions office will review your
                    application and update your{' '}
                    {isBtcCourse(saveSuccessNotice.course) ? 'batch & ' : ''}approval
                    status shortly.
                  </>
                )}
              </p>
            </div>

            <div className="sfs-inline-notice-actions">
              {saveSuccessNotice.isGuest && onNavigateToLogin && (
                <button
                  type="button"
                  className="sfs-inline-cta-btn is-success"
                  onClick={onNavigateToLogin}
                >
                  Create Student Account →
                </button>
              )}
              {onDismissSaveNotice && (
                <button
                  type="button"
                  className="sfs-inline-dismiss-btn"
                  onClick={onDismissSaveNotice}
                  aria-label="Dismiss confirmation message"
                  title="Dismiss"
                >
                  ✕
                </button>
              )}
            </div>
          </section>
        )}

        {isGuestUser && guestCourseWelcome && !isTopSectionNotice && (
          <section
            className="sfs-inline-notice is-guest"
            role="status"
            aria-live="polite"
          >
            <div className="sfs-inline-notice-icon is-guest" aria-hidden="true">
              🎓
            </div>
            <div className="sfs-inline-notice-body">
              <div className="sfs-inline-notice-badges">
                <span className="sfs-inline-pill is-guest">GUEST APPLICATION MODE</span>
                <span className="sfs-inline-tag is-guest">
                  Course Selected: {formData.course || guestCourseWelcome.course}
                </span>
              </div>
              <h3 className="sfs-inline-notice-title">
                Welcome! Complete Your {formData.course || guestCourseWelcome.course}{' '}
                Application Form Below
              </h3>
              <p className="sfs-inline-notice-text">
                Applying as a guest—no password required. Fill in your details, upload
                your passport photo &amp; supporting document, and click{' '}
                <strong>Save Student Details</strong>.
              </p>
            </div>
            <div className="sfs-inline-notice-actions">
              {onNavigateToLogin && (
                <button
                  type="button"
                  className="sfs-inline-cta-btn is-guest"
                  onClick={onNavigateToLogin}
                >
                  Create Student Account →
                </button>
              )}
              {onDismissGuestWelcome && (
                <button
                  type="button"
                  className="sfs-inline-dismiss-btn"
                  onClick={onDismissGuestWelcome}
                  aria-label="Dismiss welcome message"
                  title="Dismiss message"
                >
                  ✕
                </button>
              )}
            </div>
          </section>
        )}

        {showEligibilityGate && (
          <EligibilityGate
            formData={formData}
            courseOptions={effectiveCourseOptions}
            isBatchLockedForGuest={isBatchLockedForGuest}
            isExistingRecord={isExistingRecord}
            onFieldChange={onFieldChange}
            onDobChange={handleDobChange}
            onCertificateChange={handleDocumentUploadChange}
            onClearCertificate={handleClearCertificate}
            onProceed={({ ministryYears } = {}) => {
              if (ministryYears != null) {
                setFormData((prev) => ({
                  ...prev,
                  ministry_experience_years: ministryYears,
                }));
              }
              setEligibilityGateDismissed(true);
              setActiveTabKey('personal');
            }}
          />
        )}

        {!showEligibilityGate && (
          <form
            noValidate
            autoComplete="off"
            onSubmit={onFormSubmit}
            className="sfs-form-section"
          >
            <div className="sfs-card-header">
              <div className="sfs-card-title-group">
                <h2 className="sfs-card-title">
                  {isEditing && canSubmitEdit
                    ? `Update Student Profile (Roll No: ${activeRollNo})`
                    : 'New Student Registration'}
                </h2>
                {isEditing && canSubmitEdit && (
                  <span className="sfs-editing-pill">Editing Existing Record</span>
                )}
                {isExistingRecord && currentStatusMeta && (
                  <span
                    className="sfs-editing-pill"
                    title={currentStatusMeta.description || currentStatusMeta.label_en}
                  >
                    Status: {currentStatusMeta.label_en} • {currentStatusMeta.label_te}
                  </span>
                )}
              </div>
              <span className="sfs-mandatory-note">
                Fields marked with <span className="sfs-req">*</span> are mandatory
              </span>
            </div>

            <div
              className="sfs-section-tabs"
              role="tablist"
              aria-label="Student Form Sections"
            >
              {sectionTabs.map((tab) => {
                const tabErrCount = Object.keys(perTabErrorMap[tab.key] || {}).length;
                const isTabActive = resolvedActiveTabKey === tab.key;
                const wasTabValidated =
                  submitAttempted || Boolean(validatedTabs[tab.key]);
                const showTabError = tabErrCount > 0 && wasTabValidated;
                const showTabValid = tabErrCount === 0 && wasTabValidated;

                return (
                  <button
                    key={tab.key}
                    type="button"
                    role="tab"
                    aria-selected={isTabActive}
                    onClick={() => handleSelectTab(tab.key)}
                    className={`sfs-section-tab-btn ${isTabActive ? 'is-active' : ''} ${
                      showTabError ? 'has-error' : ''
                    } ${showTabValid ? 'is-valid' : ''}`}
                  >
                    <span>{tab.label}</span>
                    {showTabError && (
                      <span
                        className="sfs-tab-error-badge"
                        title={`${tabErrCount} required field(s) need attention`}
                      >
                        {tabErrCount}
                      </span>
                    )}
                    {showTabValid && (
                      <span className="sfs-tab-valid-check" aria-hidden="true">
                        ✓
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {resolvedActiveTabKey === 'course' && (
              <section className="sfs-category-card">
                <div className="sfs-category-header">
                  <h3 className="sfs-category-title">
                    1. {showBatchField ? 'Course & Batch Enrollment' : 'Course Enrollment'}
                  </h3>
                  <span className="sfs-category-hint">
                    {!showBatchField
                      ? 'Select course program'
                      : isBatchLockedForGuest
                        ? 'Batch is assigned by the Admissions Office for Guest BTC applications'
                        : 'Select BTC and active batch'}
                  </span>
                </div>

                <div className={showBatchField ? 'sfs-grid-2' : 'sfs-grid-1'}>
                  <div className="sfs-field">
                    <label className="sfs-label">
                      Course <span className="sfs-req">*</span>
                    </label>
                    <select
                      name="course"
                      value={resolvedCourseSelectValue}
                      onChange={onFieldChange}
                      disabled={isReadOnly}
                      className={`sfs-input ${
                        isReadOnly ? 'sfs-input-readonly' : ''
                      } ${errors.course ? 'sfs-input-error' : ''}`}
                    >
                      <option value="">Select Course...</option>
                      {effectiveCourseOptions.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                    {errors.course && (
                      <span className="sfs-error-text">{errors.course}</span>
                    )}
                  </div>

                  {showBatchField && (
                    <div className="sfs-field">
                      <label className="sfs-label">
                        Batch <span className="sfs-req">*</span>
                      </label>
                      <select
                        name="batch"
                        value={
                          isBatchLockedForGuest
                            ? PENDING_BATCH_VALUE
                            : formData.batch || ''
                        }
                        onChange={onFieldChange}
                        disabled={isBatchLockedForGuest || isReadOnly}
                        className={`sfs-input ${
                          isBatchLockedForGuest || isReadOnly
                            ? 'sfs-input-readonly'
                            : ''
                        } ${errors.batch ? 'sfs-input-error' : ''}`}
                      >
                        <option value="">Select Batch...</option>
                        <option value={PENDING_BATCH_VALUE}>{PENDING_BATCH_LABEL}</option>
                        {effectiveBatchItems.map((b) => (
                          <option
                            key={b.value}
                            value={b.value}
                            disabled={b.isBlocked && !isExistingRecord}
                          >
                            {b.isBlocked ? `${b.label} (Closed)` : b.label}
                          </option>
                        ))}
                      </select>
                      {errors.batch && (
                        <span className="sfs-error-text">{errors.batch}</span>
                      )}
                      {!errors.batch && isBatchLockedForGuest && (
                        <span className="sfs-field-hint">
                          🔒 Batch selection is locked in <strong>Guest Mode</strong> and
                          set to <strong>To Be Assigned by Office</strong>. Once you
                          create a Student Account (Pending Approval or Approved), you can
                          select or update your batch.
                        </span>
                      )}
                      {!errors.batch && !isBatchLockedForGuest && showPendingBatchNote && (
                        <span className="sfs-field-hint">
                          ℹ️ Select your active batch if known, or keep{' '}
                          <strong>To Be Assigned by Office</strong> until assigned by
                          Admissions.
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </section>
            )}

            {resolvedActiveTabKey === 'personal' && (
              <section className="sfs-category-card">
                <div className="sfs-category-header">
                  <h3 className="sfs-category-title">2. Personal &amp; Identity Details</h3>
                  {showExtendedCourseFields && (
                    <span className="sfs-extended-badge">
                      Includes {formData.course} Identity &amp; Language Details (Age
                      18–100 yrs)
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
                      onChange={onFieldChange}
                      disabled={isReadOnly}
                      className={`sfs-input ${
                        errors.title_prefix ? 'sfs-input-error' : ''
                      }`}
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
                      onChange={onFieldChange}
                      readOnly={isReadOnly}
                      placeholder="Enter first name..."
                      className={`sfs-input ${
                        errors.first_name ? 'sfs-input-error' : ''
                      }`}
                    />
                    {errors.first_name && (
                      <span className="sfs-error-text">{errors.first_name}</span>
                    )}
                  </div>

                  <div className="sfs-field">
                    <label className="sfs-label">Last Name</label>
                    <input
                      type="text"
                      name="last_name"
                      value={formData.last_name || ''}
                      onChange={onFieldChange}
                      readOnly={isReadOnly}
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
                          Date of Birth <span className="sfs-req">* (Age 18–100)</span>
                        </label>
                        <DobDatePicker
                          name="date_of_birth"
                          value={formData.date_of_birth || ''}
                          min={minEligibleDob}
                          max={maxEligibleDob}
                          onChange={handleDobChange}
                          hasError={Boolean(errors.date_of_birth)}
                        />
                        {errors.date_of_birth && (
                          <span className="sfs-error-text">{errors.date_of_birth}</span>
                        )}
                      </div>

                      <div className="sfs-field">
                        <label className="sfs-label">
                          Age (Auto-calculated from DOB){' '}
                          <span className="sfs-req">*</span>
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
                        {errors.age && (
                          <span className="sfs-error-text">{errors.age}</span>
                        )}
                      </div>

                      <div className="sfs-field">
                        <label className="sfs-label">
                          Gender <span className="sfs-req">*</span>
                        </label>
                        <div
                          className={`sfs-radio-group ${
                            errors.gender ? 'sfs-input-error' : ''
                          }`}
                        >
                          {GENDER_OPTIONS.map((g) => (
                            <label key={g} className="sfs-radio-option">
                              <input
                                type="radio"
                                name="gender"
                                value={g}
                                checked={formData.gender === g}
                                onChange={onFieldChange}
                                disabled={isReadOnly}
                              />
                              <span>{g}</span>
                            </label>
                          ))}
                        </div>
                        {errors.gender && (
                          <span className="sfs-error-text">{errors.gender}</span>
                        )}
                      </div>

                      <div className="sfs-field">
                        <label className="sfs-label">
                          Nationality <span className="sfs-req">*</span>
                        </label>
                        <input
                          type="text"
                          name="nationality"
                          value={formData.nationality ?? 'Indian'}
                          onChange={onFieldChange}
                          readOnly={isReadOnly}
                          placeholder="Enter nationality..."
                          className={`sfs-input ${
                            errors.nationality ? 'sfs-input-error' : ''
                          }`}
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
                          onChange={onFieldChange}
                          readOnly={isReadOnly}
                          placeholder="e.g., Telugu, Kannada, Tamil..."
                          className={`sfs-input ${
                            errors.mother_tongue ? 'sfs-input-error' : ''
                          }`}
                        />
                        {errors.mother_tongue && (
                          <span className="sfs-error-text">{errors.mother_tongue}</span>
                        )}
                      </div>

                      <div className="sfs-field">
                        <label className="sfs-label">
                          Other Languages That You Can Speak
                        </label>
                        <input
                          type="text"
                          name="other_languages"
                          value={formData.other_languages || ''}
                          onChange={onFieldChange}
                          readOnly={isReadOnly}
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
                          onChange={onFieldChange}
                          readOnly={isReadOnly}
                          placeholder="e.g., Pastor, Evangelist, Teacher, Student..."
                          className={`sfs-input ${
                            errors.occupation ? 'sfs-input-error' : ''
                          }`}
                        />
                        {errors.occupation && (
                          <span className="sfs-error-text">{errors.occupation}</span>
                        )}
                      </div>
                    </div>
                  </>
                )}
              </section>
            )}

            {resolvedActiveTabKey === 'family' && showExtendedCourseFields && (
              <section className="sfs-category-card">
                <div className="sfs-category-header">
                  <h3 className="sfs-category-title">3. Family &amp; Marital Details</h3>
                  <span className="sfs-extended-badge">
                    Required for {formData.course}
                  </span>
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
                      onChange={onFieldChange}
                      readOnly={isReadOnly}
                      placeholder="Enter father's full name..."
                      className={`sfs-input ${
                        errors.father_name ? 'sfs-input-error' : ''
                      }`}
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
                      onChange={onFieldChange}
                      readOnly={isReadOnly}
                      placeholder="Enter mother's full name..."
                      className={`sfs-input ${
                        errors.mother_name ? 'sfs-input-error' : ''
                      }`}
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
                      disabled={isReadOnly}
                      className={`sfs-input ${
                        errors.marital_status ? 'sfs-input-error' : ''
                      }`}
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
                    <label className="sfs-label">
                      How Many Children Do You Have?
                    </label>
                    <input
                      type="number"
                      name="children_count"
                      min="0"
                      max="20"
                      value={formData.children_count ?? '0'}
                      onChange={onFieldChange}
                      readOnly={isReadOnly}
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
                        onChange={onFieldChange}
                        readOnly={isReadOnly}
                        placeholder={spouseLabels.namePlaceholder}
                        className={`sfs-input ${
                          errors.spouse_name ? 'sfs-input-error' : ''
                        }`}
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
                        onChange={onFieldChange}
                        readOnly={isReadOnly}
                        placeholder={spouseLabels.occPlaceholder}
                        className="sfs-input"
                      />
                    </div>
                  </div>
                )}
              </section>
            )}

            {resolvedActiveTabKey === 'address' && (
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
                    onPhoneChange={(digits) => {
                      clearFieldError('phone');
                      setFormData((prev) => ({ ...prev, phone: digits }));
                    }}
                    onDialCodeChange={(code) => {
                      clearFieldError('phone');
                      setFormData((prev) => ({
                        ...prev,
                        phone_country_code: code || '+91',
                      }));
                    }}
                    error={errors.phone}
                    required
                  />

                  <div className="sfs-field">
                    <label className="sfs-label">Email</label>
                    <input
                      type="email"
                      name="email"
                      autoComplete="new-password"
                      value={displayedEmailValue}
                      onChange={onFieldChange}
                      readOnly={isReadOnly}
                      placeholder="Enter student email (optional)..."
                      className={`sfs-input ${errors.email ? 'sfs-input-error' : ''}`}
                    />
                    {errors.email && (
                      <span className="sfs-error-text">{errors.email}</span>
                    )}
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
                    {errors.country && (
                      <span className="sfs-error-text">{errors.country}</span>
                    )}
                  </div>

                  <div className="sfs-field">
                    <label className="sfs-label">
                      {selectedCountryName === 'India'
                        ? 'State (India)'
                        : 'State / Region'}{' '}
                      <span className="sfs-req">*</span>
                    </label>
                    <FilterableSelect
                      options={stateSelectOptions}
                      value={formData.state || ''}
                      onChange={(val) => {
                        clearFieldError('state');
                        setFormData((prev) => ({ ...prev, state: val }));
                      }}
                      placeholder="Select State / Union Territory..."
                      searchPlaceholder="Filter state / union territory..."
                      hasError={Boolean(errors.state)}
                    />
                    {errors.state && (
                      <span className="sfs-error-text">{errors.state}</span>
                    )}
                  </div>

                  <div className="sfs-field">
                    <label className="sfs-label">
                      District <span className="sfs-req">*</span>
                    </label>
                    <input
                      type="text"
                      name="district"
                      value={formData.district || ''}
                      onChange={onFieldChange}
                      readOnly={isReadOnly}
                      placeholder="Enter district..."
                      className={`sfs-input ${errors.district ? 'sfs-input-error' : ''}`}
                    />
                    {errors.district && (
                      <span className="sfs-error-text">{errors.district}</span>
                    )}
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
                      onChange={onFieldChange}
                      readOnly={isReadOnly}
                      placeholder="Enter city..."
                      className={`sfs-input ${errors.city ? 'sfs-input-error' : ''}`}
                    />
                    {errors.city && (
                      <span className="sfs-error-text">{errors.city}</span>
                    )}
                  </div>

                  <div className="sfs-field">
                    <label className="sfs-label">
                      Town <span className="sfs-req">*</span>
                    </label>
                    <input
                      type="text"
                      name="town"
                      value={formData.town || ''}
                      onChange={onFieldChange}
                      readOnly={isReadOnly}
                      placeholder="Enter town / mandal..."
                      className={`sfs-input ${errors.town ? 'sfs-input-error' : ''}`}
                    />
                    {errors.town && (
                      <span className="sfs-error-text">{errors.town}</span>
                    )}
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
                      onChange={onFieldChange}
                      readOnly={isReadOnly}
                      placeholder={
                        postalRule.isoCode === 'IN'
                          ? 'Enter 6-digit Pin Code...'
                          : `Enter ${postalRule.label} (e.g., ${postalRule.example})...`
                      }
                      className={`sfs-input ${errors.pin_code ? 'sfs-input-error' : ''}`}
                    />
                    {errors.pin_code && (
                      <span className="sfs-error-text">{errors.pin_code}</span>
                    )}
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
                    onChange={onFieldChange}
                    readOnly={isReadOnly}
                    placeholder="Enter full permanent street/door address..."
                    className={`sfs-input ${
                      errors.permanent_address ? 'sfs-input-error' : ''
                    }`}
                  />
                  {errors.permanent_address && (
                    <span className="sfs-error-text">{errors.permanent_address}</span>
                  )}
                </div>
              </section>
            )}

            {resolvedActiveTabKey === 'education' && (
              <StudentEducationSection
                sectionNumber={educationSectionNum}
                formData={formData}
                setFormData={setFormData}
                errors={errors}
                isExtendedCourse={showExtendedCourseFields}
                onClearError={clearFieldError}
              />
            )}

            {resolvedActiveTabKey === 'ministry' && (
              <>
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
                              disabled={isReadOnly}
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
                      <div
                        className={`sfs-upload-box ${
                          errors.photo ? 'sfs-input-error' : ''
                        }`}
                      >
                        <div className="sfs-upload-controls">
                          <div className="sfs-upload-btn-row">
                            <label className="sfs-upload-btn">
                              Choose Passport Photo
                              <input
                                type="file"
                                accept="image/jpeg,image/png,image/webp"
                                disabled={isReadOnly}
                                onChange={handlePhotoUploadChange}
                                hidden
                              />
                            </label>
                            {hasPhotoSelected && !isReadOnly && (
                              <button
                                type="button"
                                className="sfs-clear-file-btn"
                                onClick={handleClearPhoto}
                              >
                                Remove
                              </button>
                            )}
                          </div>
                          <span className="sfs-file-status">
                            {photoPreviewSrc
                              ? `Passport photo ready${photoSizeLabel ? ` (${photoSizeLabel})` : ''}`
                              : 'No photo chosen'}
                          </span>
                          <span className="sfs-upload-format-hint">
                            Clear face &amp; plain background • JPG/PNG up to{' '}
                            {formatFileSize(MAX_CERTIFICATE_SIZE_BYTES)}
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
                      {errors.photo && (
                        <span className="sfs-error-text">{errors.photo}</span>
                      )}
                    </div>

                    <div className="sfs-field">
                      <label className="sfs-label">
                        Supporting Document{' '}
                        <span className="sfs-req">
                          * (Mandatory — ID proof or Education Document)
                        </span>
                      </label>
                      <div
                        className={`sfs-upload-box ${
                          errors.document ? 'sfs-input-error' : ''
                        }`}
                      >
                        <div className="sfs-upload-controls">
                          <div className="sfs-upload-btn-row">
                            <label className="sfs-upload-btn">
                              Add Supporting Document
                              <input
                                type="file"
                                accept="image/jpeg,image/png,image/webp,application/pdf"
                                disabled={isReadOnly}
                                onChange={handleDocumentUploadChange}
                                hidden
                              />
                            </label>
                            {hasSupportingDocument && !isReadOnly && (
                              <button
                                type="button"
                                className="sfs-clear-file-btn"
                                onClick={handleClearCertificate}
                              >
                                Remove
                              </button>
                            )}
                          </div>
                          <span className="sfs-file-status">
                            {selectedDocName
                              ? `${selectedDocName}${docSizeLabel ? ` (${docSizeLabel})` : ''}`
                              : 'No file chosen (ID proof or Education Document)'}
                          </span>
                          <span className="sfs-upload-format-hint">
                            PDF, JPG, or PNG up to{' '}
                            {formatFileSize(MAX_CERTIFICATE_SIZE_BYTES)}
                          </span>

                          {docPreviewSrc && (
                            <div className="sfs-doc-preview-row">
                              <button
                                type="button"
                                className="sfs-step-btn"
                                onClick={() => setDocPreviewOpen((prev) => !prev)}
                              >
                                {docPreviewOpen ? 'Hide Preview' : 'Preview Document'}
                              </button>
                              <a
                                href={docPreviewSrc}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="sfs-doc-preview-link"
                              >
                                Open in new tab
                              </a>
                            </div>
                          )}

                          {isSuspiciousDocName && (
                            <div className="sfs-doc-warning" role="status">
                              This filename looks like study notes or a report. Please
                              confirm it is an official ID or education certificate.
                            </div>
                          )}

                          {docPreviewOpen && docPreviewSrc && isDocImage && (
                            <img
                              src={docPreviewSrc}
                              alt="Supporting document preview"
                              className="sfs-photo-preview"
                            />
                          )}

                          {docPreviewOpen && docPreviewSrc && isDocPdf && (
                            <iframe
                              src={docPreviewSrc}
                              title="Supporting document PDF preview"
                              className="sfs-doc-preview-frame"
                            />
                          )}
                        </div>
                      </div>
                      {errors.document && (
                        <span className="sfs-error-text">{errors.document}</span>
                      )}
                    </div>
                  </div>
                </section>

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
                          value={
                            formData.office_application_received || getTodayIsoDate()
                          }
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
                          onChange={onFieldChange}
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
                          onChange={onFieldChange}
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
                          onChange={onFieldChange}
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

                    <div className="sfs-grid-2">
                      <div className="sfs-field">
                        <label className="sfs-label">
                          6. Student Lifecycle Status (Admission → Exam → Graduation)
                        </label>
                        <select
                          name="admission_status_id"
                          value={Number(currentStatusMeta?.id || 2)}
                          onChange={handleAdmissionStatusSelectChange}
                          className="sfs-input"
                        >
                          {effectiveStatuses.map((st) => (
                            <option key={st.id} value={st.id}>
                              {st.step_order}. {st.label_en} • {st.label_te}
                              {st.can_take_exam ? ' (Exam Unlocked)' : ''}
                              {st.is_read_only ? ' (Read-Only)' : ''}
                            </option>
                          ))}
                        </select>
                        {currentStatusMeta?.description && (
                          <span className="sfs-field-hint">
                            {currentStatusMeta.description}
                          </span>
                        )}
                      </div>

                      <div className="sfs-field">
                        <label className="sfs-label">7. Remarks</label>
                        <textarea
                          name="office_remarks"
                          rows={2}
                          value={formData.office_remarks || ''}
                          onChange={onFieldChange}
                          placeholder="Enter official remarks..."
                          className="sfs-input sfs-textarea"
                        />
                      </div>
                    </div>
                  </div>
                )}
              </>
            )}

            <div className="sfs-actions-row">
              <div className="sfs-step-nav-group">
                <button
                  type="button"
                  disabled={activeTabIndex <= 0}
                  onClick={() =>
                    activeTabIndex > 0 &&
                    handleSelectTab(sectionTabs[activeTabIndex - 1].key)
                  }
                  className="sfs-step-btn"
                >
                  ← Previous Section
                </button>

                {activeTabIndex < sectionTabs.length - 1 && (
                  <button
                    type="button"
                    onClick={handleNextTab}
                    className="sfs-step-btn"
                  >
                    Next Section →
                  </button>
                )}
              </div>

              <div className="sfs-submit-group">
                <button
                  type="submit"
                  disabled={isSubmitting || (isReadOnly && !canManageDirectory)}
                  className={`sfs-submit-btn ${
                    isEditing && canSubmitEdit ? 'update-mode' : ''
                  }`}
                >
                  {isSubmitting
                    ? 'Saving...'
                    : isEditing && canSubmitEdit
                      ? 'Update Student Details'
                      : 'Save Student Details'}
                </button>

                {isEditing && canSubmitEdit && canManageDirectory && (
                  <button
                    type="button"
                    onClick={handleCancelEdit}
                    className="sfs-cancel-btn"
                  >
                    Cancel Edit
                  </button>
                )}
              </div>
            </div>
          </form>
        )}

        {showProfileGrid && (
          <div className="sfs-unified-grid-divider">
            <StudentDirectoryTable
              rows={verifiedGridRows}
              activeStudentId={formData.id}
              canManageDirectory={canManageDirectory}
              isAdmin={isAdmin}
              formData={formData}
              admissionStatuses={effectiveStatuses}
              handleEdit={handleEditRowAndResetTabs}
              handleDelete={handleDelete}
              handleAdmitStudentToBatch={handleAdmitStudentToBatch}
              onRefreshStudents={onRefreshStudents}
              onGridError={handleGridActionError}
              lookupOwnProfile={lookupOwnProfile}
            />
          </div>
        )}
      </div>
    </div>
  );
}