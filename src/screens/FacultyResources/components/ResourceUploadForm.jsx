/**
 * ============================================================================
 * ResourceUploadForm — Course & Miscellaneous File Upload Card
 * ============================================================================
 */

import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  useCurriculum,
  normalizeCourseKey,
  getCourseCodeFromRecord,
} from '../../../context/CurriculumContext';
import CourseSubjectSelector from '../../../components/common/CourseSubjectSelector';
import {
  MAX_FILE_SIZE_MB,
  MAX_FILE_SIZE_BYTES,
  MISC_CATEGORIES,
  MISC_SUBJECT_PREFIX,
  formatBytes,
} from '../utils/resourceShareUtils';

export default function ResourceUploadForm({
  students,
  uploading,
  attachFileToEmail,
  onToggleAttachFileToEmail,
  onUploadSubmit,
  onClearStatusBanner,
  onErrorBanner,
}) {
  const {
    courses,
    loading: loadingCurriculum,
    getYearSemestersByCourse,
  } = useCurriculum();

  const formFileInputRef = useRef(null);

  const [uploadScenario, setUploadScenario] = useState('COURSE_SUBJECT');
  const [title, setTitle] = useState('');
  const [course, setCourse] = useState('');
  const [yearSemester, setYearSemester] = useState('');
  const [batch, setBatch] = useState('ALL');
  const [subject, setSubject] = useState('');
  const [miscCategory, setMiscCategory] = useState(MISC_CATEGORIES[0].key);
  const [description, setDescription] = useState('');
  const [selectedFile, setSelectedFile] = useState(null);
  const [fileSizeWarning, setFileSizeWarning] = useState('');

  useEffect(() => {
    if (courses.length === 0) return;
    const firstCourseCode = getCourseCodeFromRecord(courses[0]);
    if (!course && firstCourseCode) {
      setCourse(firstCourseCode);
      const semOpts = getYearSemestersByCourse(firstCourseCode);
      if (semOpts.length > 0) setYearSemester(semOpts[0]);
    }
  }, [courses, course, getYearSemestersByCourse]);

  const availableBatches = useMemo(() => {
    const set = new Set();
    students.forEach((s) => {
      if (s.batch && String(s.batch).trim()) {
        set.add(String(s.batch).trim());
      }
    });
    return Array.from(set).sort();
  }, [students]);

  const matchingRecipients = useMemo(() => {
    return students.filter((stu) => {
      const email = String(stu.email || '').trim();
      if (!email || !email.includes('@')) return false;

      if (course && course !== 'ALL') {
        const targetKey = normalizeCourseKey(course);
        const stuKey = normalizeCourseKey(stu.course);
        const matchesCombined = targetKey
          .split(/[&,/]/)
          .map((p) => p.trim())
          .includes(stuKey);
        if (stuKey !== targetKey && !matchesCombined) return false;
      }

      if (batch !== 'ALL') {
        if (String(stu.batch || '').trim().toUpperCase() !== batch.toUpperCase()) {
          return false;
        }
      }
      return true;
    });
  }, [students, course, batch]);

  const handleScenarioSwitch = (nextScenario) => {
    setUploadScenario(nextScenario);
    onClearStatusBanner();
    if (nextScenario === 'COURSE_SUBJECT') {
      const firstCourseCode =
        course && course !== 'ALL'
          ? course
          : courses[0]
          ? getCourseCodeFromRecord(courses[0])
          : '';
      setCourse(firstCourseCode);
      setSubject('');
      const semOpts = getYearSemestersByCourse(firstCourseCode);
      setYearSemester(semOpts[0] || 'General / All Semesters');
    } else {
      setCourse('ALL');
      setYearSemester('General / All Semesters');
      setMiscCategory(MISC_CATEGORIES[0].key);
    }
  };

  const handleCourseChange = (nextCourse) => {
    setCourse(nextCourse);
    setSubject('');
    const semOpts = getYearSemestersByCourse(nextCourse);
    if (semOpts.length > 0) setYearSemester(semOpts[0]);
    onClearStatusBanner();
  };

  const handleFileSelect = (e) => {
    const file = e.target.files?.[0] || null;
    if (!file) {
      setSelectedFile(null);
      setFileSizeWarning('');
      return;
    }

    if (file.size > MAX_FILE_SIZE_BYTES) {
      const msg = `"${file.name}" is ${formatBytes(
        file.size
      )}, which exceeds the ${MAX_FILE_SIZE_MB} MB limit. Please compress or choose a smaller file.`;
      setSelectedFile(null);
      setFileSizeWarning(msg);
      onErrorBanner(msg);
      e.target.value = '';
      return;
    }

    setSelectedFile(file);
    setFileSizeWarning('');
    onClearStatusBanner();
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (fileSizeWarning) {
      onErrorBanner(fileSizeWarning);
      return;
    }
    if (!selectedFile) {
      onErrorBanner('Please select a valid file (max 25 MB) before uploading.');
      return;
    }
    if (uploadScenario === 'COURSE_SUBJECT' && !subject.trim()) {
      onErrorBanner('Please select a Subject from the database list before uploading.');
      return;
    }

    const effectiveSubject =
      uploadScenario === 'COURSE_SUBJECT'
        ? subject.trim()
        : `${MISC_SUBJECT_PREFIX}${miscCategory}`;
    const effectiveYearSem =
      uploadScenario === 'COURSE_SUBJECT'
        ? yearSemester || 'General / All Semesters'
        : 'General / All Semesters';

    const formData = new FormData();
    formData.append('title', title.trim() || selectedFile.name);
    formData.append('course', course);
    formData.append('year_semester', effectiveYearSem);
    formData.append('batch', batch);
    formData.append('subject', effectiveSubject);
    formData.append('description', description);
    formData.append('file', selectedFile);

    const locationLabel =
      uploadScenario === 'COURSE_SUBJECT'
        ? `${course} • ${subject.trim()}`
        : `Miscellaneous • ${miscCategory}`;

    await onUploadSubmit({
      formData,
      file: selectedFile,
      locationLabel,
      onReset: () => {
        setTitle('');
        setSubject('');
        setDescription('');
        setSelectedFile(null);
        setFileSizeWarning('');
        if (formFileInputRef.current) formFileInputRef.current.value = '';
      },
    });
  };

  return (
    <form onSubmit={handleSubmit} className="form-card fr-upload-card">
      <div className="fr-upload-header-row">
        <h3 className="fr-card-heading">Upload Resource File</h3>

        <div className="fr-scenario-tabs" role="tablist" aria-label="Upload Scenario">
          <button
            type="button"
            role="tab"
            aria-selected={uploadScenario === 'COURSE_SUBJECT'}
            className={`fr-scenario-tab ${
              uploadScenario === 'COURSE_SUBJECT' ? 'is-active' : ''
            }`}
            onClick={() => handleScenarioSwitch('COURSE_SUBJECT')}
          >
            📚 Course &amp; Subject Material
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={uploadScenario === 'MISCELLANEOUS'}
            className={`fr-scenario-tab ${
              uploadScenario === 'MISCELLANEOUS' ? 'is-active is-misc' : ''
            }`}
            onClick={() => handleScenarioSwitch('MISCELLANEOUS')}
          >
            🗂️ Miscellaneous / General File
          </button>
        </div>
      </div>

      <div className="fr-form-grid">
        <div className="fr-field">
          <label htmlFor="fr-doc-title">Document Title *</label>
          <input
            id="fr-doc-title"
            type="text"
            placeholder={
              uploadScenario === 'COURSE_SUBJECT'
                ? 'e.g. Unit 1 Study Notes'
                : 'e.g. Semester Exam Timetable 2026'
            }
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              onClearStatusBanner();
            }}
            required
          />
        </div>

        {uploadScenario === 'COURSE_SUBJECT' ? (
          <CourseSubjectSelector
            course={course}
            onCourseChange={handleCourseChange}
            subject={subject}
            onSubjectChange={(val) => {
              setSubject(val);
              onClearStatusBanner();
            }}
            yearSemester={yearSemester}
            onYearSemesterChange={setYearSemester}
            required
          />
        ) : (
          <>
            <div className="fr-field">
              <label htmlFor="fr-misc-category">Miscellaneous Category *</label>
              <select
                id="fr-misc-category"
                value={miscCategory}
                onChange={(e) => setMiscCategory(e.target.value)}
              >
                {MISC_CATEGORIES.map((cat) => (
                  <option key={cat.key} value={cat.key}>
                    {cat.key}
                  </option>
                ))}
              </select>
            </div>

            <CourseSubjectSelector
              course={course}
              onCourseChange={setCourse}
              includeAllCourses
              required={false}
            />
          </>
        )}

        <div className="fr-field">
          <label htmlFor="fr-doc-batch">Target Batch</label>
          <select
            id="fr-doc-batch"
            value={batch}
            onChange={(e) => setBatch(e.target.value)}
          >
            <option value="ALL">All Batches</option>
            {availableBatches.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>
        </div>

        <div className="fr-field">
          <label htmlFor="faculty-doc-file-input">
            Select File (Max {MAX_FILE_SIZE_MB} MB) *
          </label>
          <input
            ref={formFileInputRef}
            id="faculty-doc-file-input"
            type="file"
            accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt,.csv,image/*"
            className={fileSizeWarning ? 'fr-input-error' : ''}
            onChange={handleFileSelect}
            required
          />
          {fileSizeWarning && (
            <span className="fr-field-warning" role="alert">
              ⚠ {fileSizeWarning}
            </span>
          )}
          {selectedFile && !fileSizeWarning && (
            <span className="fr-field-ok">
              ✓ Ready: {selectedFile.name} ({formatBytes(selectedFile.size)})
            </span>
          )}
        </div>

        <div className="fr-field fr-field-span2">
          <label htmlFor="fr-doc-notes">Message / Instructions for Students</label>
          <textarea
            id="fr-doc-notes"
            rows={2}
            placeholder="Write instructions to include in the email and WhatsApp message..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </div>
      </div>

      <div className="fr-upload-footer">
        <div className="fr-recipient-summary">
          <span className="fr-recipient-pill">
            Matching Student Emails: <strong>{matchingRecipients.length}</strong>
          </span>
          <label className="fr-attach-toggle">
            <input
              type="checkbox"
              checked={attachFileToEmail}
              onChange={(e) => onToggleAttachFileToEmail(e.target.checked)}
            />
            <span>Attach file directly to SMTP emails</span>
          </label>
        </div>

        <button
          type="submit"
          className="fr-primary-btn"
          disabled={uploading || loadingCurriculum || Boolean(fileSizeWarning)}
        >
          {uploading
            ? 'Uploading File...'
            : uploadScenario === 'COURSE_SUBJECT'
            ? 'Upload Subject Material'
            : 'Upload Miscellaneous File'}
        </button>
      </div>
    </form>
  );
}