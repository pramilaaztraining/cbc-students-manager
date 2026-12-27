/**
 * ============================================================================
 * @file src/App.js
 * @description CBC Student Manager & Exam Portal — Main Application Router,
 *              Centralized Section Jump Coordinator & Lifecycle RBAC Guard.
 *
 * Updates in this revision:
 *  - Guarded `loadAdmissionStatuses` catch fallback so failed API responses
 *    cleanly fall back without secondary errors, and stripped any legacy
 *    `DRAFT` status rows.
 *  - Forces anonymous/guest and new student saves (POST & PUT) into
 *    `PENDING_ADMISSION` (no `DRAFT` option), with `is_batch_admitted = false`
 *    and `office_decision = 'Pending'` so un-admitted records do not stay
 *    stuck on `ACTIVE_ENROLLED`.
 *  - Hardened the pre-submit `GET /api/students/check-exists` check inside
 *    `handleSubmit` to tolerate a `404` against older backend deployments so
 *    server-side `409` uniqueness handling remains intact.
 *  - Kept `FeePaymentsScreen` wiring (`userRole`, `currentUser`,
 *    `ownStudentRecord`, and `authorizedApiFetch`) unchanged.
 *  - Enforced client-side file size & MIME limits on Passport Photo (900 KB)
 *    and Supporting Document (2.5 MB, combined 3.3 MB cap).
 *  - Updated `handleChange` and `handleSubmit` response normalization so
 *    changing `course` preserves other profile fields and does not revert
 *    saved course updates.
 *  - Switched `FormData` writes in `handleSubmit` to `fd.set(...)` to prevent
 *    duplicate keys across extended, office-use, and lifecycle payloads.
 *  - Removed the client-side First-Name-only shortcut in `handleSubmit` so
 *    full Option B validation (`studentFormValidation.js` + backend
 *    `validateStudentMandatoryFields`) runs consistently.
 *  - Normalized `pin_code` digits before submitting both JSON and `FormData`
 *    payloads so valid 5- or 6-digit PIN codes (e.g., `500087`) are sent
 *    without stray whitespace.
 *  - Restricted `facultyResources` strictly to `faculty` accounts.
 * ============================================================================
 */

import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import './App.css';

import Navbar from './components/Navbar';
import HomeScreen from './screens/Home/HomeScreen';
import StudentFormScreen from './screens/StudentDetail/StudentFormScreen';
import AcademicEvaluationsScreen from './screens/AcademicEvaluations/AcademicEvaluationsScreen';
import SemesterAssignmentsScreen from './screens/SemesterAssignments/SemesterAssignmentsScreen';
import ExaminationScoreScreen from './screens/ExaminationScoreScreen/ExaminationScoreScreen';
import CoursesScreen from './screens/Courses/CoursesScreen';
import ContactScreen from './screens/Contact/ContactScreen';
import LeadershipScreen from './screens/AboutUs/Leadership/LeadershipScreen';
import CbcBooksScreen from './screens/AboutUs/CbcBooks/CbcBooksScreen';
import DonateScreen from './screens/Donate/DonateScreen';
import StayCalendarScreen from './screens/CampusAccomodationDetails/CampusAccomodationCalendarScreen';
import FeePaymentsScreen from './screens/FeePayments/FeePaymentsScreen';
import FacultyResourcesScreen from './screens/FacultyResources/FacultyResourcesScreen';
import StudentLifeScreen from './screens/StudentLife/StudentLifeScreen';
import AdminBatchesScreen from './screens/AdminBatches/AdminBatchesScreen';

import Header from './components/Header';
import Footer, { scrollToSectionWithRetry } from './components/Footer';
import FloatingSocialBar from './components/FloatingSocialBar';
import FlashAnnouncement from './components/FlashAnnouncement';
import Login from './components/Login';
import BatchesScreen from './screens/Batches/BatchesScreen';
import AdmissionsPopup from './components/AdmissionsPopup';
import CbcChatbot from './components/CbcChatbot';

import {
  DEFAULT_ADMISSION_STATUSES,
  EMPTY_RESET_STATE,
  PENDING_BATCH_VALUE,
  calculateAgeFromDob,
  getAdmissionStatuses,
  getCourseOptions,
  resolveEffectiveOfficeDecision,
  formatStudentRollNo,
  setRuntimeAdmissionStatuses,
} from './screens/StudentDetail/StudentFormConstants';
import { normalizeQualifications } from './screens/StudentDetail/StudentEducationSection';
import {
  sanitizeStudentEmail,
  buildExtendedFieldsPayload,
  buildOfficeUsePayload,
} from './screens/StudentDetail/studentPayloadHelper';
import {
  getStudentSectionErrors,
  validateStudentForm,
  filterActiveSectionErrors,
} from './screens/StudentDetail/studentFormValidation';

import { AuthProvider, useAuth } from './context/AuthContext';
import { CurriculumProvider } from './context/CurriculumContext';
import { BatchesProvider } from './context/BatchesContext';
import { apiFetch } from './utils/api';
import { clearBatchCache } from './utils/courseBatchUtils';
import { isBtcCourse } from './utils/curriculumHelper';

const PUBLIC_SCREENS = [
  'home',
  'courses',
  'gallery',
  'student-life',
  'contact',
  'leadership',
  'donate',
  'login',
];

const FORM_VALIDATION_TABS = [
  { key: 'course' },
  { key: 'personal' },
  { key: 'family' },
  { key: 'address' },
  { key: 'education' },
  { key: 'ministry' },
];

export const UPLOAD_LIMITS = {
  PHOTO_MAX_BYTES: 900 * 1024, // ~0.88 MB (fits under 1 MB with multipart overhead)
  DOC_MAX_BYTES: Math.floor(2.5 * 1024 * 1024), // 2.5 MB supporting doc limit
  TOTAL_MAX_BYTES: Math.floor(3.3 * 1024 * 1024), // ~3.3 MB combined cap (below Vercel 4.5 MB limit)
};

export const ALLOWED_PHOTO_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
]);

export const ALLOWED_DOC_TYPES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
]);

function filterNonDraftStatuses(list = []) {
  return (Array.isArray(list) ? list : []).filter(
    (st) => String(st?.code || '').trim().toUpperCase() !== 'DRAFT'
  );
}

function formatMb(bytes) {
  return `${(bytes / (1024 * 1024)).toFixed(2).replace(/\.?0+$/, '')} MB`;
}

function validateUploadFile(file, { maxBytes, allowedTypes, label }) {
  if (!file) return null;
  if (file instanceof File) {
    if (allowedTypes && file.type && !allowedTypes.has(file.type)) {
      return `${label}: Unsupported file type (${file.type}).`;
    }
    if (file.size > maxBytes) {
      return `${label} exceeds the ${formatMb(maxBytes)} limit (selected: ${formatMb(file.size)}).`;
    }
  }
  return null;
}

function isPayloadTooLargeError(err) {
  const msg = String(err?.message || '').toLowerCase();
  return (
    err?.status === 413 ||
    err?.statusCode === 413 ||
    err?.code === 'FUNCTION_PAYLOAD_TOO_LARGE' ||
    msg.includes('413') ||
    msg.includes('payload_too_large') ||
    msg.includes('request entity too large') ||
    msg.includes('content too large')
  );
}

function resolveCanonicalCourseValue(rawCourse) {
  const trimmed = String(rawCourse || '').trim();
  if (!trimmed) return '';
  const options = getCourseOptions();
  if (!Array.isArray(options) || options.length === 0) return trimmed;

  const exact = options.find((opt) => opt === trimmed);
  if (exact) return exact;

  const lower = trimmed.toLowerCase();
  const ciMatch = options.find((opt) => String(opt).toLowerCase() === lower);
  if (ciMatch) return ciMatch;

  return trimmed;
}

function normalizeCourseForSelect(rawCourse, dbCourseOptions = []) {
  const raw = String(rawCourse || '').trim();
  if (!raw) return '';
  const canonical = resolveCanonicalCourseValue(raw);
  const candidates = [
    ...getCourseOptions(),
    ...(Array.isArray(dbCourseOptions)
      ? dbCourseOptions.map((c) => c?.value || c?.code || c?.course_name || c)
      : []),
  ]
    .map((v) => String(v || '').trim())
    .filter(Boolean);

  const exact = candidates.find((c) => c === canonical || c === raw);
  if (exact) return exact;

  const lower = canonical.toLowerCase();
  const ci = candidates.find((c) => c.toLowerCase() === lower);
  return ci || canonical;
}

function findAdmissionStatusMeta(statuses = [], { id, code } = {}) {
  const list = filterNonDraftStatuses(
    Array.isArray(statuses) && statuses.length > 0
      ? statuses
      : DEFAULT_ADMISSION_STATUSES
  );
  const upperCode = String(code || '').trim().toUpperCase();

  return (
    list.find(
      (st) =>
        (upperCode && String(st.code || '').trim().toUpperCase() === upperCode) ||
        (id != null && Number(st.id) === Number(id))
    ) || null
  );
}

function isAdmittedStatusRecord(record, admissionStatuses = []) {
  if (!record) return false;
  if (typeof record.is_admitted_state === 'boolean') {
    return record.is_admitted_state;
  }

  const statusObj = findAdmissionStatusMeta(admissionStatuses, {
    id: record.admission_status_id,
    code: record.admission_status_code,
  });

  if (!statusObj) return false;
  if (typeof statusObj.is_admitted_state === 'boolean') {
    return statusObj.is_admitted_state;
  }
  if (Boolean(statusObj.can_take_exam)) return true;
  if (Boolean(statusObj.is_terminal)) {
    return !Boolean(statusObj.is_read_only) || Number(statusObj.step_order) >= 5;
  }
  return Number(statusObj.step_order) >= 4 && statusObj.badge_variant !== 'danger';
}

function isReadOnlyStatusRecord(record, admissionStatuses = []) {
  if (!record) return false;
  if (typeof record.is_read_only === 'boolean') {
    return record.is_read_only;
  }

  const statusObj = findAdmissionStatusMeta(admissionStatuses, {
    id: record.admission_status_id,
    code: record.admission_status_code,
  });

  return Boolean(statusObj?.is_read_only);
}

function hasAssignedBatch(batch) {
  const normalized = String(batch || '').trim();
  if (!normalized) return false;
  if (normalized.toUpperCase() === 'ALL') return false;
  if (normalized.toLowerCase() === PENDING_BATCH_VALUE.toLowerCase()) return false;
  return true;
}

function jumpToPageTop() {
  try {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  } catch {
    window.scrollTo(0, 0);
  }
}

function AppContent() {
  const { user: currentUser, token, login: authLogin, logout: authLogout } = useAuth();

  const [admissionStatuses, setAdmissionStatuses] = useState(() => {
    const runtimeRows = filterNonDraftStatuses(getAdmissionStatuses());
    return runtimeRows.length > 0
      ? runtimeRows
      : filterNonDraftStatuses(DEFAULT_ADMISSION_STATUSES);
  });
  const [ownStudentRecord, setOwnStudentRecord] = useState(null);
  const [rows, setRows] = useState([]);
  const [formData, setFormData] = useState(EMPTY_RESET_STATE);
  const [isEditing, setIsEditing] = useState(false);
  const [activeScreen, setActiveScreen] = useState('home');
  const [pendingSectionNav, setPendingSectionNav] = useState(null);
  const [pendingApplicationCourse, setPendingApplicationCourse] = useState('');
  const [guestCourseWelcome, setGuestCourseWelcome] = useState(null);

  const [saveSuccessNotice, setSaveSuccessNotice] = useState(null);
  const [gridErrorNotice, setGridErrorNotice] = useState(null);

  const [calendarFilterDate, setCalendarFilterDate] = useState('');
  const [isAdmissionsMinimized, setIsAdmissionsMinimized] = useState(false);
  const [chatbotCloseSignal, setChatbotCloseSignal] = useState(0);

  const studentFetchIdRef = useRef(0);
  const pendingScreenAfterLoginRef = useRef(null);

  const isManagerScreen = !PUBLIC_SCREENS.includes(activeScreen);

  const minimizeAllPopups = useCallback(() => {
    setIsAdmissionsMinimized(true);
    setChatbotCloseSignal((prev) => prev + 1);
  }, []);

  useEffect(() => {
    let isMounted = true;
    const loadAdmissionStatuses = async () => {
      try {
        const data = await apiFetch('/api/admission-statuses');
        const list = filterNonDraftStatuses(
          Array.isArray(data) ? data : data?.data
        );
        if (isMounted && list.length > 0) {
          setRuntimeAdmissionStatuses(list);
          setAdmissionStatuses(list);
        }
      } catch (err) {
        const message =
          err instanceof Error ? err.message : String(err || 'Unknown error');
        console.warn('Using fallback DEFAULT_ADMISSION_STATUSES:', message);
        if (isMounted) {
          const runtimeList = filterNonDraftStatuses(getAdmissionStatuses());
          if (runtimeList.length > 0) {
            setAdmissionStatuses(runtimeList);
          }
        }
      }
    };

    loadAdmissionStatuses();
    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    if (isManagerScreen || activeScreen === 'login') {
      minimizeAllPopups();
    }
  }, [isManagerScreen, activeScreen, minimizeAllPopups]);

  useEffect(() => {
    if (activeScreen !== 'creation' && saveSuccessNotice?.source === 'form') {
      setSaveSuccessNotice(null);
    }
  }, [activeScreen, saveSuccessNotice?.source]);

  useEffect(() => {
    if (!pendingSectionNav) return;

    const { screen, subPage, hash } = pendingSectionNav;
    if (screen && screen !== activeScreen) return;

    if (subPage) {
      window.__cbcPendingAboutSubPage = subPage;
      window.dispatchEvent(new CustomEvent('cbc-about-subpage', { detail: subPage }));
    }

    if (hash) {
      scrollToSectionWithRetry(hash);
      if (window.history && typeof window.history.replaceState === 'function') {
        window.history.replaceState(null, '', `#${hash}`);
      }
    } else {
      jumpToPageTop();
      if (window.history && typeof window.history.replaceState === 'function') {
        window.history.replaceState(
          null,
          '',
          window.location.pathname + window.location.search
        );
      }
    }

    setPendingSectionNav(null);
  }, [activeScreen, pendingSectionNav]);

  const userRole = (
    currentUser?.role || (currentUser?.is_anonymous ? 'anonymous' : '')
  ).toLowerCase();

  const isStaffRole = userRole === 'admin' || userRole === 'faculty';
  const isFacultyOnly = userRole === 'faculty';
  const canManageAdmissions = userRole === 'admin';

  const admissionStatusCode = String(
    ownStudentRecord?.admission_status_code || 'PENDING_ADMISSION'
  )
    .trim()
    .toUpperCase();

  const canAccessStudentPortal =
    ownStudentRecord?.can_access_portal !== undefined
      ? Boolean(ownStudentRecord.can_access_portal)
      : admissionStatusCode !== 'ON_HOLD';

  const isStudentRecordReadOnly = isReadOnlyStatusRecord(
    ownStudentRecord,
    admissionStatuses
  );

  const isOwnStatusAdmitted = isAdmittedStatusRecord(
    ownStudentRecord,
    admissionStatuses
  );

  const isBatchAdmitted = Boolean(
    ownStudentRecord &&
    canAccessStudentPortal &&
    (ownStudentRecord.is_batch_admitted || isOwnStatusAdmitted) &&
    (!isBtcCourse(ownStudentRecord.course) || hasAssignedBatch(ownStudentRecord.batch))
  );

  const isStudentApproved = Boolean(
    ownStudentRecord &&
    canAccessStudentPortal &&
    (isOwnStatusAdmitted ||
      resolveEffectiveOfficeDecision(ownStudentRecord) === 'Approved' ||
      isBatchAdmitted)
  );

  const canStudentTakeExam = Boolean(ownStudentRecord?.can_take_exam);
  const canAccessDigitalLibrary = Boolean(currentUser && !currentUser.is_anonymous);

  const canAccessScreen = useCallback(
    (screenName) => {
      if (PUBLIC_SCREENS.includes(screenName)) return true;
      if (!currentUser) return false;

      if (screenName === 'cbc-digital-library') return canAccessDigitalLibrary;
      if (screenName === 'adminBatches') return userRole === 'admin';
      // Faculty Resources is strictly restricted to faculty accounts only
      if (screenName === 'facultyResources') return isFacultyOnly;

      if (isStaffRole) {
        return [
          'creation',
          'academics',
          'semesterAssignments',
          'examinationScore',
          'stayCalendar',
          'fees',
        ].includes(screenName);
      }

      if (userRole === 'student') {
        if (!canAccessStudentPortal) return screenName === 'creation';
        if (['creation', 'fees'].includes(screenName)) return true;
        if (
          [
            'academics',
            'semesterAssignments',
            'examinationScore',
            'stayCalendar',
          ].includes(screenName)
        ) {
          return isStudentApproved;
        }
        return false;
      }

      if (userRole === 'anonymous') {
        return ['creation', 'fees'].includes(screenName);
      }

      return false;
    },
    [
      currentUser,
      canAccessDigitalLibrary,
      isFacultyOnly,
      isStaffRole,
      userRole,
      canAccessStudentPortal,
      isStudentApproved,
    ]
  );

  useEffect(() => {
    if (!currentUser || PUBLIC_SCREENS.includes(activeScreen)) return;
    if (!canAccessScreen(activeScreen)) {
      setActiveScreen('creation');
    }
  }, [currentUser, activeScreen, canAccessScreen]);

  const authorizedApiFetch = useCallback(
    (url, options = {}) => {
      const headers = {
        ...(options.headers || {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      };
      return apiFetch(url, { ...options, headers });
    },
    [token]
  );

  const loadExistingProfileForEdit = useCallback((existingStudent) => {
    if (!existingStudent) return;

    let parsedInterest = [];
    if (Array.isArray(existingStudent.interest)) {
      parsedInterest = existingStudent.interest;
    } else if (
      typeof existingStudent.interest === 'string' &&
      existingStudent.interest.trim()
    ) {
      try {
        parsedInterest = JSON.parse(existingStudent.interest);
      } catch {
        parsedInterest = existingStudent.interest
          .split(',')
          .map((i) => i.trim())
          .filter(Boolean);
      }
    }

    let rawQualifications = existingStudent.qualifications;
    if (typeof rawQualifications === 'string' && rawQualifications.trim()) {
      try {
        rawQualifications = JSON.parse(rawQualifications);
      } catch {
        rawQualifications = [];
      }
    }

    const formattedDob = existingStudent.date_of_birth
      ? String(existingStudent.date_of_birth).slice(0, 10)
      : '';
    const formattedOfficeDecisionDate = existingStudent.office_decision_date
      ? String(existingStudent.office_decision_date).slice(0, 10)
      : '';
    const derivedAge = calculateAgeFromDob(formattedDob);
    const resolvedCourse = normalizeCourseForSelect(existingStudent.course);
    const courseIsBtc = isBtcCourse(resolvedCourse);
    const rawBatch = String(existingStudent.batch || '').trim();
    const resolvedBatch = courseIsBtc ? rawBatch || PENDING_BATCH_VALUE : '';

    setIsEditing(true);
    setFormData({
      ...EMPTY_RESET_STATE,
      ...existingStudent,
      id: existingStudent.id,
      roll_no: existingStudent.roll_no || '',
      title_prefix: existingStudent.title_prefix || '',
      first_name: existingStudent.first_name || '',
      last_name: existingStudent.last_name || '',
      email: sanitizeStudentEmail(existingStudent.email),
      course: resolvedCourse,
      batch: resolvedBatch,
      district: existingStudent.district || '',
      phone: existingStudent.phone || '',
      phone_country_code: existingStudent.phone_country_code || '+91',
      date_of_birth: formattedDob,
      age:
        derivedAge !== ''
          ? derivedAge
          : existingStudent.age !== null && existingStudent.age !== undefined
            ? String(existingStudent.age)
            : '',
      mother_tongue: existingStudent.mother_tongue || '',
      other_languages: existingStudent.other_languages || '',
      gender: existingStudent.gender || '',
      permanent_address: existingStudent.permanent_address || '',
      town: existingStudent.town || '',
      city: existingStudent.city || '',
      state: existingStudent.state || '',
      country: existingStudent.country || 'India',
      pin_code: existingStudent.pin_code || '',
      nationality: existingStudent.nationality || 'Indian',
      father_name: existingStudent.father_name || '',
      mother_name: existingStudent.mother_name || '',
      marital_status: existingStudent.marital_status || '',
      spouse_name: existingStudent.spouse_name || '',
      spouse_occupation: existingStudent.spouse_occupation || '',
      children_count:
        existingStudent.children_count !== null &&
          existingStudent.children_count !== undefined
          ? String(existingStudent.children_count)
          : '',
      occupation: existingStudent.occupation || '',
      qualifications: normalizeQualifications(rawQualifications),
      how_did_you_know_cbc: existingStudent.how_did_you_know_cbc || '',
      office_application_received: existingStudent.office_application_received || '',
      office_application_fee_received:
        existingStudent.office_application_fee_received || '',
      office_photograph_received: existingStudent.office_photograph_received || '',
      office_reviewed_by: existingStudent.office_reviewed_by || '',
      office_decision: existingStudent.office_decision || 'Pending',
      office_decision_date: formattedOfficeDecisionDate,
      office_remarks: existingStudent.office_remarks || '',
      interest: parsedInterest,
      is_batch_admitted: courseIsBtc
        ? Boolean(existingStudent.is_batch_admitted)
        : false,
      admitted_at: existingStudent.admitted_at || null,
      photo: null,
      photoUrl: existingStudent.photo_url || '',
      photo_url: existingStudent.photo_url || '',
      aadhar_card: null,
      aadhar_card_url: existingStudent.aadhar_card_url || '',
      education_document: null,
      education_doc_url: existingStudent.education_doc_url || '',
      supporting_doc_type: 'document',
    });
  }, []);

  const fetchStudents = useCallback(
    async ({ hydrateForm = false } = {}) => {
      const fetchId = ++studentFetchIdRef.current;

      if (!currentUser) {
        setRows([]);
        setOwnStudentRecord(null);
        return;
      }

      if (isStaffRole) {
        try {
          const data = await authorizedApiFetch('/api/students');
          if (fetchId !== studentFetchIdRef.current) return;
          const list = Array.isArray(data)
            ? data
            : Array.isArray(data?.students)
              ? data.students
              : [];
          setRows([...list]);
          setGridErrorNotice(null);
        } catch (err) {
          if (fetchId !== studentFetchIdRef.current) return;
          console.error('Error fetching students:', err);
          setGridErrorNotice({
            title: 'Unable to Load Students',
            message:
              err?.message || 'Failed to load student directory from the server.',
          });
        }
        return;
      }

      try {
        const data = await authorizedApiFetch('/api/students/me');
        if (fetchId !== studentFetchIdRef.current) return;

        const ownRecord =
          data?.student ||
          (Array.isArray(data?.students) && data.students.length > 0
            ? data.students[0]
            : null);

        if (ownRecord) {
          setOwnStudentRecord(ownRecord);
          setRows([ownRecord]);
          setGridErrorNotice(null);
          if (hydrateForm) {
            loadExistingProfileForEdit(ownRecord);
          }
        } else {
          setOwnStudentRecord(null);
          setRows([]);
        }
      } catch (err) {
        if (fetchId !== studentFetchIdRef.current) return;
        console.error('Error fetching own student profile:', err);
        setGridErrorNotice({
          title: 'Unable to Load Profile',
          message: err?.message || 'Failed to load your student profile.',
        });
      }
    },
    [currentUser, isStaffRole, authorizedApiFetch, loadExistingProfileForEdit]
  );

  useEffect(() => {
    if (currentUser) {
      fetchStudents({ hydrateForm: !isStaffRole });
    } else {
      studentFetchIdRef.current += 1;
      setRows([]);
      setOwnStudentRecord(null);
    }
  }, [currentUser, isStaffRole, fetchStudents]);

  const lookupOwnProfile = useCallback(
    async (criteria = {}) => {
      if (!currentUser || isStaffRole) return null;
      try {
        const params = new URLSearchParams();
        if (criteria?.phone) params.set('phone', String(criteria.phone).trim());
        if (criteria?.first_name) {
          params.set('first_name', String(criteria.first_name).trim());
        }
        const query = params.toString();
        const endpoint = query ? `/api/students/me?${query}` : '/api/students/me';
        const data = await authorizedApiFetch(endpoint);
        const ownRecord =
          data?.student ||
          (Array.isArray(data?.students) && data.students.length > 0
            ? data.students[0]
            : null);

        if (ownRecord) {
          setOwnStudentRecord(ownRecord);
          setRows([ownRecord]);
          return ownRecord;
        }
        return null;
      } catch (err) {
        console.error('Error looking up own student profile:', err);
        return null;
      }
    },
    [currentUser, isStaffRole, authorizedApiFetch]
  );

  const handleAdmitStudentToBatch = async (studentId, admissionPayload = {}) => {
    if (!canManageAdmissions) {
      setGridErrorNotice({
        title: 'Permission Denied',
        message: 'Only Admin users can admit or reject student applications.',
      });
      return null;
    }

    const existingRow =
      rows.find((r) => String(r.id) === String(studentId)) || {};
    const targetCourse = normalizeCourseForSelect(
      admissionPayload.course ?? existingRow.course ?? ''
    );
    const courseIsBtc = isBtcCourse(targetCourse);
    const isRejectAction =
      admissionPayload.admit === false ||
      String(admissionPayload.office_decision || '')
        .trim()
        .toLowerCase() === 'rejected' ||
      String(admissionPayload.admission_status_code || '')
        .trim()
        .toUpperCase() === 'ON_HOLD';

    const cleanBatch = String(admissionPayload.batch ?? '').trim();
    const resolvedBatch = courseIsBtc
      ? hasAssignedBatch(cleanBatch)
        ? cleanBatch
        : hasAssignedBatch(existingRow.batch)
          ? String(existingRow.batch).trim()
          : PENDING_BATCH_VALUE
      : '';

    const fallbackStatusCode = isRejectAction
      ? 'ON_HOLD'
      : courseIsBtc
        ? 'ACTIVE_ENROLLED'
        : 'ADMITTED_FEE_PENDING';

    try {
      const data = await authorizedApiFetch(`/api/students/${studentId}/admit`, {
        method: 'PUT',
        body: JSON.stringify({
          ...admissionPayload,
          batch: resolvedBatch,
          course: targetCourse || undefined,
          admit: !isRejectAction,
          is_batch_admitted: courseIsBtc ? !isRejectAction : false,
          office_decision: isRejectAction ? 'Rejected' : 'Approved',
          office_reviewed_by:
            currentUser?.full_name ||
            currentUser?.email ||
            existingRow.office_reviewed_by ||
            'Admin',
        }),
      });

      const apiStudent = data?.student || {};
      const desiredStatusCode = String(
        apiStudent.admission_status_code ??
        admissionPayload.admission_status_code ??
        fallbackStatusCode
      )
        .trim()
        .toUpperCase();

      const matchedStatus = findAdmissionStatusMeta(admissionStatuses, {
        code: desiredStatusCode,
      });

      const updatedStudent = {
        ...existingRow,
        ...admissionPayload,
        ...apiStudent,
        course: normalizeCourseForSelect(
          (apiStudent.course ?? targetCourse) || existingRow.course
        ),
        batch: courseIsBtc
          ? (apiStudent.batch ?? resolvedBatch) || PENDING_BATCH_VALUE
          : '',
        is_batch_admitted: courseIsBtc ? !isRejectAction : false,
        office_decision:
          apiStudent.office_decision ||
          (isRejectAction ? 'Rejected' : 'Approved'),
        admission_status_id:
          apiStudent.admission_status_id ??
          matchedStatus?.id ??
          existingRow.admission_status_id ??
          null,
        admission_status_code:
          apiStudent.admission_status_code ??
          matchedStatus?.code ??
          desiredStatusCode,
        admission_status_en:
          apiStudent.admission_status_en ??
          matchedStatus?.label_en ??
          existingRow.admission_status_en,
        admission_status_te:
          apiStudent.admission_status_te ??
          matchedStatus?.label_te ??
          existingRow.admission_status_te,
      };

      clearBatchCache();

      setRows((prev) =>
        prev.map((item) =>
          String(item.id) === String(studentId)
            ? { ...item, ...updatedStudent }
            : item
        )
      );

      if (formData.id != null && String(formData.id) === String(studentId)) {
        loadExistingProfileForEdit(updatedStudent);
      }

      const admittedName = [
        updatedStudent.title_prefix,
        updatedStudent.first_name,
        updatedStudent.last_name,
      ]
        .filter(Boolean)
        .join(' ')
        .trim();

      setGridErrorNotice(null);
      setSaveSuccessNotice({
        source: 'grid',
        type: isRejectAction ? 'rejected' : 'updated',
        studentName: admittedName || `Student #${studentId}`,
        course: updatedStudent.course || targetCourse,
        batch: courseIsBtc ? updatedStudent.batch || resolvedBatch || '' : '',
        rollNo:
          formatStudentRollNo(updatedStudent, { useYearForNonBtc: true }) ||
          String(studentId),
        isGuest: false,
      });

      return updatedStudent;
    } catch (err) {
      console.error('Error updating student admission status:', err);
      setGridErrorNotice({
        title: 'Grid Update Failed',
        message:
          err?.message ||
          'Something went wrong while updating the student record. Please try again.',
      });
      return null;
    }
  };

  const handleLoginSuccess = (user, jwtToken = null) => {
    if (!user) return;
    studentFetchIdRef.current += 1;
    const activeToken = jwtToken ? String(jwtToken).trim() : '';
    const requestedPostLoginScreen = pendingScreenAfterLoginRef.current;
    pendingScreenAfterLoginRef.current = null;

    setRows([]);
    setOwnStudentRecord(null);
    setSaveSuccessNotice(null);
    setGridErrorNotice(null);
    minimizeAllPopups();
    authLogin(user, activeToken);

    const chosenCourse = normalizeCourseForSelect(pendingApplicationCourse || '');
    if (chosenCourse) setPendingApplicationCourse('');

    const role = (
      user?.role || (user?.is_anonymous ? 'anonymous' : 'student')
    ).toLowerCase();

    if (role === 'anonymous') {
      setIsEditing(false);
      setFormData({
        ...EMPTY_RESET_STATE,
        course: chosenCourse,
        batch: isBtcCourse(chosenCourse) ? PENDING_BATCH_VALUE : '',
        is_batch_admitted: false,
      });
      setGuestCourseWelcome({ course: chosenCourse });
    } else if (role === 'student') {
      setIsEditing(false);
      setGuestCourseWelcome(null);
      setFormData({
        ...EMPTY_RESET_STATE,
        course: chosenCourse,
        batch: isBtcCourse(chosenCourse) ? PENDING_BATCH_VALUE : '',
        is_batch_admitted: false,
        email: sanitizeStudentEmail(user?.email),
        first_name: user?.full_name || '',
      });
    } else {
      setGuestCourseWelcome(null);
    }

    const canHonorRequestedScreen =
      requestedPostLoginScreen === 'cbc-digital-library' && role !== 'anonymous';

    setActiveScreen(canHonorRequestedScreen ? requestedPostLoginScreen : 'creation');
    jumpToPageTop();
  };

  const handleOpenCourseApplicationForm = async (selectedCourse) => {
    const normalizedCourse = normalizeCourseForSelect(selectedCourse || '');
    minimizeAllPopups();

    if (currentUser) {
      if (normalizedCourse && !isEditing && !ownStudentRecord) {
        setFormData((prev) => ({
          ...prev,
          course: normalizedCourse,
          batch: isBtcCourse(normalizedCourse) ? PENDING_BATCH_VALUE : '',
          is_batch_admitted: isBtcCourse(normalizedCourse)
            ? prev.is_batch_admitted
            : false,
        }));
        if (currentUser.is_anonymous) {
          setGuestCourseWelcome({ course: normalizedCourse });
        }
      }
      setPendingApplicationCourse('');
      setActiveScreen('creation');
      jumpToPageTop();
      return;
    }

    try {
      const data = await apiFetch('/api/auth/anonymous', {
        method: 'POST',
        body: JSON.stringify({}),
      });

      if (!data?.user) {
        throw new Error(data?.error || 'Unable to start guest registration session.');
      }

      studentFetchIdRef.current += 1;
      const activeToken = data.token ? String(data.token).trim() : '';
      setRows([]);
      setOwnStudentRecord(null);
      setSaveSuccessNotice(null);
      setGridErrorNotice(null);
      authLogin(data.user, activeToken);

      setIsEditing(false);
      setPendingApplicationCourse('');
      setFormData({
        ...EMPTY_RESET_STATE,
        course: normalizedCourse,
        batch: isBtcCourse(normalizedCourse) ? PENDING_BATCH_VALUE : '',
        is_batch_admitted: false,
      });
      setGuestCourseWelcome({ course: normalizedCourse });
      setActiveScreen('creation');
      jumpToPageTop();
    } catch (err) {
      console.error('Error starting guest registration from Courses:', err);
      setPendingApplicationCourse(normalizedCourse);
      setActiveScreen('login');
      jumpToPageTop();
    }
  };

  const handleUnifiedNavigate = useCallback(
    (target) => {
      const config =
        typeof target === 'string'
          ? { screen: target, subPage: '', hash: '' }
          : target || {};

      const requestedScreen = config.screen || 'home';
      const subPage = config.subPage || '';
      const hash = config.hash || '';

      minimizeAllPopups();

      let resolvedScreen = requestedScreen;
      if (!PUBLIC_SCREENS.includes(requestedScreen) && !currentUser) {
        if (requestedScreen === 'cbc-digital-library') {
          pendingScreenAfterLoginRef.current = 'cbc-digital-library';
        } else {
          pendingScreenAfterLoginRef.current = null;
        }
        resolvedScreen = 'login';
      } else {
        pendingScreenAfterLoginRef.current = null;
        if (currentUser && !canAccessScreen(requestedScreen)) {
          resolvedScreen = 'creation';
        }
      }

      const allowSectionJump = resolvedScreen === requestedScreen;
      setPendingSectionNav({
        screen: resolvedScreen,
        subPage: allowSectionJump ? subPage : '',
        hash: allowSectionJump ? hash : '',
      });
      setActiveScreen(resolvedScreen);
    },
    [currentUser, canAccessScreen, minimizeAllPopups]
  );

  const handleScreenChange = useCallback(
    (screenName) => {
      handleUnifiedNavigate({ screen: screenName });
    },
    [handleUnifiedNavigate]
  );

  const handleFooterNavigate = useCallback(
    (item) => {
      if (!item || !item.screen) return;
      handleUnifiedNavigate({
        screen: item.screen,
        subPage: item.subPage || '',
        hash: item.hash || '',
      });
    },
    [handleUnifiedNavigate]
  );

  const handleLogout = () => {
    studentFetchIdRef.current += 1;
    pendingScreenAfterLoginRef.current = null;
    authLogout();
    clearBatchCache();
    setOwnStudentRecord(null);
    setRows([]);
    setIsEditing(false);
    setPendingApplicationCourse('');
    setGuestCourseWelcome(null);
    setSaveSuccessNotice(null);
    setGridErrorNotice(null);
    setFormData(EMPTY_RESET_STATE);
    setActiveScreen('home');
    jumpToPageTop();
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => {
      if (name === 'course') {
        const nextIsBtc = isBtcCourse(value);
        const isExistingEdit = Boolean(prev.id);

        return {
          ...prev,
          course: value,
          batch: nextIsBtc
            ? prev.batch || (isExistingEdit || isStaffRole ? '' : PENDING_BATCH_VALUE)
            : '',
          is_batch_admitted: nextIsBtc ? prev.is_batch_admitted : false,
        };
      }
      if (
        name === 'batch' &&
        isBtcCourse(prev.course) &&
        !isStaffRole &&
        !prev.is_batch_admitted
      ) {
        return {
          ...prev,
          batch: PENDING_BATCH_VALUE,
        };
      }
      return { ...prev, [name]: value };
    });
  };

  const handleFileChange = (e, docType = null) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const isDoc =
      docType === 'document' ||
      docType === 'aadhar' ||
      docType === 'education';

    const errorMessage = isDoc
      ? validateUploadFile(file, {
        maxBytes: UPLOAD_LIMITS.DOC_MAX_BYTES,
        allowedTypes: ALLOWED_DOC_TYPES,
        label: 'Supporting Document',
      })
      : validateUploadFile(file, {
        maxBytes: UPLOAD_LIMITS.PHOTO_MAX_BYTES,
        allowedTypes: ALLOWED_PHOTO_TYPES,
        label: 'Passport Photo',
      });

    if (errorMessage) {
      e.target.value = '';
      setGridErrorNotice({
        title: 'File Size / Type Limit Exceeded',
        message: errorMessage,
      });
      return;
    }

    const existingPhotoBytes =
      formData.photo instanceof File ? formData.photo.size : 0;
    const existingDocFile =
      formData.aadhar_card instanceof File
        ? formData.aadhar_card
        : formData.education_document instanceof File
          ? formData.education_document
          : null;
    const existingDocBytes = existingDocFile ? existingDocFile.size : 0;

    const projectedTotal = isDoc
      ? existingPhotoBytes + file.size
      : file.size + existingDocBytes;

    if (projectedTotal > UPLOAD_LIMITS.TOTAL_MAX_BYTES) {
      e.target.value = '';
      setGridErrorNotice({
        title: 'Combined Upload Limit Exceeded',
        message: `Combined upload size (${formatMb(projectedTotal)}) exceeds the ${formatMb(UPLOAD_LIMITS.TOTAL_MAX_BYTES)} serverless limit. Please choose smaller files.`,
      });
      return;
    }

    setGridErrorNotice(null);

    if (isDoc) {
      setFormData((prev) => ({
        ...prev,
        supporting_doc_type: 'document',
        aadhar_card: file,
        education_document: null,
        education_doc_url: '',
      }));
      return;
    }

    setFormData((prev) => ({
      ...prev,
      photo: file,
      photoLink: file.name,
    }));
  };

  const handleSubmit = async (e, customPayload = null) => {
    if (e && typeof e.preventDefault === 'function') {
      e.preventDefault();
    }

    const targetData = customPayload || formData;
    const isUpdate = Boolean(targetData.id && Number(targetData.id) > 0);
    const targetIsBtc = isBtcCourse(targetData.course);
    const isGuestUser = userRole === 'anonymous' || Boolean(currentUser?.is_anonymous);

    const existingStatusCode = String(
      ownStudentRecord?.admission_status_code ||
      targetData.admission_status_code ||
      ''
    )
      .trim()
      .toUpperCase();

    const enforcedStatusCode = isStaffRole
      ? existingStatusCode && existingStatusCode !== 'DRAFT'
        ? existingStatusCode
        : 'PENDING_ADMISSION'
      : isGuestUser
        ? 'PENDING_ADMISSION'
        : isUpdate && existingStatusCode && existingStatusCode !== 'DRAFT'
          ? existingStatusCode
          : 'PENDING_ADMISSION';

    const enforcedStatusMeta = findAdmissionStatusMeta(admissionStatuses, {
      code: enforcedStatusCode,
    });

    const resolvedBatch =
      isStaffRole && targetIsBtc
        ? String(targetData.batch || '').trim() || PENDING_BATCH_VALUE
        : targetIsBtc
          ? !isGuestUser && isUpdate && hasAssignedBatch(targetData.batch) && isBatchAdmitted
            ? String(targetData.batch).trim()
            : PENDING_BATCH_VALUE
          : '';

    const resolvedIsBatchAdmitted =
      isStaffRole && targetIsBtc ? Boolean(targetData.is_batch_admitted) : false;

    const cleanEmail = sanitizeStudentEmail(targetData.email);
    const cleanPinCode = String(targetData.pin_code || '').replace(/\D/g, '');

    if (!isStaffRole && isStudentRecordReadOnly) {
      setGridErrorNotice({
        title: 'Read-Only Profile',
        message: `Your student profile is in read-only mode (${ownStudentRecord?.admission_status_en || 'Locked'}). Contact CBC administration for changes.`,
      });
      return false;
    }

    if (
      isUpdate &&
      !isStaffRole &&
      ownStudentRecord &&
      Number(targetData.id) !== Number(ownStudentRecord.id)
    ) {
      setGridErrorNotice({
        title: 'Access Denied',
        message: 'You can only edit your own student record.',
      });
      return false;
    }

    // Full Option B validation: matches backend validateStudentMandatoryFields before submitting
    const { errors: validationErrors, firstInvalidTabKey } = validateStudentForm(
      FORM_VALIDATION_TABS,
      targetData
    );
    const activeValidationErrors = filterActiveSectionErrors(
      FORM_VALIDATION_TABS,
      targetData,
      validationErrors
    );
    const validationMessages = Object.values(activeValidationErrors).filter(Boolean);

    if (validationMessages.length > 0) {
      const sectionHint = firstInvalidTabKey
        ? ` (check ${firstInvalidTabKey} section)`
        : '';
      setGridErrorNotice({
        title: 'Missing Mandatory Fields',
        message: `${validationMessages[0]}${sectionHint}`,
      });
      return false;
    }

    try {
      if (!isUpdate) {
        const checkParams = new URLSearchParams({
          title_prefix: targetData.title_prefix || '',
          first_name: targetData.first_name || '',
          last_name: targetData.last_name || '',
          phone: targetData.phone || '',
        });

        let checkData = null;
        try {
          checkData = await authorizedApiFetch(
            `/api/students/check-exists?${checkParams.toString()}`
          );
        } catch (checkErr) {
          if (checkErr?.status !== 404) {
            throw checkErr;
          }
          console.warn(
            'Skipping /api/students/check-exists pre-check due to 404; relying on backend uniqueness validation.'
          );
        }

        if (checkData?.exists) {
          if (isStaffRole && checkData.student) {
            const existingName = [
              checkData.student.title_prefix,
              checkData.student.first_name,
              checkData.student.last_name,
            ]
              .filter(Boolean)
              .join(' ')
              .trim();

            setGridErrorNotice({
              title: 'Duplicate Student Record',
              message: `Student profile already exists for "${existingName}" with phone "${checkData.student.phone}" (ID: ${checkData.student.id}, Batch: ${checkData.student.batch || 'N/A'}).`,
            });
          } else if (checkData.student) {
            setOwnStudentRecord(checkData.student);
            setRows([checkData.student]);
            loadExistingProfileForEdit(checkData.student);
            setGridErrorNotice({
              title: 'Existing Profile Loaded',
              message:
                'Your existing saved profile was found and loaded into the form for editing.',
            });
          } else {
            setGridErrorNotice({
              title: 'Duplicate Student Record',
              message:
                'A student profile with this Full Name and Phone Number already exists. Please contact the CBC office if you need assistance.',
            });
          }
          return false;
        }
      }

      const extendedFields = {
        ...buildExtendedFieldsPayload(targetData),
        pin_code: cleanPinCode,
        father_name: String(targetData.father_name || '').trim(),
        mother_name: String(targetData.mother_name || '').trim(),
        spouse_name: String(targetData.spouse_name || '').trim(),
        spouse_occupation: String(targetData.spouse_occupation || '').trim(),
        batch: resolvedBatch,
        is_batch_admitted: resolvedIsBatchAdmitted,
      };
      const officeUseFields = buildOfficeUsePayload(targetData, userRole);

      const lifecyclePayload = isStaffRole
        ? {
          admission_status_id:
            enforcedStatusMeta?.id ?? targetData.admission_status_id ?? null,
          admission_status_code: enforcedStatusCode,
        }
        : {
          admission_status_id: enforcedStatusMeta?.id ?? 1,
          admission_status_code: enforcedStatusCode,
          office_decision: 'Pending',
          is_batch_admitted: false,
        };

      const hasFileUpload =
        targetData.photo instanceof File ||
        targetData.aadhar_card instanceof File ||
        targetData.education_document instanceof File;

      const endpoint = isUpdate
        ? `/api/students/${targetData.id}`
        : '/api/students';
      const method = isUpdate ? 'PUT' : 'POST';

      let savedRecord;
      if (hasFileUpload) {
        const docFile = targetData.aadhar_card || targetData.education_document;
        const photoErr = validateUploadFile(targetData.photo, {
          maxBytes: UPLOAD_LIMITS.PHOTO_MAX_BYTES,
          allowedTypes: ALLOWED_PHOTO_TYPES,
          label: 'Passport Photo',
        });
        const docErr = validateUploadFile(docFile, {
          maxBytes: UPLOAD_LIMITS.DOC_MAX_BYTES,
          allowedTypes: ALLOWED_DOC_TYPES,
          label: 'Supporting Document',
        });
        const combinedBytes =
          (targetData.photo instanceof File ? targetData.photo.size : 0) +
          (docFile instanceof File ? docFile.size : 0);

        const sizeError =
          photoErr ||
          docErr ||
          (combinedBytes > UPLOAD_LIMITS.TOTAL_MAX_BYTES
            ? `Combined upload size (${formatMb(combinedBytes)}) exceeds the ${formatMb(UPLOAD_LIMITS.TOTAL_MAX_BYTES)} request limit.`
            : null);

        if (sizeError) {
          setGridErrorNotice({
            title: 'Upload Limit Exceeded',
            message: sizeError,
          });
          return false;
        }

        const fd = new FormData();
        fd.set('title_prefix', targetData.title_prefix || '');
        fd.set('first_name', targetData.first_name || '');
        fd.set('last_name', targetData.last_name || '');
        fd.set('district', targetData.district || '');
        fd.set('phone', targetData.phone || '');
        fd.set('phone_country_code', targetData.phone_country_code || '+91');
        if (!isUpdate || cleanEmail) {
          fd.set('email', cleanEmail);
        }
        fd.set('course', targetData.course || '');
        fd.set('interest', JSON.stringify(targetData.interest || []));

        Object.entries(extendedFields).forEach(([key, val]) => {
          fd.set(key, val ?? '');
        });

        Object.entries(officeUseFields).forEach(([key, val]) => {
          fd.set(key, val ?? '');
        });

        Object.entries(lifecyclePayload).forEach(([key, val]) => {
          fd.set(key, val ?? '');
        });

        fd.set('batch', resolvedBatch);
        fd.set('is_batch_admitted', String(resolvedIsBatchAdmitted));

        if (targetData.photo instanceof File) {
          fd.set('photo', targetData.photo);
        } else if (targetData.photo_url || targetData.photoUrl) {
          fd.set('photo_url', targetData.photo_url || targetData.photoUrl);
        }

        if (targetData.aadhar_card instanceof File) {
          fd.set('aadhar_card', targetData.aadhar_card);
        } else if (targetData.aadhar_card_url) {
          fd.set('aadhar_card_url', targetData.aadhar_card_url);
        }

        if (targetData.education_document instanceof File) {
          fd.set('education_document', targetData.education_document);
        } else if (targetData.education_doc_url) {
          fd.set('education_doc_url', targetData.education_doc_url);
        }

        savedRecord = await authorizedApiFetch(endpoint, { method, body: fd });
      } else {
        const cleanStudentPayload = {
          title_prefix: targetData.title_prefix || null,
          first_name: targetData.first_name || '',
          last_name: targetData.last_name || '',
          district: targetData.district || '',
          phone: targetData.phone || '',
          phone_country_code: targetData.phone_country_code || '+91',
          ...(cleanEmail ? { email: cleanEmail } : !isUpdate ? { email: null } : {}),
          course: targetData.course || '',
          ...extendedFields,
          ...officeUseFields,
          ...lifecyclePayload,
          batch: resolvedBatch,
          is_batch_admitted: resolvedIsBatchAdmitted,
          interest: targetData.interest || [],
          evaluations: Array.isArray(targetData.evaluations)
            ? targetData.evaluations
            : undefined,
          photo_url: targetData.photo_url || targetData.photoUrl || null,
          aadhar_card_url: targetData.aadhar_card_url || null,
          education_doc_url: targetData.education_doc_url || null,
        };

        savedRecord = await authorizedApiFetch(endpoint, {
          method,
          body: JSON.stringify(cleanStudentPayload),
        });
      }

      const apiStudent =
        savedRecord?.student && typeof savedRecord.student === 'object'
          ? savedRecord.student
          : savedRecord;

      const resolvedSavedCourse = normalizeCourseForSelect(
        apiStudent?.course || targetData.course || ''
      );
      const savedIsBtc = isBtcCourse(resolvedSavedCourse);

      const finalStatusCode = isStaffRole
        ? String(apiStudent?.admission_status_code || enforcedStatusCode)
          .trim()
          .toUpperCase()
        : enforcedStatusCode;

      const finalStatusMeta = findAdmissionStatusMeta(admissionStatuses, {
        id: isStaffRole ? apiStudent?.admission_status_id : enforcedStatusMeta?.id,
        code: finalStatusCode,
      });

      const normalizedSavedRecord = {
        ...targetData,
        ...apiStudent,
        course: resolvedSavedCourse,
        batch: savedIsBtc ? (apiStudent?.batch ?? resolvedBatch) : '',
        is_batch_admitted:
          isStaffRole && savedIsBtc
            ? Boolean(apiStudent?.is_batch_admitted ?? resolvedIsBatchAdmitted)
            : false,
        office_decision: isStaffRole
          ? apiStudent?.office_decision || targetData.office_decision || 'Pending'
          : 'Pending',
        admission_status_id:
          finalStatusMeta?.id ?? apiStudent?.admission_status_id ?? 1,
        admission_status_code: finalStatusCode,
        admission_status_en:
          finalStatusMeta?.label_en ??
          apiStudent?.admission_status_en ??
          'Pending Admission',
        admission_status_te:
          finalStatusMeta?.label_te ??
          apiStudent?.admission_status_te ??
          'అడ్మిషన్ పెండింగ్',
      };

      const studentFullName = [
        normalizedSavedRecord.title_prefix,
        normalizedSavedRecord.first_name,
        normalizedSavedRecord.last_name,
      ]
        .filter(Boolean)
        .join(' ')
        .trim();

      if (!isStaffRole) {
        setOwnStudentRecord(normalizedSavedRecord);
        setRows([normalizedSavedRecord]);
        loadExistingProfileForEdit(normalizedSavedRecord);
        setGuestCourseWelcome(null);
      } else {
        await fetchStudents({ hydrateForm: false });
        setIsEditing(false);
        setFormData(EMPTY_RESET_STATE);
      }

      setGridErrorNotice(null);
      setSaveSuccessNotice({
        source: 'form',
        type: isUpdate ? 'updated' : 'created',
        studentName: studentFullName || 'Applicant',
        course: resolvedSavedCourse,
        batch: savedIsBtc ? normalizedSavedRecord.batch : '',
        rollNo:
          formatStudentRollNo(normalizedSavedRecord, { useYearForNonBtc: true }) ||
          (normalizedSavedRecord.id
            ? `APP-${String(normalizedSavedRecord.id).padStart(4, '0')}`
            : ''),
        isGuest: isGuestUser,
      });
      jumpToPageTop();
      return true;
    } catch (err) {
      if (err?.status === 409 && err?.data?.existingStudent && !isStaffRole) {
        setOwnStudentRecord(err.data.existingStudent);
        setRows([err.data.existingStudent]);
        loadExistingProfileForEdit(err.data.existingStudent);
        setGridErrorNotice({
          title: 'Existing Profile Found',
          message: `${err.data.error || err.message} Your existing saved profile is displayed in the grid below and loaded into the form for editing.`,
        });
        return false;
      }
      if (isPayloadTooLargeError(err)) {
        setGridErrorNotice({
          title: 'Upload Too Large (413)',
          message: `Combined upload size exceeds the serverless limit (${formatMb(UPLOAD_LIMITS.TOTAL_MAX_BYTES)}). Please compress or choose smaller files and try again.`,
        });
        return false;
      }
      console.error('Error saving student:', err);
      setGridErrorNotice({
        title: 'Save Failed',
        message: err.message || 'Error saving student.',
      });
      return false;
    }
  };

  const handleEdit = (row, targetScreen = 'creation') => {
    if (!row || typeof row !== 'object') return;

    if (!currentUser) {
      setActiveScreen('login');
      jumpToPageTop();
      return;
    }

    if (!['admin', 'faculty', 'student', 'anonymous'].includes(userRole)) {
      setGridErrorNotice({
        title: 'Permission Denied',
        message: 'You do not have permission to edit student records.',
      });
      return;
    }

    if (
      !isStaffRole &&
      ownStudentRecord &&
      Number(row?.id) !== Number(ownStudentRecord.id)
    ) {
      setGridErrorNotice({
        title: 'Access Denied',
        message: 'You can only view and edit your own record.',
      });
      return;
    }

    loadExistingProfileForEdit(row);
    setActiveScreen(targetScreen);
    jumpToPageTop();
  };

  const handleDelete = async (id) => {
    if (userRole !== 'admin') {
      setGridErrorNotice({
        title: 'Permission Denied',
        message: 'Only Admin users can delete student records.',
      });
      return false;
    }

    const targetStudent = rows.find((r) => String(r.id) === String(id));
    const targetName = targetStudent
      ? [
        targetStudent.title_prefix,
        targetStudent.first_name,
        targetStudent.last_name,
      ]
        .filter(Boolean)
        .join(' ')
        .trim()
      : `Student #${id}`;

    try {
      await authorizedApiFetch(`/api/students/${id}`, { method: 'DELETE' });
      setRows((prev) => prev.filter((r) => String(r.id) !== String(id)));
      if (formData.id != null && String(formData.id) === String(id)) {
        setIsEditing(false);
        setFormData(EMPTY_RESET_STATE);
      }
      setGridErrorNotice(null);
      setSaveSuccessNotice({
        source: 'grid',
        type: 'deleted',
        studentName: targetName,
        course: targetStudent?.course || '',
        batch: isBtcCourse(targetStudent?.course) ? targetStudent?.batch || '' : '',
        rollNo: targetStudent
          ? formatStudentRollNo(targetStudent, { useYearForNonBtc: true })
          : `ID-${id}`,
        isGuest: false,
      });
      return true;
    } catch (err) {
      console.error('Error deleting student:', err);
      setGridErrorNotice({
        title: 'Delete Failed',
        message:
          err?.message || 'Unable to delete this student record. Please try again.',
      });
      return false;
    }
  };

  const scopedStudentRows = useMemo(() => {
    if (isStaffRole) return rows;
    if (!currentUser) return [];

    const authUserId = Number(currentUser.userId || currentUser.id) || 0;
    const authEmail = String(currentUser.email || '').trim().toLowerCase();

    if (!authUserId && !authEmail && !ownStudentRecord) {
      return rows;
    }

    const filtered = rows.filter((student) => {
      if (!student) return false;
      if (ownStudentRecord && Number(student.id) === Number(ownStudentRecord.id)) {
        return true;
      }
      if (authUserId > 0 && Number(student.created_by_user_id) === authUserId) {
        return true;
      }
      if (
        authEmail &&
        student.email &&
        String(student.email).trim().toLowerCase() === authEmail
      ) {
        return true;
      }
      return false;
    });

    if (filtered.length > 0) return filtered;
    return ownStudentRecord ? [ownStudentRecord] : [];
  }, [isStaffRole, currentUser, rows, ownStudentRecord]);

  const handleManagerWorkspaceInteraction = () => {
    if (!isAdmissionsMinimized) {
      setIsAdmissionsMinimized(true);
    }
  };

  const renderAccessDenied = (requiredRolesLabel) => (
    <div className="cbc-access-denied-card">
      <h2 className="cbc-access-denied-title">Access Restricted</h2>
      <p>
        Your current role is <strong>{userRole.toUpperCase()}</strong>
        {userRole === 'student' && ownStudentRecord?.admission_status_en
          ? ` (${ownStudentRecord.admission_status_en})`
          : ''}
        . This screen is restricted to <strong>{requiredRolesLabel}</strong>.
      </p>
      {userRole === 'student' && (
        <button
          type="button"
          className="cbc-access-denied-btn"
          onClick={() => handleScreenChange('creation')}
        >
          Go to Student Details Creation
        </button>
      )}
      {userRole === 'anonymous' && (
        <button
          type="button"
          className="cbc-access-denied-btn is-guest"
          onClick={() => handleScreenChange('login')}
        >
          Upgrade Guest Account to Registered User
        </button>
      )}
    </div>
  );

  void getStudentSectionErrors;

  return (
    <CurriculumProvider authorizedApiFetch={authorizedApiFetch}>
      <BatchesProvider apiFetch={authorizedApiFetch}>
        <div className="app-layout">
          <FloatingSocialBar />

          <div className="sticky-top-all-container">
            <Navbar
              activeScreen={activeScreen}
              setCurrentScreen={handleScreenChange}
              onNavigate={handleUnifiedNavigate}
              currentUser={currentUser}
              canAccessDigitalLibrary={canAccessDigitalLibrary}
              onRequestLibraryAfterLogin={(screen) => {
                pendingScreenAfterLoginRef.current = screen || null;
              }}
              isAdmissionsMinimized={isAdmissionsMinimized}
              onMinimizeAdmissions={() => setIsAdmissionsMinimized(true)}
              onExpandAdmissions={() => setIsAdmissionsMinimized(false)}
              onMinimizePopups={minimizeAllPopups}
            />
            <FlashAnnouncement />

            {currentUser && (
              <div
                className={`cbc-session-bar ${currentUser.is_anonymous ? 'is-anonymous' : ''}`}
              >
                <span>
                  Logged in as:{' '}
                  <b>
                    {currentUser.full_name ||
                      currentUser.email ||
                      currentUser.anonymous_id ||
                      'Guest'}
                  </b>{' '}
                  (Role: <b>{userRole.toUpperCase()}</b>
                  {userRole === 'student' && ownStudentRecord?.admission_status_en
                    ? ` • Status: ${ownStudentRecord.admission_status_en}`
                    : ''}
                  )
                </span>

                <div className="cbc-session-actions">
                  {currentUser.is_anonymous && (
                    <button
                      type="button"
                      className="cbc-session-upgrade-btn"
                      onClick={() => handleScreenChange('login')}
                    >
                      Upgrade to Registered Account
                    </button>
                  )}

                  <button
                    type="button"
                    className="cbc-session-logout-btn"
                    onClick={handleLogout}
                  >
                    Logout
                  </button>
                </div>
              </div>
            )}

            {isManagerScreen && currentUser && (
              <Header
                activeScreen={activeScreen}
                setActiveScreen={handleScreenChange}
                currentUser={currentUser}
                isBatchAdmitted={isBatchAdmitted}
                isApproved={isStudentApproved}
                studentRecord={ownStudentRecord}
                onMinimizeAdmissions={() => setIsAdmissionsMinimized(true)}
                onMinimizePopups={minimizeAllPopups}
              />
            )}
          </div>

          <main
            className="container"
            onMouseDownCapture={
              isManagerScreen || activeScreen === 'login'
                ? handleManagerWorkspaceInteraction
                : undefined
            }
          >
            {activeScreen === 'home' ? (
              <HomeScreen setActiveScreen={handleScreenChange} />
            ) : activeScreen === 'courses' ? (
              <CoursesScreen
                onOpenApplicationForm={handleOpenCourseApplicationForm}
              />
            ) : activeScreen === 'gallery' ? (
              <BatchesScreen setCurrentScreen={handleScreenChange} />
            ) : activeScreen === 'student-life' ? (
              <StudentLifeScreen onNavigate={handleScreenChange} />
            ) : activeScreen === 'contact' ? (
              <ContactScreen />
            ) : activeScreen === 'leadership' ? (
              <LeadershipScreen />
            ) : activeScreen === 'cbc-digital-library' ? (
              canAccessDigitalLibrary ? (
                <CbcBooksScreen canAccessLibrary={canAccessDigitalLibrary} />
              ) : currentUser ? (
                renderAccessDenied('Registered Students, Faculty, or Admin')
              ) : (
                <Login
                  currentUser={currentUser}
                  onLoginSuccess={handleLoginSuccess}
                  pendingCourse={pendingApplicationCourse}
                />
              )
            ) : activeScreen === 'donate' ? (
              <DonateScreen />
            ) : activeScreen === 'login' ? (
              <Login
                currentUser={currentUser}
                onLoginSuccess={handleLoginSuccess}
                pendingCourse={pendingApplicationCourse}
              />
            ) : currentUser ? (
              <>
                {activeScreen === 'creation' &&
                  (canAccessScreen('creation') ? (
                    <StudentFormScreen
                      formData={formData}
                      setFormData={setFormData}
                      isEditing={isEditing}
                      handleSubmit={handleSubmit}
                      handleFileChange={handleFileChange}
                      handleChange={handleChange}
                      rows={scopedStudentRows}
                      admissionStatuses={admissionStatuses}
                      canManageAdmissions={canManageAdmissions}
                      handleEdit={(row) => handleEdit(row, 'creation')}
                      handleDelete={handleDelete}
                      handleAdmitStudentToBatch={handleAdmitStudentToBatch}
                      onRefreshStudents={() => fetchStudents({ hydrateForm: false })}
                      setIsEditing={setIsEditing}
                      currentUser={currentUser}
                      lookupOwnProfile={lookupOwnProfile}
                      isReadOnly={!isStaffRole && isStudentRecordReadOnly}
                      saveSuccessNotice={saveSuccessNotice}
                      onDismissSaveNotice={() => setSaveSuccessNotice(null)}
                      gridErrorNotice={gridErrorNotice}
                      onDismissGridError={() => setGridErrorNotice(null)}
                      onTriggerGridError={(errObj) => setGridErrorNotice(errObj)}
                      guestCourseWelcome={guestCourseWelcome}
                      onDismissGuestWelcome={() => setGuestCourseWelcome(null)}
                      onNavigateToLogin={() => handleScreenChange('login')}
                    />
                  ) : (
                    renderAccessDenied(
                      'Admin, Faculty, Registered Students, or Guests'
                    )
                  ))}

                {activeScreen === 'academics' &&
                  (canAccessScreen('academics') ? (
                    <AcademicEvaluationsScreen
                      formData={formData}
                      setFormData={setFormData}
                      handleSubmit={handleSubmit}
                      rows={scopedStudentRows}
                      handleEdit={(row) => handleEdit(row, 'academics')}
                      currentUser={currentUser}
                      authorizedApiFetch={authorizedApiFetch}
                    />
                  ) : (
                    renderAccessDenied('Admin, Faculty, or Admitted Students')
                  ))}

                {activeScreen === 'semesterAssignments' &&
                  (canAccessScreen('semesterAssignments') ? (
                    <SemesterAssignmentsScreen
                      rows={scopedStudentRows}
                      ownStudentRecord={ownStudentRecord}
                      currentUser={currentUser}
                      authorizedApiFetch={authorizedApiFetch}
                    />
                  ) : (
                    renderAccessDenied('Admin, Faculty, or Admitted Students')
                  ))}

                {activeScreen === 'examinationScore' &&
                  (canAccessScreen('examinationScore') ? (
                    <ExaminationScoreScreen
                      rows={scopedStudentRows}
                      ownStudentRecord={ownStudentRecord}
                      currentUser={currentUser}
                      authorizedApiFetch={authorizedApiFetch}
                      canTakeExam={isStaffRole || canStudentTakeExam}
                    />
                  ) : (
                    renderAccessDenied('Admin, Faculty, or Exam Eligible Students')
                  ))}

                {activeScreen === 'stayCalendar' &&
                  (canAccessScreen('stayCalendar') ? (
                    <StayCalendarScreen
                      rows={scopedStudentRows}
                      refreshStudents={() => fetchStudents({ hydrateForm: false })}
                      handleEdit={handleEdit}
                      calendarFilterDate={calendarFilterDate}
                      setCalendarFilterDate={setCalendarFilterDate}
                      currentUser={currentUser}
                      authorizedApiFetch={authorizedApiFetch}
                      isBatchAdmitted={isBatchAdmitted}
                    />
                  ) : (
                    renderAccessDenied('Admin, Faculty, or Admitted Students')
                  ))}

                {activeScreen === 'fees' &&
                  (canAccessScreen('fees') ? (
                    <FeePaymentsScreen
                      userRole={userRole}
                      currentUser={currentUser}
                      ownStudentRecord={ownStudentRecord}
                      authorizedApiFetch={authorizedApiFetch}
                    />
                  ) : (
                    renderAccessDenied(
                      'Admin, Faculty, Registered Students, or Guests'
                    )
                  ))}

                {activeScreen === 'facultyResources' &&
                  (canAccessScreen('facultyResources') ? (
                    <FacultyResourcesScreen
                      rows={scopedStudentRows}
                      currentUser={currentUser}
                      authorizedApiFetch={authorizedApiFetch}
                    />
                  ) : (
                    renderAccessDenied('Faculty')
                  ))}

                {activeScreen === 'adminBatches' &&
                  (canAccessScreen('adminBatches') ? (
                    <AdminBatchesScreen
                      currentUser={currentUser}
                      authorizedApiFetch={authorizedApiFetch}
                    />
                  ) : (
                    renderAccessDenied('Admin')
                  ))}
              </>
            ) : (
              <Login
                onLoginSuccess={handleLoginSuccess}
                pendingCourse={pendingApplicationCourse}
              />
            )}
          </main>

          <AdmissionsPopup
            onExploreCourses={() => {
              minimizeAllPopups();
              handleScreenChange('courses');
            }}
            isMinimized={isAdmissionsMinimized}
            onMinimize={() => setIsAdmissionsMinimized(true)}
            onExpand={() => setIsAdmissionsMinimized(false)}
          />

          <CbcChatbot
            currentUser={currentUser}
            authorizedApiFetch={authorizedApiFetch}
            closeSignal={chatbotCloseSignal}
          />

          <Footer
            setActiveScreen={handleScreenChange}
            onNavigate={handleFooterNavigate}
            onMinimizePopups={minimizeAllPopups}
            currentUser={currentUser}
            canAccessDigitalLibrary={canAccessDigitalLibrary}
            onRequestLibraryAfterLogin={(screen) => {
              pendingScreenAfterLoginRef.current = screen || null;
            }}
          />
        </div>
      </BatchesProvider>
    </CurriculumProvider>
  );
}

export default function AppWithAuth() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
}