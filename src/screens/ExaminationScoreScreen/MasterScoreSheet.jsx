/**
 * ============================================================================
 * @file src/screens/ExaminationScoreScreen/MasterScoreSheet.jsx
 * @description Student & Staff Examination Score Report & Master Roster.
 *              - Expands `D.Th & B.Th` into individual `D.Th` and `B.Th`
 *                options, and separates `M.Min / M.Div` (`mdiv_mmin`) and
 *                `M.Th` (`mth`) into individual selectable options (both
 *                backed by the `mdiv_mth` track in curriculum data), plus
 *                `BTC` and `ALL COURSES`.
 *              - Populates the BTC Batch filter from `useBatches()` (`public.batches`),
 *                passed `availableBatches`, and enrolled BTC students so batches
 *                appear even when a selected course currently has 0 students.
 *              - Enforces BTC-only batch display: hides the Batch column,
 *                dropdown, table values, and PDF batch field for non-BTC
 *                courses and when viewing `ALL` courses.
 *              - Displays `CourseEmptyMessage` (zero inline CSS) when no
 *                students match the selected course/batch/search filter so staff
 *                immediately see empty results without scanning blank grids.
 * ============================================================================
 */

import React, { useState, useMemo, useEffect } from 'react';
import { useBatches } from '../../context/BatchesContext';
import { CourseEmptyMessage } from '../../components/PortalMessage';
import {
  calculatePercentage,
  findSubmissionForSubject,
  formatCanonicalYearSemLabel,
  formatStudentFullName,
  isBtcCourse,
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

// Normalizes student or subject identifiers for resilient matching
const normalizeIdentifier = (val) =>
  String(val || '')
    .trim()
    .toLowerCase()
    .replace(/^(bro\.|sis\.|rev\.|pr\.|pastor)\s*/i, '')
    .replace(/\s+/g, ' ');

const hasSameId = (leftId, rightId) => {
  if (leftId == null || rightId == null) return false;
  const l = String(leftId).trim();
  const r = String(rightId).trim();
  return Boolean(l && r && l === r);
};

// Expands combined degree tracks into individual selectable course options
const expandCourseOptions = (
  courses = [],
  subjectsByTrack = {},
  students = []
) => {
  const options = [];
  const seenKeys = new Set();

  const addOption = (rawKey, rawName, baseTrackKey = '') => {
    const key = String(rawKey || rawName || '')
      .trim()
      .toLowerCase();
    const label = String(rawName || rawKey || '').trim();
    if (!key || !label || seenKeys.has(key)) return;
    seenKeys.add(key);
    options.push({
      option_key: key,
      track_key: String(baseTrackKey || key).toLowerCase(),
      course_name: label,
    });
  };

  (Array.isArray(courses) ? courses : []).forEach((c) => {
    const tk = String(c?.track_key || c?.course_code || '').toLowerCase();
    const name = String(
      c?.course_name || c?.name || c?.course_code || ''
    ).trim();
    const upper = name.toUpperCase();

    if (tk === 'dth_bth' || upper.includes('D.TH & B.TH')) {
      addOption('dth', 'D.Th', 'dth_bth');
      addOption('bth', 'B.Th', 'dth_bth');
    } else if (
      tk === 'mdiv_mth' ||
      upper.includes('M.DIV & M.TH') ||
      upper.includes('M.MIN & M.TH')
    ) {
      addOption('mdiv_mmin', 'M.Min / M.Div', 'mdiv_mth');
      addOption('mth', 'M.Th', 'mdiv_mth');
    } else if (tk === 'mth' || upper === 'M.TH' || upper === 'MTH') {
      addOption('mth', 'M.Th', 'mdiv_mth');
    } else if (
      tk === 'mdiv' ||
      tk === 'mmin' ||
      upper.includes('M.MIN') ||
      upper.includes('M.DIV')
    ) {
      addOption('mdiv_mmin', 'M.Min / M.Div', 'mdiv_mth');
    } else {
      addOption(tk || name, name || tk, tk || name);
    }
  });

  if (!seenKeys.has('btc')) {
    addOption('btc', 'BTC', 'btc');
  }

  Object.keys(subjectsByTrack || {}).forEach((rawKey) => {
    const key = String(rawKey || '').trim().toLowerCase();
    if (!key) return;
    if (key === 'dth_bth') {
      addOption('dth', 'D.Th', 'dth_bth');
      addOption('bth', 'B.Th', 'dth_bth');
    } else if (key === 'mdiv_mth') {
      addOption('mdiv_mmin', 'M.Min / M.Div', 'mdiv_mth');
      addOption('mth', 'M.Th', 'mdiv_mth');
    } else if (key === 'mth') {
      addOption('mth', 'M.Th', 'mdiv_mth');
    } else if (key === 'mdiv' || key === 'mmin') {
      addOption('mdiv_mmin', 'M.Min / M.Div', 'mdiv_mth');
    } else {
      addOption(key, key.toUpperCase().replace(/_/g, ' / '), key);
    }
  });

  (Array.isArray(students) ? students : []).forEach((stu) => {
    const rawCourse = String(stu?.course || '').trim();
    if (!rawCourse) return;
    const compact = rawCourse.toLowerCase().replace(/[^a-z0-9]/g, '');

    if (compact === 'btc' || compact.includes('bibletraining')) {
      addOption('btc', 'BTC', 'btc');
    } else if (compact === 'dth' || compact.includes('dth')) {
      addOption('dth', 'D.Th', 'dth_bth');
    } else if (compact === 'bth' || compact.includes('bth')) {
      addOption('bth', 'B.Th', 'dth_bth');
    } else if (
      compact.includes('mdiv') ||
      compact.includes('mmin') ||
      compact.includes('mdivmmin')
    ) {
      addOption('mdiv_mmin', 'M.Min / M.Div', 'mdiv_mth');
    } else if (compact === 'mth' || compact.includes('mth')) {
      addOption('mth', 'M.Th', 'mdiv_mth');
    } else {
      addOption(rawCourse, rawCourse, rawCourse);
    }
  });

  return options;
};

// Maps an arbitrary course or track string to its expanded option_key
const matchCourseOptionForValue = (rawValue, courseOptions = []) => {
  if (!rawValue) return '';
  if (String(rawValue).toUpperCase() === 'ALL') return 'ALL';
  const target = String(rawValue).trim().toLowerCase();
  const compactTarget = target.replace(/[^a-z0-9]/g, '');

  const direct = courseOptions.find(
    (opt) =>
      opt.option_key === target ||
      opt.course_name.toLowerCase() === target ||
      opt.course_name.toLowerCase().replace(/[^a-z0-9]/g, '') === compactTarget
  );
  if (direct) return direct.option_key;

  if (compactTarget === 'btc' || compactTarget.includes('bibletraining')) {
    return (
      courseOptions.find((o) => o.option_key === 'btc')?.option_key || target
    );
  }
  if (compactTarget === 'dth' || compactTarget.includes('dth')) {
    return (
      courseOptions.find((o) => o.option_key === 'dth')?.option_key || target
    );
  }
  if (compactTarget === 'bth' || compactTarget.includes('bth')) {
    return (
      courseOptions.find((o) => o.option_key === 'bth')?.option_key || target
    );
  }
  if (
    compactTarget.includes('mdiv') ||
    compactTarget.includes('mmin') ||
    compactTarget.includes('mdivmmin')
  ) {
    return (
      courseOptions.find((o) => o.option_key === 'mdiv_mmin')?.option_key ||
      target
    );
  }
  if (compactTarget === 'mth' || compactTarget.includes('mth')) {
    return (
      courseOptions.find((o) => o.option_key === 'mth')?.option_key || target
    );
  }

  const byTrack = courseOptions.find((opt) => opt.track_key === target);
  if (byTrack) return byTrack.option_key;

  return target;
};

// Matches a student's submissions against a curriculum subject by key or title
function matchSubjectSubmission(studentSubs, sub) {
  if (!Array.isArray(studentSubs) || studentSubs.length === 0) return null;

  const direct = findSubmissionForSubject(studentSubs, sub);
  if (direct) return direct;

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
  availableBatches = [],
  selectedCourseTrack = 'btc',
  onCourseChange,
  onRefresh,
}) {
  const { activeBatches = [] } = useBatches() || {};

  const userRole = (
    currentUser?.role || (currentUser?.is_anonymous ? 'anonymous' : '')
  ).toLowerCase();
  const isStaff = ['admin', 'faculty'].includes(userRole);

  const availableCourses = useMemo(
    () => expandCourseOptions(courses, subjectsByTrack, students),
    [courses, subjectsByTrack, students]
  );

  const [activeTrack, setActiveTrack] = useState(() =>
    matchCourseOptionForValue(
      selectedCourseTrack || availableCourses[0]?.option_key || 'btc',
      availableCourses
    )
  );
  const [selectedSectionKey, setSelectedSectionKey] = useState('ALL');
  const [selectedBatchFilter, setSelectedBatchFilter] = useState('ALL');
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    if (selectedCourseTrack) {
      const mapped = matchCourseOptionForValue(
        selectedCourseTrack,
        availableCourses
      );
      if (mapped) {
        setActiveTrack(mapped);
        setSelectedSectionKey('ALL');
        setSelectedBatchFilter('ALL');
      }
    }
  }, [selectedCourseTrack, availableCourses]);

  const effectiveTrackKey = useMemo(() => {
    if (!isStaff && studentProfile?.course && availableCourses.length > 0) {
      const matchedOpt = matchCourseOptionForValue(
        studentProfile.course,
        availableCourses
      );
      if (matchedOpt) return matchedOpt;
      return resolveCourseTrackKey(studentProfile.course, availableCourses);
    }
    return activeTrack;
  }, [isStaff, studentProfile?.course, availableCourses, activeTrack]);

  const activeCourseObj = useMemo(() => {
    if (effectiveTrackKey === 'ALL') return null;
    return (
      availableCourses.find(
        (c) => String(c.option_key || '').toLowerCase() === effectiveTrackKey
      ) || null
    );
  }, [availableCourses, effectiveTrackKey]);

  const activeBaseTrackKey = useMemo(() => {
    if (effectiveTrackKey === 'ALL') return 'ALL';
    return String(
      activeCourseObj?.track_key || effectiveTrackKey
    ).toLowerCase();
  }, [effectiveTrackKey, activeCourseObj]);

  const courseDisplayName =
    effectiveTrackKey === 'ALL'
      ? 'All Courses'
      : (!isStaff && studentProfile?.course) ||
      activeCourseObj?.course_name ||
      effectiveTrackKey.toUpperCase();

  const showBatchColumn =
    effectiveTrackKey !== 'ALL' &&
    (isBtcCourse(courseDisplayName) || isBtcCourse(effectiveTrackKey));

  const trackSections = useMemo(() => {
    if (effectiveTrackKey === 'ALL') {
      return availableCourses.flatMap((c) => {
        const secs = Array.isArray(sectionsByTrack[c.track_key])
          ? sectionsByTrack[c.track_key]
          : [];
        return secs.map((sec) => ({
          ...sec,
          _optionKey: c.option_key,
          _trackKey: c.track_key,
          section_key: `${c.option_key}::${sec.section_key}`,
          label: `${c.course_name} — ${formatCanonicalYearSemLabel(
            sec.label || sec.section_key
          )}`,
          badge_code: sec.badge_code || c.course_name,
        }));
      });
    }
    return Array.isArray(sectionsByTrack[activeBaseTrackKey])
      ? sectionsByTrack[activeBaseTrackKey]
      : [];
  }, [
    sectionsByTrack,
    effectiveTrackKey,
    activeBaseTrackKey,
    availableCourses,
  ]);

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

  const trackSubjects = useMemo(() => {
    if (effectiveTrackKey === 'ALL') {
      return availableCourses.flatMap((c) => {
        const subs = Array.isArray(subjectsByTrack[c.track_key])
          ? subjectsByTrack[c.track_key]
          : [];
        return subs.map((sub) => ({
          ...sub,
          _optionKey: c.option_key,
          _trackKey: c.track_key,
          section_key: `${c.option_key}::${sub.section_key || 'general'}`,
          section_label: `${c.course_name} — ${formatCanonicalYearSemLabel(
            sub.section_label || sub.semester || 'General'
          )}`,
        }));
      });
    }
    return Array.isArray(subjectsByTrack[activeBaseTrackKey])
      ? subjectsByTrack[activeBaseTrackKey]
      : [];
  }, [
    subjectsByTrack,
    effectiveTrackKey,
    activeBaseTrackKey,
    availableCourses,
  ]);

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

  const handleCourseSelect = (newCourseOptionKey) => {
    setActiveTrack(newCourseOptionKey);
    setSelectedSectionKey('ALL');
    setSelectedBatchFilter('ALL');
    if (onCourseChange) {
      const matchedOpt = availableCourses.find(
        (c) => c.option_key === newCourseOptionKey
      );
      onCourseChange(matchedOpt?.track_key || newCourseOptionKey);
    }
  };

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
      if (hasSameId(studentProfile?.id, sub.student_id)) {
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
      const cleanLabel = formatCanonicalYearSemLabel(
        sec.label || sec.section_key
      );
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
      const stuOpt = matchCourseOptionForValue(stu.course, availableCourses);
      if (stuOpt) return stuOpt === effectiveTrackKey;
      return (
        resolveCourseTrackKey(stu.course, availableCourses) ===
        activeBaseTrackKey
      );
    });

    const batchSet = new Set(['ALL']);
    const registerBatch = (rawBatch) => {
      const label =
        typeof rawBatch === 'string' ? rawBatch : rawBatch?.batch_name;
      const clean = String(label || '').trim();
      if (
        !clean ||
        clean.toUpperCase() === 'ALL' ||
        isUnassignedBatchValue(clean)
      ) {
        return;
      }
      batchSet.add(clean);
    };

    availableBatches.forEach(registerBatch);
    activeBatches.forEach(registerBatch);
    courseStudents.forEach((stu) => {
      if (!isBtcCourse(stu.course)) return;
      registerBatch(stu.batch);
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

    const matchedSubmissionRefs = new Set();

    const records = filteredStudents.map((stu) => {
      const stuEmail = String(stu.email || '').trim().toLowerCase();
      const stuRoll = String(stu.roll_number || stu.student_id || '')
        .trim()
        .toLowerCase();
      const stuNormName = normalizeIdentifier(formatStudentFullName(stu));

      const stuSubs = submissions.filter((sub) => {
        if (hasSameId(stu.id, sub.student_id)) {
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
        const subNormName = normalizeIdentifier(
          sub.student_name || sub.full_name
        );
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
        matchedSubmissionRefs.add(matched);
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

      const cleanBatch =
        isBtcCourse(stu.course) && !isUnassignedBatchValue(stu.batch)
          ? String(stu.batch).trim()
          : '—';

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

    const unlinkedSubmissions = submissions.filter((sub) => {
      if (matchedSubmissionRefs.has(sub)) return false;
      if (effectiveTrackKey !== 'ALL' && sub.course) {
        const subOpt = matchCourseOptionForValue(sub.course, availableCourses);
        if (subOpt && subOpt !== effectiveTrackKey) return false;
      }
      if (query) {
        const name = String(
          sub.student_name || sub.full_name || ''
        ).toLowerCase();
        const email = String(
          sub.email || sub.student_email || ''
        ).toLowerCase();
        const subj = String(
          sub.subject_name || sub.subject || ''
        ).toLowerCase();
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

    const gridMap = new Map();
    subjectsWithMeta.forEach((sub, globalSubIdx) => {
      const key = sub.section_key || sub._semLabel;
      const optKey =
        sub._optionKey ||
        matchCourseOptionForValue(
          sub.course || courseDisplayName,
          availableCourses
        );
      const trackKey =
        sub._trackKey ||
        availableCourses.find((c) => c.option_key === optKey)?.track_key ||
        activeBaseTrackKey;

      if (!gridMap.has(key)) {
        gridMap.set(key, {
          key,
          semCode: sub._semCode,
          semLabel: sub._semLabel,
          optionKey: optKey,
          trackKey,
          subjects: [],
        });
      }
      gridMap.get(key).subjects.push({ ...sub, _globalSubIdx: globalSubIdx });
    });

    const semesterGrids = Array.from(gridMap.values()).map((grid, gIdx) => {
      const gridStudents =
        effectiveTrackKey === 'ALL'
          ? records.filter((r) => {
            const rOpt = matchCourseOptionForValue(
              r.courseName,
              availableCourses
            );
            if (rOpt && grid.optionKey) return rOpt === grid.optionKey;
            return (
              resolveCourseTrackKey(r.courseName, availableCourses) ===
              grid.trackKey
            );
          })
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
    activeBaseTrackKey,
    courseDisplayName,
    availableBatches,
    activeBatches,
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
    const stuOptKey = matchCourseOptionForValue(
      rec.courseName,
      availableCourses
    );
    const stuCourseObj = availableCourses.find(
      (c) => c.option_key === stuOptKey
    );
    const stuTrack = stuCourseObj?.track_key || activeBaseTrackKey;
    const stuSections = Array.isArray(sectionsByTrack[stuTrack])
      ? sectionsByTrack[stuTrack]
      : [];
    const stuSubjects = Array.isArray(subjectsByTrack[stuTrack])
      ? subjectsByTrack[stuTrack]
      : [];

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
        isBtcCourse(rec.courseName) &&
          rec.batch !== '—' &&
          !isUnassignedBatchValue(rec.batch)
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
          {isStaff && availableCourses.length > 0 && (
            <select
              aria-label="Course Filter"
              className="master-score-select"
              value={effectiveTrackKey}
              onChange={(e) => handleCourseSelect(e.target.value)}
            >
              {availableCourses.map((c) => (
                <option key={c.option_key} value={c.option_key}>
                  {c.course_name}
                </option>
              ))}
              <option value="ALL">ALL COURSES</option>
            </select>
          )}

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

      {uniqueScoreSemOptions.length > 0 && (
        <div className="master-sem-pills-row">
          <button
            type="button"
            className={`master-sem-pill ${selectedSectionKey === 'ALL' ? 'active' : ''
              }`}
            onClick={() => setSelectedSectionKey('ALL')}
          >
            All Semesters ({trackSubjects.length})
          </button>
          {uniqueScoreSemOptions.map((sec) => (
            <button
              key={sec.normKey}
              type="button"
              className={`master-sem-pill ${selectedSectionKey === sec.key ? 'active' : ''
                }`}
              onClick={() => setSelectedSectionKey(sec.key)}
            >
              {sec.label}
            </button>
          ))}
        </div>
      )}

      {!isStaff ? (
        <div className="master-year-sem-grids-stack">
          {studentReportData.groupedReport.length === 0 ? (
            <CourseEmptyMessage
              courseName={courseDisplayName}
              batchName={showBatchColumn ? studentProfile?.batch || '' : ''}
              semesterLabel={selectedSemesterLabel}
              filteredCount={0}
              onResetFilters={() => setSelectedSectionKey('ALL')}
            />
          ) : (
            studentReportData.groupedReport.map((grp, idx) => (
              <div
                key={`${grp.semCode}-${grp.semLabel}`}
                className="master-sem-grid-card"
              >
                <div
                  className={`master-sem-grid-banner ${BANNER_TONES[idx % BANNER_TONES.length]
                    }`}
                >
                  <div className="master-sem-grid-banner-left">
                    <span
                      className={`master-sem-code-pill ${BANNER_TONES[idx % BANNER_TONES.length]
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
                              className={`grid-score-pill ${item.percentage >= 40 ? 'pass' : 'low'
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
        <div className="master-year-sem-grids-stack">
          {masterRosterData.semesterGrids.length === 0 ? (
            <CourseEmptyMessage
              courseName={courseDisplayName}
              batchName={showBatchColumn ? selectedBatchFilter : ''}
              semesterLabel={selectedSemesterLabel}
              searchQuery={searchTerm}
              filteredCount={0}
              onResetFilters={() => {
                setSelectedBatchFilter('ALL');
                setSelectedSectionKey('ALL');
                setSearchTerm('');
              }}
            />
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
                  <CourseEmptyMessage
                    courseName={courseDisplayName}
                    batchName={showBatchColumn ? selectedBatchFilter : ''}
                    semesterLabel={selectedSemesterLabel}
                    searchQuery={searchTerm}
                    filteredCount={grid.rows.length}
                    onResetFilters={() => {
                      setSelectedBatchFilter('ALL');
                      setSelectedSectionKey('ALL');
                      setSearchTerm('');
                    }}
                  />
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
                            key={`${grid.key}::${sub.subject_key || sub.subject_name
                              }::${sub._globalSubIdx}`}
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
                                    className={`grid-score-pill ${sc.percentage >= 40 ? 'pass' : 'low'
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

          {masterRosterData.unlinkedSubmissions.length > 0 && (
            <div className="master-sem-grid-card">
              <div className="master-sem-grid-banner tone-amber">
                <div className="master-sem-grid-banner-left">
                  <span className="master-sem-code-pill tone-amber">
                    PREVIEW / STAFF
                  </span>
                  <h4 className="master-sem-grid-title">
                    Faculty / Admin Preview &amp; Unlinked Attempts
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
                              className={`grid-score-pill ${pct >= 40 ? 'pass' : 'low'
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