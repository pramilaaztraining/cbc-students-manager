/**
 * ============================================================================
 * CBC Student Manager & Exam Portal — Main Application Router & RBAC Guard
 * ============================================================================
 * Complete Scenarios Covered:
 *  0. PUBLIC PAGES vs. CBC MANAGER LOGIN:
 *     - All public pages (Home, About/Leadership, Courses, Batches, Contact, Donate)
 *       are accessible immediately WITHOUT logging in.
 *     - Clicking "CBC MANAGER" or any protected management screen prompts for login
 *       on fresh load or browser refresh (strictly in-memory session).
 *
 *  1. ANONYMOUS (Guest User) & REGISTERED STUDENT (`student`):
 *     - Routed directly to StudentFormScreen (`creation`) after login/registration
 *       or starting a guest session.
 *     - Guest users (`anonymous`) can also open Fee Payments (`fees`) in read-only
 *       mode to browse course fee schedules and semester breakdowns.
 *     - Full student creation validation is enforced (Title, First Name, Valid Phone
 *       Number >= 7 digits, Course, Batch, District, Passport Photo, 1 Supporting Doc,
 *       plus extended Admission Form fields with Age > 18, Indian States, and Country
 *       when Course is not BTC).
 *     - Batch-admitted students (`is_batch_admitted === true` and `batch !== 'ALL'`)
 *       can view and submit their own Academic Evaluations, access Stay Calendar,
 *       and view their Semester Fee & Installment records (`fees`).
 *
 *  2. FACULTY (`faculty`) & ADMIN (`admin`):
 *     - Full searchable/filterable Registered Student Directory below the form.
 *     - Admin sees and manages the "FOR OFFICE USE ONLY" section on student records
 *       and sets/records Semester Fee Plans & Installment Payments (`fees`).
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

import React, { useState, useEffect, useCallback } from 'react';
import './App.css';

// Top-level public and CBC Manager screen components
import Navbar from './components/Navbar';
import HomeScreen from './screens/Home/HomeScreen';
import StudentFormScreen from './screens/StudentDetail/StudentFormScreen';
import AcademicEvaluationsScreen from './screens/AcademicEvaluations/AcademicEvaluationsScreen';
import ExaminationScoreScreen from './screens/ExaminationScoreScreen/ExaminationScoreScreen';
import CoursesScreen from './screens/Courses/CoursesScreen';
import ContactScreen from './screens/Contact/ContactScreen';
import LeadershipScreen from './screens/Leadership/LeadershipScreen';
import DonateScreen from './screens/Donate/DonateScreen';
import StayCalendarScreen from './screens/CampusAccomodationDetails/CampusAccomodationCalendarScreen';
import FeePaymentsScreen from './screens/FeePayments/FeePaymentsScreen';
import FacultyResourcesScreen from './screens/FacultyResources/FacultyResourcesScreen';

// Shell chrome, authentication, chatbot, and public info components
import Header from './components/Header';
import Footer, { scrollToSectionWithRetry } from './components/Footer';
import FloatingSocialBar from './components/FloatingSocialBar';
import FlashAnnouncement from './components/FlashAnnouncement';
import Login from './components/Login';
import BatchesScreen from './screens/Batches/BatchesScreen';
import AdmissionsPopup from './components/AdmissionsPopup';
import CbcChatbot from './components/CbcChatbot';

// Application-wide Authentication & Database Curriculum Providers
import { AuthProvider } from './context/AuthContext';
import { CurriculumProvider } from './context/CurriculumContext';
import { apiFetch } from './utils/api';

// Screens accessible without signing into a CBC Manager session
const PUBLIC_SCREENS = [
  'home',
  'courses',
  'batches',
  'contact',
  'leadership',
  'donate',
  'login',
];

// Default blank state for creating or resetting the student profile form
const EMPTY_FORM_STATE = {
  id: null,
  title_prefix: '',
  first_name: '',
  last_name: '',
  email: '',
  course: '',
  batch: '',
  district: '',
  phone: '',
  // Extended Admission Details for D.Th, B.Th, M.Min / M.Div, and M.Th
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
  // Media & academic tracking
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

// Returns true for non-BTC courses (D.Th, B.Th, M.Min / M.Div, M.Th)
const isExtendedCourse = (courseValue) => {
  const normalized = String(courseValue || '').trim().toUpperCase();
  return Boolean(normalized && normalized !== 'BTC');
};

// Computes completed years from a YYYY-MM-DD Date of Birth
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

function App() {
  // Authentication & active user/student state
  const [token, setToken] = useState('');
  const [currentUser, setCurrentUser] = useState(null);
  const [ownStudentRecord, setOwnStudentRecord] = useState(null);

  // Student directory rows, form state, and active view navigation
  const [rows, setRows] = useState([]);
  const [formData, setFormData] = useState(EMPTY_FORM_STATE);
  const [isEditing, setIsEditing] = useState(false);
  const [activeScreen, setActiveScreen] = useState('home');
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

  // A student is batch-admitted only after Admin sets is_batch_admitted = true and assigns a batch
  const isBatchAdmitted = Boolean(
    ownStudentRecord?.is_batch_admitted &&
    ownStudentRecord?.batch &&
    String(ownStudentRecord.batch).trim().toUpperCase() !== 'ALL'
  );

  // Determine whether the current user can open a given screen
  const canAccessScreen = useCallback(
    (screenName) => {
      if (PUBLIC_SCREENS.includes(screenName)) return true;
      if (!currentUser) return false;

      if (['admin', 'faculty'].includes(userRole)) {
        return [
          'creation',
          'academics',
          'examinationScore',
          'stayCalendar',
          'fees',
          'facultyResources',
        ].includes(screenName);
      }

      if (userRole === 'student') {
        if (screenName === 'creation' || screenName === 'examinationScore') return true;
        if (['academics', 'stayCalendar', 'fees'].includes(screenName)) return isBatchAdmitted;
        return false;
      }

      if (userRole === 'anonymous') {
        return ['creation', 'fees'].includes(screenName);
      }

      return false;
    },
    [currentUser, userRole, isBatchAdmitted]
  );

  // Wrapper around apiFetch that attaches the active JWT Bearer token to every API call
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

    const formattedDob = existingStudent.date_of_birth
      ? String(existingStudent.date_of_birth).slice(0, 10)
      : '';

    const formattedOfficeDecisionDate = existingStudent.office_decision_date
      ? String(existingStudent.office_decision_date).slice(0, 10)
      : '';

    const derivedAge = calculateAgeFromDob(formattedDob);

    setIsEditing(true);
    setFormData({
      ...EMPTY_FORM_STATE,
      ...existingStudent,
      id: existingStudent.id,
      title_prefix: existingStudent.title_prefix || '',
      first_name: existingStudent.first_name || '',
      last_name: existingStudent.last_name || '',
      email: existingStudent.email || '',
      course: existingStudent.course || '',
      batch: existingStudent.batch || '',
      district: existingStudent.district || '',
      phone: existingStudent.phone || '',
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

  // Fetch all students for Admin/Faculty, or fetch only the logged-in user's own student profile
  const fetchStudents = useCallback(async () => {
    if (!currentUser) {
      setRows([]);
      setOwnStudentRecord(null);
      return;
    }

    if (['admin', 'faculty'].includes(userRole)) {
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
        if (data.student) {
          setOwnStudentRecord(data.student);
          setRows([data.student]);
          loadExistingProfileForEdit(data.student);
        } else {
          setOwnStudentRecord(null);
          setRows([]);
        }
      }
    } catch (err) {
      console.error('Error fetching own student profile:', err);
    }
  }, [currentUser, userRole, authorizedApiFetch, loadExistingProfileForEdit]);

  // Refresh student records whenever the logged-in user changes
  useEffect(() => {
    if (currentUser) {
      fetchStudents();
    }
  }, [currentUser, fetchStudents]);

  // Look up a student's/guest's existing profile by phone and/or first name
  const lookupOwnProfile = useCallback(
    async ({ phone = '', first_name = '' } = {}) => {
      if (!currentUser || ['admin', 'faculty'].includes(userRole)) return null;
      try {
        const params = new URLSearchParams();
        if (phone) params.set('phone', phone);
        if (first_name) params.set('first_name', first_name);
        const queryStr = params.toString();
        const res = await authorizedApiFetch(
          `/api/students/me${queryStr ? `?${queryStr}` : ''}`
        );
        if (!res.ok) return null;
        const data = await res.json();
        if (data.student) {
          setOwnStudentRecord(data.student);
          setRows([data.student]);
          return data.student;
        }
        return null;
      } catch (err) {
        console.error('Error looking up student profile:', err);
        return null;
      }
    },
    [currentUser, userRole, authorizedApiFetch]
  );

  // Auto-lookup an existing profile once a 10-digit phone number is entered
  useEffect(() => {
    if (!currentUser || ['admin', 'faculty'].includes(userRole)) return;
    const digits = String(formData.phone || '').replace(/\D/g, '');
    if (digits.length === 10 && rows.length === 0) {
      lookupOwnProfile({ phone: digits, first_name: formData.first_name || '' });
    }
  }, [formData.phone, formData.first_name, currentUser, userRole, rows.length, lookupOwnProfile]);

  // Admin action: admit a registered student into a batch (and optional course)
  const handleAdmitStudentToBatch = async (studentId, { batch, course }) => {
    if (userRole !== 'admin') {
      alert('Only Admin users can admit students into a batch.');
      return;
    }

    if (!batch || !String(batch).trim()) {
      alert('Please select a Batch before admitting the student.');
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
      alert(
        `Student admitted to ${data.student?.batch || batch} successfully! They can now access admitted student pages in CBC Manager.`
      );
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
    setToken(activeToken);
    setCurrentUser(user);
    setOwnStudentRecord(null);

    const role = (
      user?.role || (user?.is_anonymous ? 'anonymous' : 'student')
    ).toLowerCase();

    if (role === 'anonymous') {
      setIsEditing(false);
      setFormData(EMPTY_FORM_STATE);
      setActiveScreen('creation');
    } else if (role === 'student') {
      setIsEditing(false);
      setFormData({
        ...EMPTY_FORM_STATE,
        email: user?.email || '',
        first_name: user?.full_name || '',
      });
      setActiveScreen('creation');
    } else {
      setActiveScreen('creation');
    }
  };

  // Navigate between screens, redirecting unauthenticated users to login for protected routes
  const handleScreenChange = (screenName) => {
    if (!PUBLIC_SCREENS.includes(screenName) && !currentUser) {
      setActiveScreen('login');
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
    setToken('');
    setCurrentUser(null);
    setOwnStudentRecord(null);
    setRows([]);
    setIsEditing(false);
    setFormData(EMPTY_FORM_STATE);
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
        permanent_address: '',
        town: '',
        city: '',
        state: '',
        country: '',
        pin_code: '',
        nationality: '',
        father_name: '',
        mother_name: '',
        marital_status: '',
        spouse_name: '',
        spouse_occupation: '',
        children_count: '0',
        occupation: '',
      };
    }

    const hasSpouse = ['Married', 'Engaged'].includes(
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
      !targetData.batch ||
      !targetData.course ||
      !String(targetData.district || '').trim() ||
      !hasPhoto ||
      !hasDocument
    ) {
      alert(
        'Please fill in all mandatory fields: Title, First Name, Valid Phone Number (at least 7 digits), Course, Batch, District, Passport Photo, and Supporting Document.'
      );
      return;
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
          if (checkData.exists && checkData.student) {
            const existingName = [
              checkData.student.title_prefix,
              checkData.student.first_name,
              checkData.student.last_name,
            ]
              .filter(Boolean)
              .join(' ')
              .trim();

            if (['anonymous', 'student'].includes(userRole)) {
              setOwnStudentRecord(checkData.student);
              setRows([checkData.student]);
              loadExistingProfileForEdit(checkData.student);
              alert(
                `Existing profile found for "${existingName}" (Phone: ${checkData.student.phone}). Your saved record is now shown in the grid below and loaded into the form for editing.`
              );
            } else {
              alert(
                `Student profile already exists for "${existingName}" with phone "${checkData.student.phone}" (ID: ${checkData.student.id}, Batch: ${checkData.student.batch || 'N/A'}).`
              );
            }
            return;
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
        fd.append('email', targetData.email || '');
        fd.append('course', targetData.course || '');
        fd.append('batch', targetData.batch || '');
        fd.append('interest', JSON.stringify(targetData.interest || []));

        // Append extended Admission Details fields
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
          email: targetData.email || '',
          course: targetData.course || '',
          batch: targetData.batch || '',
          ...extendedFields,
          ...officeUseFields,
          interest: targetData.interest || [],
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
        if (
          response.status === 409 &&
          errData.existingStudent &&
          ['anonymous', 'student'].includes(userRole)
        ) {
          setOwnStudentRecord(errData.existingStudent);
          setRows([errData.existingStudent]);
          loadExistingProfileForEdit(errData.existingStudent);
          alert(
            `${errData.error}\n\nYour existing saved profile is displayed in the grid below and loaded into the form for editing.`
          );
          return;
        }
        throw new Error(errData.error || 'Failed to save student');
      }

      const savedRecord = await response.json();

      if (['anonymous', 'student'].includes(userRole)) {
        setOwnStudentRecord(savedRecord);
        setRows([savedRecord]);
        loadExistingProfileForEdit(savedRecord);
      } else {
        await fetchStudents();
        setIsEditing(false);
        setFormData(EMPTY_FORM_STATE);
      }

      alert(
        isUpdate
          ? 'Student record updated successfully!'
          : 'Student profile created successfully! Your record is shown in the grid below where you can edit it anytime.'
      );
    } catch (err) {
      console.error('Error saving student:', err);
      alert(err.message || 'Error saving student.');
    }
  };

  // Load a selected student row into the form and navigate to the target screen
  const handleEdit = async (row, targetScreen = 'creation') => {
    if (!['admin', 'faculty', 'student', 'anonymous'].includes(userRole)) {
      alert('You do not have permission to edit student records.');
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
          setFormData(EMPTY_FORM_STATE);
        }
      } catch (err) {
        console.error('Error deleting student:', err);
        alert(err.message || 'Error deleting student.');
      }
    }
  };

  const isManagerScreen = !PUBLIC_SCREENS.includes(activeScreen);

  // Reusable restricted-access view for roles or admission states lacking screen access
  const renderAccessDenied = (requiredRolesLabel) => (
    <div className="cbc-access-denied-card">
      <h2 className="cbc-access-denied-title">Access Restricted</h2>
      <p>
        Your current role is <strong>{userRole.toUpperCase()}</strong>
        {userRole === 'student' && !isBatchAdmitted ? ' (Pending Admin Batch Admission)' : ''}.
        This screen is restricted to <strong>{requiredRolesLabel}</strong>.
      </p>
      {userRole === 'student' && !isBatchAdmitted && (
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
                  : ' • Pending Batch Admission'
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
          />
        )}
      </div>

      {/* Main screen router */}
      <main className="container">
        {activeScreen === 'home' ? (
          <HomeScreen setActiveScreen={handleScreenChange} />
        ) : activeScreen === 'courses' ? (
          <CoursesScreen />
        ) : activeScreen === 'batches' ? (
          <BatchesScreen setCurrentScreen={handleScreenChange} />
        ) : activeScreen === 'contact' ? (
          <ContactScreen />
        ) : activeScreen === 'leadership' ? (
          <LeadershipScreen />
        ) : activeScreen === 'donate' ? (
          <DonateScreen />
        ) : activeScreen === 'login' ? (
          <Login
            currentUser={currentUser}
            onLoginSuccess={handleLoginSuccess}
          />
        ) : currentUser ? (
          <>
            {/* Section 1: Student Profile Creation & Directory */}
            {activeScreen === 'creation' &&
              (canAccessScreen('creation') ? (
                <StudentFormScreen
                  formData={formData}
                  setFormData={setFormData}
                  isEditing={isEditing}
                  handleSubmit={handleSubmit}
                  handleFileChange={handleFileChange}
                  handleChange={handleChange}
                  rows={rows}
                  handleEdit={(row) => handleEdit(row, 'creation')}
                  handleDelete={handleDelete}
                  handleAdmitStudentToBatch={handleAdmitStudentToBatch}
                  setIsEditing={setIsEditing}
                  currentUser={currentUser}
                  lookupOwnProfile={lookupOwnProfile}
                />
              ) : (
                renderAccessDenied('Admin, Faculty, Registered Students, or Guests')
              ))}

            {/* Section 2: Academic Evaluations & Devotions */}
            {activeScreen === 'academics' &&
              (canAccessScreen('academics') ? (
                <AcademicEvaluationsScreen
                  formData={formData}
                  setFormData={setFormData}
                  handleSubmit={handleSubmit}
                  rows={rows}
                  handleEdit={(row) => handleEdit(row, 'academics')}
                  currentUser={currentUser}
                  authorizedApiFetch={authorizedApiFetch}
                />
              ) : (
                renderAccessDenied('Admin, Faculty, or Batch-Admitted Students')
              ))}

            {/* Section 3: Examination Scores & Online Exam Portal */}
            {activeScreen === 'examinationScore' &&
              (canAccessScreen('examinationScore') ? (
                <ExaminationScoreScreen
                  currentUser={currentUser}
                  authorizedApiFetch={authorizedApiFetch}
                />
              ) : (
                renderAccessDenied('Admin, Faculty, or Registered Students')
              ))}

            {/* Section 4: Campus Accommodation & Stay Calendar */}
            {activeScreen === 'stayCalendar' &&
              (canAccessScreen('stayCalendar') ? (
                <StayCalendarScreen
                  rows={rows}
                  refreshStudents={fetchStudents}
                  handleEdit={handleEdit}
                  calendarFilterDate={calendarFilterDate}
                  setCalendarFilterDate={setCalendarFilterDate}
                  currentUser={currentUser}
                  authorizedApiFetch={authorizedApiFetch}
                  isBatchAdmitted={isBatchAdmitted}
                />
              ) : (
                renderAccessDenied('Admin, Faculty, or Batch-Admitted Students')
              ))}

            {/* Section 5: Semester Fee Plans & Installment Payments */}
            {activeScreen === 'fees' &&
              (canAccessScreen('fees') ? (
                <FeePaymentsScreen
                  userRole={userRole}
                  currentUser={currentUser}
                  ownStudentRecord={ownStudentRecord}
                  authorizedApiFetch={authorizedApiFetch}
                />
              ) : (
                renderAccessDenied('Admin, Faculty, Batch-Admitted Students, or Guests')
              ))}

            {/* Section 6: Faculty Resources & Student Distribution (DB-driven Courses & Subjects) */}
            {activeScreen === 'facultyResources' &&
              (canAccessScreen('facultyResources') ? (
                <FacultyResourcesScreen
                  rows={rows}
                  currentUser={currentUser}
                  authorizedApiFetch={authorizedApiFetch}
                />
              ) : (
                renderAccessDenied('Faculty or Admin')
              ))}
          </>
        ) : (
          <Login onLoginSuccess={handleLoginSuccess} />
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
  );
}

/**
 * Root Application Wrapper
 * Provides global Authentication (`AuthProvider`) and Database-Driven
 * Courses/Sections/Subjects (`CurriculumProvider`) to all screens.
 */
export default function AppWithAuth() {
  return (
    <AuthProvider>
      <CurriculumProvider>
        <App />
      </CurriculumProvider>
    </AuthProvider>
  );
}