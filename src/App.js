/**
 * ============================================================================
 * @file src/App.js
 * @description CBC Student Manager & Exam Portal — Main Application Router,
 *              Centralized Section Jump Coordinator & Lifecycle RBAC Guard.
 *
 *              Responsibilities:
 *              - Fetches `public.admission_statuses` from `/api/admission-statuses`
 *                on mount (with `DEFAULT_ADMISSION_STATUSES` as a safe fallback)
 *                and passes `admissionStatuses` to `StudentFormScreen`.
 *              - Enforces BTC vs. non-BTC course rules consistently across
 *                hydration, form edits, submissions, admissions, and notices:
 *                * BTC courses support batch assignment, pending-batch
 *                  defaults for non-staff applicants, and batch admission flags.
 *                * Non-BTC courses clear/omit `batch` (`''`) and force
 *                  `is_batch_admitted: false` so batch metadata never leaks.
 *              - Wraps the portal in `BatchesProvider` so changes made in the
 *                admin-only `adminBatches` screen (`AdminBatchesScreen`)
 *                propagate immediately across all other screens and dropdowns.
 *              - Uses `'gallery'` for the public Photo Gallery (Batches & Events)
 *                route to avoid confusion with the admin-only `adminBatches`
 *                management screen.
 *              - Preserves post-login destination requests (such as
 *                `cbc-digital-library`) via `pendingScreenAfterLoginRef` so
 *                signing in lands on the requested screen instead of forcing
 *                `creation`.
 *              - Coordinates minimizing both `AdmissionsPopup` and `CbcChatbot`
 *                whenever any top-bar menu item, sub-tab, or footer link is
 *                clicked or when entering manager/login screens.
 *              - Enforces role-based screen access across admin, faculty,
 *                registered student, and guest/anonymous sessions while
 *                guarding async fetches against stale session responses.
 *              - Delegates destructive student record deletion confirmation to
 *                `StudentDirectoryTable`'s `.sdt-confirm-*` modal so no
 *                blocking `window.confirm` dialog is triggered.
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
  resolveEffectiveOfficeDecision,
  formatStudentRollNo,
} from './screens/StudentDetail/StudentFormConstants';
import { normalizeQualifications } from './screens/StudentDetail/StudentEducationSection';
import {
  sanitizeStudentEmail,
  buildExtendedFieldsPayload,
  buildOfficeUsePayload,
} from './screens/StudentDetail/studentPayloadHelper';

import { AuthProvider, useAuth } from './context/AuthContext';
import { CurriculumProvider } from './context/CurriculumContext';
import { BatchesProvider } from './context/BatchesContext';
import { apiFetch } from './utils/api';
import { clearBatchCache } from './utils/courseBatchUtils';
import { isBtcCourse } from './utils/curriculumHelper';

// Protected screens like `cbc-digital-library` are excluded so guests cannot open them directly.
// Uses `'gallery'` for the public Photo Gallery (Batches & Events) instead of `'batches'`
// to avoid confusion with the admin-only `'adminBatches'` management screen.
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

const ADMITTED_LIFECYCLE_CODES = new Set([
  'ADMITTED_FEE_PENDING',
  'ACTIVE_ENROLLED',
  'EXAM_ELIGIBLE',
  'EXAM_COMPLETED',
  'GRADUATION_CLEARED',
  'PASSED_OUT',
]);

/**
 * Checks whether a batch string is a real assigned batch (not empty, `'ALL'`,
 * or the `'To Be Assigned'` placeholder).
 */
function hasAssignedBatch(batch) {
  const normalized = String(batch || '').trim();
  if (!normalized) return false;
  if (normalized.toUpperCase() === 'ALL') return false;
  if (normalized.toLowerCase() === PENDING_BATCH_VALUE.toLowerCase()) return false;
  return true;
}

/**
 * Scrolls the browser window immediately to the top-left of the viewport,
 * falling back to standard `scrollTo(0, 0)` on older WebViews that reject
 * `behavior: 'instant'`.
 */
function jumpToPageTop() {
  try {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  } catch {
    window.scrollTo(0, 0);
  }
}

/**
 * Main authenticated/public workspace shell coordinating navigation, RBAC
 * screen guards, student/guest session state, and shared provider contexts.
 */
function AppContent() {
  const { user: currentUser, token, login: authLogin, logout: authLogout } = useAuth();

  const [admissionStatuses, setAdmissionStatuses] = useState(
    DEFAULT_ADMISSION_STATUSES
  );
  const [ownStudentRecord, setOwnStudentRecord] = useState(null);
  const [rows, setRows] = useState([]);
  const [formData, setFormData] = useState(EMPTY_RESET_STATE);
  const [isEditing, setIsEditing] = useState(false);
  const [activeScreen, setActiveScreen] = useState('home');
  const [pendingSectionNav, setPendingSectionNav] = useState(null);
  const [pendingApplicationCourse, setPendingApplicationCourse] = useState('');
  const [guestCourseWelcome, setGuestCourseWelcome] = useState(null);

  // `source: 'form'` renders inline at top; `source: 'grid'` renders centered toast
  const [saveSuccessNotice, setSaveSuccessNotice] = useState(null);
  // Error banner/toast state for grid mutations and permission checks
  const [gridErrorNotice, setGridErrorNotice] = useState(null);

  const [calendarFilterDate, setCalendarFilterDate] = useState('');
  const [isAdmissionsMinimized, setIsAdmissionsMinimized] = useState(false);
  // Monotonic trigger used to collapse CbcChatbot on menu/tab navigation
  const [chatbotCloseSignal, setChatbotCloseSignal] = useState(0);

  // Monotonic counter used to discard out-of-order async student fetches
  const studentFetchIdRef = useRef(0);
  // Stores a screen requested while signed out (e.g. `cbc-digital-library`)
  const pendingScreenAfterLoginRef = useRef(null);

  const isManagerScreen = !PUBLIC_SCREENS.includes(activeScreen);

  /**
   * Minimizes both the floating Admissions popup and the CBC Chatbot launcher.
   */
  const minimizeAllPopups = useCallback(() => {
    setIsAdmissionsMinimized(true);
    setChatbotCloseSignal((prev) => prev + 1);
  }, []);

  // Load `public.admission_statuses` from the database once on mount
  useEffect(() => {
    let isMounted = true;
    const loadAdmissionStatuses = async () => {
      try {
        const data = await apiFetch('/api/admission-statuses');
        const list = Array.isArray(data) ? data : data?.data;
        if (isMounted && Array.isArray(list) && list.length > 0) {
          setAdmissionStatuses(list);
        }
      } catch (err) {
        console.warn('Using fallback DEFAULT_ADMISSION_STATUSES:', err.message);
      }
    };

    loadAdmissionStatuses();
    return () => {
      isMounted = false;
    };
  }, []);

  // Minimize floating popups while inside manager or login screens
  useEffect(() => {
    if (isManagerScreen || activeScreen === 'login') {
      minimizeAllPopups();
    }
  }, [isManagerScreen, activeScreen, minimizeAllPopups]);

  // Clear inline registration confirmation banners when navigating to another screen
  useEffect(() => {
    if (activeScreen !== 'creation' && saveSuccessNotice?.source === 'form') {
      setSaveSuccessNotice(null);
    }
  }, [activeScreen, saveSuccessNotice]);

  // Run deferred sub-page or anchor section scrolling once the target screen mounts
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

  const admissionStatusCode = String(
    ownStudentRecord?.admission_status_code || 'PENDING_ADMISSION'
  )
    .trim()
    .toUpperCase();

  const canAccessStudentPortal =
    ownStudentRecord?.can_access_portal !== undefined
      ? Boolean(ownStudentRecord.can_access_portal)
      : admissionStatusCode !== 'ON_HOLD';

  const isStudentRecordReadOnly = Boolean(
    ownStudentRecord?.is_read_only ||
    ['PASSED_OUT', 'ON_HOLD'].includes(admissionStatusCode)
  );

  // For BTC students, require an assigned batch; for non-BTC courses, batch eligibility is N/A.
  const isBatchAdmitted = Boolean(
    ownStudentRecord &&
    canAccessStudentPortal &&
    (ownStudentRecord.is_batch_admitted ||
      ADMITTED_LIFECYCLE_CODES.has(admissionStatusCode)) &&
    (!isBtcCourse(ownStudentRecord.course) || hasAssignedBatch(ownStudentRecord.batch))
  );

  const isStudentApproved = Boolean(
    ownStudentRecord &&
    canAccessStudentPortal &&
    (ADMITTED_LIFECYCLE_CODES.has(admissionStatusCode) ||
      resolveEffectiveOfficeDecision(ownStudentRecord) === 'Approved' ||
      isBatchAdmitted)
  );

  const canStudentTakeExam = Boolean(
    ownStudentRecord?.can_take_exam || admissionStatusCode === 'EXAM_ELIGIBLE'
  );

  // Digital Library is unlocked for any signed-in non-anonymous user
  const canAccessDigitalLibrary = Boolean(
    currentUser && !currentUser.is_anonymous
  );

  /**
   * Evaluates whether the active user/role can view a given screen.
   * `adminBatches` is strictly limited to `admin` users.
   */
  const canAccessScreen = useCallback(
    (screenName) => {
      if (PUBLIC_SCREENS.includes(screenName)) return true;
      if (!currentUser) return false;

      if (screenName === 'cbc-digital-library') {
        return canAccessDigitalLibrary;
      }

      if (screenName === 'adminBatches') {
        return userRole === 'admin';
      }

      if (isStaffRole) {
        return [
          'creation',
          'academics',
          'semesterAssignments',
          'examinationScore',
          'stayCalendar',
          'fees',
          'facultyResources',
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
      isStaffRole,
      userRole,
      canAccessStudentPortal,
      isStudentApproved,
    ]
  );

  // Redirect to `'creation'` if the user loses access to the active screen (e.g. role change)
  useEffect(() => {
    if (!currentUser || PUBLIC_SCREENS.includes(activeScreen)) return;
    if (!canAccessScreen(activeScreen)) {
      setActiveScreen('creation');
    }
  }, [currentUser, activeScreen, canAccessScreen]);

  // Attaches the current session Bearer token to API requests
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

  /**
   * Hydrates registration form state from an existing student row and enforces
   * BTC vs. non-BTC batch normalization (`''` for non-BTC courses).
   */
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
    const resolvedCourse = existingStudent.course || '';
    const courseIsBtc = isBtcCourse(resolvedCourse);
    const resolvedBatch = courseIsBtc
      ? existingStudent.batch || PENDING_BATCH_VALUE
      : '';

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
          : '0',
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

  /**
   * Loads student records for staff or the current user's own profile,
   * ignoring stale async responses. Only hydrates the form for non-staff users
   * when `hydrateForm` is explicitly requested so background refreshes do not
   * clobber in-progress edits. Transient fetch errors preserve existing state.
   */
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
          setRows(Array.isArray(data) ? [...data] : []);
        } catch (err) {
          if (fetchId !== studentFetchIdRef.current) return;
          console.error('Error fetching students:', err);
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
      }
    },
    [currentUser, isStaffRole, authorizedApiFetch, loadExistingProfileForEdit]
  );

  // Initial fetch on login/role change; clear records on logout
  useEffect(() => {
    if (currentUser) {
      fetchStudents({ hydrateForm: !isStaffRole });
    } else {
      studentFetchIdRef.current += 1;
      setRows([]);
      setOwnStudentRecord(null);
    }
  }, [currentUser, isStaffRole, fetchStudents]);

  /**
   * Fetches and syncs the signed-in non-staff user's own student record.
   * Returns `null` on missing records or transient errors without clearing
   * any already-loaded profile.
   */
  const lookupOwnProfile = useCallback(async () => {
    if (!currentUser || isStaffRole) return null;
    try {
      const data = await authorizedApiFetch('/api/students/me');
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
  }, [currentUser, isStaffRole, authorizedApiFetch]);

  /**
   * Admits, updates batch/course, or rejects a student application (Admin only).
   * Aligns `is_batch_admitted` with `courseIsBtc` (`courseIsBtc ? !isRejectAction : false`)
   * so non-BTC courses never carry batch admission flags, and updates state
   * optimistically without triggering a redundant full-table GET.
   */
  const handleAdmitStudentToBatch = async (studentId, admissionPayload = {}) => {
    if (userRole !== 'admin') {
      setGridErrorNotice({
        title: 'Permission Denied',
        message: 'Only Admin users can admit or reject student applications.',
      });
      return null;
    }

    const existingRow =
      rows.find((r) => String(r.id) === String(studentId)) || {};
    const targetCourse = String(
      admissionPayload.course ?? existingRow.course ?? ''
    ).trim();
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

      const updatedStudent = {
        ...(data?.student || { ...existingRow, ...admissionPayload }),
        course: (data?.student?.course ?? targetCourse) || existingRow.course,
        batch: courseIsBtc ? data?.student?.batch ?? resolvedBatch : '',
        is_batch_admitted: courseIsBtc ? !isRejectAction : false,
        office_decision:
          data?.student?.office_decision ||
          (isRejectAction ? 'Rejected' : 'Approved'),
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

  /**
   * Initializes session state and registration defaults after login, OTP
   * verification, or guest account creation, honoring any pending post-login
   * screen request (e.g., `cbc-digital-library`).
   */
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

    const chosenCourse = pendingApplicationCourse || '';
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
      requestedPostLoginScreen === 'cbc-digital-library' &&
      role !== 'anonymous';

    setActiveScreen(canHonorRequestedScreen ? requestedPostLoginScreen : 'creation');
    jumpToPageTop();
  };

  /**
   * Opens the application form pre-populated with a course, creating a guest
   * session automatically if the visitor is not yet authenticated.
   */
  const handleOpenCourseApplicationForm = async (selectedCourse) => {
    const normalizedCourse = selectedCourse || '';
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

  /**
   * Central navigation handler that minimizes both floating popups, enforces
   * authentication and role screen permissions, and queues optional sub-page
   * or hash scrolling.
   */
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
        }
        resolvedScreen = 'login';
      } else if (currentUser && !canAccessScreen(requestedScreen)) {
        resolvedScreen = 'creation';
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

  /**
   * Clears session state, cached batch lookups, and form/grid notices on logout.
   */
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

  /**
   * Handles top-form field changes and clears `batch` / BTC admission state
   * whenever a non-BTC course is chosen.
   */
  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => {
      if (name === 'course') {
        const nextIsBtc = isBtcCourse(value);
        return {
          ...prev,
          course: value,
          batch: nextIsBtc
            ? isStaffRole
              ? prev.batch || ''
              : PENDING_BATCH_VALUE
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

  /**
   * Handles passport photo and supporting document uploads into form state.
   * Stores `File` objects directly so child screens can manage object URLs
   * with unmount cleanup instead of bloating state with base64 strings.
   */
  const handleFileChange = (e, docType = null) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (
      docType === 'document' ||
      docType === 'aadhar' ||
      docType === 'education'
    ) {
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

  /**
   * Validates and submits student profile creation, draft saves, or updates,
   * explicitly clearing `batch` and `is_batch_admitted` for non-BTC submissions
   * so stale batch flags cannot leak on partial updates.
   */
  const handleSubmit = async (e, customPayload = null) => {
    if (e && typeof e.preventDefault === 'function') {
      e.preventDefault();
    }

    const targetData = customPayload || formData;
    const isUpdate = Boolean(targetData.id && Number(targetData.id) > 0);
    const isDraftSave =
      Boolean(targetData.save_as_draft) ||
      String(targetData.status_code || '').trim().toUpperCase() === 'DRAFT';
    const targetIsBtc = isBtcCourse(targetData.course);
    const resolvedBatch = targetIsBtc
      ? !isStaffRole && !targetData.is_batch_admitted
        ? PENDING_BATCH_VALUE
        : String(targetData.batch || '').trim() || PENDING_BATCH_VALUE
      : '';
    const resolvedIsBatchAdmitted = targetIsBtc
      ? Boolean(targetData.is_batch_admitted)
      : false;
    const cleanEmail = sanitizeStudentEmail(targetData.email);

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

    const hasPhoto = Boolean(
      targetData.photo instanceof File ||
      targetData.photoUrl ||
      targetData.photo_url ||
      targetData.photoLink
    );
    const hasDocument = Boolean(
      targetData.aadhar_card instanceof File ||
      targetData.aadhar_card_url ||
      targetData.education_document instanceof File ||
      targetData.education_doc_url
    );

    if (isDraftSave) {
      if (
        !String(targetData.first_name || '').trim() ||
        !targetData.phone ||
        String(targetData.phone).replace(/\D/g, '').length < 7
      ) {
        setGridErrorNotice({
          title: 'Missing Draft Details',
          message:
            'Please enter at least First Name and a valid Phone Number (at least 7 digits) to save a draft.',
        });
        return false;
      }
    } else if (
      !targetData.title_prefix ||
      !String(targetData.first_name || '').trim() ||
      !targetData.phone ||
      String(targetData.phone).replace(/\D/g, '').length < 7 ||
      (targetIsBtc && !resolvedBatch) ||
      !targetData.course ||
      !String(targetData.district || '').trim() ||
      !hasPhoto ||
      !hasDocument
    ) {
      setGridErrorNotice({
        title: 'Incomplete Application',
        message:
          'Please fill in all mandatory fields: Title, First Name, Valid Phone Number (at least 7 digits), Course, District, Passport Photo, and Supporting Document.',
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
        const checkData = await authorizedApiFetch(
          `/api/students/check-exists?${checkParams.toString()}`
        );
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
        batch: resolvedBatch,
        is_batch_admitted: resolvedIsBatchAdmitted,
      };
      const officeUseFields = buildOfficeUsePayload(targetData, userRole);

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
        const fd = new FormData();
        fd.append('title_prefix', targetData.title_prefix || '');
        fd.append('first_name', targetData.first_name || '');
        fd.append('last_name', targetData.last_name || '');
        fd.append('district', targetData.district || '');
        fd.append('phone', targetData.phone || '');
        fd.append('phone_country_code', targetData.phone_country_code || '+91');
        fd.append('email', cleanEmail);
        fd.append('course', targetData.course || '');
        fd.append('interest', JSON.stringify(targetData.interest || []));
        if (isDraftSave) {
          fd.append('save_as_draft', 'true');
          fd.append('status_code', 'DRAFT');
        }

        Object.entries(extendedFields).forEach(([key, val]) => {
          fd.append(key, val ?? '');
        });

        Object.entries(officeUseFields).forEach(([key, val]) => {
          fd.append(key, val ?? '');
        });

        fd.append('batch', resolvedBatch);
        fd.append('is_batch_admitted', String(resolvedIsBatchAdmitted));

        if (targetData.photo instanceof File) {
          fd.append('photo', targetData.photo);
        } else if (targetData.photo_url || targetData.photoUrl) {
          fd.append('photo_url', targetData.photo_url || targetData.photoUrl);
        }

        if (targetData.aadhar_card instanceof File) {
          fd.append('aadhar_card', targetData.aadhar_card);
        } else if (targetData.aadhar_card_url) {
          fd.append('aadhar_card_url', targetData.aadhar_card_url);
        }

        if (targetData.education_document instanceof File) {
          fd.append('education_document', targetData.education_document);
        } else if (targetData.education_doc_url) {
          fd.append('education_doc_url', targetData.education_doc_url);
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
          email: cleanEmail,
          course: targetData.course || '',
          save_as_draft: isDraftSave,
          ...(isDraftSave ? { status_code: 'DRAFT' } : {}),
          ...extendedFields,
          ...officeUseFields,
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

      const resolvedSavedCourse = savedRecord.course || targetData.course || '';
      const savedIsBtc = isBtcCourse(resolvedSavedCourse);
      const normalizedSavedRecord = {
        ...savedRecord,
        course: resolvedSavedCourse,
        batch: savedIsBtc ? savedRecord.batch || resolvedBatch : '',
        is_batch_admitted: savedIsBtc
          ? Boolean(savedRecord.is_batch_admitted)
          : false,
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
        isGuest: Boolean(currentUser?.is_anonymous),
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
      console.error('Error saving student:', err);
      setGridErrorNotice({
        title: 'Save Failed',
        message: err.message || 'Error saving student.',
      });
      return false;
    }
  };

  /**
   * Loads a student row into the editor and switches to the requested screen
   * after checking session and ownership permissions.
   */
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

  /**
   * Deletes a student record (Admin only) after confirmation in
   * `StudentDirectoryTable`'s `.sdt-confirm-*` modal, resets `formData` safely
   * when the deleted row was actively loaded, and triggers a centered toast.
   */
  const handleDelete = async (id) => {
    if (userRole !== 'admin') {
      setGridErrorNotice({
        title: 'Permission Denied',
        message: 'Only Admin users can delete student records.',
      });
      return;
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
        batch: isBtcCourse(targetStudent?.course)
          ? targetStudent?.batch || ''
          : '',
        rollNo: targetStudent
          ? formatStudentRollNo(targetStudent, { useYearForNonBtc: true })
          : `ID-${id}`,
        isGuest: false,
      });
    } catch (err) {
      console.error('Error deleting student:', err);
      setGridErrorNotice({
        title: 'Delete Failed',
        message:
          err?.message ||
          'Unable to delete this student record. Please try again.',
      });
    }
  };

  // Restrict non-staff roles to their own student record(s)
  const scopedStudentRows = useMemo(() => {
    if (isStaffRole) return rows;
    if (!currentUser) return [];

    const authUserId = Number(currentUser.userId || currentUser.id) || 0;
    const authEmail = String(currentUser.email || '').trim().toLowerCase();

    const filtered = rows.filter((student) => {
      if (!student) return false;
      if (
        ownStudentRecord &&
        Number(student.id) === Number(ownStudentRecord.id)
      ) {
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

  // Collapse the floating Admissions popup when interacting with workspace content
  const handleManagerWorkspaceInteraction = () => {
    if (!isAdmissionsMinimized) {
      setIsAdmissionsMinimized(true);
    }
  };

  // Fallback card rendered when a user attempts to open a restricted screen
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
                  👤 Logged in as:{' '}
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
                    renderAccessDenied('Faculty or Admin')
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

/**
 * Top-level entry wrapper providing authentication context to the application.
 */
export default function AppWithAuth() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
}