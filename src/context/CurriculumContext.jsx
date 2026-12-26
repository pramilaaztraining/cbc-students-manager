/**
 * ============================================================================
 * @file src/context/CurriculumContext.jsx
 * @description React Context provider exposing courses, course_name-based
 *              dropdown options, expanded course tracks, year/semester sections,
 *              deduplicated subjects, course fee/eligibility metadata, and
 *              active BTC batches loaded from `/api/curriculum`
 *              (`public.courses`, `public.course_fee_schedules`,
 *              `public.course_sections`, `public.course_subjects`, and
 *              `public.batches`). Enforces deterministic ordering
 *              (BTC -> D.Th -> B.Th -> M.Min / M.Div -> M.Th) and hydrates
 *              runtime DB registries in `StudentFormConstants.js`.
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
  isActiveBatchRecord,
} from '../utils/courseBatchUtils';
import {
  setRuntimeCourseCatalog,
  setRuntimeBatchCatalog,
} from '../screens/StudentDetail/StudentFormConstants';

const CurriculumContext = createContext(null);

const DESIRED_COURSE_ORDER = [
  'btc',
  'dth',
  'bth',
  'mdiv_mmin',
  'mth',
];

const cleanDocLabel = (rawLabel) => {
  const clean = String(rawLabel || '').trim();
  if (!clean) return '';
  if (/^not\s+required\b/i.test(clean)) return '';
  return clean;
};

const getCourseOrderRank = (course) => {
  const explicitOrder = Number(course?.display_order);
  if (Number.isFinite(explicitOrder) && explicitOrder > 0) {
    return explicitOrder;
  }
  const key = String(
    course?.track_key || normalizeCourseKey(course?.course_code || course?.course_name || '')
  )
    .trim()
    .toLowerCase();
  const idx = DESIRED_COURSE_ORDER.indexOf(key);
  return idx === -1 ? Number.MAX_SAFE_INTEGER : idx + 1;
};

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
  return isClosedHistoricalBatch(item, label);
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

    const courseTag = String(
      item.course_code || item.course || item.track_key || ''
    ).trim();
    if (courseTag && !isBtcCourse(courseTag)) {
      return;
    }

    const label = String(
      item.batch_name ||
      item.batch_code ||
      item.batch ||
      item.name ||
      item.label ||
      ''
    ).trim();

    if (
      isActiveBatchRecord(item) &&
      !isBatchClosedByFlags(item, label) &&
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

const expandCourseOptions = (courses = []) => {
  const expanded = [];
  const seen = new Set();

  (Array.isArray(courses) ? courses : []).forEach((c) => {
    const rawKey = String(
      c?.track_key || normalizeCourseKey(c?.course_code || c?.course_name || '')
    )
      .trim()
      .toLowerCase();
    const name = String(c?.course_name || c?.course_code || c?.code || '').trim();
    const dedupeKey = rawKey || name.toLowerCase();
    if (!dedupeKey || seen.has(dedupeKey)) return;
    seen.add(dedupeKey);

    const resolvedName = name || dedupeKey.toUpperCase();
    expanded.push({
      ...c,
      option_key: dedupeKey,
      track_key: rawKey || dedupeKey,
      course_name: resolvedName,
      label: resolvedName,
      supporting_doc_label: cleanDocLabel(c?.supporting_doc_label),
      has_batches:
        typeof c?.has_batches === 'boolean' ? c.has_batches : isBtcCourse(c),
    });
  });

  return expanded.sort(
    (a, b) =>
      getCourseOrderRank(a) - getCourseOrderRank(b) ||
      String(a.course_name || '').localeCompare(String(b.course_name || ''))
  );
};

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

export function CurriculumProvider({ children, authorizedApiFetch }) {
  const [catalog, setCatalog] = useState({
    courses: [],
    expandedCourses: [],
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

      const rawBatches = Array.isArray(normalized?.batches)
        ? normalized.batches
        : [];
      const activeBatches = rawBatches.filter((b) => isActiveBatchRecord(b));
      const rawBtcBatches = Array.isArray(normalized?.btcBatches)
        ? normalized.btcBatches
        : [];

      const sourceCourses = Array.isArray(normalized?.courses)
        ? normalized.courses
        : [];
      const expandedCourses = expandCourseOptions(sourceCourses);

      setRuntimeCourseCatalog(expandedCourses);
      setRuntimeBatchCatalog(activeBatches);

      const nextCatalog = {
        courses: expandedCourses,
        expandedCourses,
        sections: Array.isArray(normalized?.sections) ? normalized.sections : [],
        subjects: deduplicateSubjectsByTrack(normalized?.subjects),
        batches: activeBatches,
        btcBatches: [],
      };
      nextCatalog.btcBatches = extractActiveBtcBatches({
        batches: activeBatches,
        btcBatches: rawBtcBatches,
      });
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

  const hasBatchesForCourse = useCallback(
    (courseValue) => {
      const matched = catalog.courses.find((c) => doesCourseMatch(c, courseValue));
      if (matched && typeof matched.has_batches === 'boolean') {
        return matched.has_batches;
      }
      return isBtcCourse(courseValue);
    },
    [catalog.courses]
  );

  const getBatchesForCourse = useCallback(
    (courseValue) => (hasBatchesForCourse(courseValue) ? catalog.btcBatches : []),
    [catalog.btcBatches, hasBatchesForCourse]
  );

  const getBtcBatches = useCallback(() => catalog.btcBatches, [catalog.btcBatches]);

  const courseOptions = useMemo(
    () =>
      catalog.expandedCourses.map((c) => ({
        id: c.id ?? c.course_id,
        value: c.course_name,
        label: c.course_name,
        track_key: c.track_key,
        display_order: c.display_order ?? null,
        has_batches: c.has_batches,
        eligibility_requirement: c.eligibility_requirement ?? '',
        min_ministry_years: c.min_ministry_years ?? 0,
        supporting_doc_label: cleanDocLabel(c.supporting_doc_label),
        application_fee: c.application_fee ?? null,
        monthly_tuition_fee: c.monthly_tuition_fee ?? null,
        graduation_fee: c.graduation_fee ?? null,
        total_fee: c.total_fee ?? null,
        is_free: Boolean(c.is_free),
        currency: c.currency ?? 'INR',
      })),
    [catalog.expandedCourses]
  );

  const value = useMemo(
    () => ({
      courses: catalog.courses,
      courseCatalog: catalog.courses,
      courseOptions,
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
      getSubjectsByCourse: getSubjectsForCourse,
      getSectionsByCourse: getSectionsForCourse,
      getYearSemestersByCourse: getYearSemestersForCourse,
    }),
    [
      catalog,
      courseOptions,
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