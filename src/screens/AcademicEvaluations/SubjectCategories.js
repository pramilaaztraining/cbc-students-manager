/**
 * ============================================================================
 * @file SubjectCategories.js
 * @description Course-aware curriculum grouping:
 *   - BTC: Grouped by Old Testament, New Testament, Life of Christ (Sem 1 & 2)
 *   - D.Th & B.Th: Grouped by Year 1 & Year 2 (First & Second Semester, with CH)
 *   - M.Div \ M.Min & M.Th: Grouped by Year 1 & Year 2 (First & Second Semester)
 * ============================================================================
 */

export const STUDENT_COURSES = [
  'BTC',
  'D.Th',
  'B.Th',
  'M.Div \\ M.Min',
  'M.Th',
];

export const SUBJECT_CATEGORIES = [
  {
    key: 'OLD_TESTAMENT',
    label: 'Old Testament',
    teluguLabel: 'పాత నిబంధన',
    badgeCode: 'OT',
    keywords: [
      'pentateuch',
      'historical',
      'poetic',
      'poetry',
      'major_prophets',
      'major prophets',
      'minor_prophets',
      'minor prophets',
      'minior',
      'old testament',
    ],
  },
  {
    key: 'NEW_TESTAMENT',
    label: 'New Testament',
    teluguLabel: 'కొత్త నిబంధన',
    badgeCode: 'NT',
    keywords: [
      'synoptic',
      'gospel',
      'acts',
      'letters',
      'paul',
      'general_epistles',
      'general epistles',
      'revelation',
      'apologetics',
      'homiletics',
      'homeletics',
      'new testament',
    ],
  },
  {
    key: 'LIFE_OF_CHRIST',
    label: 'Life of Christ',
    teluguLabel: 'యేసుక్రీస్తు జీవితం',
    badgeCode: 'LOC',
    keywords: [
      'loc',
      'life of christ',
      'liffe of christ',
      'evangelism',
      'mission',
      'missioon',
      'digital evangelism',
    ],
  },
];

// Semester-wise section cards for D.Th, B.Th, M.Div \ M.Min, and M.Th
export const HIGHER_COURSE_SECTIONS = [
  {
    key: 'Y1_S1',
    label: 'First Year — First Semester',
    teluguLabel: 'మొదటి సంవత్సరం • సెమిస్టర్ 1',
    badgeCode: 'Y1-S1',
  },
  {
    key: 'Y1_S2',
    label: 'First Year — Second Semester',
    teluguLabel: 'మొదటి సంవత్సరం • సెమిస్టర్ 2',
    badgeCode: 'Y1-S2',
  },
  {
    key: 'Y2_S1',
    label: 'Second Year — First Semester',
    teluguLabel: 'రెండవ సంవత్సరం • సెమిస్టర్ 1',
    badgeCode: 'Y2-S1',
  },
  {
    key: 'Y2_S2',
    label: 'Second Year — Second Semester',
    teluguLabel: 'రెండవ సంవత్సరం • సెమిస్టర్ 2',
    badgeCode: 'Y2-S2',
  },
];

// D.Th & B.Th Curriculum Definitions
export const DTH_BTH_CURRICULUM = [
  // First Year - First Semester
  { key: 'dth_ot_survey', label: 'O.T Survey (3 CH)', section: 'Y1_S1', semester: 'First Year - Sem 1' },
  { key: 'dth_basic_spirituality', label: 'Basic Spirituality (2 CH)', section: 'Y1_S1', semester: 'First Year - Sem 1' },
  { key: 'dth_church_history_1', label: 'Church History - I (3 CH)', section: 'Y1_S1', semester: 'First Year - Sem 1' },
  { key: 'dth_systematic_theology_1', label: 'Systematic Theology - I (3 CH)', section: 'Y1_S1', semester: 'First Year - Sem 1' },
  { key: 'dth_outreach_program', label: 'Outreach Program (2 CH)', section: 'Y1_S1', semester: 'First Year - Sem 1' },

  // First Year - Second Semester
  { key: 'dth_nt_survey', label: 'N.T Survey (3 CH)', section: 'Y1_S2', semester: 'First Year - Sem 2' },
  { key: 'dth_major_religions_india', label: 'Major Religions in India (3 CH)', section: 'Y1_S2', semester: 'First Year - Sem 2' },
  { key: 'dth_church_history_2', label: 'Church History - II (Indian) (3 CH)', section: 'Y1_S2', semester: 'First Year - Sem 2' },
  { key: 'dth_systematic_theology_2', label: 'Systematic Theology - II (3 CH)', section: 'Y1_S2', semester: 'First Year - Sem 2' },
  { key: 'dth_intro_to_mission', label: 'Introduction to Mission (2 CH)', section: 'Y1_S2', semester: 'First Year - Sem 2' },

  // Second Year - First Semester
  { key: 'dth_life_of_christ', label: 'Life of Christ (2 CH)', section: 'Y2_S1', semester: 'Second Year - Sem 1' },
  { key: 'dth_pastoral_care', label: 'Pastoral Care & Counseling (3 CH)', section: 'Y2_S1', semester: 'Second Year - Sem 1' },
  { key: 'dth_research_methodology', label: 'Research Methodology (3 CH)', section: 'Y2_S1', semester: 'Second Year - Sem 1' },
  { key: 'dth_christian_ethics', label: 'Christian Ethics (3 CH)', section: 'Y2_S1', semester: 'Second Year - Sem 1' },
  { key: 'dth_personal_evangelism', label: 'Personal Evangelism (2 CH)', section: 'Y2_S1', semester: 'Second Year - Sem 1' },

  // Second Year - Second Semester
  { key: 'dth_praise_worship', label: 'Praise & Worship (2 CH)', section: 'Y2_S2', semester: 'Second Year - Sem 2' },
  { key: 'dth_christian_education', label: 'Christian Education (3 CH)', section: 'Y2_S2', semester: 'Second Year - Sem 2' },
  { key: 'dth_hermeneutics_homiletics', label: 'Hermeneutics & Homiletics (3 CH)', section: 'Y2_S2', semester: 'Second Year - Sem 2' },
  { key: 'dth_church_admin', label: 'Church Administration & Leadership (3 CH)', section: 'Y2_S2', semester: 'Second Year - Sem 2' },
  { key: 'dth_apologetics', label: 'Apologetics (2 CH)', section: 'Y2_S2', semester: 'Second Year - Sem 2' },
];

// M.Div \ M.Min & M.Th Curriculum Definitions
export const MDIV_MTH_CURRICULUM = [
  // First Year - First Semester
  { key: 'mdiv_adv_ot_survey', label: 'Advan. O.T Survey', section: 'Y1_S1', semester: 'First Year - Sem 1' },
  { key: 'mdiv_christian_leadership', label: 'Christian Leadership', section: 'Y1_S1', semester: 'First Year - Sem 1' },
  { key: 'mdiv_indian_christian_theology', label: 'Indian Christian Theology', section: 'Y1_S1', semester: 'First Year - Sem 1' },
  { key: 'mdiv_personal_discipleship', label: 'Personal Discipleship', section: 'Y1_S1', semester: 'First Year - Sem 1' },
  { key: 'mdiv_church_planting_missions', label: 'Church Planting & Missions', section: 'Y1_S1', semester: 'First Year - Sem 1' },

  // First Year - Second Semester
  { key: 'mdiv_hermeneutics_homiletics', label: 'Hermeneutics & Homiletics', section: 'Y1_S2', semester: 'First Year - Sem 2' },
  { key: 'mdiv_advanced_nt', label: 'Advanced N.T', section: 'Y1_S2', semester: 'First Year - Sem 2' },
  { key: 'mdiv_history_israel_india', label: 'History of Israel & India', section: 'Y1_S2', semester: 'First Year - Sem 2' },
  { key: 'mdiv_systematic_theology', label: 'Systematic Theology', section: 'Y1_S2', semester: 'First Year - Sem 2' },
  { key: 'mdiv_pastoral_theology', label: 'Pastoral Theology', section: 'Y1_S2', semester: 'First Year - Sem 2' },

  // Second Year - First Semester
  { key: 'mdiv_adv_christian_education', label: 'Adv. Christian Education', section: 'Y2_S1', semester: 'Second Year - Sem 1' },
  { key: 'mdiv_world_religions', label: 'World Religions', section: 'Y2_S1', semester: 'Second Year - Sem 1' },
  { key: 'mdiv_christian_apologetics', label: 'Christian Apologetics', section: 'Y2_S1', semester: 'Second Year - Sem 1' },
  { key: 'mdiv_research_methodology', label: 'Research Methodology', section: 'Y2_S1', semester: 'Second Year - Sem 1' },
  { key: 'mdiv_christian_counseling', label: 'Christian Counseling', section: 'Y2_S1', semester: 'Second Year - Sem 1' },

  // Second Year - Second Semester
  { key: 'mdiv_modern_church_history', label: 'Modern Church History', section: 'Y2_S2', semester: 'Second Year - Sem 2' },
  { key: 'mdiv_children_youth_ministry', label: 'Children & Youth Ministry', section: 'Y2_S2', semester: 'Second Year - Sem 2' },
  { key: 'mdiv_biblical_theology', label: 'Biblical Theology', section: 'Y2_S2', semester: 'Second Year - Sem 2' },
  { key: 'mdiv_practical_preaching', label: 'Practical Preaching', section: 'Y2_S2', semester: 'Second Year - Sem 2' },
  { key: 'mdiv_thesis_writing', label: 'Thesis Writing', section: 'Y2_S2', semester: 'Second Year - Sem 2' },
];

const TELUGU_SUBJECT_MAP = [
  { telugu: 'ధర్మశాస్త్రం', patterns: ['pentateuch'] },
  { telugu: 'చరిత్ర పుస్తకములు', patterns: ['historical'] },
  { telugu: 'పద్యభాగ పుస్తకములు', patterns: ['poetic', 'poetry'] },
  { telugu: 'పెద్ద ప్రవక్తలు', patterns: ['major_prophets', 'major prophets'] },
  { telugu: 'చిన్న ప్రవక్తలు', patterns: ['minor_prophets', 'minor prophets', 'minior'] },
  { telugu: '4 సువార్త పుస్తకాలు', patterns: ['synoptic', 'gospel'] },
  { telugu: 'పౌలు 13 పత్రికలు', patterns: ['acts', 'letters', 'paul'] },
  { telugu: '8 సాధారణ పత్రికలు', patterns: ['general_epistles', 'general epistles', 'revelation'] },
  { telugu: 'అపోలాజెటిక్స్', patterns: ['apologetics', 'apologetic'] },
  { telugu: 'ప్రసంగశాస్త్రము', patterns: ['homiletics', 'homeletics'] },
  { telugu: 'యేసుక్రీస్తు జీవితం', patterns: ['loc', 'life of christ', 'liffe of christ'] },
  { telugu: 'సువార్త పనులు', patterns: ['evangelism', 'mission', 'missioon'] },
];

export function resolveCourseTrack(courseName) {
  const c = String(courseName || '').toUpperCase().trim();
  if (c.includes('M.DIV') || c.includes('MDIV') || c.includes('M.MIN') || c.includes('M.TH') || c.includes('MTH')) {
    return 'MDIV_MTH';
  }
  if (c.includes('D.TH') || c.includes('DTH') || c.includes('B.TH') || c.includes('BTH')) {
    return 'DTH_BTH';
  }
  return 'BTC';
}

export function getSectionsForCourse(courseName) {
  const track = resolveCourseTrack(courseName);
  if (track === 'BTC') {
    return SUBJECT_CATEGORIES;
  }
  return HIGHER_COURSE_SECTIONS;
}

export function getSemestersForCourse(courseName) {
  const track = resolveCourseTrack(courseName);
  if (track === 'BTC') {
    return ['Semester 1', 'Semester 2'];
  }
  return [
    'First Year - Sem 1',
    'First Year - Sem 2',
    'Second Year - Sem 1',
    'Second Year - Sem 2',
  ];
}

export function resolveSubjectCategory(subject) {
  const rawKey = String(subject?.subject_key || '').toLowerCase().trim();
  const rawLabel = String(subject?.subject_label || '').toLowerCase().trim();
  const combined = `${rawKey} ${rawLabel}`;

  for (const cat of SUBJECT_CATEGORIES) {
    if (cat.keywords.some((kw) => combined.includes(kw))) {
      return cat;
    }
  }
  return SUBJECT_CATEGORIES[1];
}

export function resolveSubjectTeluguName(subject) {
  const explicitTelugu =
    subject?.telugu_name || subject?.subject_telugu || subject?.telugu_label || '';
  if (String(explicitTelugu).trim()) {
    return String(explicitTelugu).trim();
  }

  const key = String(subject?.subject_key || '').toLowerCase().trim();
  // Only apply BTC Telugu subtitles to BTC subjects
  if (key.startsWith('dth_') || key.startsWith('mdiv_')) {
    return '';
  }

  const combined = `${key} ${subject?.subject_label || ''}`.toLowerCase().trim();
  for (const entry of TELUGU_SUBJECT_MAP) {
    if (entry.patterns.some((pat) => combined.includes(pat))) {
      return entry.telugu;
    }
  }
  return '';
}

export function resolveSubjectSemester(subject) {
  const key = String(subject?.subject_key || '').toLowerCase().trim();
  const dthMatch = DTH_BTH_CURRICULUM.find((item) => item.key === key);
  if (dthMatch) return dthMatch.semester;

  const mdivMatch = MDIV_MTH_CURRICULUM.find((item) => item.key === key);
  if (mdivMatch) return mdivMatch.semester;

  const combined = `${key} ${subject?.subject_label || ''}`.toLowerCase();
  const sem1Keywords = ['pentateuch', 'historical', 'synoptic', 'acts', 'loc', 'life of christ', 'liffe of christ'];
  return sem1Keywords.some((kw) => combined.includes(kw)) ? 'Semester 1' : 'Semester 2';
}