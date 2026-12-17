/**
 * ============================================================================
 * @file src/screens/ExaminationScoreScreen/MasterScoreSheet.jsx
 * @description Student & Staff Examination Score Report & Master Roster.
 *              - Supports switching across all courses (or viewing all courses)
 *                with dynamic Year/Semester pills, Batch filter, and Search.
 *              - Resiliently matches exam submissions by student ID, email,
 *                roll number, or normalized name, and matches subjects by key
 *                or normalized title.
 *              - Renders Year & Semester Grid Cards matching MasterScoreSheet.css
 *                with per-student PDF & Answer Sheet PDF downloads, plus a
 *                dedicated card for Faculty / Admin preview attempts.
 * ============================================================================
 */

import React, { useState, useMemo, useEffect } from 'react';
import {
  calculatePercentage,
  findSubmissionForSubject,
  formatCanonicalYearSemLabel,
  formatStudentFullName,
  isBtcCourse,
  isClosedHistoricalBatch,
  isUnassignedBatchValue,
  normalizeYearSemKey,
  resolveCourseTrackKey,
} from './ExaminationHelpers';
import {
  exportMasterScoreSheetPdf,
  exportStudentAnswerSheetPdf,
  exportStudentScoreReportPdf,
} from './ExamAnswerSheetPdf';
import './MasterScoreSheet.css';

const BANNER_TONES = ['tone-blue', 'tone-teal', 'tone-amber', 'tone-indigo'];

const normalizeIdentifier = (val) =>
  String(val || '')
    .trim()
    .toLowerCase()
    .replace(/^(bro\.|sis\.|rev\.|pr\.|pastor)\s*/i, '')
    .replace(/\s+/g, ' ');

function matchSubjectSubmission(studentSubs, sub) {
  if (!Array.isArray(studentSubs) || studentSubs.length === 0) return null;

  // 1. Primary helper match
  const direct = findSubmissionForSubject(studentSubs, sub);
  if (direct) return direct;

  // 2. Fallback normalized key / title match (handles bilingual or slightly altered titles)
  const targetKey = normalizeIdentifier(sub.subject_key);
  const targetName = normalizeIdentifier(sub.subject_name);

  return (
    studentSubs.find((s) => {
      const sKey = normalizeIdentifier(s.subject_key);
      const sName = normalizeIdentifier(s.subject_name || s.subject);
      if (targetKey && sKey && targetKey === sKey) return true;
      if (targetName && sName) {
        if (
          sName === targetName ||
          sName.includes(targetName) ||
          targetName.includes(sName)
        ) {
          return true;
        }
      }
      return false;
    }) || null
  );
}

export default function MasterScoreSheet({
  currentUser,
  studentProfile,
  courses = [],
  sectionsByTrack = {},
  subjectsByTrack = {},
  submissions = [],
  students = [],
  selectedCourseTrack = 'btc',
  onCourseChange,
  onRefresh,
}) {
  const userRole = (
    currentUser?.role || (currentUser?.is_anonymous ? 'anonymous' : '')
  ).toLowerCase();
  const isStaff = ['admin', 'faculty'].includes(userRole);

  const [activeTrack, setActiveTrack] = useState(() =>
    String(selectedCourseTrack || courses[0]?.track_key || 'btc').toLowerCase()
  );
  const [selectedSectionKey, setSelectedSectionKey] = useState('ALL');
  const [selectedBatchFilter, setSelectedBatchFilter] = useState('ALL');
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    if (selectedCourseTrack) {
      setActiveTrack(String(selectedCourseTrack).toLowerCase());
    }
  }, [selectedCourseTrack]);

  // Build available course tracks from `courses` prop + keys in `subjectsByTrack`
  const availableCourses = useMemo(() => {
    const map = new Map();
    courses.forEach((c) => {
      const key = String(c.track_key || '').toLowerCase();
      if (key) {
        map.set(key, {
          track_key: key,
          course_name: c.course_name || key.toUpperCase(),
        });
      }
    });
    Object.keys(subjectsByTrack || {}).forEach((rawKey) => {
      const key = String(rawKey || '').toLowerCase();
      if (key && !map.has(key)) {
        map.set(key, {
          track_key: key,
          course_name: key.toUpperCase().replace(/_/g, ' / '),
        });
      }
    });
    return Array.from(map.values());
  }, [courses, subjectsByTrack]);

  const effectiveTrackKey = useMemo(() => {
    if (!isStaff && studentProfile?.course && availableCourses.length > 0) {
      return resolveCourseTrackKey(studentProfile.course, availableCourses);
    }
    return activeTrack;
  }, [isStaff, studentProfile?.course, availableCourses, activeTrack]);

  const activeCourseObj = useMemo(() => {
    if (effectiveTrackKey === 'ALL') return null;
    return (
      availableCourses.find(
        (c) => String(c.track_key || '').toLowerCase() === effectiveTrackKey
      ) ||
      availableCourses[0] ||
      null
    );
  }, [availableCourses, effectiveTrackKey]);

  const courseDisplayName =
    effectiveTrackKey === 'ALL'
      ? 'All Courses'
      : (!isStaff && studentProfile?.course) ||
        activeCourseObj?.course_name ||
        effectiveTrackKey.toUpperCase();

  const showBatchColumn =
    effectiveTrackKey === 'ALL' ||
    isBtcCourse(courseDisplayName) ||
    isBtcCourse(effectiveTrackKey);

  // Merge sections for selected track (or all tracks when 'ALL' is chosen)
  const trackSections = useMemo(() => {
    if (effectiveTrackKey === 'ALL') {
      return availableCourses.flatMap((c) => {
        const secs = Array.isArray(sectionsByTrack[c.track_key])
          ? sectionsByTrack[c.track_key]
          : [];
        return secs.map((sec) => ({
          ...sec,
          section_key: `${c.track_key}::${sec.section_key}`,
          label: `${c.course_name} — ${formatCanonicalYearSemLabel(
            sec.label || sec.section_key
          )}`,
          badge_code: sec.badge_code || c.track_key.toUpperCase(),
        }));
      });
    }
    return Array.isArray(sectionsByTrack[effectiveTrackKey])
      ? sectionsByTrack[effectiveTrackKey]
      : [];
  }, [sectionsByTrack, effectiveTrackKey, availableCourses]);

  // Deduplicate Year / Sem filter options
  const uniqueScoreSemOptions = useMemo(() => {
    const map = new Map();
    trackSections.forEach((sec) => {
      const label = formatCanonicalYearSemLabel(sec?.label || sec?.section_key);
      const normKey = normalizeYearSemKey(label);
      if (!normKey || normKey === 'all semesters' || map.has(normKey)) {
        return;
      }
      map.set(normKey, {
        key: sec.section_key || normKey,
        normKey,
        label,
      });
    });
    return Array.from(map.values());
  }, [trackSections]);

  // Merge subjects for selected track (or all tracks)
  const trackSubjects = useMemo(() => {
    if (effectiveTrackKey === 'ALL') {
      return availableCourses.flatMap((c) => {
        const subs = Array.isArray(subjectsByTrack[c.track_key])
          ? subjectsByTrack[c.track_key]
          : [];
        return subs.map((sub) => ({
          ...sub,
          _trackKey: c.track_key,
          section_key: `${c.track_key}::${sub.section_key || 'general'}`,
          section_label: `${c.course_name} — ${formatCanonicalYearSemLabel(
            sub.section_label || sub.semester || 'General'
          )}`,
        }));
      });
    }
    return Array.isArray(subjectsByTrack[effectiveTrackKey])
      ? subjectsByTrack[effectiveTrackKey]
      : [];
  }, [subjectsByTrack, effectiveTrackKey, availableCourses]);

  const filteredSubjects = useMemo(() => {
    if (selectedSectionKey === 'ALL') return trackSubjects;
    const selectedNorm = normalizeYearSemKey(selectedSectionKey);
    return trackSubjects.filter((s) => {
      const sSecNorm = normalizeYearSemKey(s.section_key || '');
      const sSemNorm = normalizeYearSemKey(
        s.semester || s.section_label || ''
      );
      return (
        s.section_key === selectedSectionKey ||
        sSecNorm === selectedNorm ||
        sSemNorm === selectedNorm
      );
    });
  }, [trackSubjects, selectedSectionKey]);

  const selectedSemesterLabel = useMemo(() => {
    if (selectedSectionKey === 'ALL') return 'All Semesters & Years';
    const matched = uniqueScoreSemOptions.find(
      (sec) =>
        sec.key === selectedSectionKey ||
        sec.normKey === normalizeYearSemKey(selectedSectionKey)
    );
    return matched?.label || formatCanonicalYearSemLabel(selectedSectionKey);
  }, [selectedSectionKey, uniqueScoreSemOptions]);

  const handleCourseSelect = (newTrack) => {
    setActiveTrack(newTrack);
    setSelectedSectionKey('ALL');
    setSelectedBatchFilter('ALL');
    if (onCourseChange) {
      onCourseChange(newTrack);
    }
  };

  // Individual Student Grouped Score Breakdown
  const studentReportData = useMemo(() => {
    const targetEmail = (
      studentProfile?.email ||
      currentUser?.email ||
      ''
    )
      .trim()
      .toLowerCase();
    const targetRoll = String(
      studentProfile?.roll_number || studentProfile?.student_id || ''
    )
      .trim()
      .toLowerCase();
    const targetName = normalizeIdentifier(
      formatStudentFullName(studentProfile) || currentUser?.full_name
    );

    const studentSubs = submissions.filter((sub) => {
      if (
        studentProfile?.id != null &&
        sub.student_id != null &&
        String(sub.student_id).trim() === String(studentProfile.id).trim()
      ) {
        return true;
      }
      const subEmail = String(sub.email || sub.student_email || '')
        .trim()
        .toLowerCase();
      if (targetEmail && subEmail && subEmail === targetEmail) {
        return true;
      }
      const subRoll = String(sub.roll_number || '')
        .trim()
        .toLowerCase();
      if (targetRoll && subRoll && subRoll === targetRoll) {
        return true;
      }
      const subName = normalizeIdentifier(sub.student_name || sub.full_name);
      if (targetName && subName && subName === targetName) {
        return true;
      }
      return false;
    });

    let earnedTotal = 0;
    let maxTotal = 0;

    const sectionMap = new Map();
    trackSections.forEach((sec) => {
      const cleanLabel = formatCanonicalYearSemLabel(sec.label || sec.section_key);
      sectionMap.set(sec.section_key, {
        semCode:
          sec.badge_code || String(sec.section_key || 'SEM').toUpperCase(),
        semLabel: cleanLabel,
        items: [],
      });
    });

    filteredSubjects.forEach((sub) => {
      const secKey = sub.section_key || 'general';
      if (!sectionMap.has(secKey)) {
        sectionMap.set(secKey, {
          semCode: sub.section_badge || 'SEM',
          semLabel: formatCanonicalYearSemLabel(
            sub.section_label || sub.semester || 'Subjects'
          ),
          items: [],
        });
      }

      const matchedSub = matchSubjectSubmission(studentSubs, sub);
      if (!matchedSub) {
        sectionMap.get(secKey).items.push({
          subjectName: sub.subject_name,
          credits: sub.credit_hours || '—',
          score: null,
          totalMarks: null,
          percentage: null,
          status: 'Not Attempted',
          submission: null,
        });
      } else {
        const sVal = Number(matchedSub.score) || 0;
        const tVal = Number(matchedSub.total_marks) || 0;
        const pct = calculatePercentage(sVal, tVal);
        earnedTotal += sVal;
        maxTotal += tVal;

        sectionMap.get(secKey).items.push({
          subjectName: sub.subject_name,
          credits: sub.credit_hours || '—',
          score: sVal,
          totalMarks: tVal,
          percentage: pct,
          status: pct >= 40 ? 'PASS' : 'NEEDS REVIEW',
          submission: matchedSub,
        });
      }
    });

    const groupedReport = Array.from(sectionMap.values()).filter(
      (grp) => grp.items.length > 0
    );

    return {
      groupedReport,
      earnedTotal,
      maxTotal,
      overallPercentage:
        maxTotal > 0 ? Math.round((earnedTotal / maxTotal) * 100) : 0,
    };
  }, [
    submissions,
    studentProfile,
    currentUser,
    trackSections,
    filteredSubjects,
  ]);

  // Staff Master Roster Records (Flat for PDF + Grouped by Year/Sem Grid Cards + Unlinked Preview Attempts)
  const masterRosterData = useMemo(() => {
    if (!isStaff) {
      return {
        subjectsWithMeta: [],
        records: [],
        semesterGrids: [],
        unlinkedSubmissions: [],
        batches: ['ALL'],
      };
    }

    const secLookup = new Map(
      trackSections.map((sec) => [sec.section_key, sec])
    );

    const subjectsWithMeta = filteredSubjects.map((sub) => {
      const sec = secLookup.get(sub.section_key);
      return {
        ...sub,
        _semCode: sec?.badge_code || 'SEM',
        _semLabel: formatCanonicalYearSemLabel(
          sec?.label || sub.section_label || sub.semester || 'General'
        ),
      };
    });

    const courseStudents = students.filter((stu) => {
      if (effectiveTrackKey === 'ALL') return true;
      const stuTrack = resolveCourseTrackKey(stu.course, availableCourses);
      return stuTrack === effectiveTrackKey;
    });

    const batchSet = new Set(['ALL']);
    courseStudents.forEach((stu) => {
      const rawBatch = String(stu.batch || '').trim();
      if (
        !isUnassignedBatchValue(rawBatch) &&
        !isClosedHistoricalBatch(rawBatch)
      ) {
        batchSet.add(rawBatch);
      }
    });

    const availableBatchList = Array.from(batchSet);

    const query = searchTerm.trim().toLowerCase();

    const filteredStudents = courseStudents.filter((stu) => {
      if (
        showBatchColumn &&
        selectedBatchFilter !== 'ALL' &&
        !isUnassignedBatchValue(selectedBatchFilter)
      ) {
        const stuBatch = String(stu.batch || '').trim();
        if (isUnassignedBatchValue(stuBatch) || stuBatch !== selectedBatchFilter) {
          return false;
        }
      }
      if (query) {
        const fullName = formatStudentFullName(stu).toLowerCase();
        const email = String(stu.email || '').toLowerCase();
        const roll = String(
          stu.roll_number || stu.student_id || ''
        ).toLowerCase();
        if (
          !fullName.includes(query) &&
          !email.includes(query) &&
          !roll.includes(query)
        ) {
          return false;
        }
      }
      return true;
    });

    const records = filteredStudents.map((stu) => {
      const stuEmail = String(stu.email || '').trim().toLowerCase();
      const stuRoll = String(stu.roll_number || stu.student_id || '')
        .trim()
        .toLowerCase();
      const stuNormName = normalizeIdentifier(formatStudentFullName(stu));

      const stuSubs = submissions.filter((sub) => {
        if (
          stu.id != null &&
          sub.student_id != null &&
          String(sub.student_id).trim() === String(stu.id).trim()
        ) {
          return true;
        }
        const subEmail = String(sub.email || sub.student_email || '')
          .trim()
          .toLowerCase();
        if (stuEmail && subEmail && subEmail === stuEmail) {
          return true;
        }
        const subRoll = String(sub.roll_number || '')
          .trim()
          .toLowerCase();
        if (stuRoll && subRoll && subRoll === stuRoll) {
          return true;
        }
        const subNormName = normalizeIdentifier(sub.student_name || sub.full_name);
        if (stuNormName && subNormName && subNormName === stuNormName) {
          return true;
        }
        return false;
      });

      let earned = 0;
      let max = 0;
      let attemptedCount = 0;

      const subjectScores = subjectsWithMeta.map((sub) => {
        const matched = matchSubjectSubmission(stuSubs, sub);
        if (!matched) {
          return { attempted: false, scoreText: '—', submission: null };
        }
        const sVal = Number(matched.score) || 0;
        const tVal = Number(matched.total_marks) || 0;
        earned += sVal;
        max += tVal;
        attemptedCount += 1;
        return {
          attempted: true,
          scoreText: `${sVal}/${tVal}`,
          percentage: calculatePercentage(sVal, tVal),
          submission: matched,
        };
      });

      const fullName = formatStudentFullName(stu) || 'Student';
      const initials = fullName
        .replace(/^(Bro\.|Sis\.|Rev\.|Pr\.)\s*/i, '')
        .split(/\s+/)
        .slice(0, 2)
        .map((w) => w[0]?.toUpperCase() || '')
        .join('');

      const cleanBatch = isUnassignedBatchValue(stu.batch)
        ? '—'
        : String(stu.batch).trim();

      return {
        id: stu.id || stuEmail || fullName,
        studentName: fullName,
        initials: initials || 'ST',
        courseName: stu.course || courseDisplayName,
        email: stu.email || '—',
        batch: cleanBatch,
        subjectScores,
        attemptedCount,
        earned,
        max,
        overallPct: max > 0 ? Math.round((earned / max) * 100) : null,
        rawSubmissions: stuSubs,
      };
    });

    // Identify any submissions not matched to an enrolled student (e.g., Faculty/Admin live portal preview attempts)
    const matchedSubmissionRefs = new Set(
      records.flatMap((rec) => rec.rawSubmissions)
    );
    const unlinkedSubmissions = submissions.filter((sub) => {
      if (matchedSubmissionRefs.has(sub)) return false;
      if (effectiveTrackKey !== 'ALL' && sub.course) {
        const subTrack = resolveCourseTrackKey(sub.course, availableCourses);
        if (subTrack && subTrack !== effectiveTrackKey) return false;
      }
      if (query) {
        const name = String(sub.student_name || sub.full_name || '').toLowerCase();
        const email = String(sub.email || sub.student_email || '').toLowerCase();
        const subj = String(sub.subject_name || sub.subject || '').toLowerCase();
        if (
          !name.includes(query) &&
          !email.includes(query) &&
          !subj.includes(query)
        ) {
          return false;
        }
      }
      return true;
    });

    // Group subjects into Year & Semester Grid Cards
    const gridMap = new Map();
    subjectsWithMeta.forEach((sub, globalSubIdx) => {
      const key = sub.section_key || sub._semLabel;
      if (!gridMap.has(key)) {
        gridMap.set(key, {
          key,
          semCode: sub._semCode,
          semLabel: sub._semLabel,
          trackKey:
            sub._trackKey ||
            resolveCourseTrackKey(
              sub.course || courseDisplayName,
              availableCourses
            ),
          subjects: [],
        });
      }
      gridMap.get(key).subjects.push({ ...sub, _globalSubIdx: globalSubIdx });
    });

    const semesterGrids = Array.from(gridMap.values()).map((grid, gIdx) => {
      const gridStudents =
        effectiveTrackKey === 'ALL'
          ? records.filter(
              (r) =>
                resolveCourseTrackKey(r.courseName, availableCourses) ===
                grid.trackKey
            )
          : records;

      const rows = gridStudents.map((rec) => {
        let gridEarned = 0;
        let gridMax = 0;
        const scores = grid.subjects.map((sub) => {
          const sc = rec.subjectScores[sub._globalSubIdx];
          if (sc?.attempted && sc.submission) {
            gridEarned += Number(sc.submission.score) || 0;
            gridMax += Number(sc.submission.total_marks) || 0;
          }
          return sc || { attempted: false, scoreText: '—', submission: null };
        });

        return {
          ...rec,
          gridScores: scores,
          gridEarned,
          gridMax,
          gridPct: gridMax > 0 ? Math.round((gridEarned / gridMax) * 100) : null,
        };
      });

      return {
        ...grid,
        toneClass: BANNER_TONES[gIdx % BANNER_TONES.length],
        rows,
      };
    });

    return {
      subjectsWithMeta,
      records,
      semesterGrids,
      unlinkedSubmissions,
      batches: availableBatchList,
    };
  }, [
    isStaff,
    trackSections,
    filteredSubjects,
    students,
    availableCourses,
    effectiveTrackKey,
    courseDisplayName,
    searchTerm,
    showBatchColumn,
    selectedBatchFilter,
    submissions,
  ]);

  useEffect(() => {
    if (
      selectedBatchFilter !== 'ALL' &&
      !masterRosterData.batches.includes(selectedBatchFilter)
    ) {
      setSelectedBatchFilter('ALL');
    }
  }, [masterRosterData.batches, selectedBatchFilter]);

  const studentDisplayName =
    formatStudentFullName(studentProfile) ||
    currentUser?.full_name ||
    currentUser?.email ||
    'Student';

  const handleDownloadIndividualStudentPdf = (rec) => {
    const stuTrack = resolveCourseTrackKey(rec.courseName, availableCourses);
    const stuSections = Array.isArray(sectionsByTrack[stuTrack])
      ? sectionsByTrack[stuTrack]
      : trackSections;
    const stuSubjects = Array.isArray(subjectsByTrack[stuTrack])
      ? subjectsByTrack[stuTrack]
      : trackSubjects;

    let earnedTotal = 0;
    let maxTotal = 0;
    const secMap = new Map();

    stuSections.forEach((sec) => {
      secMap.set(sec.section_key, {
        semCode: sec.badge_code || 'SEM',
        semLabel: formatCanonicalYearSemLabel(sec.label || sec.section_key),
        items: [],
      });
    });

    stuSubjects.forEach((sub) => {
      const secKey = sub.section_key || 'general';
      if (!secMap.has(secKey)) {
        secMap.set(secKey, {
          semCode: sub.section_badge || 'SEM',
          semLabel: formatCanonicalYearSemLabel(
            sub.section_label || sub.semester || 'Subjects'
          ),
          items: [],
        });
      }
      const matched = matchSubjectSubmission(rec.rawSubmissions || [], sub);
      if (!matched) {
        secMap.get(secKey).items.push({
          subjectName: sub.subject_name,
          credits: sub.credit_hours || '—',
          score: null,
          totalMarks: null,
          percentage: null,
          status: 'Not Attempted',
          submission: null,
        });
      } else {
        const sVal = Number(matched.score) || 0;
        const tVal = Number(matched.total_marks) || 0;
        const pct = calculatePercentage(sVal, tVal);
        earnedTotal += sVal;
        maxTotal += tVal;
        secMap.get(secKey).items.push({
          subjectName: sub.subject_name,
          credits: sub.credit_hours || '—',
          score: sVal,
          totalMarks: tVal,
          percentage: pct,
          status: pct >= 40 ? 'PASS' : 'NEEDS REVIEW',
          submission: matched,
        });
      }
    });

    exportStudentScoreReportPdf({
      studentName: rec.studentName,
      email: rec.email !== '—' ? rec.email : '',
      batch:
        rec.batch !== '—' && !isUnassignedBatchValue(rec.batch)
          ? rec.batch
          : '',
      courseName: rec.courseName || courseDisplayName,
      semesterFilterLabel: selectedSemesterLabel,
      groupedReport: Array.from(secMap.values()).filter(
        (g) => g.items.length > 0
      ),
      earnedTotal,
      maxTotal,
    });
  };

  return (
    <div className="master-score-sheet-wrapper">
      {/* Top Header & Filter Controls */}
      <div className="master-score-header-bar">
        <div className="master-score-heading-block">
          <div className="master-score-title-row">
            <h3 className="master-score-title">
              {courseDisplayName} —{' '}
              {isStaff
                ? 'Master Score Sheet'
                : `${studentDisplayName}'s Exam Scores`}
            </h3>
            {isStaff && (
              <span className="master-score-roster-pill">
                {masterRosterData.records.length} Students •{' '}
                {filteredSubjects.length} Subjects
              </span>
            )}
          </div>
        </div>

        <div className="master-score-controls">
          {/* Course Filter Dropdown (Staff) */}
          {isStaff && availableCourses.length > 0 && (
            <select
              aria-label="Course Filter"
              className="master-score-select"
              value={effectiveTrackKey}
              onChange={(e) => handleCourseSelect(e.target.value)}
            >
              {availableCourses.map((c) => (
                <option key={c.track_key} value={c.track_key}>
                  {c.course_name}
                </option>
              ))}
              <option value="ALL">ALL COURSES</option>
            </select>
          )}

          {/* Year / Semester Dropdown */}
          {uniqueScoreSemOptions.length > 0 && (
            <select
              aria-label="Year or Semester Filter"
              className="master-score-select"
              value={selectedSectionKey}
              onChange={(e) => setSelectedSectionKey(e.target.value)}
            >
              <option value="ALL">ALL SEMESTERS</option>
              {uniqueScoreSemOptions.map((sec) => (
                <option key={sec.normKey} value={sec.key}>
                  {sec.label}
                </option>
              ))}
            </select>
          )}

          {/* Batch Dropdown */}
          {isStaff && showBatchColumn && (
            <select
              aria-label="Batch Filter"
              className="master-score-select"
              value={selectedBatchFilter}
              onChange={(e) => setSelectedBatchFilter(e.target.value)}
            >
              {masterRosterData.batches.map((b) => (
                <option key={b} value={b}>
                  {b === 'ALL' ? 'ALL BATCHES' : b}
                </option>
              ))}
            </select>
          )}

          {/* Student Search */}
          {isStaff && (
            <input
              type="search"
              className="master-score-search-input"
              placeholder="Search student name or email..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          )}

          {onRefresh && (
            <button
              type="button"
              className="master-score-refresh-btn"
              onClick={onRefresh}
            >
              ↻ Refresh
            </button>
          )}

          {isStaff ? (
            <button
              type="button"
              className="master-score-pdf-btn"
              disabled={masterRosterData.records.length === 0}
              onClick={() =>
                exportMasterScoreSheetPdf({
                  courseName: courseDisplayName,
                  semesterFilterLabel: selectedSemesterLabel,
                  subjects: masterRosterData.subjectsWithMeta,
                  records: masterRosterData.records,
                })
              }
            >
              📄 Download Master Score PDF
            </button>
          ) : (
            <button
              type="button"
              className="master-score-pdf-btn"
              onClick={() =>
                exportStudentScoreReportPdf({
                  studentName: studentDisplayName,
                  email: studentProfile?.email || currentUser?.email || '',
                  batch: showBatchColumn ? studentProfile?.batch || '' : '',
                  courseName: courseDisplayName,
                  semesterFilterLabel: selectedSemesterLabel,
                  groupedReport: studentReportData.groupedReport,
                  earnedTotal: studentReportData.earnedTotal,
                  maxTotal: studentReportData.maxTotal,
                })
              }
            >
              📄 Full Score Report PDF
            </button>
          )}
        </div>
      </div>

      {/* Semester Filter Pills */}
      {uniqueScoreSemOptions.length > 0 && (
        <div className="master-sem-pills-row">
          <button
            type="button"
            className={`master-sem-pill ${
              selectedSectionKey === 'ALL' ? 'active' : ''
            }`}
            onClick={() => setSelectedSectionKey('ALL')}
          >
            All Semesters ({trackSubjects.length})
          </button>
          {uniqueScoreSemOptions.map((sec) => (
            <button
              key={sec.normKey}
              type="button"
              className={`master-sem-pill ${
                selectedSectionKey === sec.key ? 'active' : ''
              }`}
              onClick={() => setSelectedSectionKey(sec.key)}
            >
              {sec.label}
            </button>
          ))}
        </div>
      )}

      {/* Individual Student View */}
      {!isStaff ? (
        <div className="master-year-sem-grids-stack">
          {studentReportData.groupedReport.length === 0 ? (
            <div className="grid-pending">
              No subjects found for {courseDisplayName}.
            </div>
          ) : (
            studentReportData.groupedReport.map((grp, idx) => (
              <div
                key={`${grp.semCode}-${grp.semLabel}`}
                className="master-sem-grid-card"
              >
                <div
                  className={`master-sem-grid-banner ${
                    BANNER_TONES[idx % BANNER_TONES.length]
                  }`}
                >
                  <div className="master-sem-grid-banner-left">
                    <span
                      className={`master-sem-code-pill ${
                        BANNER_TONES[idx % BANNER_TONES.length]
                      }`}
                    >
                      {grp.semCode}
                    </span>
                    <h4 className="master-sem-grid-title">{grp.semLabel}</h4>
                  </div>
                  <span className="master-sem-grid-meta">
                    {grp.items.length} Subjects
                  </span>
                </div>

                <table className="master-grid-table">
                  <thead>
                    <tr>
                      <th className="col-student">Subject</th>
                      <th className="col-batch">Credits</th>
                      <th className="col-subject">Marks</th>
                      <th className="col-subject">Percentage</th>
                      <th className="col-total">Status</th>
                      <th className="col-pdf">Answer Sheet</th>
                    </tr>
                  </thead>
                  <tbody>
                    {grp.items.map((item) => (
                      <tr key={item.subjectName}>
                        <td className="cell-student">
                          <span className="grid-stu-name">
                            {item.subjectName}
                          </span>
                        </td>
                        <td>{item.credits}</td>
                        <td>
                          {item.score !== null ? (
                            <span
                              className={`grid-score-pill ${
                                item.percentage >= 40 ? 'pass' : 'low'
                              }`}
                            >
                              {item.score} / {item.totalMarks}
                            </span>
                          ) : (
                            <span className="grid-dash">—</span>
                          )}
                        </td>
                        <td>
                          {item.percentage !== null ? (
                            <span
                              className={
                                item.percentage >= 40 ? 'pct-pass' : 'pct-low'
                              }
                            >
                              {item.percentage}%
                            </span>
                          ) : (
                            <span className="grid-dash">—</span>
                          )}
                        </td>
                        <td className="cell-total">
                          <span className="grid-pending">{item.status}</span>
                        </td>
                        <td>
                          {item.submission ? (
                            <button
                              type="button"
                              className="grid-ans-pdf-btn"
                              onClick={() =>
                                exportStudentAnswerSheetPdf({
                                  studentName: studentDisplayName,
                                  email:
                                    studentProfile?.email ||
                                    currentUser?.email ||
                                    '',
                                  batch: showBatchColumn
                                    ? studentProfile?.batch || ''
                                    : '',
                                  course: courseDisplayName,
                                  subject: item.subjectName,
                                  examDate:
                                    item.submission.exam_date ||
                                    new Date().toISOString().slice(0, 10),
                                  score: item.score,
                                  totalMarks: item.totalMarks,
                                  breakdown: Array.isArray(
                                    item.submission.answers_breakdown
                                  )
                                    ? item.submission.answers_breakdown
                                    : [],
                                })
                              }
                            >
                              📄 PDF
                            </button>
                          ) : (
                            <span className="grid-dash">—</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ))
          )}
        </div>
      ) : (
        /* Staff Stacked Year & Semester Grid Cards + Faculty Preview Card */
        <div className="master-year-sem-grids-stack">
          {masterRosterData.semesterGrids.length === 0 ? (
            <div className="grid-pending">
              No subjects configured for {courseDisplayName}.
            </div>
          ) : (
            masterRosterData.semesterGrids.map((grid) => (
              <div key={grid.key} className="master-sem-grid-card">
                <div className={`master-sem-grid-banner ${grid.toneClass}`}>
                  <div className="master-sem-grid-banner-left">
                    <span className={`master-sem-code-pill ${grid.toneClass}`}>
                      {grid.semCode}
                    </span>
                    <h4 className="master-sem-grid-title">{grid.semLabel}</h4>
                  </div>
                  <span className="master-sem-grid-meta">
                    {grid.rows.length} Students • {grid.subjects.length}{' '}
                    Subjects
                  </span>
                </div>

                {grid.rows.length === 0 ? (
                  <div
                    className="grid-pending"
                    style={{ padding: '18px 16px' }}
                  >
                    No students enrolled in this course / batch filter.
                  </div>
                ) : (
                  <table className="master-grid-table">
                    <thead>
                      <tr>
                        <th className="col-student">Student Name</th>
                        {showBatchColumn && (
                          <th className="col-batch">Batch</th>
                        )}
                        {grid.subjects.map((sub) => (
                          <th
                            key={sub.subject_key || sub.subject_name}
                            className="col-subject"
                          >
                            {sub.subject_name}
                          </th>
                        ))}
                        <th className="col-total">Total</th>
                        <th className="col-pdf">Report</th>
                      </tr>
                    </thead>
                    <tbody>
                      {grid.rows.map((rec) => (
                        <tr key={`${grid.key}-${rec.id}`}>
                          <td className="cell-student">
                            <div className="grid-stu-wrap">
                              <span className="grid-stu-avatar">
                                {rec.initials}
                              </span>
                              <div>
                                <div className="grid-stu-name">
                                  {rec.studentName}
                                </div>
                                {effectiveTrackKey === 'ALL' && (
                                  <div className="grid-pending">
                                    {rec.courseName}
                                  </div>
                                )}
                              </div>
                            </div>
                          </td>

                          {showBatchColumn && (
                            <td>
                              {rec.batch && rec.batch !== '—' ? (
                                <span className="grid-batch-pill">
                                  {rec.batch}
                                </span>
                              ) : (
                                <span className="grid-dash">—</span>
                              )}
                            </td>
                          )}

                          {rec.gridScores.map((sc, sIdx) => (
                            <td key={sIdx}>
                              {sc.attempted ? (
                                <div className="grid-score-cell">
                                  <span
                                    className={`grid-score-pill ${
                                      sc.percentage >= 40 ? 'pass' : 'low'
                                    }`}
                                  >
                                    {sc.scoreText}
                                  </span>
                                </div>
                              ) : (
                                <span className="grid-dash">—</span>
                              )}
                            </td>
                          ))}

                          <td className="cell-total">
                            {rec.gridMax > 0 ? (
                              <div className="grid-total-stack">
                                <strong>
                                  {rec.gridEarned}/{rec.gridMax}
                                </strong>
                                <span
                                  className={
                                    rec.gridPct >= 40 ? 'pct-pass' : 'pct-low'
                                  }
                                >
                                  {rec.gridPct}%
                                </span>
                              </div>
                            ) : (
                              <span className="grid-dash">—</span>
                            )}
                          </td>

                          <td>
                            <button
                              type="button"
                              className="grid-student-pdf-btn"
                              onClick={() =>
                                handleDownloadIndividualStudentPdf(rec)
                              }
                            >
                              📄 PDF
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            ))
          )}

          {/* Faculty / Admin Preview & Unlinked Attempts Card */}
          {masterRosterData.unlinkedSubmissions.length > 0 && (
            <div className="master-sem-grid-card">
              <div className="master-sem-grid-banner tone-amber">
                <div className="master-sem-grid-banner-left">
                  <span className="master-sem-code-pill tone-amber">
                    PREVIEW / STAFF
                  </span>
                  <h4 className="master-sem-grid-title">
                    Faculty / Admin Preview & Unlinked Attempts
                  </h4>
                </div>
                <span className="master-sem-grid-meta">
                  {masterRosterData.unlinkedSubmissions.length} Submission(s)
                </span>
              </div>

              <table className="master-grid-table">
                <thead>
                  <tr>
                    <th className="col-student">Examinee</th>
                    <th className="col-batch">Course</th>
                    <th className="col-subject">Subject</th>
                    <th className="col-total">Score</th>
                    <th className="col-pdf">Answer Sheet</th>
                  </tr>
                </thead>
                <tbody>
                  {masterRosterData.unlinkedSubmissions.map((sub, i) => {
                    const sVal = Number(sub.score) || 0;
                    const tVal = Number(sub.total_marks) || 0;
                    const pct = calculatePercentage(sVal, tVal);
                    const examineeName =
                      sub.student_name ||
                      sub.full_name ||
                      sub.email ||
                      'Faculty Preview';

                    return (
                      <tr key={sub.id || i}>
                        <td className="cell-student">
                          <div className="grid-stu-wrap">
                            <span className="grid-stu-avatar">FP</span>
                            <div>
                              <div className="grid-stu-name">
                                {examineeName}
                              </div>
                              {(sub.email || sub.student_email) && (
                                <div className="grid-pending">
                                  {sub.email || sub.student_email}
                                </div>
                              )}
                            </div>
                          </div>
                        </td>
                        <td>{sub.course || courseDisplayName}</td>
                        <td>{sub.subject_name || sub.subject || '—'}</td>
                        <td className="cell-total">
                          <div className="grid-total-stack">
                            <span
                              className={`grid-score-pill ${
                                pct >= 40 ? 'pass' : 'low'
                              }`}
                            >
                              {sVal}/{tVal} ({pct}%)
                            </span>
                          </div>
                        </td>
                        <td>
                          <button
                            type="button"
                            className="grid-ans-pdf-btn"
                            onClick={() =>
                              exportStudentAnswerSheetPdf({
                                studentName: examineeName,
                                email: sub.email || sub.student_email || '',
                                batch: '',
                                course: sub.course || courseDisplayName,
                                subject:
                                  sub.subject_name || sub.subject || '',
                                examDate:
                                  sub.exam_date ||
                                  new Date().toISOString().slice(0, 10),
                                score: sVal,
                                totalMarks: tVal,
                                breakdown: Array.isArray(
                                  sub.answers_breakdown
                                )
                                  ? sub.answers_breakdown
                                  : [],
                              })
                            }
                          >
                            📄 PDF
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}