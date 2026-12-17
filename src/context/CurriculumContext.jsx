/**
 * ============================================================================
 * @file src/context/CurriculumContext.jsx
 * @description React Context provider exposing courses, expanded course tracks,
 *              year/semester sections, deduplicated subjects, and active BTC
 *              batches loaded from `/api/curriculum` (`public.courses`,
 *              `public.course_sections`, `public.course_subjects`, and
 *              `public.batches`).
 *
 *              Batch Rule:
 *              Only `BTC` uses batches (`has_batches: true`). Non-BTC courses
 *              (`dth`, `bth`, `mdiv_mmin`, `mth`) have `has_batches: false`
 *              and `getBatchesForCourse(...)` returns `[]`.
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
  isBtcCourse,
} from '../utils/curriculumHelper';
import {
  isUnassignedBatchValue,
  isClosedHistoricalBatch,
} from '../utils/courseBatchUtils';

const CurriculumContext = createContext(null);

// Fallback course list used only if `/api/curriculum` is unreachable
const FALLBACK_COURSES = [
  {
    track_key: 'btc',
    course_name: 'BTC',
    subtitle: 'Bible Training Course',
    display_order: 1,
    has_batches: true,
  },
  {
    track_key: 'dth',
    course_name: 'D.Th',
    subtitle: 'Diploma in Theology',
    display_order: 2,
    has_batches: false,
  },
  {
    track_key: 'bth',
    course_name: 'B.Th',
    subtitle: 'Bachelor of Theology',
    display_order: 3,
    has_batches: false,
  },
  {
    track_key: 'mdiv_mmin',
    course_name: 'M.Min / M.Div',
    subtitle: 'Master of Ministry / Divinity',
    display_order: 4,
    has_batches: false,
  },
  {
    track_key: 'mth',
    course_name: 'M.Th',
    subtitle: 'Master of Theology',
    display_order: 5,
    has_batches: false,
  },
];

/**
 * Checks whether a batch entry or label is closed, archived, or completed so it
 * can be filtered out of active batch selectors.
 *
 * @param {object|string} item
 * @param {string} label
 * @returns {boolean}
 */
const isBatchClosedByFlags = (item, label) => {
  if (!item || typeof item !== 'object') {
    return isClosedHistoricalBatch(label);
  }
  const statusText = String(item.status || '').trim().toLowerCase();
  if (
    item.is_closed === true ||
    statusText === 'closed' ||
    statusText === 'archived' ||
    statusText === 'completed'
  ) {
    return true;
  }
  return isClosedHistoricalBatch(label);
};

/**
 * Extracts active, open BTC batch labels sorted numerically by batch number,
 * excluding non-BTC course tags, unassigned labels, and closed batches.
 *
 * @param {object} catalog
 * @returns {string[]}
 */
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
      if (
        label &&
        label.toUpperCase() !== 'ALL' &&
        !isUnassignedBatchValue(label) &&
        !isClosedHistoricalBatch(label)
      ) {
        unique.add(label);
      }
      return;
    }

    // Ignore entries explicitly bound to non-BTC courses
    const courseTag = String(
      item.course_code || item.course || item.track_key || ''
    ).trim();
    if (courseTag && !isBtcCourse(courseTag)) {
      return;
    }

    const statusText = String(item.status || '').trim().toLowerCase();
    const label = String(
      item.batch_name ||
        item.batch_code ||
        item.batch ||
        item.name ||
        item.label ||
        ''
    ).trim();

    const isInactive =
      item.is_active === false ||
      item.is_blocked === true ||
      statusText === 'inactive';
    const isClosed = isBatchClosedByFlags(item, label);

    if (
      !isInactive &&
      !isClosed &&
      label &&
      label.toUpperCase() !== 'ALL' &&
      !isUnassignedBatchValue(label)
    ) {
      unique.add(label);
    }
  });

  return Array.from(unique).sort((a, b) => {
    const numA = Number(
      String(a).match(/(\d+)/)?.[1] ?? Number.MAX_SAFE_INTEGER
    );
    const numB = Number(
      String(b).match(/(\d+)/)?.[1] ?? Number.MAX_SAFE_INTEGER
    );
    return numA !== numB ? numA - numB : a.localeCompare(b);
  });
};

/**
 * Normalizes course rows into consistent track entries (`btc`, `dth`, `bth`,
 * `mdiv_mmin`, `mth`) and sets `has_batches: true` only for BTC.
 *
 * @param {Array<object>} [courses=[]]
 * @returns {Array<object>}
 */
const expandCourseOptions = (courses = []) => {
  const expanded = [];
  const seen = new Set();

  const addItem = (entry) => {
    const key = String(entry.option_key || entry.course_name || '')
      .trim()
      .toLowerCase();
    if (!key || seen.has(key)) return;
    seen.add(key);
    expanded.push({
      ...entry,
      has_batches: isBtcCourse(entry.track_key || entry.course_name),
    });
  };

  (Array.isArray(courses) ? courses : []).forEach((c) => {
    const rawTk = String(
      c?.track_key || normalizeCourseKey(c?.course_code || c?.course_name || '')
    )
      .trim()
      .toLowerCase();
    const name = String(c?.course_name || c?.name || c?.course_code || '').trim();
    const upper = name.toUpperCase();

    if (rawTk === 'dth' || upper === 'D.TH' || upper === 'DTH') {
      addItem({
        ...c,
        option_key: 'dth',
        track_key: 'dth',
        course_name: 'D.Th',
        subtitle: c.subtitle || 'Diploma in Theology',
        has_batches: false,
      });
    } else if (rawTk === 'bth' || upper === 'B.TH' || upper === 'BTH') {
      addItem({
        ...c,
        option_key: 'bth',
        track_key: 'bth',
        course_name: 'B.Th',
        subtitle: c.subtitle || 'Bachelor of Theology',
        has_batches: false,
      });
    } else if (rawTk === 'mth' || upper === 'M.TH' || upper === 'MTH') {
      addItem({
        ...c,
        option_key: 'mth',
        track_key: 'mth',
        course_name: 'M.Th',
        subtitle: c.subtitle || 'Master of Theology',
        has_batches: false,
      });
    } else if (
      rawTk === 'mdiv' ||
      rawTk === 'mmin' ||
      rawTk === 'mdiv_mmin' ||
      rawTk === 'mmin_mdiv' ||
      upper.includes('M.MIN') ||
      upper.includes('M.DIV')
    ) {
      addItem({
        ...c,
        option_key: 'mdiv_mmin',
        track_key: 'mdiv_mmin',
        course_name: 'M.Min / M.Div',
        subtitle: c.subtitle || 'Master of Ministry / Divinity',
        has_batches: false,
      });
    } else {
      const normalizedKey = rawTk || name.toLowerCase();
      addItem({
        ...c,
        option_key: normalizedKey,
        track_key: normalizedKey,
        course_name: name || normalizedKey.toUpperCase(),
        has_batches: isBtcCourse(normalizedKey || name),
      });
    }
  });

  if (
    expanded.length > 0 &&
    !expanded.some((c) => isBtcCourse(c.track_key) || isBtcCourse(c.course_name))
  ) {
    expanded.unshift({
      option_key: 'btc',
      track_key: 'btc',
      course_name: 'BTC',
      subtitle: 'Bible Training Course',
      has_batches: true,
    });
  }

  return expanded;
};

/**
 * Deduplicates subjects within each track by normalized subject name and
 * `subject_key` (guarding against duplicate entries such as `dth_y1_s1_1` on
 * `dth`) while preserving display order.
 *
 * @param {Array<object>} [subjects=[]]
 * @returns {Array<object>}
 */
const deduplicateSubjectsByTrack = (subjects = []) => {
  const seen = new Set();
  const unique = [];
  for (const sub of Array.isArray(subjects) ? subjects : []) {
    const track = String(
      sub?.track_key || normalizeCourseKey(sub?.course || '')
    )
      .trim()
      .toLowerCase();
    const rawName = String(
      sub?.subject_name || sub?.subject || sub?.subject_key || ''
    ).trim();
    const rawKey = String(sub?.subject_key || '').trim().toLowerCase();
    if (!rawName && !rawKey) continue;

    const nameKey = rawName ? `${track}:name:${rawName.toLowerCase()}` : null;
    const codeKey = rawKey ? `${track}:key:${rawKey}` : null;

    if ((nameKey && seen.has(nameKey)) || (codeKey && seen.has(codeKey))) {
      continue;
    }

    if (nameKey) seen.add(nameKey);
    if (codeKey) seen.add(codeKey);

    unique.push({
      ...sub,
      subject_name: rawName || rawKey,
      subject_key: sub?.subject_key || rawName,
    });
  }
  return unique;
};

/**
 * Provides curriculum courses, sections, deduplicated subjects, and BTC
 * batches from `/api/curriculum` to child components.
 *
 * @param {object} props
 * @param {React.ReactNode} props.children
 * @param {Function} [props.authorizedApiFetch]
 */
export function CurriculumProvider({ children, authorizedApiFetch }) {
  const [catalog, setCatalog] = useState({
    courses: FALLBACK_COURSES,
    expandedCourses: expandCourseOptions(FALLBACK_COURSES),
    sections: [],
    subjects: [],
    batches: [],
    btcBatches: [],
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const requestIdRef = useRef(0);
  const hasLoadedOnceRef = useRef(false);
  const fetcherRef = useRef(authorizedApiFetch);

  useEffect(() => {
    fetcherRef.current = authorizedApiFetch;
  }, [authorizedApiFetch]);

  const refreshCurriculum = useCallback(async ({ silent = false } = {}) => {
    const currentRequestId = ++requestIdRef.current;
    if (!silent && !hasLoadedOnceRef.current) {
      setLoading(true);
    }
    setError('');
    try {
      const normalized = await fetchNormalizedCurriculum(fetcherRef.current);
      if (currentRequestId !== requestIdRef.current) return;

      const rawBatches = [
        ...(Array.isArray(normalized?.btcBatches) ? normalized.btcBatches : []),
        ...(Array.isArray(normalized?.batches) ? normalized.batches : []),
      ];

      const sourceCourses =
        Array.isArray(normalized?.courses) && normalized.courses.length > 0
          ? normalized.courses
          : FALLBACK_COURSES;

      const nextCatalog = {
        courses: sourceCourses,
        expandedCourses: expandCourseOptions(sourceCourses),
        sections: Array.isArray(normalized?.sections) ? normalized.sections : [],
        subjects: deduplicateSubjectsByTrack(normalized?.subjects),
        batches: rawBatches,
        btcBatches: [],
      };
      nextCatalog.btcBatches = extractActiveBtcBatches(nextCatalog);
      hasLoadedOnceRef.current = true;
      setCatalog(nextCatalog);
    } catch (err) {
      console.error('Curriculum load error:', err);
      if (currentRequestId === requestIdRef.current) {
        const message =
          err?.status === 409
            ? `Curriculum seed/conflict error (409): ${err?.message || 'Duplicate curriculum key detected.'}`
            : err?.message || 'Failed to load courses and subjects';
        setError(message);
        hasLoadedOnceRef.current = true;
        setCatalog((prev) => ({
          ...prev,
          courses: prev.courses.length > 0 ? prev.courses : FALLBACK_COURSES,
          expandedCourses:
            prev.expandedCourses.length > 0
              ? prev.expandedCourses
              : expandCourseOptions(FALLBACK_COURSES),
        }));
      }
    } finally {
      if (currentRequestId === requestIdRef.current) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    refreshCurriculum();
  }, [refreshCurriculum]);

  const getSubjectsForCourse = useCallback(
    (courseValue) =>
      filterSubjectsByCourse(catalog.subjects, catalog.courses, courseValue),
    [catalog.subjects, catalog.courses]
  );

  const getSectionsForCourse = useCallback(
    (courseValue) =>
      filterSectionsByCourse(catalog.sections, catalog.courses, courseValue),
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
    (courseValue) =>
      groupSubjectsBySemester(catalog.subjects, catalog.courses, courseValue),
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

  // Only BTC uses batches; non-BTC courses return false
  const hasBatchesForCourse = useCallback(
    (courseValue) => isBtcCourse(courseValue),
    []
  );

  // Non-BTC courses do not use batches and return an empty array
  const getBatchesForCourse = useCallback(
    (courseValue) => (isBtcCourse(courseValue) ? catalog.btcBatches : []),
    [catalog.btcBatches]
  );

  const getBtcBatches = useCallback(() => catalog.btcBatches, [catalog.btcBatches]);

  const value = useMemo(
    () => ({
      courses: catalog.courses,
      expandedCourses: catalog.expandedCourses,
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
      hasBatchesForCourse,
      getBatchesForCourse,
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
      hasBatchesForCourse,
      getBatchesForCourse,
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
  isBtcCourse,
};