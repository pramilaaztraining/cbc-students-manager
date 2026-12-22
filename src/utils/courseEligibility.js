/**
 * ============================================================================
 * @file src/utils/courseEligibility.js
 * @description Course eligibility checklist rules and normalized evaluator.
 *              Uses `normalizeCourseKey` so aliases such as `M.Min / M.Div`,
 *              `M.Div / M.Min`, and `mdiv_mmin` resolve consistently.
 * ============================================================================
 */

import { normalizeCourseKey } from './curriculumHelper';

export const COURSE_ELIGIBILITY_RULES = {
  BTC: {
    summary: 'Open to believers seeking foundational Bible training (100% free).',
    requirements: [
      { id: 'faith', label: 'Active Christian testimony / local church fellowship' },
      { id: 'literacy', label: 'Basic reading & writing ability in instruction language' },
      { id: 'attendance', label: 'Willingness to attend scheduled classes & assignments' },
    ],
  },
  'D.Th': {
    summary: 'Diploma in Theology for foundational ministry preparation.',
    requirements: [
      { id: 'schooling', label: 'Completed SSLC / 10th or equivalent (12th preferred)' },
      { id: 'ministry', label: 'Active involvement in church or ministry service' },
      { id: 'reference', label: 'Able to provide pastor/church reference' },
    ],
  },
  'B.Th': {
    summary: 'Bachelor of Theology undergraduate programme.',
    requirements: [
      { id: 'inter', label: 'Completed 10+2 / Intermediate or equivalent (or CBC bridging approval)' },
      { id: 'calling', label: 'Clear sense of call to ministry / theological study' },
      { id: 'reference', label: 'Pastor / ministry leader recommendation available' },
    ],
  },
  'M.Min / M.Div': {
    summary: 'Master-level ministry & divinity track.',
    requirements: [
      { id: 'degree', label: 'Bachelor’s degree (or recognized theological diploma + experience)' },
      { id: 'ministry_exp', label: 'Prior church, missions, or teaching exposure' },
    ],
  },
  'M.Th': {
    summary: 'Master of Theology advanced research & teaching track.',
    requirements: [
      { id: 'bth', label: 'B.Th / B.Div or equivalent theological degree completed' },
      { id: 'academic', label: 'Meets faculty academic & language requirements' },
    ],
  },
};

export function evaluateEligibility(course, checkedIds = []) {
  const targetKey = normalizeCourseKey(course);
  const matchedEntry = Object.entries(COURSE_ELIGIBILITY_RULES).find(
    ([ruleCourse]) => normalizeCourseKey(ruleCourse) === targetKey
  );
  const rule = matchedEntry ? matchedEntry[1] : null;
  if (!rule) {
    return { status: 'unselected', missingCount: 0, totalCount: 0, rule: null };
  }
  const checkedSet = new Set(checkedIds);
  const missing = rule.requirements.filter((r) => !checkedSet.has(r.id));
  return {
    status: missing.length === 0 ? 'eligible' : 'incomplete',
    missingCount: missing.length,
    totalCount: rule.requirements.length,
    rule,
  };
}