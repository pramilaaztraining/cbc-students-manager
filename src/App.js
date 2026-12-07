/**
 * ============================================================================
 * @file src/App.js
 * @description CBC Student Manager & Exam Portal — Main Application Router & RBAC Guard
 *
 * Complete Scenarios Covered:
 *  0. PUBLIC PAGES vs. CBC MANAGER LOGIN & DIRECT GUEST REGISTRATION:
 *     - All public pages (Home, About/Leadership, CBC Digital Library, Courses,
 *       Batches, Student Life, Contact, Donate) are accessible immediately
 *       WITHOUT logging in.
 *     - Clicking "CBC MANAGER" or any protected management screen prompts for login
 *       on fresh load or browser refresh (strictly in-memory session).
 *     - Clicking "📝 [Course] Application Form — View & Apply →" on `CoursesScreen`
 *       (`handleOpenCourseApplicationForm`) automatically creates an anonymous
 *       Guest session via `POST /api/auth/anonymous` (if not already signed in),
 *       passes the Guest Application Welcome Banner into `StudentFormScreen`,
 *       pre-selects that exact course, and sets batch to `To Be Assigned` so new
 *       applicants are never blocked if they don't know their batch yet.
 *     - Clicking "⬇️ Download PDF" on any Prospectus / Syllabus continues to
 *       download the printable PDF directly.
 *
 *  1. ANONYMOUS (Guest User) & REGISTERED STUDENT (`student`):
 *     - Routed directly to `StudentFormScreen` (`creation`) after login, registration,
 *       or starting a guest session, with `scopedStudentRows` strictly isolated to
 *       their own student record (`created_by_user_id` or account `email`), never
 *       exposing or looking up any other student's data.
 *     - Synthetic guest session identifiers (`anon_...`) in the `email` column are
 *       sanitized to empty strings when loading/updating so optional Email never
 *       triggers validation errors in Edit mode.
 *     - Upon saving or updating a student record, passes `saveSuccessNotice` into
 *       `StudentFormScreen` so the confirmation banner, form, and profile grid all
 *       render inside one unified card block.
 *     - Students with Pending Office Approval (`!isStudentApproved`) can access
 *       ONLY `creation` (1. Student Details Creation) and `fees` (6. Fee Payments).
 *     - Once `office_decision` is `'Approved'` (or `is_batch_admitted === true`),
 *       registered students unlock all student screens (`creation`, `academics`,
 *       `semesterAssignments`, `examinationScore`, `stayCalendar`, `fees`) except
 *       `facultyResources`.
 *     - On `4. Examination Score`, students only see and interact with their own
 *       enrolled course across Live Exam Portal & My Exam Scores.
 *
 *  2. FACULTY (`faculty`) & ADMIN (`admin`):
 *     - Full access to all 7 screens (`creation`, `academics`, `semesterAssignments`,
 *       `examinationScore`, `stayCalendar`, `fees`, `facultyResources`).
 *     - Full searchable/filterable Registered Student Directory below the form.
 *     - Admin sees and manages the "FOR OFFICE USE ONLY" section on student records,
 *       assigns/updates the student's official batch (`Batch 8 – Batch 20`) upon
 *       approval, and sets/records Semester Fee Plans & Installment Payments (`fees`).
 *     - Faculty & Admin can submit/update Academic Evaluations and Devotions;
 *       Admin can also admit students into batches and delete records.
 *     - Faculty & Admin can upload study resources organized by Course, Year &
 *       Semester and share with students via SMTP Email or WhatsApp (`facultyResources`).
 *
 *  3. DATABASE-DRIVEN CURRICULUM CATALOG (`CurriculumProvider`):
 *     - Wraps the entire application so every screen (Faculty Resources, Exam Scores,
 *       Student Form, etc.) reads courses, sections, and subjects dynamically from
 *       PostgreSQL (`courses`, `course_sections`, `course_subjects`,
 *       `course_semester_subjects`) with zero hardcoded lists.
 * ============================================================================
 */

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import './App.css';

// Top-level public and CBC Manager screen components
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

// Shell chrome, authentication, chatbot, and public info components
import Header from './components/Header';
import Footer, { scrollToSectionWithRetry } from './components/Footer';
import FloatingSocialBar from './components/FloatingSocialBar';
import FlashAnnouncement from './components/FlashAnnouncement';
import Login from './components/Login';
import BatchesScreen from './screens/Batches/BatchesScreen';
import AdmissionsPopup from './components/AdmissionsPopup';
import CbcChatbot from './components/CbcChatbot';

// Student helpers & normalization utilities
import {
  EMPTY_RESET_STATE,
  PENDING_BATCH_VALUE,
  isExtendedCourse,
  calculateAgeFromDob,
  resolveEffectiveOfficeDecision,
  formatStudentRollNo,
} from './screens/StudentDetail/StudentFormConstants';
import { normalizeQualifications } from './screens/StudentDetail/StudentEducationSection';

// Application-wide Authentication & Database Curriculum Providers
import { AuthProvider, useAuth } from './context/AuthContext';
import { CurriculumProvider } from './context/CurriculumContext';
import { apiFetch } from './utils/api';

// Screens accessible without signing into a CBC Manager session
const PUBLIC_SCREENS = [
  'home',
  'courses',
  'batches',
  'student-life',
  'contact',
  'leadership',
  'cbc-digital-library',
  'donate',
  'login',
];

// Treat synthetic guest session IDs (e.g. "anon_5d59b2df-...") as empty optional email
function sanitizeStudentEmail(rawEmail) {
  const val = String(rawEmail || '').trim();
  if (!val || /^anon_/i.test(val)) return '';
  return val;
}

function AppContent() {
  const authContext = useAuth();

  // Authentication & active user/student state (kept strictly in memory)
  const [token, setToken] = useState('');
  const [currentUser, setCurrentUser] = useState(null);
  const [ownStudentRecord, setOwnStudentRecord] = useState(null);

  // Student directory rows, form state, banners, and active view navigation
  const [rows, setRows] = useState([]);
  const [formData, setFormData] = useState(EMPTY_RESET_STATE);
  const [isEditing, setIsEditing] = useState(false);
  const [activeScreen, setActiveScreen] = useState('home');
  const [pendingApplicationCourse, setPendingApplicationCourse] = useState('');
  const [guestCourseWelcome, setGuestCourseWelcome] = useState(null);
  const [saveSuccessNotice, setSaveSuccessNotice] = useState(null);
  const [calendarFilterDate, setCalendarFilterDate] = useState('');

  // Floating widgets state (AdmissionsPopup minimized into Navbar & Chatbot open state)
  const [isAdmissionsMinimized, setIsAdmissionsMinimized] = useState(false);
  const [, setIsChatOpen] = useState(false);

  // Clear any stale persisted auth tokens on mount so sessions start cleanly in memory
  useEffect(() => {
    localStorage.removeItem('cbc_token');
    localStorage.removeItem('cbc_user');
    sessionStorage.removeItem('cbc_token');
    sessionStorage.removeItem('cbc_user');
  }, []);

  // Normalize current user role ('admin', 'faculty', 'student', 'anonymous', or '')
  const userRole = (
    currentUser?.role || (currentUser?.is_anonymous ? 'anonymous' : '')
  ).toLowerCase();

  const isStaffRole = userRole === 'admin' || userRole === 'faculty';

  // A student is batch-admitted only after Admin sets is_batch_admitted = true and assigns a batch
  const isBatchAdmitted = Boolean(
    ownStudentRecord?.is_batch_admitted &&
    ownStudentRecord?.batch &&
    String(ownStudentRecord.batch).trim().toUpperCase() !== 'ALL' &&
    String(ownStudentRecord.batch).trim().toLowerCase() !==
    PENDING_BATCH_VALUE.toLowerCase()
  );

  // A student unlocks all student screens (except Faculty Resources) once office_decision is 'Approved' (or admitted)
  const isStudentApproved = Boolean(
    ownStudentRecord &&
    (resolveEffectiveOfficeDecision(ownStudentRecord) === 'Approved' || isBatchAdmitted)
  );

  // Determine whether the current user can open a given screen
  const canAccessScreen = useCallback(
    (screenName) => {
      if (PUBLIC_SCREENS.includes(screenName)) return true;
      if (!currentUser) return false;

      // Admin & Faculty: full access to all 7 screens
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

      // Students:
      // - Pending Approval: ONLY Registration (`creation`) & Fee Payments (`fees`)
      // - Approved: All screens (`creation`, `academics`, `semesterAssignments`, `examinationScore`, `stayCalendar`, `fees`) except Faculty Resources
      if (userRole === 'student') {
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

      // Guests: Registration (`creation`) & Fee Payments (`fees`)
      if (userRole === 'anonymous') {
        return ['creation', 'fees'].includes(screenName);
      }

      return false;
    },
    [currentUser, isStaffRole, userRole, isStudentApproved]
  );

  // Guard activeScreen so pending-approval students are always kept on allowed screens
  useEffect(() => {
    if (!currentUser || PUBLIC_SCREENS.includes(activeScreen)) return;
    if (!canAccessScreen(activeScreen)) {
      setActiveScreen('creation');
    }
  }, [currentUser, activeScreen, canAccessScreen]);

  // Wrapper around apiFetch that attaches the active JWT Bearer token and timeout protection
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

  // Populate formData and switch to edit mode using a student row from PostgreSQL
  const loadExistingProfileForEdit = useCallback((existingStudent) => {
    if (!existingStudent) return;

    let parsedInterest = [];
    if (Array.isArray(existingStudent.interest)) {
      parsedInterest = existingStudent.interest;
    } else if (typeof existingStudent.interest === 'string' && existingStudent.interest.trim()) {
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
      course: existingStudent.course || '',
      batch: existingStudent.batch || PENDING_BATCH_VALUE,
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
        existingStudent.children_count !== null && existingStudent.children_count !== undefined
          ? String(existingStudent.children_count)
          : '0',
      occupation: existingStudent.occupation || '',
      qualifications: normalizeQualifications(rawQualifications),
      how_did_you_know_cbc: existingStudent.how_did_you_know_cbc || '',
      office_application_received: existingStudent.office_application_received || '',
      office_application_fee_received: existingStudent.office_application_fee_received || '',
      office_photograph_received: existingStudent.office_photograph_received || '',
      office_reviewed_by: existingStudent.office_reviewed_by || '',
      office_decision: existingStudent.office_decision || 'Pending',
      office_decision_date: formattedOfficeDecisionDate,
      office_remarks: existingStudent.office_remarks || '',
      interest: parsedInterest,
      is_batch_admitted: Boolean(existingStudent.is_batch_admitted),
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

  // Fetch all students ONLY for Admin/Faculty; for Student/Anonymous, fetch strictly
  // their own authenticated profile via `/api/students/me` (never matching by phone/name).
  const fetchStudents = useCallback(async () => {
    if (!currentUser) {
      setRows([]);
      setOwnStudentRecord(null);
      return;
    }

    if (isStaffRole) {
      try {
        const res = await authorizedApiFetch('/api/students');
        if (!res.ok) throw new Error('Failed to fetch students');
        const data = await res.json();
        setRows(Array.isArray(data) ? [...data] : []);
      } catch (err) {
        console.error('Error fetching students:', err);
      }
      return;
    }

    try {
      const res = await authorizedApiFetch('/api/students/me');
      if (res.ok) {
        const data = await res.json();
        const ownRecord =
          data.student ||
          (Array.isArray(data.students) && data.students.length > 0 ? data.students[0] : null);

        if (ownRecord) {
          setOwnStudentRecord(ownRecord);
          setRows([ownRecord]);
          loadExistingProfileForEdit(ownRecord);
        } else {
          setOwnStudentRecord(null);
          setRows([]);
        }
      }
    } catch (err) {
      console.error('Error fetching own student profile:', err);
    }
  }, [currentUser, isStaffRole, authorizedApiFetch, loadExistingProfileForEdit]);

  // Refresh student records whenever the logged-in user changes
  useEffect(() => {
    if (currentUser) {
      fetchStudents();
    } else {
      setRows([]);
      setOwnStudentRecord(null);
    }
  }, [currentUser, fetchStudents]);

  // Reload the logged-in student's own saved record from `/api/students/me`
  const lookupOwnProfile = useCallback(async () => {
    if (!currentUser || isStaffRole) return null;
    try {
      const res = await authorizedApiFetch('/api/students/me');
      if (!res.ok) return null;
      const data = await res.json();
      const ownRecord =
        data.student ||
        (Array.isArray(data.students) && data.students.length > 0 ? data.students[0] : null);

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

  // Admin action: admit a registered student into a batch (and optional course)
  const handleAdmitStudentToBatch = async (studentId, { batch, course }) => {
    if (userRole !== 'admin') {
      alert('Only Admin users can admit students into a batch.');
      return;
    }

    if (
      !batch ||
      !String(batch).trim() ||
      String(batch).trim().toLowerCase() === PENDING_BATCH_VALUE.toLowerCase()
    ) {
      alert('Please select an active Batch (Batch 8 – Batch 20) before admitting the student.');
      return;
    }

    try {
      const response = await authorizedApiFetch(`/api/students/${studentId}/admit`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          batch: String(batch).trim(),
          course: course ? String(course).trim() : undefined,
          admit: true,
        }),
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data.error || 'Failed to admit student into batch');
      }

      await fetchStudents();
      if (Number(formData.id) === Number(studentId) && data.student) {
        loadExistingProfileForEdit(data.student);
      }

      const admittedStudent = data.student || {};
      const admittedName = [
        admittedStudent.title_prefix,
        admittedStudent.first_name,
        admittedStudent.last_name,
      ]
        .filter(Boolean)
        .join(' ')
        .trim();

      setSaveSuccessNotice({
        type: 'updated',
        studentName: admittedName || `Student #${studentId}`,
        course: admittedStudent.course || course || '',
        batch: admittedStudent.batch || batch,
        rollNo:
          formatStudentRollNo(admittedStudent, { useYearForNonBtc: true }) ||
          String(studentId),
        isGuest: false,
      });
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      console.error('Error admitting student to batch:', err);
      alert(err.message || 'Failed to admit student to batch.');
    }
  };

  // Initialize session state after successful login or guest session creation
  const handleLoginSuccess = (user, jwtToken = null) => {
    const activeToken = jwtToken || localStorage.getItem('cbc_token') || '';
    localStorage.removeItem('cbc_token');
    localStorage.removeItem('cbc_user');
    setRows([]);
    setOwnStudentRecord(null);
    setSaveSuccessNotice(null);
    setToken(activeToken);
    setCurrentUser(user);
    authContext?.login?.(user, activeToken);

    const chosenCourse = pendingApplicationCourse || '';
    if (chosenCourse) {
      setPendingApplicationCourse('');
    }

    const role = (
      user?.role || (user?.is_anonymous ? 'anonymous' : 'student')
    ).toLowerCase();

    if (role === 'anonymous') {
      setIsEditing(false);
      setFormData({
        ...EMPTY_RESET_STATE,
        course: chosenCourse,
        batch: PENDING_BATCH_VALUE,
      });
      if (chosenCourse) {
        setGuestCourseWelcome({ course: chosenCourse });
      }
      setActiveScreen('creation');
    } else if (role === 'student') {
      setIsEditing(false);
      setGuestCourseWelcome(null);
      setFormData({
        ...EMPTY_RESET_STATE,
        course: chosenCourse,
        batch: PENDING_BATCH_VALUE,
        email: sanitizeStudentEmail(user?.email),
        first_name: user?.full_name || '',
      });
      setActiveScreen('creation');
    } else {
      setGuestCourseWelcome(null);
      setActiveScreen('creation');
    }
  };

  /**
   * Handles clicking any course's Application Form CTA on `CoursesScreen`:
   *  - If unauthenticated, immediately creates an anonymous Guest session via
   *    `POST /api/auth/anonymous`, displays an attention-grabbing Guest
   *    Registration Welcome Banner inside `StudentFormScreen`, pre-selects
   *    `selectedCourse`, and sets batch to `To Be Assigned`.
   *  - If already signed in, opens `creation` directly with `selectedCourse`
   *    pre-filled (unless already editing an existing student record).
   */
  const handleOpenCourseApplicationForm = async (selectedCourse) => {
    const normalizedCourse = selectedCourse || '';

    if (currentUser) {
      if (normalizedCourse && !isEditing && !ownStudentRecord) {
        setFormData((prev) => ({
          ...prev,
          course: normalizedCourse,
          batch: prev.batch || PENDING_BATCH_VALUE,
        }));
        if (currentUser.is_anonymous) {
          setGuestCourseWelcome({ course: normalizedCourse });
        }
      }
      setPendingApplicationCourse('');
      setActiveScreen('creation');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    try {
      const response = await apiFetch('/api/auth/anonymous', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.user) {
        throw new Error(data.error || 'Unable to start guest registration session.');
      }

      const activeToken = data.token || '';
      localStorage.removeItem('cbc_token');
      localStorage.removeItem('cbc_user');
      setRows([]);
      setOwnStudentRecord(null);
      setSaveSuccessNotice(null);
      setToken(activeToken);
      setCurrentUser(data.user);
      authContext?.login?.(data.user, activeToken);

      setIsEditing(false);
      setPendingApplicationCourse('');
      setFormData({
        ...EMPTY_RESET_STATE,
        course: normalizedCourse,
        batch: PENDING_BATCH_VALUE,
      });
      setGuestCourseWelcome({
        course: normalizedCourse || 'Selected Program',
      });
      setActiveScreen('creation');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      console.error('Error starting guest registration from Courses:', err);
      setPendingApplicationCourse(normalizedCourse);
      setActiveScreen('login');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  // Navigate between screens, redirecting unauthenticated users to login for protected routes
  const handleScreenChange = (screenName) => {
    if (!PUBLIC_SCREENS.includes(screenName) && !currentUser) {
      setActiveScreen('login');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if (currentUser && !canAccessScreen(screenName)) {
      setActiveScreen('creation');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    setActiveScreen(screenName);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Handle footer navigation including smooth scrolling to page section hashes
  const handleFooterNavigate = (item) => {
    if (!item || !item.screen) return;
    handleScreenChange(item.screen);

    if (item.hash) {
      scrollToSectionWithRetry(item.hash);
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  // Clear session state and return to the home screen
  const handleLogout = () => {
    localStorage.removeItem('cbc_user');
    localStorage.removeItem('cbc_token');
    sessionStorage.removeItem('cbc_user');
    sessionStorage.removeItem('cbc_token');
    authContext?.logout?.();
    setToken('');
    setCurrentUser(null);
    setOwnStudentRecord(null);
    setRows([]);
    setIsEditing(false);
    setPendingApplicationCourse('');
    setGuestCourseWelcome(null);
    setSaveSuccessNotice(null);
    setFormData(EMPTY_RESET_STATE);
    setActiveScreen('home');
  };

  // Generic input/select change handler for student form fields
  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  // Handle passport photo or single supporting document file selection
  const handleFileChange = (e, docType = null) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (docType === 'document' || docType === 'aadhar' || docType === 'education') {
      setFormData((prev) => ({
        ...prev,
        supporting_doc_type: 'document',
        aadhar_card: file,
        education_document: null,
        education_doc_url: '',
      }));
      return;
    }

    const reader = new FileReader();
    reader.onloadend = () => {
      setFormData((prev) => ({
        ...prev,
        photo: file,
        photoLink: file.name,
        photoUrl: reader.result,
        photo_url: reader.result,
      }));
    };
    reader.readAsDataURL(file);
  };

  // Build normalized extended admission fields (null/0 for BTC; populated for D.Th/B.Th/M.Min/M.Th)
  const buildExtendedFieldsPayload = (targetData) => {
    if (!isExtendedCourse(targetData.course)) {
      return {
        date_of_birth: '',
        age: '',
        mother_tongue: '',
        other_languages: '',
        gender: '',
        permanent_address: targetData.permanent_address || '',
        town: targetData.town || '',
        city: targetData.city || '',
        state: targetData.state || '',
        country: targetData.country || 'India',
        pin_code: targetData.pin_code || '',
        nationality: '',
        father_name: '',
        mother_name: '',
        marital_status: '',
        spouse_name: '',
        spouse_occupation: '',
        children_count: '0',
        occupation: '',
        qualifications: JSON.stringify(targetData.qualifications || []),
        how_did_you_know_cbc: targetData.how_did_you_know_cbc || '',
      };
    }

    const hasSpouse = ['Married', 'Engaged', 'Widowed'].includes(
      String(targetData.marital_status || '').trim()
    );
    const derivedAge = calculateAgeFromDob(targetData.date_of_birth);

    return {
      date_of_birth: targetData.date_of_birth || '',
      age:
        derivedAge !== ''
          ? derivedAge
          : targetData.age !== undefined && targetData.age !== null
            ? String(targetData.age)
            : '',
      mother_tongue: targetData.mother_tongue || '',
      other_languages: targetData.other_languages || '',
      gender: targetData.gender || '',
      permanent_address: targetData.permanent_address || '',
      town: targetData.town || '',
      city: targetData.city || '',
      state: targetData.state || '',
      country: targetData.country || 'India',
      pin_code: targetData.pin_code || '',
      nationality: targetData.nationality || 'Indian',
      father_name: targetData.father_name || '',
      mother_name: targetData.mother_name || '',
      marital_status: targetData.marital_status || '',
      spouse_name: hasSpouse ? targetData.spouse_name || '' : '',
      spouse_occupation: hasSpouse ? targetData.spouse_occupation || '' : '',
      children_count:
        targetData.children_count !== undefined && targetData.children_count !== null
          ? String(targetData.children_count)
          : '0',
      occupation: targetData.occupation || '',
      qualifications: JSON.stringify(targetData.qualifications || []),
      how_did_you_know_cbc: targetData.how_did_you_know_cbc || '',
    };
  };

  // Build Admin-only FOR OFFICE USE ONLY payload (excluded for non-admin roles)
  const buildOfficeUsePayload = (targetData) => {
    if (userRole !== 'admin') {
      return {};
    }
    return {
      office_application_received: targetData.office_application_received || '',
      office_application_fee_received: targetData.office_application_fee_received || '',
      office_photograph_received: targetData.office_photograph_received || '',
      office_reviewed_by: targetData.office_reviewed_by || '',
      office_decision: targetData.office_decision || 'Pending',
      office_decision_date: targetData.office_decision_date || '',
      office_remarks: targetData.office_remarks || '',
    };
  };

  // Create or update a student profile via multipart/form-data or JSON
  const handleSubmit = async (e, customPayload = null) => {
    if (e && typeof e.preventDefault === 'function') {
      e.preventDefault();
    }

    const targetData = customPayload || formData;
    const isUpdate = Boolean(targetData.id && Number(targetData.id) > 0);
    const resolvedBatch =
      String(targetData.batch || '').trim() || PENDING_BATCH_VALUE;
    const cleanEmail = sanitizeStudentEmail(targetData.email);

    // Prevent a student from submitting an update for any ID other than their own record
    if (
      isUpdate &&
      !isStaffRole &&
      ownStudentRecord &&
      Number(targetData.id) !== Number(ownStudentRecord.id)
    ) {
      alert('Access denied: you can only edit your own student record.');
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

    if (
      !targetData.title_prefix ||
      !String(targetData.first_name || '').trim() ||
      !targetData.phone ||
      String(targetData.phone).replace(/\D/g, '').length < 7 ||
      !resolvedBatch ||
      !targetData.course ||
      !String(targetData.district || '').trim() ||
      !hasPhoto ||
      !hasDocument
    ) {
      alert(
        'Please fill in all mandatory fields: Title, First Name, Valid Phone Number (at least 7 digits), Course, Batch, District, Passport Photo, and Supporting Document.'
      );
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
        const checkRes = await authorizedApiFetch(
          `/api/students/check-exists?${checkParams.toString()}`
        );
        if (checkRes.ok) {
          const checkData = await checkRes.json();
          if (checkData.exists) {
            if (isStaffRole && checkData.student) {
              const existingName = [
                checkData.student.title_prefix,
                checkData.student.first_name,
                checkData.student.last_name,
              ]
                .filter(Boolean)
                .join(' ')
                .trim();

              alert(
                `Student profile already exists for "${existingName}" with phone "${checkData.student.phone}" (ID: ${checkData.student.id}, Batch: ${checkData.student.batch || 'N/A'}).`
              );
            } else if (checkData.student) {
              setOwnStudentRecord(checkData.student);
              setRows([checkData.student]);
              loadExistingProfileForEdit(checkData.student);
              alert(
                'Your existing saved profile was found and loaded into the form for editing.'
              );
            } else {
              alert(
                'A student profile with this Full Name and Phone Number already exists. Please contact the CBC office if you need assistance.'
              );
            }
            return false;
          }
        }
      }

      const extendedFields = buildExtendedFieldsPayload(targetData);
      const officeUseFields = buildOfficeUsePayload(targetData);

      const hasFileUpload =
        targetData.photo instanceof File ||
        targetData.aadhar_card instanceof File ||
        targetData.education_document instanceof File;

      const endpoint = isUpdate ? `/api/students/${targetData.id}` : '/api/students';
      const method = isUpdate ? 'PUT' : 'POST';

      let response;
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
        fd.append('batch', resolvedBatch);
        fd.append('interest', JSON.stringify(targetData.interest || []));

        // Append extended Admission Details & Education/Reference fields
        Object.entries(extendedFields).forEach(([key, val]) => {
          fd.append(key, val ?? '');
        });

        // Append Admin-only Office Use fields when logged in as Admin
        Object.entries(officeUseFields).forEach(([key, val]) => {
          fd.append(key, val ?? '');
        });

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

        response = await authorizedApiFetch(endpoint, {
          method,
          body: fd,
        });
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
          batch: resolvedBatch,
          ...extendedFields,
          ...officeUseFields,
          interest: targetData.interest || [],
          evaluations: Array.isArray(targetData.evaluations) ? targetData.evaluations : undefined,
          photo_url: targetData.photo_url || targetData.photoUrl || null,
          aadhar_card_url: targetData.aadhar_card_url || null,
          education_doc_url: targetData.education_doc_url || null,
        };

        response = await authorizedApiFetch(endpoint, {
          method,
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(cleanStudentPayload),
        });
      }

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        if (response.status === 409 && errData.existingStudent && !isStaffRole) {
          setOwnStudentRecord(errData.existingStudent);
          setRows([errData.existingStudent]);
          loadExistingProfileForEdit(errData.existingStudent);
          alert(
            `${errData.error}\n\nYour existing saved profile is displayed in the grid below and loaded into the form for editing.`
          );
          return false;
        }
        throw new Error(errData.error || 'Failed to save student');
      }

      const savedRecord = await response.json();
      const studentFullName = [
        savedRecord.title_prefix,
        savedRecord.first_name,
        savedRecord.last_name,
      ]
        .filter(Boolean)
        .join(' ')
        .trim();

      if (!isStaffRole) {
        setOwnStudentRecord(savedRecord);
        setRows([savedRecord]);
        loadExistingProfileForEdit(savedRecord);
        setGuestCourseWelcome(null);
      } else {
        await fetchStudents();
        setIsEditing(false);
        setFormData(EMPTY_RESET_STATE);
      }

      setSaveSuccessNotice({
        type: isUpdate ? 'updated' : 'created',
        studentName: studentFullName || 'Applicant',
        course: savedRecord.course || targetData.course || '',
        batch: savedRecord.batch || resolvedBatch,
        rollNo:
          formatStudentRollNo(savedRecord, { useYearForNonBtc: true }) ||
          (savedRecord.id ? `APP-${String(savedRecord.id).padStart(4, '0')}` : ''),
        isGuest: Boolean(currentUser?.is_anonymous),
      });
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return true;
    } catch (err) {
      console.error('Error saving student:', err);
      alert(err.message || 'Error saving student.');
      return false;
    }
  };

  // Load a selected student row into the form and navigate to the target screen
  const handleEdit = async (row, targetScreen = 'creation') => {
    if (!['admin', 'faculty', 'student', 'anonymous'].includes(userRole)) {
      alert('You do not have permission to edit student records.');
      return;
    }

    // Enforce strict self-only access for students & guests
    if (
      !isStaffRole &&
      ownStudentRecord &&
      Number(row?.id) !== Number(ownStudentRecord.id)
    ) {
      alert('Access denied: you can only view and edit your own record.');
      return;
    }

    loadExistingProfileForEdit(row);
    setActiveScreen(targetScreen);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Admin action: delete a student record by ID
  const handleDelete = async (id) => {
    if (userRole !== 'admin') {
      alert('Only Admin users can delete student records.');
      return;
    }

    if (window.confirm(`Are you sure you want to delete student ID: ${id}?`)) {
      try {
        const response = await authorizedApiFetch(`/api/students/${id}`, {
          method: 'DELETE',
        });
        if (!response.ok) {
          const errData = await response.json().catch(() => ({}));
          throw new Error(errData.error || 'Failed to delete student');
        }

        await fetchStudents();
        if (formData.id === id) {
          setIsEditing(false);
          setFormData(EMPTY_RESET_STATE);
        }
      } catch (err) {
        console.error('Error deleting student:', err);
        alert(err.message || 'Error deleting student.');
      }
    }
  };

  const isManagerScreen = !PUBLIC_SCREENS.includes(activeScreen);

  // Strictly scope student rows so Admin & Faculty see all students, while Student & Anonymous
  // ONLY ever see their own record (verified by record ID, created_by_user_id, or account email).
  const scopedStudentRows = useMemo(() => {
    if (isStaffRole) {
      return rows;
    }
    if (!currentUser) {
      return [];
    }

    const authUserId = Number(currentUser.userId || currentUser.id) || 0;
    const authEmail = String(currentUser.email || '').trim().toLowerCase();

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

    if (filtered.length > 0) {
      return filtered;
    }
    return ownStudentRecord ? [ownStudentRecord] : [];
  }, [isStaffRole, currentUser, rows, ownStudentRecord]);

  // Reusable restricted-access view for roles or approval states lacking screen access
  const renderAccessDenied = (requiredRolesLabel) => (
    <div className="cbc-access-denied-card">
      <h2 className="cbc-access-denied-title">Access Restricted</h2>
      <p>
        Your current role is <strong>{userRole.toUpperCase()}</strong>
        {userRole === 'student' && !isStudentApproved
          ? ' (Pending Office Approval)'
          : ''}
        . This screen is restricted to <strong>{requiredRolesLabel}</strong>.
      </p>
      {userRole === 'student' && !isStudentApproved && (
        <button
          type="button"
          className="cbc-access-denied-btn"
          onClick={() => setActiveScreen('creation')}
        >
          Go to Student Details Creation
        </button>
      )}
      {userRole === 'anonymous' && (
        <button
          type="button"
          className="cbc-access-denied-btn is-guest"
          onClick={() => setActiveScreen('login')}
        >
          Upgrade Guest Account to Registered User
        </button>
      )}
    </div>
  );

  return (
    <CurriculumProvider authorizedApiFetch={authorizedApiFetch}>
      <div className="app-layout">
        <FloatingSocialBar />

        {/* Sticky top navigation, announcements, session bar, and CBC Manager tabs */}
        <div className="sticky-top-all-container">
          <Navbar
            activeScreen={activeScreen}
            setCurrentScreen={handleScreenChange}
            currentUser={currentUser}
            isAdmissionsMinimized={isAdmissionsMinimized}
            onExpandAdmissions={() => setIsAdmissionsMinimized(false)}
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
                {userRole === 'student'
                  ? isBatchAdmitted
                    ? ` • Admitted: ${ownStudentRecord.batch}`
                    : isStudentApproved
                      ? ' • Application Approved'
                      : ' • Pending Office Approval'
                  : ''}
                )
              </span>

              <div className="cbc-session-actions">
                {currentUser.is_anonymous && (
                  <button
                    type="button"
                    className="cbc-session-upgrade-btn"
                    onClick={() => setActiveScreen('login')}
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
            />
          )}
        </div>

        {/* Main screen router */}
        <main className="container">
          {activeScreen === 'home' ? (
            <HomeScreen setActiveScreen={handleScreenChange} />
          ) : activeScreen === 'courses' ? (
            <CoursesScreen
              onOpenApplicationForm={handleOpenCourseApplicationForm}
            />
          ) : activeScreen === 'batches' ? (
            <BatchesScreen setCurrentScreen={handleScreenChange} />
          ) : activeScreen === 'student-life' ? (
            <StudentLifeScreen onNavigate={handleScreenChange} />
          ) : activeScreen === 'contact' ? (
            <ContactScreen />
          ) : activeScreen === 'leadership' ? (
            <LeadershipScreen />
          ) : activeScreen === 'cbc-digital-library' ? (
            <CbcBooksScreen />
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
              {/* Section 1: Unified Student Profile Creation, Banners & Role-Scoped Directory */}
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
                    handleEdit={(row) => handleEdit(row, 'creation')}
                    handleDelete={handleDelete}
                    handleAdmitStudentToBatch={handleAdmitStudentToBatch}
                    setIsEditing={setIsEditing}
                    currentUser={currentUser}
                    lookupOwnProfile={lookupOwnProfile}
                    saveSuccessNotice={saveSuccessNotice}
                    onDismissSaveNotice={() => setSaveSuccessNotice(null)}
                    guestCourseWelcome={guestCourseWelcome}
                    onDismissGuestWelcome={() => setGuestCourseWelcome(null)}
                    onNavigateToLogin={() => setActiveScreen('login')}
                  />
                ) : (
                  renderAccessDenied('Admin, Faculty, Registered Students, or Guests')
                ))}

              {/* Section 2: Academic Evaluations & Devotions (Unlocked once office_decision is Approved) */}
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
                  renderAccessDenied('Admin, Faculty, or Approved Students')
                ))}

              {/* Section 3: Semester Assignments & Assessments (Unlocked once office_decision is Approved) */}
              {activeScreen === 'semesterAssignments' &&
                (canAccessScreen('semesterAssignments') ? (
                  <SemesterAssignmentsScreen
                    rows={scopedStudentRows}
                    ownStudentRecord={ownStudentRecord}
                    currentUser={currentUser}
                    authorizedApiFetch={authorizedApiFetch}
                  />
                ) : (
                  renderAccessDenied('Admin, Faculty, or Approved Students')
                ))}

              {/* Section 4: Examination Scores & Online Exam Portal (Unlocked once office_decision is Approved) */}
              {activeScreen === 'examinationScore' &&
                (canAccessScreen('examinationScore') ? (
                  <ExaminationScoreScreen
                    currentUser={currentUser}
                    authorizedApiFetch={authorizedApiFetch}
                  />
                ) : (
                  renderAccessDenied('Admin, Faculty, or Approved Students')
                ))}

              {/* Section 5: Campus Accommodation & Stay Calendar (Unlocked once office_decision is Approved) */}
              {activeScreen === 'stayCalendar' &&
                (canAccessScreen('stayCalendar') ? (
                  <StayCalendarScreen
                    rows={scopedStudentRows}
                    refreshStudents={fetchStudents}
                    handleEdit={handleEdit}
                    calendarFilterDate={calendarFilterDate}
                    setCalendarFilterDate={setCalendarFilterDate}
                    currentUser={currentUser}
                    authorizedApiFetch={authorizedApiFetch}
                    isBatchAdmitted={isBatchAdmitted}
                  />
                ) : (
                  renderAccessDenied('Admin, Faculty, or Approved Students')
                ))}

              {/* Section 6: Semester Fee Plans & Installment Payments */}
              {activeScreen === 'fees' &&
                (canAccessScreen('fees') ? (
                  <FeePaymentsScreen
                    userRole={userRole}
                    currentUser={currentUser}
                    ownStudentRecord={ownStudentRecord}
                    authorizedApiFetch={authorizedApiFetch}
                  />
                ) : (
                  renderAccessDenied('Admin, Faculty, Registered Students, or Guests')
                ))}

              {/* Section 7: Faculty Resources & Student Distribution (DB-driven Courses & Subjects) */}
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
            </>
          ) : (
            <Login
              onLoginSuccess={handleLoginSuccess}
              pendingCourse={pendingApplicationCourse}
            />
          )}
        </main>

        {/* Always mounted: expands in bottom-right or docks next to Donate in Navbar when minimized */}
        <AdmissionsPopup
          onExploreCourses={() => handleScreenChange('courses')}
          isMinimized={isAdmissionsMinimized}
          onMinimize={() => setIsAdmissionsMinimized(true)}
          onExpand={() => setIsAdmissionsMinimized(false)}
        />

        {/* Bottom-left Help Assistant Chatbot (clear of right-side social bar & admissions popup) */}
        <CbcChatbot
          currentUser={currentUser}
          authorizedApiFetch={authorizedApiFetch}
          onToggleOpen={setIsChatOpen}
        />

        <Footer
          setActiveScreen={handleScreenChange}
          onNavigate={handleFooterNavigate}
        />
      </div>
    </CurriculumProvider>
  );
}

/**
 * Root Application Wrapper
 * Provides global Authentication (`AuthProvider`) to the application tree.
 */
export default function AppWithAuth() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
}