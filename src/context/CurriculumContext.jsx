/**
 * ============================================================================
 * @file src/context/CurriculumContext.jsx
 * @description Single application-wide context for Courses, Sections,
 *              Subjects, and Active BTC Batches backed by `/api/curriculum`
 *              and `curriculumHelper.js`. Deduplicates subjects per track
 *              and derives active/open `btcBatches` dynamically from DB flags
 *              (`is_active`, `is_closed`, `status`) with fallback support.
 * ============================================================================
 */

import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useMemo,
  useRef,
} from 'react';
import {
  fetchNormalizedCurriculum,
  filterSubjectsByCourse,
  filterSectionsByCourse,
  groupSubjectsBySemester,
  buildStructuredSectionsForCourse,
  normalizeCourseKey,
  getCourseCode,
  getCourseLabel,
  formatYearSemester,
  doesCourseMatch,
} from '../utils/curriculumHelper';

const CurriculumContext = createContext(null);

const isClosedBatchFallback = (batchName) => {
  const match = String(batchName || '').trim().match(/^batch\s*(\d+)$/i);
  if (!match) return false;
  const num = Number(match[1]);
  return num >= 1 && num <= 7;
};

const extractActiveBtcBatches = (catalog) => {
  const candidates = [
    ...(Array.isArray(catalog?.btcBatches) ? catalog.btcBatches : []),
    ...(Array.isArray(catalog?.batches) ? catalog.batches : []),
  ];

  const unique = new Set();
  candidates.forEach((item) => {
    if (!item) return;

    if (typeof item === 'string') {
      const label = item.trim();
      if (label && !isClosedBatchFallback(label)) unique.add(label);
      return;
    }

    const courseTag = String(
      item.course_code || item.course || item.track_key || ''
    )
      .trim()
      .toUpperCase();
    const isBtc = !courseTag || courseTag === 'BTC' || courseTag === 'ALL';

    const hasExplicitClosedFlag = typeof item.is_closed === 'boolean';
    const statusText = String(item.status || '').trim().toUpperCase();
    const label = String(
      item.batch_name || item.batch_code || item.batch || item.name || item.label || ''
    ).trim();

    const isInactive = item.is_active === false || item.is_blocked === true;
    const isClosed = hasExplicitClosedFlag
      ? item.is_closed
      : statusText === 'CLOSED'
        ? true
        : statusText === 'OPEN'
          ? false
          : isClosedBatchFallback(label);

    if (isBtc && !isInactive && !isClosed && label) {
      unique.add(label);
    }
  });

  return Array.from(unique).sort((a, b) => {
    const numA = Number(String(a).match(/(\d+)/)?.[1] ?? Number.MAX_SAFE_INTEGER);
    const numB = Number(String(b).match(/(\d+)/)?.[1] ?? Number.MAX_SAFE_INTEGER);
    return numA !== numB ? numA - numB : a.localeCompare(b);
  });
};

/**
 * Deduplicates subjects by `(track_key, subject_name)` so a course never
 * renders duplicate subject cards (e.g., 20 instead of 40 for D.Th).
 */
const deduplicateSubjectsByTrack = (subjects = []) => {
  const seen = new Set();
  const unique = [];
  for (const sub of Array.isArray(subjects) ? subjects : []) {
    const track = normalizeCourseKey(sub?.track_key || sub?.course || '');
    const name = String(sub?.subject_name || '').trim().toLowerCase();
    if (!name) continue;
    const key = `${track}:${name}`;
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(sub);
  }
  return unique;
};

export function CurriculumProvider({ children, authorizedApiFetch }) {
  const [catalog, setCatalog] = useState({
    courses: [],
    sections: [],
    subjects: [],
    batches: [],
    btcBatches: [],
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const refreshCurriculum = useCallback(async () => {
    if (isMountedRef.current) {
      setLoading(true);
      setError('');
    }
    try {
      const normalized = await fetchNormalizedCurriculum(authorizedApiFetch);
      if (!isMountedRef.current) return;

      const rawBatches = [
        ...(Array.isArray(normalized.btcBatches) ? normalized.btcBatches : []),
        ...(Array.isArray(normalized.batches) ? normalized.batches : []),
      ];

      const nextCatalog = {
        courses: normalized.courses,
        sections: normalized.sections,
        subjects: deduplicateSubjectsByTrack(normalized.subjects),
        batches: rawBatches,
        btcBatches: [],
      };
      nextCatalog.btcBatches = extractActiveBtcBatches(nextCatalog);
      setCatalog(nextCatalog);
    } catch (err) {
      console.error('Curriculum load error:', err);
      if (isMountedRef.current) {
        setError(err?.message || 'Failed to load courses and subjects');
      }
    } finally {
      if (isMountedRef.current) {
        setLoading(false);
      }
    }
  }, [authorizedApiFetch]);

  useEffect(() => {
    refreshCurriculum();
  }, [refreshCurriculum]);

  const getSubjectsForCourse = useCallback(
    (courseValue) => filterSubjectsByCourse(catalog.subjects, catalog.courses, courseValue),
    [catalog.subjects, catalog.courses]
  );

  const getSectionsForCourse = useCallback(
    (courseValue) => filterSectionsByCourse(catalog.sections, catalog.courses, courseValue),
    [catalog.sections, catalog.courses]
  );

  const getStructuredSectionsForCourse = useCallback(
    (courseValue) =>
      buildStructuredSectionsForCourse(
        catalog.sections,
        catalog.subjects,
        catalog.courses,
        courseValue
      ),
    [catalog.sections, catalog.subjects, catalog.courses]
  );

  const getGroupedSubjectsForCourse = useCallback(
    (courseValue) => groupSubjectsBySemester(catalog.subjects, catalog.courses, courseValue),
    [catalog.subjects, catalog.courses]
  );

  const getYearSemestersForCourse = useCallback(
    (courseValue) => {
      const structured = buildStructuredSectionsForCourse(
        catalog.sections,
        catalog.subjects,
        catalog.courses,
        courseValue
      );
      return Array.from(new Set(structured.map((s) => s.label).filter(Boolean)));
    },
    [catalog.sections, catalog.subjects, catalog.courses]
  );

  const getBtcBatches = useCallback(() => catalog.btcBatches, [catalog.btcBatches]);

  const value = useMemo(
    () => ({
      courses: catalog.courses,
      sections: catalog.sections,
      subjects: catalog.subjects,
      batches: catalog.batches,
      btcBatches: catalog.btcBatches,
      loading,
      error,
      refreshCurriculum,
      getSubjectsForCourse,
      getSectionsForCourse,
      getStructuredSectionsForCourse,
      getGroupedSubjectsForCourse,
      getYearSemestersForCourse,
      getBtcBatches,
      // Backward-compatible aliases
      getSubjectsByCourse: getSubjectsForCourse,
      getSectionsByCourse: getSectionsForCourse,
      getYearSemestersByCourse: getYearSemestersForCourse,
    }),
    [
      catalog,
      loading,
      error,
      refreshCurriculum,
      getSubjectsForCourse,
      getSectionsForCourse,
      getStructuredSectionsForCourse,
      getGroupedSubjectsForCourse,
      getYearSemestersForCourse,
      getBtcBatches,
    ]
  );

  return (
    <CurriculumContext.Provider value={value}>
      {children}
    </CurriculumContext.Provider>
  );
}

export const useCurriculum = () => {
  const ctx = useContext(CurriculumContext);
  if (!ctx) {
    throw new Error('useCurriculum must be used inside <CurriculumProvider>');
  }
  return ctx;
};

export {
  normalizeCourseKey,
  doesCourseMatch,
  getCourseCode,
  getCourseCode as getCourseCodeFromRecord,
  getCourseLabel,
  formatYearSemester,
  formatYearSemester as formatYearSemesterLabel,
};