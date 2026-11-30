import React, { useState, useEffect } from 'react';
import './App.css';
import Navbar from './components/Navbar';
import HomeScreen from './screens/Home/HomeScreen';
import StudentFormScreen from './screens/StudentDetail/StudentFormScreen';
import AcademicEvaluationsScreen from './screens/AcademicEvaluations/AcademicEvaluationsScreen';
import ExaminationScoreScreen from './screens/ExaminationScoreScreen/ExaminationScoreScreen';
import CoursesScreen from './screens/Courses/CoursesScreen';
import ContactScreen from './screens/Contact/ContactScreen';
import LeadershipScreen from './screens/Leadership/LeadershipScreen';
import DonateScreen from './screens/Donate/DonateScreen';
import StayCalendarScreen from './screens/PostGraduationStayDetails/StayCalendarScreen';

import Header from './components/Header';
import Footer, { scrollToSectionWithRetry } from './components/Footer';
import FloatingSocialBar from './components/FloatingSocialBar';
import FlashAnnouncement from './components/FlashAnnouncement';
import LoginView from './screens/Login/LoginView';
import BatchesScreen from './screens/Batches/BatchesScreen';
import AdmissionsPopup from './components/AdmissionsPopup';

import { apiFetch } from './utils/api';

const PUBLIC_SCREENS = [
  'home',
  'courses',
  'batches',
  'contact',
  'leadership',
  'donate',
  'login',
];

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
  evaluations: [],
};

function App() {
  const [currentUser, setCurrentUser] = useState(() => {
    const saved = localStorage.getItem('cbc_user');
    return saved ? JSON.parse(saved) : null;
  });

  const [rows, setRows] = useState([]);
  const [formData, setFormData] = useState(EMPTY_FORM_STATE);
  const [isEditing, setIsEditing] = useState(false);
  const [activeScreen, setActiveScreen] = useState('home');
  const [calendarFilterDate, setCalendarFilterDate] = useState('');

  const fetchStudents = async () => {
    try {
      const res = await apiFetch('/api/students');
      if (!res.ok) throw new Error('Failed to fetch students');
      const data = await res.json();
      setRows(Array.isArray(data) ? [...data] : []);
    } catch (err) {
      console.error('Error fetching students:', err);
    }
  };

  useEffect(() => {
    if (currentUser) {
      fetchStudents();
    }
  }, [currentUser]);

  const handleScreenChange = (screenName) => {
    if (!PUBLIC_SCREENS.includes(screenName) && !currentUser) {
      setActiveScreen('login');
      return;
    }
    setActiveScreen(screenName);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleFooterNavigate = (item) => {
    if (!item || !item.screen) return;
    handleScreenChange(item.screen);

    if (item.hash) {
      scrollToSectionWithRetry(item.hash);
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('cbc_user');
    setCurrentUser(null);
    setActiveScreen('home');
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleFileChange = (e, docType = null) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (docType === 'aadhar') {
      setFormData((prev) => ({
        ...prev,
        aadhar_card: file,
        education_document: null,
      }));
      return;
    }

    if (docType === 'education') {
      setFormData((prev) => ({
        ...prev,
        education_document: file,
        aadhar_card: null,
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

  const handleSubmit = async (e, customPayload = null) => {
    if (e && typeof e.preventDefault === 'function') {
      e.preventDefault();
    }

    const targetData = customPayload || formData;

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
      !targetData.first_name ||
      !targetData.batch ||
      !targetData.course ||
      !targetData.district ||
      !hasPhoto ||
      !hasDocument
    ) {
      alert(
        'Please fill in all mandatory fields: Title, First Name, Course, Batch, District, Passport Photo, and Supporting Document.'
      );
      return;
    }

    const hasFileUpload =
      targetData.photo instanceof File ||
      targetData.aadhar_card instanceof File ||
      targetData.education_document instanceof File;

    const isUpdate = Boolean(targetData.id && Number(targetData.id) > 0);
    const endpoint = isUpdate ? `/api/students/${targetData.id}` : '/api/students';
    const method = isUpdate ? 'PUT' : 'POST';

    try {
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

        response = await apiFetch(endpoint, {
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
          interest: targetData.interest || [],
          photo_url: targetData.photo_url || targetData.photoUrl || null,
          aadhar_card_url: targetData.aadhar_card_url || null,
          education_doc_url: targetData.education_doc_url || null,
        };

        response = await apiFetch(endpoint, {
          method,
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(cleanStudentPayload),
        });
      }

      if (!response.ok) throw new Error('Failed to save student');

      await fetchStudents();
      setIsEditing(false);
      setFormData(EMPTY_FORM_STATE);
      alert(
        isUpdate
          ? 'Student record updated successfully!'
          : 'Student created successfully!'
      );
    } catch (err) {
      console.error('Error saving student:', err);
      alert('Error saving student.');
    }
  };

  const handleEdit = async (row, targetScreen = 'creation') => {
    setIsEditing(true);
    let parsedInterest = [];
    if (Array.isArray(row.interest)) {
      parsedInterest = row.interest;
    } else if (typeof row.interest === 'string' && row.interest.trim() !== '') {
      try {
        parsedInterest = JSON.parse(row.interest);
      } catch (e) {
        parsedInterest = row.interest
          .split(',')
          .map((i) => i.trim())
          .filter(Boolean);
      }
    }

    setFormData({
      ...EMPTY_FORM_STATE,
      ...row,
      title_prefix: row.title_prefix || '',
      interest: parsedInterest,
      photo: null,
      aadhar_card: null,
      education_document: null,
    });

    setActiveScreen(targetScreen);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDelete = async (id) => {
    if (window.confirm(`Are you sure you want to delete student ID: ${id}?`)) {
      try {
        const response = await apiFetch(`/api/students/${id}`, {
          method: 'DELETE',
        });
        if (!response.ok) throw new Error('Failed to delete student');

        await fetchStudents();
        if (formData.id === id) {
          setIsEditing(false);
          setFormData(EMPTY_FORM_STATE);
        }
      } catch (err) {
        console.error('Error deleting student:', err);
        alert('Error deleting student.');
      }
    }
  };

  const isManagerScreen = !PUBLIC_SCREENS.includes(activeScreen);

  return (
    <div className="app-layout">
      <FloatingSocialBar />

      <div className="sticky-top-all-container">
        <Navbar
          activeScreen={activeScreen}
          setCurrentScreen={handleScreenChange}
        />
        <FlashAnnouncement />

        {currentUser && (
          <div
            style={{
              background: '#1e3a8a',
              color: '#fff',
              padding: '6px 20px',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              fontSize: '13px',
            }}
          >
            <span>
              👤 Logged in as: <b>{currentUser.email}</b> (
              {currentUser.role.toUpperCase()})
            </span>
            <button
              onClick={handleLogout}
              style={{
                background: '#dc2626',
                color: '#fff',
                border: 'none',
                padding: '3px 10px',
                borderRadius: '4px',
                cursor: 'pointer',
                fontSize: '12px',
              }}
            >
              Logout
            </button>
          </div>
        )}

        {isManagerScreen && currentUser && (
          <Header
            activeScreen={activeScreen}
            setActiveScreen={handleScreenChange}
          />
        )}
      </div>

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
          <LoginView
            onLoginSuccess={(user) => {
              setCurrentUser(user);
              setActiveScreen('creation');
            }}
          />
        ) : currentUser ? (
          <>
            {activeScreen === 'creation' && (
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
                setIsEditing={setIsEditing}
              />
            )}
            {activeScreen === 'academics' && (
              <AcademicEvaluationsScreen
                formData={formData}
                setFormData={setFormData}
                handleSubmit={handleSubmit}
                rows={rows}
                handleEdit={(row) => handleEdit(row, 'academics')}
              />
            )}
            {activeScreen === 'examinationScore' && (
              <ExaminationScoreScreen
                formData={formData}
                setFormData={setFormData}
                handleSubmit={handleSubmit}
                rows={rows}
                handleEdit={(row) => handleEdit(row, 'examinationScore')}
              />
            )}
            {activeScreen === 'stayCalendar' && (
              <StayCalendarScreen
                rows={rows}
                refreshStudents={fetchStudents}
                handleEdit={handleEdit}
                calendarFilterDate={calendarFilterDate}
                setCalendarFilterDate={setCalendarFilterDate}
              />
            )}
          </>
        ) : (
          <LoginView
            onLoginSuccess={(user) => {
              setCurrentUser(user);
              setActiveScreen('creation');
            }}
          />
        )}
      </main>

      <AdmissionsPopup
        onExploreCourses={() => handleScreenChange('courses')}
      />

      <Footer
        setActiveScreen={handleScreenChange}
        onNavigate={handleFooterNavigate}
      />
    </div>
  );
}

export default App;