/**
 * ============================================================================
 * CurriculumContext — Application-Wide Provider for Courses, Sections & Subjects
 * ============================================================================
 */

import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useMemo,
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

export function CurriculumProvider({ children, authorizedApiFetch }) {
  const [catalog, setCatalog] = useState({ courses: [], sections: [], subjects: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const refreshCurriculum = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const normalized = await fetchNormalizedCurriculum(authorizedApiFetch);
      setCatalog(normalized);
    } catch (err) {
      console.error('Curriculum load error:', err);
      setError(err.message || 'Failed to load courses and subjects');
    } finally {
      setLoading(false);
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
      const keys = structured.map((s) => s.label).filter(Boolean);
      if (!keys.includes('General / All Semesters')) {
        keys.push('General / All Semesters');
      }
      return keys;
    },
    [catalog.sections, catalog.subjects, catalog.courses]
  );

  const value = useMemo(
    () => ({
      courses: catalog.courses,
      sections: catalog.sections,
      subjects: catalog.subjects,
      loading,
      error,
      refreshCurriculum,
      getSubjectsForCourse,
      getSectionsForCourse,
      getStructuredSectionsForCourse,
      getGroupedSubjectsForCourse,
      getYearSemestersForCourse,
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