import {
    DTH_BTH_CURRICULUM,
    MDIV_MTH_CURRICULUM,
    resolveSubjectCategory,
    resolveSubjectSemester,
} from '../AcademicEvaluations/SubjectCategories';

export const BTC_EXAM_SUBJECTS = [
    'PENTATEUCH',
    'SYNOPTIC GOSPEL',
    'HISTORICAL BOOKS',
    'LIFE OF CHRIST',
    'ACTS & LETTERS',
    'POETIC BOOKS',
    'GENERAL EPISTLES & REVELATION',
    'EVANGELISM MINISTRY AND MISSION',
    'HOMILETICS',
    'MAJOR PROPHETS',
];

// Local date in YYYY-MM-DD format (avoids UTC timezone shift)
export function getTodayLocalDate() {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

// Read logged-in user object from prop or localStorage
export function getLoggedInUser(currentUser) {
    if (currentUser && (currentUser.email || currentUser.role)) {
        return currentUser;
    }
    try {
        const stored = JSON.parse(
            localStorage.getItem('user') || localStorage.getItem('cbc_user') || 'null'
        );
        if (stored) return stored;
    } catch (e) {
        // ignore storage parse errors
    }
    const fallbackEmail = localStorage.getItem('userEmail') || localStorage.getItem('email') || '';
    const fallbackRole = localStorage.getItem('userRole') || localStorage.getItem('role') || '';
    return { email: fallbackEmail, role: fallbackRole };
}

// Build Axios config with Bearer token from storage and credentials enabled
export function getAuthConfig() {
    const rawToken =
        localStorage.getItem('token') ||
        localStorage.getItem('authToken') ||
        localStorage.getItem('accessToken') ||
        localStorage.getItem('jwt') ||
        sessionStorage.getItem('token') ||
        sessionStorage.getItem('authToken') ||
        sessionStorage.getItem('accessToken') ||
        '';

    let parsedToken = rawToken;
    if (!parsedToken) {
        for (const key of ['user', 'cbc_user']) {
            try {
                const obj = JSON.parse(
                    localStorage.getItem(key) || sessionStorage.getItem(key) || 'null'
                );
                if (obj?.token || obj?.accessToken || obj?.authToken) {
                    parsedToken = obj.token || obj.accessToken || obj.authToken;
                    break;
                }
            } catch (e) {
                // ignore parse errors
            }
        }
    }

    const cleanToken = String(parsedToken || '')
        .replace(/^Bearer\s+/i, '')
        .trim();

    return {
        withCredentials: true,
        headers: cleanToken ? { Authorization: `Bearer ${cleanToken}` } : {},
    };
}

// Normalize subject labels so slight spelling variants map to the same key
export function normalizeSubjectKey(name) {
    const cleaned = String(name || '')
        .trim()
        .toUpperCase()
        .replace(/\s+/g, ' ');

    const aliases = {
        PENTATECH: 'PENTATEUCH',
        PENTATEUCH: 'PENTATEUCH',
        'LIFFE OF CHRIST': 'LIFE OF CHRIST',
        'LIFE OF CHRIST': 'LIFE OF CHRIST',
        'ACTS & LETTERS': 'ACTS & LETTERS',
        'EVANGELISM MINISTRY AND MISSIOON': 'EVANGELISM MINISTRY AND MISSION',
        'EVANGELISM MINISTRY AND MISSION': 'EVANGELISM MINISTRY AND MISSION',
    };

    return aliases[cleaned] || cleaned;
}

export function normalizeNameKey(name) {
    return String(name || '')
        .trim()
        .toLowerCase()
        .replace(/\s+/g, ' ');
}

export function getStudentFullName(student) {
    return [student.title_prefix, student.first_name, student.last_name]
        .filter(Boolean)
        .join(' ')
        .trim();
}

export function getStudentBatchLabel(student) {
    const b = student?.batch ? String(student.batch).trim() : '';
    return b || 'Unassigned Batch';
}

export function getStudentCourseLabel(record) {
    const raw =
        record?.course ||
        record?.course_name ||
        record?.program ||
        record?.course_title ||
        '';
    const trimmed = String(raw).trim();
    return trimmed || 'Not Assigned';
}

// Fisher-Yates shuffle so questions randomize on every page load / subject switch
export function shuffleArray(list) {
    const arr = [...list];
    for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
}

export function getSubjectsForTrack(track) {
    if (track === 'DTH_BTH') {
        return DTH_BTH_CURRICULUM.map((item) => ({
            id: item.key,
            label: item.label,
            sectionKey: item.section,
            semester: item.semester,
        }));
    }
    if (track === 'MDIV_MTH') {
        return MDIV_MTH_CURRICULUM.map((item) => ({
            id: item.key,
            label: item.label,
            sectionKey: item.section,
            semester: item.semester,
        }));
    }
    return BTC_EXAM_SUBJECTS.map((title) => {
        const cat = resolveSubjectCategory({ subject_key: title, subject_label: title });
        const sem = resolveSubjectSemester({ subject_key: title, subject_label: title });
        return {
            id: title.toLowerCase().replace(/[^a-z0-9]+/g, '_'),
            label: title,
            sectionKey: cat.key,
            semester: sem,
        };
    });
}