/**
 * ============================================================================
 * @file SubjectCategories.js
 * @description Subject categorization (Old Testament, New Testament, Life of Christ),
 *              Telugu subject titles, student creation course options, and
 *              course-based semester assignment rules.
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

const TELUGU_SUBJECT_MAP = [
    {
        telugu: 'ధర్మశాస్త్రం',
        patterns: ['pentateuch', 'dharmashastram'],
    },
    {
        telugu: 'చరిత్ర పుస్తకములు',
        patterns: ['historical', 'charitra'],
    },
    {
        telugu: 'పద్యభాగ పుస్తకములు',
        patterns: ['poetic', 'poetry', 'padyabhaga'],
    },
    {
        telugu: 'పెద్ద ప్రవక్తలు',
        patterns: ['major_prophets', 'major prophets', 'pedda pravaktalu'],
    },
    {
        telugu: 'చిన్న ప్రవక్తలు',
        patterns: ['minor_prophets', 'minor prophets', 'minior', 'chinna pravaktalu'],
    },
    {
        telugu: '4 సువార్త పుస్తకాలు',
        patterns: ['synoptic', 'gospel', 'suvartha'],
    },
    {
        telugu: 'పౌలు 13 పత్రికలు',
        patterns: ['acts', 'letters', 'paul', 'patrikalu'],
    },
    {
        telugu: '8 సాధారణ పత్రికలు',
        patterns: ['general_epistles', 'general epistles', 'revelation', 'sadharana'],
    },
    {
        telugu: 'అపోలాజెటిక్స్',
        patterns: ['apologetics', 'apologetic'],
    },
    {
        telugu: 'ప్రసంగశాస్త్రము',
        patterns: ['homiletics', 'homeletics', 'prasangashastram'],
    },
    {
        telugu: 'యేసుక్రీస్తు జీవితం',
        patterns: ['loc', 'life of christ', 'liffe of christ', 'jeevitam'],
    },
    {
        telugu: 'సువార్త పనులు',
        patterns: ['evangelism', 'mission', 'missioon', 'panulu'],
    },
];

/**
 * Resolves a subject record into Old Testament, New Testament, or Life of Christ.
 */
export function resolveSubjectCategory(subject) {
    const rawKey = String(subject?.subject_key || '').toLowerCase().trim();
    const rawLabel = String(subject?.subject_label || '').toLowerCase().trim();
    const combined = `${rawKey} ${rawLabel}`;

    for (const cat of SUBJECT_CATEGORIES) {
        if (cat.keywords.some((kw) => combined.includes(kw))) {
            return cat;
        }
    }

    return SUBJECT_CATEGORIES[1]; // Default fallback: New Testament
}

/**
 * Resolves the Telugu subject name from explicit DB fields or key/label matching.
 */
export function resolveSubjectTeluguName(subject) {
    const explicitTelugu =
        subject?.telugu_name ||
        subject?.subject_telugu ||
        subject?.telugu_label ||
        '';

    if (String(explicitTelugu).trim()) {
        return String(explicitTelugu).trim();
    }

    const combined = `${subject?.subject_key || ''} ${subject?.subject_label || ''}`
        .toLowerCase()
        .trim();

    for (const entry of TELUGU_SUBJECT_MAP) {
        if (entry.patterns.some((pat) => combined.includes(pat))) {
            return entry.telugu;
        }
    }

    return '';
}

/**
 * Returns the available semesters for a given course.
 */
export function getSemestersForCourse(courseName) {
    const course = String(courseName || '').toUpperCase().trim();

    if (
        course.includes('M.DIV') ||
        course.includes('MDIV') ||
        course.includes('B.TH') ||
        course.includes('BTH')
    ) {
        return ['Semester 1', 'Semester 2', 'Semester 3', 'Semester 4'];
    }
    if (course.includes('D.TH') || course.includes('DTH') || course.includes('DIPLOMA')) {
        return ['Semester 1', 'Semester 2', 'Semester 3'];
    }
    // Default (BTC & Certificate courses): 2 Semesters
    return ['Semester 1', 'Semester 2'];
}

/**
 * Assigns a semester label to a subject based on the student's enrolled course
 * and the subject's category / progression order.
 */
export function resolveSubjectSemester(subject, courseName, indexInCategory = 0) {
    if (subject?.semester && String(subject.semester).trim()) {
        return String(subject.semester).trim();
    }

    const semesters = getSemestersForCourse(courseName);
    const category = resolveSubjectCategory(subject);
    const combined = `${subject?.subject_key || ''} ${subject?.subject_label || ''}`.toLowerCase();

    if (semesters.length >= 4) {
        if (category.key === 'OLD_TESTAMENT') {
            return indexInCategory < 3 ? 'Semester 1' : 'Semester 2';
        }
        if (category.key === 'NEW_TESTAMENT') {
            return indexInCategory < 3 ? 'Semester 2' : 'Semester 3';
        }
        return 'Semester 4';
    }

    if (semesters.length === 3) {
        if (category.key === 'OLD_TESTAMENT') return 'Semester 1';
        if (category.key === 'NEW_TESTAMENT') return 'Semester 2';
        return 'Semester 3';
    }

    // 2-Semester distribution (BTC & Standard Courses)
    const sem1Keywords = [
        'pentateuch',
        'historical',
        'synoptic',
        'acts',
        'loc',
        'life of christ',
        'liffe of christ',
    ];
    const isSem1 = sem1Keywords.some((kw) => combined.includes(kw));
    return isSem1 ? 'Semester 1' : 'Semester 2';
}