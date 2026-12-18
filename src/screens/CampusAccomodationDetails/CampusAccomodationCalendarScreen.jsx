/**
 * ============================================================================
 * @file CampusAccomodationCalendarScreen.jsx
 * @description Manages student campus stay windows, accompanying family
 *              headcount, and the Campus Accommodation & Guest Roster.
 *              - Auto-populates and locks Course and Student Name as read-only
 *                for logged-in students (with "Find My Existing Record"
 *                fallback) while keeping full filters for staff/admin users.
 *              - Locks the roster to the student's own record and removes
 *                roster scrollbars when logged in as a student.
 *              - Shows Batch filters ONLY when BTC is selected, excludes
 *                closed historical batches (Batch 1–7), and ignores blank or
 *                "To Be Assigned" batch placeholders.
 *              - Uses shared Roll Number (`BTC_<BATCH>_<SEQ>` or
 *                `CBC_<COURSE>_<YEAR>_<SEQ>`) and name formatters from
 *                `StudentFormConstants.js`.
 *              - Safely guards `authorizedApiFetch` responses against `null`
 *                (e.g., expired or unauthenticated sessions).
 *              - Exports landscape A4 PDFs via the external public stylesheet
 *                `/CampusAccommodationPrint.css` (zero inline CSS) with the
 *                diagonal "CHRIST BIBLE COLLEGE (CBC)" watermark.
 * ============================================================================
 */

import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import StudentSearchSelect from '../../components/common/StudentSearchSelect';
import { apiFetch, parseJsonSafely } from '../../utils/api';
import {
  isBtcCourse,
  formatStudentRollNo,
  formatStudentFullName,
} from '../StudentDetail/StudentFormConstants';
import './CampusAccomodationCalendarScreen.css';

const WATERMARK_LABEL = 'CHRIST BIBLE COLLEGE (CBC)';

// Accompanying family relationship options with bilingual labels
const PARENT_OPTIONS = [
  { value: 'Mother / తల్లి', label: 'Mother', telugu: 'తల్లి' },
  { value: 'Father / తండ్రి', label: 'Father', telugu: 'తండ్రి' },
  { value: 'Husband / భర్త', label: 'Husband', telugu: 'భర్త' },
  { value: 'Wife / భార్య', label: 'Wife', telugu: 'భార్య' },
  { value: 'Guardian / సంరక్షకులు', label: 'Guardian', telugu: 'సంరక్షకులు' },
];

const DEFAULT_COURSES = ['BTC', 'D.Th', 'B.Th', 'M.Min / M.Div', 'M.Th'];

const MONTHS = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

// Minimum stay duration enforced between arrival and departure timestamps
const MIN_STAY_HOURS = 2;
const MIN_STAY_MS = MIN_STAY_HOURS * 60 * 60 * 1000;

const INITIAL_STAY_STATE = {
  stay_start_date_time: '',
  stay_end_date_time: '',
  family_parents: [],
  sons_count: 0,
  daughters_count: 0,
  brothers_count: 0,
  sisters_count: 0,
  stay_notes: '',
};

// Identifies unassigned or placeholder batch labels instead of real DB batches
const isUnassignedBatchValue = (batchLabel) => {
  const value = String(batchLabel ?? '')
    .trim()
    .toLowerCase();
  return (
    !value ||
    value === '—' ||
    value === '-' ||
    value === 'to be assigned' ||
    value === 'unassigned'
  );
};

// Identifies closed historical batches (Batch 1 through Batch 7)
const isClosedHistoricalBatch = (batchLabel) => {
  const match = String(batchLabel || '').trim().match(/^batch\s*(\d+)$/i);
  if (!match) return false;
  const num = Number(match[1]);
  return num >= 1 && num <= 7;
};

// Normalizes course names for consistent filtering across pickers and roster
const normalizeCourseKey = (val) => {
  const compact = String(val || '')
    .trim()
    .toUpperCase()
    .replace(/\s+/g, '');
  if (!compact) return '';
  if (compact === 'M.MIN' || compact === 'M.DIV' || compact === 'M.MIN/M.DIV') {
    return 'M.MIN/M.DIV';
  }
  return compact;
};

// Formats a student's roll number using year awareness for non-BTC tracks
const resolveDisplayRollNo = (student = {}) =>
  formatStudentRollNo(student, { useYearForNonBtc: true }) || '—';

// Resolves a student's full name with safe fallbacks across record shapes
const formatStudentNameOnly = (student = {}) => {
  if (!student) return '—';
  const fullName = formatStudentFullName(student);
  if (fullName) return fullName;

  const fallbackName = [student.student_name, student.full_name, student.name]
    .map((part) => String(part || '').trim())
    .find(Boolean);

  return fallbackName || '—';
};

// Parses local date-time strings without unintended UTC timezone shifting
const parseLocalDateTime = (val) => {
  if (!val) return null;
  const str = String(val).trim();
  const localMatch = str.match(
    /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2}))?/
  );
  if (localMatch) {
    const year = Number(localMatch[1]);
    const month = Number(localMatch[2]) - 1;
    const day = Number(localMatch[3]);
    const hours = Number(localMatch[4]);
    const minutes = Number(localMatch[5]);
    const seconds = Number(localMatch[6] || 0);
    const dt = new Date(year, month, day, hours, minutes, seconds);
    return Number.isNaN(dt.getTime()) ? null : dt;
  }
  const parsed = new Date(str);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
};

// Formats a Date instance into `YYYY-MM-DDTHH:mm` for datetime-local inputs
const formatDateToLocalInput = (date) => {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) return '';
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${year}-${month}-${day}T${hours}:${minutes}`;
};

// Normalizes stored date-time values into `YYYY-MM-DDTHH:mm` form input format
const toLocalDateTimeInput = (val) => {
  if (!val) return '';
  const str = String(val).trim();
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(str)) {
    return str.slice(0, 16);
  }
  const parsed = parseLocalDateTime(str);
  if (!parsed) return str.slice(0, 16);
  return formatDateToLocalInput(parsed);
};

// Escapes dynamic strings before interpolating into the printable HTML report
const escapeHtml = (value) =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

// Resolves the external print stylesheet URL for A4 PDF export
const getStayPrintStylesheetUrl = () => {
  const origin =
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : '';
  return `${origin}/CampusAccommodationPrint.css`;
};

// Returns today's date in `YYYY-MM-DD` format for PDF filenames
const getTodayDateSegment = () => {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
};

// Formats the report generation timestamp for the PDF header
const getFormattedGeneratedTimestamp = () =>
  new Date().toLocaleString('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });

// Sums accompanying family headcount (parents/spouse + sons/daughters/siblings)
const calculateRowTotal = (stay = {}) => {
  const parentCount = stay.family_parents
    ? String(stay.family_parents)
      .split(',')
      .filter((s) => s.trim().length > 0).length
    : 0;
  const sons = Math.max(0, Number(stay.sons_count ?? stay.children_count) || 0);
  const daughters = Math.max(0, Number(stay.daughters_count) || 0);
  const brothers = Math.max(0, Number(stay.brothers_count) || 0);
  const sisters = Math.max(0, Number(stay.sisters_count) || 0);
  return parentCount + sons + daughters + brothers + sisters;
};

export default function StayCalendarScreen({
  formData,
  rows = [],
  lookupOwnProfile,
  authorizedApiFetch,
  currentUser,
}) {
  // Guard asynchronous state updates after component unmount
  const isMountedRef = useRef(true);
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  // Delegate requests to authorizedApiFetch when provided, falling back to apiFetch
  const fetchWithAuth = useCallback(
    (endpoint, options = {}) => {
      if (typeof authorizedApiFetch === 'function') {
        return authorizedApiFetch(endpoint, options);
      }
      return apiFetch(endpoint, options);
    },
    [authorizedApiFetch]
  );

  // Determine role access and whether student-locked mode applies
  const userRole = (
    currentUser?.role || (currentUser?.is_anonymous ? 'anonymous' : '')
  ).toLowerCase();

  const isStudentLocked = userRole === 'student';

  const roleBadgeLabel =
    userRole === 'admin'
      ? 'ACCESS: ADMIN'
      : userRole === 'faculty'
        ? 'ACCESS: FACULTY'
        : 'ACCESS: STUDENT';

  // Attach resolved roll numbers to incoming directory rows
  const enrichedRows = useMemo(
    () =>
      (Array.isArray(rows) ? rows : []).map((row) => ({
        ...row,
        roll_no: resolveDisplayRollNo(row),
      })),
    [rows]
  );

  // Match the logged-in student to their corresponding directory record
  const activeStudentRecord = useMemo(() => {
    if (!isStudentLocked || enrichedRows.length === 0) return null;

    const possibleIds = [
      formData?.id,
      currentUser?.student_id,
      currentUser?.studentId,
      currentUser?.id,
    ]
      .filter((v) => v !== undefined && v !== null && String(v).trim() !== '')
      .map(String);

    if (possibleIds.length > 0) {
      const byId = enrichedRows.find((r) => possibleIds.includes(String(r.id)));
      if (byId) return byId;
    }

    const userEmail = String(currentUser?.email || '').trim().toLowerCase();
    if (userEmail) {
      const byEmail = enrichedRows.find(
        (r) => String(r.email || '').trim().toLowerCase() === userEmail
      );
      if (byEmail) return byEmail;
    }

    return enrichedRows[0];
  }, [isStudentLocked, enrichedRows, formData?.id, currentUser]);

  // Stay form filters, selected student, and backend stay records map
  const [pickerCourseFilter, setPickerCourseFilter] = useState('ALL');
  const [pickerBatchFilter, setPickerBatchFilter] = useState('ALL');

  const [selectedStudentId, setSelectedStudentId] = useState('');
  const [allStaysMap, setAllStaysMap] = useState({});
  const allStaysMapRef = useRef(allStaysMap);
  allStaysMapRef.current = allStaysMap;

  const [isLoadingStays, setIsLoadingStays] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [statusBanner, setStatusBanner] = useState(null);

  // Roster filters, sorting, and active stay form values
  const [rosterCourseFilter, setRosterCourseFilter] = useState('ALL');
  const [rosterBatchFilter, setRosterBatchFilter] = useState('ALL');
  const [rosterSelectedStudentId, setRosterSelectedStudentId] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [sortBy, setSortBy] = useState('roll_no');
  const [expandedNotesIds, setExpandedNotesIds] = useState({});
  const [stayData, setStayData] = useState(INITIAL_STAY_STATE);

  const showPickerBatchFilter = !isStudentLocked && isBtcCourse(pickerCourseFilter);
  const showRosterBatchFilter = !isStudentLocked && isBtcCourse(rosterCourseFilter);

  // Clear batch filter whenever the selected course is not BTC
  useEffect(() => {
    if (!showPickerBatchFilter && pickerBatchFilter !== 'ALL') {
      setPickerBatchFilter('ALL');
    }
  }, [showPickerBatchFilter, pickerBatchFilter]);

  useEffect(() => {
    if (!showRosterBatchFilter && rosterBatchFilter !== 'ALL') {
      setRosterBatchFilter('ALL');
    }
  }, [showRosterBatchFilter, rosterBatchFilter]);

  // Merge default courses with any distinct courses present in student records
  const buildCourseOptions = useCallback((studentRows) => {
    const map = new Map();
    DEFAULT_COURSES.forEach((course) => {
      map.set(normalizeCourseKey(course), course);
    });
    (Array.isArray(studentRows) ? studentRows : []).forEach((s) => {
      const courseName = String(s.course || '').trim();
      const key = normalizeCourseKey(courseName);
      if (key && !map.has(key)) {
        map.set(key, courseName);
      }
    });
    return Array.from(map.values());
  }, []);

  const matchesCourseFilter = useCallback((studentCourse, filterVal) => {
    if (!filterVal || filterVal === 'ALL') return true;
    return normalizeCourseKey(studentCourse) === normalizeCourseKey(filterVal);
  }, []);

  const pickerAvailableCourses = useMemo(
    () => buildCourseOptions(enrichedRows),
    [enrichedRows, buildCourseOptions]
  );

  // Extract valid active BTC batch options while excluding unassigned and closed batches
  const pickerAvailableBatches = useMemo(() => {
    if (!showPickerBatchFilter) return [];
    const set = new Set();
    enrichedRows.forEach((s) => {
      const rawBatch = String(s.batch || '').trim();
      if (
        isBtcCourse(s.course) &&
        !isUnassignedBatchValue(rawBatch) &&
        !isClosedHistoricalBatch(rawBatch)
      ) {
        set.add(rawBatch);
      }
    });
    return Array.from(set).sort();
  }, [enrichedRows, showPickerBatchFilter]);

  // Filter student options for the top stay editor picker
  const pickerFilteredStudents = useMemo(() => {
    return enrichedRows.filter((s) => {
      if (!matchesCourseFilter(s.course, pickerCourseFilter)) {
        return false;
      }
      if (showPickerBatchFilter && pickerBatchFilter !== 'ALL') {
        const stuBatch = String(s.batch || '').trim();
        if (isUnassignedBatchValue(stuBatch) || stuBatch !== pickerBatchFilter) {
          return false;
        }
      }
      return true;
    });
  }, [
    enrichedRows,
    pickerCourseFilter,
    showPickerBatchFilter,
    pickerBatchFilter,
    matchesCourseFilter,
  ]);

  const rosterAvailableCourses = useMemo(
    () => buildCourseOptions(enrichedRows),
    [enrichedRows, buildCourseOptions]
  );

  const rosterCourseMatchedRows = useMemo(() => {
    return enrichedRows.filter((s) =>
      matchesCourseFilter(s.course, rosterCourseFilter)
    );
  }, [enrichedRows, rosterCourseFilter, matchesCourseFilter]);

  // Extract valid active BTC batch options for the roster filter bar
  const rosterAvailableBatches = useMemo(() => {
    if (!showRosterBatchFilter) return [];
    const set = new Set();
    rosterCourseMatchedRows.forEach((s) => {
      const rawBatch = String(s.batch || '').trim();
      if (
        isBtcCourse(s.course) &&
        !isUnassignedBatchValue(rawBatch) &&
        !isClosedHistoricalBatch(rawBatch)
      ) {
        set.add(rawBatch);
      }
    });
    return Array.from(set).sort();
  }, [rosterCourseMatchedRows, showRosterBatchFilter]);

  // Reset roster batch filter if the active batch is no longer available
  useEffect(() => {
    if (isStudentLocked) return;
    if (rosterBatchFilter === 'ALL') return;
    if (!rosterAvailableBatches.includes(rosterBatchFilter)) {
      setRosterBatchFilter('ALL');
    }
  }, [isStudentLocked, rosterAvailableBatches, rosterBatchFilter]);

  const rosterPickerStudents = useMemo(() => {
    return rosterCourseMatchedRows.filter((s) => {
      if (showRosterBatchFilter && rosterBatchFilter !== 'ALL') {
        const stuBatch = String(s.batch || '').trim();
        if (isUnassignedBatchValue(stuBatch) || stuBatch !== rosterBatchFilter) {
          return false;
        }
      }
      return true;
    });
  }, [rosterCourseMatchedRows, showRosterBatchFilter, rosterBatchFilter]);

  // Clear selected roster student if filter changes remove that student from view
  useEffect(() => {
    if (isStudentLocked || !rosterSelectedStudentId) return;
    const stillInRosterList = rosterPickerStudents.some(
      (s) => String(s.id) === String(rosterSelectedStudentId)
    );
    if (!stillInRosterList) {
      setRosterSelectedStudentId('');
    }
  }, [isStudentLocked, rosterPickerStudents, rosterSelectedStudentId]);

  // Toggles full display of long stay notes inside the roster table
  const toggleNoteExpand = (id) => {
    setExpandedNotesIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  // Enforce a minimum 2-hour stay between arrival and departure
  const getMinDepartureDateTime = (startIso) => {
    const start = parseLocalDateTime(startIso);
    if (!start) return '';
    const minEnd = new Date(start.getTime() + MIN_STAY_MS);
    return formatDateToLocalInput(minEnd);
  };

  // Formats ISO/local date-time values as `Mmm/DD/YYYY, HH:MM AM/PM`
  const formatToDisplay = (isoString) => {
    const date = parseLocalDateTime(isoString);
    if (!date) return '—';

    const month = MONTHS[date.getMonth()];
    const day = String(date.getDate()).padStart(2, '0');
    const year = date.getFullYear();

    let hours = date.getHours();
    const minutes = String(date.getMinutes()).padStart(2, '0');
    const ampm = hours >= 12 ? 'PM' : 'AM';
    hours = hours % 12;
    hours = hours ? hours : 12;
    const formattedHours = String(hours).padStart(2, '0');

    return `${month}/${day}/${year}, ${formattedHours}:${minutes} ${ampm}`;
  };

  // Strips bracket/parenthesis formatting from district strings
  const formatDistrict = (districtStr) => {
    if (!districtStr) return 'N/A';
    return String(districtStr).replace(/[[\]()]/g, '').trim() || 'N/A';
  };

  // Strip Telugu parenthetical/slash suffixes for compact table and PDF cells
  const cleanTeluguText = (text) => {
    if (!text || text === 'N/A') return '—';
    const cleaned = String(text)
      .split(',')
      .map((part) => part.split('/')[0].replace(/[\u0C00-\u0C7F]/g, '').trim())
      .filter(Boolean)
      .join(', ');
    return cleaned || '—';
  };

  // Computes human-readable stay duration (`Xh`, `Xd`, or `Xd Yh`)
  const calculateDuration = (startIso, endIso) => {
    const start = parseLocalDateTime(startIso);
    const end = parseLocalDateTime(endIso);
    if (!start || !end || end <= start) {
      return null;
    }

    const totalHours = Math.floor((end - start) / (1000 * 60 * 60));
    const days = Math.floor(totalHours / 24);
    const hours = totalHours % 24;

    if (days === 0 && hours === 0) return '< 1h';
    if (days === 0) return `${hours}h`;
    if (hours === 0) return `${days}d`;
    return `${days}d ${hours}h`;
  };

  // Load saved accommodation records for all students in the roster
  useEffect(() => {
    let active = true;
    if (!enrichedRows || enrichedRows.length === 0) {
      setAllStaysMap({});
      return;
    }

    const loadAllStays = async () => {
      setIsLoadingStays(true);
      try {
        const results = await Promise.all(
          enrichedRows.map(async (row) => {
            try {
              const res = await fetchWithAuth(`/api/student-stays/${row.id}`);
              if (!res) return null;
              if (typeof res.ok === 'boolean') {
                if (!res.ok) return null;
                const data = await parseJsonSafely(res);
                return [row.id, data];
              }
              return [row.id, res];
            } catch {
              return null;
            }
          })
        );

        if (!active || !isMountedRef.current) return;
        const nextMap = {};
        results.forEach((entry) => {
          if (entry && entry[1]) {
            nextMap[entry[0]] = entry[1];
          }
        });
        setAllStaysMap(nextMap);
      } finally {
        if (active && isMountedRef.current) setIsLoadingStays(false);
      }
    };

    loadAllStays();
    return () => {
      active = false;
    };
  }, [enrichedRows, fetchWithAuth]);

  // Hydrates stay form state from a backend or cached stay record
  const populateFormFromData = useCallback((data) => {
    if (!data) {
      setStayData(INITIAL_STAY_STATE);
      return;
    }
    const parentsArr = data.family_parents
      ? String(data.family_parents)
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
      : [];

    setStayData({
      stay_start_date_time: toLocalDateTimeInput(data.stay_start_date_time),
      stay_end_date_time: toLocalDateTimeInput(data.stay_end_date_time),
      family_parents: parentsArr,
      sons_count: Math.max(0, Number(data.sons_count ?? data.children_count) || 0),
      daughters_count: Math.max(0, Number(data.daughters_count) || 0),
      brothers_count: Math.max(0, Number(data.brothers_count) || 0),
      sisters_count: Math.max(0, Number(data.sisters_count) || 0),
      stay_notes: data.stay_notes || '',
    });
  }, []);

  // Load and populate stay details when selecting a student
  const handleStudentSelect = useCallback(
    async (studentId, cachedStaysMap) => {
      const lookupMap = cachedStaysMap || allStaysMapRef.current;
      setStatusBanner(null);

      if (!studentId) {
        if (isStudentLocked && activeStudentRecord) {
          setSelectedStudentId(activeStudentRecord.id);
          return;
        }
        setSelectedStudentId('');
        setStayData(INITIAL_STAY_STATE);
        return;
      }

      setSelectedStudentId(studentId);
      if (lookupMap[studentId]) {
        populateFormFromData(lookupMap[studentId]);
      } else {
        setStayData(INITIAL_STAY_STATE);
      }

      try {
        const res = await fetchWithAuth(`/api/student-stays/${studentId}`);
        if (!res || !isMountedRef.current) return;

        if (typeof res.ok === 'boolean') {
          if (res.ok) {
            const data = await parseJsonSafely(res);
            if (!isMountedRef.current) return;
            populateFormFromData(data);
            setAllStaysMap((prev) => ({ ...prev, [studentId]: data }));
          }
        } else {
          populateFormFromData(res);
          setAllStaysMap((prev) => ({ ...prev, [studentId]: res }));
        }
      } catch (err) {
        console.error('Error fetching student stay details:', err);
      }
    },
    [isStudentLocked, activeStudentRecord, populateFormFromData, fetchWithAuth]
  );

  // Lock student view to their own record and course
  useEffect(() => {
    if (!isStudentLocked || !activeStudentRecord) return;
    if (activeStudentRecord.course) {
      setPickerCourseFilter(activeStudentRecord.course);
      setRosterCourseFilter(activeStudentRecord.course);
    }
    setRosterBatchFilter('ALL');
    setRosterSelectedStudentId(String(activeStudentRecord.id));
    if (String(selectedStudentId) !== String(activeStudentRecord.id)) {
      handleStudentSelect(activeStudentRecord.id, allStaysMapRef.current);
    }
  }, [
    isStudentLocked,
    activeStudentRecord,
    selectedStudentId,
    handleStudentSelect,
  ]);

  useEffect(() => {
    if (isStudentLocked) return;
    if (!pickerBatchFilter || pickerBatchFilter === 'ALL') return;
    if (!pickerAvailableBatches.includes(pickerBatchFilter)) {
      setPickerBatchFilter('ALL');
    }
  }, [isStudentLocked, pickerAvailableBatches, pickerBatchFilter]);

  useEffect(() => {
    if (isStudentLocked || !selectedStudentId) return;
    const stillInFilteredList = pickerFilteredStudents.some(
      (s) => String(s.id) === String(selectedStudentId)
    );
    if (!stillInFilteredList) {
      handleStudentSelect('', allStaysMapRef.current);
    }
  }, [
    isStudentLocked,
    pickerFilteredStudents,
    selectedStudentId,
    handleStudentSelect,
  ]);

  // Opens a student row in the top editor and scrolls to the form
  const handleEvaluateClick = (row) => {
    if (isStudentLocked) {
      if (activeStudentRecord) {
        handleStudentSelect(activeStudentRecord.id, allStaysMapRef.current);
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    setPickerCourseFilter('ALL');
    setPickerBatchFilter('ALL');
    handleStudentSelect(row.id, allStaysMapRef.current);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const minDepartureDateTime = getMinDepartureDateTime(stayData.stay_start_date_time);

  // Validate arrival/departure window rules and update form fields
  const handleInputChange = (field, value) => {
    if (field === 'stay_end_date_time') {
      const minAllowed = getMinDepartureDateTime(stayData.stay_start_date_time);
      if (value && minAllowed && value < minAllowed) {
        setStatusBanner({
          type: 'error',
          text: `Departure Date & Time must be at least ${MIN_STAY_HOURS} hours after Arrival Date & Time.`,
        });
        setStayData((prev) => ({
          ...prev,
          stay_end_date_time: minAllowed,
        }));
        return;
      }
      setStatusBanner(null);
      setStayData((prev) => ({ ...prev, stay_end_date_time: value }));
      return;
    }

    if (field === 'stay_start_date_time') {
      const minAllowed = getMinDepartureDateTime(value);
      setStatusBanner(null);
      setStayData((prev) => {
        const nextEnd =
          value && prev.stay_end_date_time && prev.stay_end_date_time < minAllowed
            ? minAllowed
            : prev.stay_end_date_time;
        return {
          ...prev,
          stay_start_date_time: value,
          stay_end_date_time: nextEnd,
        };
      });
      return;
    }

    setStatusBanner(null);
    setStayData((prev) => ({ ...prev, [field]: value }));
  };

  // Prevent mouse-wheel scrolling from adjusting departure below the 2-hour minimum
  const handleDepartureWheel = (e) => {
    if (
      minDepartureDateTime &&
      stayData.stay_end_date_time &&
      stayData.stay_end_date_time <= minDepartureDateTime &&
      e.deltaY !== 0
    ) {
      e.preventDefault();
    }
  };

  // Toggles selection of a parent, guardian, or spouse option
  const handleParentToggle = (parentValue) => {
    setStayData((prev) => {
      const exists = prev.family_parents.includes(parentValue);
      const updated = exists
        ? prev.family_parents.filter((p) => p !== parentValue)
        : [...prev.family_parents, parentValue];
      return { ...prev, family_parents: updated };
    });
  };

  const selectedStudentObj =
    enrichedRows.find((r) => String(r.id) === String(selectedStudentId)) ||
    activeStudentRecord ||
    null;

  const displayedStudentCourse =
    selectedStudentObj?.course ||
    activeStudentRecord?.course ||
    formData?.course ||
    currentUser?.course ||
    '—';

  const displayedStudentNameOnly = formatStudentNameOnly(
    selectedStudentObj || activeStudentRecord || formData || currentUser || {}
  );

  // Persist campus stay dates, accompanying headcount, and notes to PostgreSQL
  const handleSubmit = async (e) => {
    e.preventDefault();
    const targetId = selectedStudentId || activeStudentRecord?.id;
    if (!targetId) return;

    const startDt = parseLocalDateTime(stayData.stay_start_date_time);
    const endDt = parseLocalDateTime(stayData.stay_end_date_time);

    if (startDt && endDt) {
      const diffMs = endDt.getTime() - startDt.getTime();
      if (diffMs < MIN_STAY_MS) {
        setStatusBanner({
          type: 'error',
          text: `Departure Date & Time must be at least ${MIN_STAY_HOURS} hours after Arrival Date & Time.`,
        });
        return;
      }
    }

    setIsSaving(true);
    setStatusBanner(null);

    const payload = {
      ...stayData,
      sons_count: Math.max(0, Number(stayData.sons_count) || 0),
      daughters_count: Math.max(0, Number(stayData.daughters_count) || 0),
      brothers_count: Math.max(0, Number(stayData.brothers_count) || 0),
      sisters_count: Math.max(0, Number(stayData.sisters_count) || 0),
      family_parents: stayData.family_parents.join(', '),
    };

    try {
      const res = await fetchWithAuth(`/api/student-stays/${targetId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (!isMountedRef.current) return;

      if (!res) {
        setStatusBanner({
          type: 'error',
          text: 'Your session may have expired. Please log in again and retry.',
        });
        return;
      }

      const isSuccess = typeof res.ok === 'boolean' ? res.ok : true;

      if (isSuccess) {
        let freshData = null;
        const refreshedRes = await fetchWithAuth(`/api/student-stays/${targetId}`);
        if (refreshedRes && isMountedRef.current) {
          freshData =
            typeof refreshedRes.ok === 'boolean'
              ? refreshedRes.ok
                ? await parseJsonSafely(refreshedRes)
                : null
              : refreshedRes;
        }

        if (!isMountedRef.current) return;

        setAllStaysMap((prev) => ({
          ...prev,
          [targetId]: freshData || {
            ...(prev[targetId] || {}),
            ...payload,
          },
        }));

        const savedRollNo = selectedStudentObj?.roll_no || 'Student';
        setStatusBanner({
          type: 'success',
          text: `Saved stay schedule for ${savedRollNo}.`,
        });
        if (!isStudentLocked) {
          setSelectedStudentId('');
          setStayData(INITIAL_STAY_STATE);
        }
      } else {
        const errData = await parseJsonSafely(res).catch(() => ({}));
        setStatusBanner({
          type: 'error',
          text: errData?.error || 'Failed to save stay details. Please try again.',
        });
      }
    } catch (err) {
      console.error('Error saving student stays:', err);
      if (isMountedRef.current) {
        setStatusBanner({
          type: 'error',
          text: err?.message || 'Network error while saving stay details.',
        });
      }
    } finally {
      if (isMountedRef.current) setIsSaving(false);
    }
  };

  const formDurationPreview = calculateDuration(
    stayData.stay_start_date_time,
    stayData.stay_end_date_time
  );

  const formFamilyCount =
    stayData.family_parents.length +
    (Math.max(0, Number(stayData.sons_count) || 0)) +
    (Math.max(0, Number(stayData.daughters_count) || 0)) +
    (Math.max(0, Number(stayData.brothers_count) || 0)) +
    (Math.max(0, Number(stayData.sisters_count) || 0));

  // Filter and sort roster rows by role, course, batch, student, and stay status
  const searchedGridRows = useMemo(() => {
    return enrichedRows
      .filter((row) => {
        if (isStudentLocked && activeStudentRecord) {
          if (String(row.id) !== String(activeStudentRecord.id)) return false;
        }

        const stay = allStaysMap[row.id] || {};
        const isScheduled = Boolean(
          stay.stay_start_date_time || stay.stay_end_date_time
        );

        if (statusFilter === 'scheduled' && !isScheduled) return false;
        if (statusFilter === 'pending' && isScheduled) return false;

        if (!isStudentLocked && !matchesCourseFilter(row.course, rosterCourseFilter)) {
          return false;
        }
        if (showRosterBatchFilter && rosterBatchFilter !== 'ALL') {
          const stuBatch = String(row.batch || '').trim();
          if (isUnassignedBatchValue(stuBatch) || stuBatch !== rosterBatchFilter) {
            return false;
          }
        }
        if (
          !isStudentLocked &&
          rosterSelectedStudentId &&
          String(row.id) !== String(rosterSelectedStudentId)
        ) {
          return false;
        }

        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'name') {
          const nameA = formatStudentFullName(a);
          const nameB = formatStudentFullName(b);
          return nameA.localeCompare(nameB, undefined, {
            sensitivity: 'base',
            numeric: true,
          });
        }
        if (sortBy === 'district') {
          return formatDistrict(a.district).localeCompare(
            formatDistrict(b.district),
            undefined,
            { sensitivity: 'base' }
          );
        }
        return String(a.roll_no || '').localeCompare(String(b.roll_no || ''), undefined, {
          numeric: true,
          sensitivity: 'base',
        });
      });
  }, [
    enrichedRows,
    isStudentLocked,
    activeStudentRecord,
    allStaysMap,
    statusFilter,
    rosterCourseFilter,
    showRosterBatchFilter,
    rosterBatchFilter,
    rosterSelectedStudentId,
    sortBy,
    matchesCourseFilter,
  ]);

  // Compute top summary KPIs (scoped to activeStudentRecord when student-locked)
  const stats = useMemo(() => {
    const scopeRows = isStudentLocked
      ? activeStudentRecord
        ? [activeStudentRecord]
        : []
      : enrichedRows;
    let scheduledCount = 0;
    let totalFamily = 0;

    scopeRows.forEach((row) => {
      const stay = allStaysMap[row.id];
      if (stay && (stay.stay_start_date_time || stay.stay_end_date_time)) {
        scheduledCount += 1;
      }
      if (stay) {
        totalFamily += calculateRowTotal(stay);
      }
    });

    return {
      totalStudents: scopeRows.length,
      scheduledCount,
      totalFamily,
      grandHeadcount: scheduledCount + totalFamily,
    };
  }, [isStudentLocked, activeStudentRecord, enrichedRows, allStaysMap]);

  // Compute grand total headcount for currently filtered roster rows
  const filteredTotals = useMemo(() => {
    let campusStudents = 0;
    let familyMembers = 0;

    searchedGridRows.forEach((row) => {
      const stay = allStaysMap[row.id] || {};
      const isStayingOnCampus = Boolean(
        stay.stay_start_date_time || stay.stay_end_date_time
      );
      if (isStayingOnCampus) {
        campusStudents += 1;
      }
      familyMembers += calculateRowTotal(stay);
    });

    return {
      totalRows: searchedGridRows.length,
      campusStudents,
      familyMembers,
      totalHeadcount: campusStudents + familyMembers,
    };
  }, [searchedGridRows, allStaysMap]);

  // Open a printable A4 summary window using external print stylesheet and watermark
  const exportSectionToPDF = () => {
    const documentTitle = `CBC_Campus_Accommodation_Summary_${getTodayDateSegment()}`;
    const generatedOn = getFormattedGeneratedTimestamp();
    const stylesheetHref = getStayPrintStylesheetUrl();

    const isFilteredView =
      !isStudentLocked &&
      (rosterCourseFilter !== 'ALL' ||
        (showRosterBatchFilter && rosterBatchFilter !== 'ALL') ||
        Boolean(rosterSelectedStudentId) ||
        statusFilter !== 'all');

    const printKpis = isFilteredView
      ? {
        totalStudents: filteredTotals.totalRows,
        scheduledCount: filteredTotals.campusStudents,
        totalFamily: filteredTotals.familyMembers,
        grandHeadcount: filteredTotals.totalHeadcount,
      }
      : stats;

    const activeFilters = [
      !isStudentLocked
        ? rosterCourseFilter !== 'ALL'
          ? `Course: ${rosterCourseFilter}`
          : 'Course: All Courses'
        : `Course: ${displayedStudentCourse}`,
      !isStudentLocked &&
        isBtcCourse(rosterCourseFilter) &&
        !isUnassignedBatchValue(rosterBatchFilter)
        ? rosterBatchFilter !== 'ALL'
          ? `Batch: ${rosterBatchFilter}`
          : 'Batch: All Batches'
        : null,
      `Filter: ${statusFilter.toUpperCase()} (${searchedGridRows.length} Records)`,
    ]
      .filter(Boolean)
      .join('  •  ');

    const tableRowsHtml =
      searchedGridRows.length === 0
        ? `<tr><td colspan="13" class="text-center">No student records match the current filter.</td></tr>`
        : searchedGridRows
          .map((row) => {
            const stay = allStaysMap[row.id] || {};
            const duration =
              calculateDuration(stay.stay_start_date_time, stay.stay_end_date_time) ||
              '—';
            return `
                <tr>
                  <td><strong>${escapeHtml(row.roll_no)}</strong></td>
                  <td><strong>${escapeHtml(formatStudentFullName(row) || '—')}</strong></td>
                  <td>${escapeHtml(formatDistrict(row.district))}</td>
                  <td>${escapeHtml(formatToDisplay(stay.stay_start_date_time))}</td>
                  <td>${escapeHtml(formatToDisplay(stay.stay_end_date_time))}</td>
                  <td>${escapeHtml(cleanTeluguText(stay.family_parents))}</td>
                  <td class="text-center">${escapeHtml(
              Math.max(0, Number(stay.sons_count ?? stay.children_count) || 0)
            )}</td>
                  <td class="text-center">${escapeHtml(
              Math.max(0, Number(stay.daughters_count) || 0)
            )}</td>
                  <td class="text-center">${escapeHtml(
              Math.max(0, Number(stay.brothers_count) || 0)
            )}</td>
                  <td class="text-center">${escapeHtml(
              Math.max(0, Number(stay.sisters_count) || 0)
            )}</td>
                  <td class="text-center"><strong>${calculateRowTotal(stay)}</strong></td>
                  <td class="text-center">${escapeHtml(duration)}</td>
                  <td>${escapeHtml(stay.stay_notes || '—')}</td>
                </tr>
              `;
          })
          .join('');

    const footerHtml =
      searchedGridRows.length > 0
        ? `
          <tfoot>
            <tr>
              <td colspan="10" class="text-right">
                Grand Total Campus Headcount (${filteredTotals.campusStudents} Students + ${filteredTotals.familyMembers} Family):
              </td>
              <td colspan="3" class="text-center">
                ${filteredTotals.totalHeadcount} Members
              </td>
            </tr>
          </tfoot>
        `
        : '';

    const html = `
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8" />
          <title>${escapeHtml(documentTitle)}</title>
          <link rel="stylesheet" href="${escapeHtml(stylesheetHref)}" />
        </head>
        <body class="cbc-print-stay">
          <div class="cbc-watermark" aria-hidden="true">${WATERMARK_LABEL}</div>
          <div class="stay-print-header">
            <div>
              <div class="stay-print-kicker">CAMPUS ACCOMMODATION</div>
              <h1>CBC: Campus - Family Accommodation Summary</h1>
              <p class="stay-print-sub">Generated on ${escapeHtml(generatedOn)} &bull; ${escapeHtml(
      activeFilters
    )}</p>
            </div>
            <div class="stay-print-kpis">
              <div class="stay-print-kpi">
                <span>${isFilteredView ? 'Filtered Students' : 'Total Students'}</span>
                <strong>${printKpis.totalStudents}</strong>
              </div>
              <div class="stay-print-kpi is-blue">
                <span>Scheduled Stays</span>
                <strong>${printKpis.scheduledCount}</strong>
              </div>
              <div class="stay-print-kpi is-amber">
                <span>Family Members</span>
                <strong>${printKpis.totalFamily}</strong>
              </div>
              <div class="stay-print-kpi is-emerald">
                <span>Total Headcount</span>
                <strong>${printKpis.grandHeadcount}</strong>
              </div>
            </div>
          </div>

          <table>
            <thead>
              <tr>
                <th class="col-roll">Roll No</th>
                <th class="col-name">Student Name</th>
                <th class="col-district">District</th>
                <th class="col-time">Arrival</th>
                <th class="col-time">Departure</th>
                <th class="col-parents">Parents / Guard. / Spouse</th>
                <th class="col-count text-center">Sons</th>
                <th class="col-count text-center">Daughters</th>
                <th class="col-count text-center">Brothers</th>
                <th class="col-count text-center">Sisters</th>
                <th class="col-total text-center">Total</th>
                <th class="col-duration text-center">Duration</th>
                <th class="col-notes">Notes</th>
              </tr>
            </thead>
            <tbody>
              ${tableRowsHtml}
            </tbody>
            ${footerHtml}
          </table>
        </body>
      </html>
    `;

    const printWindow = window.open('', '_blank', 'width=1100,height=800');
    if (!printWindow) {
      alert('Please allow pop-ups in your browser to download the PDF.');
      return;
    }

    let triggered = false;
    const triggerPrint = () => {
      if (triggered) return;
      triggered = true;
      try {
        printWindow.document.title = documentTitle;
        printWindow.focus();
        printWindow.print();
      } catch {
        // Ignore errors if the user closes the print window early
      }
    };

    printWindow.document.open();
    printWindow.document.write(html);
    printWindow.document.close();
    printWindow.document.title = documentTitle;
    printWindow.onload = triggerPrint;
    setTimeout(triggerPrint, 550);
  };

  const hasSelectedStudentForForm = Boolean(selectedStudentId || activeStudentRecord?.id);

  return (
    <div className="stay-centered-page">
      <div className="stay-main-shell-card">
        {/* Hero Header & Role Pill */}
        <div className="stay-hero-header">
          <div>
            <h2 className="stay-hero-title">Campus Accommodation &amp; Stay Schedule</h2>
            <p className="stay-hero-subtitle">
              Configure student stay windows, accompanying family headcount, and room notes.
            </p>
          </div>
          <span className="stay-access-badge">{roleBadgeLabel}</span>
        </div>

        {/* Summary KPI Strip */}
        <div className="stay-kpi-strip">
          <div className="stay-kpi-card">
            <span className="stay-kpi-label">
              {isStudentLocked ? 'My Record' : 'Total Students'}
            </span>
            <strong className="stay-kpi-value">{stats.totalStudents}</strong>
          </div>
          <div className="stay-kpi-card stay-kpi-card--blue">
            <span className="stay-kpi-label">Scheduled Stays</span>
            <strong className="stay-kpi-value">{stats.scheduledCount}</strong>
          </div>
          <div className="stay-kpi-card stay-kpi-card--amber">
            <span className="stay-kpi-label">Family Members</span>
            <strong className="stay-kpi-value">{stats.totalFamily}</strong>
          </div>
          <div className="stay-kpi-card stay-kpi-card--emerald">
            <span className="stay-kpi-label">Total Headcount</span>
            <strong className="stay-kpi-value">{stats.grandHeadcount}</strong>
          </div>
        </div>

        {/* Status / Validation Alert Banner */}
        {statusBanner && (
          <div className={`stay-toast stay-toast--${statusBanner.type}`} role="status">
            <span>
              {statusBanner.type === 'success' ? '✅' : '⚠️'} {statusBanner.text}
            </span>
            <button
              type="button"
              className="stay-toast-close"
              onClick={() => setStatusBanner(null)}
            >
              ✕
            </button>
          </div>
        )}

        {/* Campus Stay Configuration Form */}
        <form onSubmit={handleSubmit} className="stay-inner-section">
          <div className="stay-selector-header">
            {isStudentLocked ? (
              <div className="stay-picker-single-row">
                <div className="stay-picker-col stay-picker-col--course">
                  <label htmlFor="stay-locked-course" className="stay-picker-label">
                    Course
                  </label>
                  <input
                    id="stay-locked-course"
                    type="text"
                    readOnly
                    aria-readonly="true"
                    value={displayedStudentCourse}
                    className="stay-picker-select stay-readonly-field"
                  />
                </div>

                <div className="stay-picker-col stay-picker-col--student">
                  <label htmlFor="stay-locked-student-name" className="stay-picker-label">
                    Student Name
                  </label>
                  <input
                    id="stay-locked-student-name"
                    type="text"
                    readOnly
                    aria-readonly="true"
                    value={displayedStudentNameOnly}
                    className="stay-picker-select stay-readonly-field"
                  />
                </div>

                {selectedStudentObj && (
                  <div className="stay-active-pill">
                    <span className="stay-active-dot" />
                    <span>
                      Editing: <strong>{displayedStudentNameOnly}</strong>
                      {selectedStudentObj.district
                        ? ` (${formatDistrict(selectedStudentObj.district)})`
                        : ''}
                    </span>
                  </div>
                )}
              </div>
            ) : (
              <div className="stay-picker-single-row">
                <div className="stay-picker-col stay-picker-col--course">
                  <label htmlFor="stay-course-filter" className="stay-picker-label">
                    Course
                  </label>
                  <select
                    id="stay-course-filter"
                    value={pickerCourseFilter}
                    onChange={(e) => setPickerCourseFilter(e.target.value)}
                    className="stay-picker-select"
                  >
                    <option value="ALL">All Courses</option>
                    {pickerAvailableCourses.map((course) => (
                      <option key={course} value={course}>
                        {course}
                      </option>
                    ))}
                  </select>
                </div>

                {showPickerBatchFilter && (
                  <div className="stay-picker-col stay-picker-col--batch">
                    <label htmlFor="stay-batch-filter" className="stay-picker-label">
                      Batch
                    </label>
                    <select
                      id="stay-batch-filter"
                      value={pickerBatchFilter}
                      onChange={(e) => setPickerBatchFilter(e.target.value)}
                      className="stay-picker-select"
                    >
                      <option value="ALL">All Batches</option>
                      {pickerAvailableBatches.map((batch) => (
                        <option key={batch} value={batch}>
                          {batch}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="stay-picker-col stay-picker-col--student">
                  <StudentSearchSelect
                    inputId="stay-calendar-student-select"
                    label={<span className="stay-picker-label">Select Student</span>}
                    placeholder="-- Choose student or search Roll No / name --"
                    searchPlaceholder="Search Roll No, student name, or district..."
                    students={pickerFilteredStudents}
                    selectedStudentId={selectedStudentId}
                    onSelectStudent={(id) => handleStudentSelect(id, allStaysMapRef.current)}
                  />
                </div>

                {selectedStudentObj ? (
                  <div className="stay-active-pill">
                    <span className="stay-active-dot" />
                    <span>
                      Editing:{' '}
                      <strong>
                        {selectedStudentObj.roll_no} •{' '}
                        {formatStudentNameOnly(selectedStudentObj)}
                      </strong>
                      {selectedStudentObj.district
                        ? ` (${formatDistrict(selectedStudentObj.district)})`
                        : ''}
                    </span>
                    <button
                      type="button"
                      className="stay-clear-btn"
                      onClick={() => handleStudentSelect('', allStaysMapRef.current)}
                    >
                      Clear
                    </button>
                  </div>
                ) : (
                  <div className="stay-idle-pill">
                    <span>
                      Select a student or click <strong>Edit</strong> below
                    </span>
                  </div>
                )}
              </div>
            )}
          </div>

          {!hasSelectedStudentForForm ? (
            <div className="stay-empty-editor">
              <div className="stay-empty-icon">🗓️</div>
              <h4>
                {isStudentLocked ? 'No Student Profile Loaded' : 'No Student Selected'}
              </h4>
              <p>
                {isStudentLocked
                  ? 'Click below to load your registered student profile and manage your campus stay.'
                  : 'Choose a student above to set arrival/departure times and accompanying family counts.'}
              </p>
              {isStudentLocked && typeof lookupOwnProfile === 'function' && (
                <button
                  type="button"
                  className="stay-lookup-btn"
                  onClick={async () => {
                    const found = await lookupOwnProfile({
                      phone: formData?.phone || '',
                      first_name: formData?.first_name || '',
                    });
                    if (!found) {
                      alert(
                        'No existing student profile found yet. Complete your registration on Screen 1 first.'
                      );
                    }
                  }}
                >
                  Find My Existing Record
                </button>
              )}
            </div>
          ) : (
            <div className="stay-editor-body">
              {/* Section 1: Arrival & Departure Window */}
              <div className="stay-panel">
                <div className="stay-panel-head">
                  <div>
                    <h3 className="stay-panel-title">
                      1. Campus Stay Window{' '}
                      <span className="stay-telugu">(గ్రాడ్యుయేషన్ వసతి &amp; సమయం)</span>
                    </h3>
                  </div>
                  {formDurationPreview && (
                    <span className="stay-live-badge">
                      ⏱ Duration: {formDurationPreview}
                    </span>
                  )}
                </div>

                <div className="stay-grid-2">
                  <div className="stay-field">
                    <label htmlFor="stay-start-input" className="stay-label">
                      Arrival Date &amp; Time (Mmm/DD/YYYY){' '}
                      <span className="stay-req">*</span>
                    </label>
                    <input
                      id="stay-start-input"
                      type="datetime-local"
                      value={stayData.stay_start_date_time}
                      onChange={(e) =>
                        handleInputChange('stay_start_date_time', e.target.value)
                      }
                      className="stay-input"
                      required
                    />
                    {stayData.stay_start_date_time && (
                      <span className="stay-formatted-hint">
                        📅 {formatToDisplay(stayData.stay_start_date_time)}
                      </span>
                    )}
                  </div>

                  <div className="stay-field">
                    <label htmlFor="stay-end-input" className="stay-label">
                      Departure Date &amp; Time (Min {MIN_STAY_HOURS}h after Arrival){' '}
                      <span className="stay-req">*</span>
                    </label>
                    <input
                      id="stay-end-input"
                      type="datetime-local"
                      min={minDepartureDateTime || undefined}
                      disabled={!stayData.stay_start_date_time}
                      value={stayData.stay_end_date_time}
                      onChange={(e) =>
                        handleInputChange('stay_end_date_time', e.target.value)
                      }
                      onWheel={handleDepartureWheel}
                      className="stay-input"
                      required
                    />
                    {stayData.stay_end_date_time && (
                      <span className="stay-formatted-hint">
                        📅 {formatToDisplay(stayData.stay_end_date_time)}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Section 2: Accompanying Family Members */}
              <div className="stay-panel">
                <div className="stay-panel-head">
                  <h3 className="stay-panel-title">
                    2. Accompanying Family Members{' '}
                    <span className="stay-telugu">(వసతిలో ఉండే కుటుంబ సభ్యులు)</span>
                  </h3>
                  <span className="stay-live-badge stay-live-badge--indigo">
                    👥 Accompanying: {formFamilyCount}
                  </span>
                </div>

                <div className="stay-family-layout">
                  <div>
                    <div className="stay-label-row">
                      <label className="stay-label">Parents / Guardian / Spouse</label>
                      <span className="stay-label-hint">
                        Tick all members accompanying the student
                      </span>
                    </div>

                    <div
                      className="stay-chip-grid"
                      role="group"
                      aria-label="Parents, Guardian, or Spouse"
                    >
                      {PARENT_OPTIONS.map((opt) => {
                        const active = stayData.family_parents.includes(opt.value);
                        return (
                          <label
                            key={opt.value}
                            className={`stay-checkbox-card ${active ? 'is-selected' : ''}`}
                          >
                            <input
                              type="checkbox"
                              checked={active}
                              onChange={() => handleParentToggle(opt.value)}
                              className="stay-native-checkbox"
                            />
                            <span className="stay-custom-checkbox" aria-hidden="true">
                              {active && (
                                <svg
                                  viewBox="0 0 16 16"
                                  fill="none"
                                  className="stay-checkbox-tick"
                                >
                                  <path
                                    d="M3.5 8.5L6.5 11.5L12.5 4.5"
                                    stroke="currentColor"
                                    strokeWidth="2.4"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                  />
                                </svg>
                              )}
                            </span>

                            <span className="stay-checkbox-text">
                              <strong>{opt.label}</strong>
                              <small>{opt.telugu}</small>
                            </span>

                            <span className="stay-checkbox-status">
                              {active ? 'Selected' : 'Tap to tick'}
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <label className="stay-label">Siblings &amp; Children Count</label>
                    <div className="stay-count-grid">
                      {[
                        { key: 'sons_count', label: 'Sons' },
                        { key: 'daughters_count', label: 'Daughters' },
                        { key: 'brothers_count', label: 'Brothers' },
                        { key: 'sisters_count', label: 'Sisters' },
                      ].map((item) => {
                        const inputId = `stay-${item.key}`;
                        return (
                          <div key={item.key} className="stay-count-box">
                            <label htmlFor={inputId} className="stay-count-title">
                              {item.label}
                            </label>
                            <input
                              id={inputId}
                              type="number"
                              min="0"
                              value={stayData[item.key]}
                              onChange={(e) =>
                                handleInputChange(
                                  item.key,
                                  Math.max(0, Number(e.target.value) || 0)
                                )
                              }
                              className="stay-count-input"
                            />
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>

              {/* Section 3: Stay Notes & Room Requirements */}
              <div className="stay-panel">
                <label htmlFor="stay-notes-textarea" className="stay-label">
                  3. Stay Notes &amp; Special Room Requirements
                </label>
                <textarea
                  id="stay-notes-textarea"
                  rows="2"
                  value={stayData.stay_notes}
                  onChange={(e) => handleInputChange('stay_notes', e.target.value)}
                  placeholder="Enter room allocation, accessibility needs, or arrival remarks..."
                  className="stay-textarea"
                />
              </div>

              {/* Form Actions */}
              <div className="stay-form-footer">
                {!isStudentLocked && (
                  <button
                    type="button"
                    className="stay-btn-secondary"
                    onClick={() => handleStudentSelect('', allStaysMapRef.current)}
                  >
                    Cancel
                  </button>
                )}
                <button type="submit" className="stay-btn-primary" disabled={isSaving}>
                  {isSaving
                    ? 'Saving...'
                    : `Save Stay Details (${selectedStudentObj?.roll_no || 'Student'})`}
                </button>
              </div>
            </div>
          )}
        </form>

        {/* Campus Accommodation & Guest Roster Section */}
        <div className="stay-roster-section">
          <div className="stay-table-header-row">
            <div className="stay-table-title-group">
              <h3 className="stay-table-heading">
                {isStudentLocked
                  ? 'My Campus Accommodation & Guest Summary'
                  : 'Campus Accommodation & Guest Roster'}
              </h3>
              <span className="stay-count-pill">
                {isLoadingStays ? 'Loading...' : `${searchedGridRows.length} Records`}
              </span>
            </div>

            <button type="button" onClick={exportSectionToPDF} className="stay-pdf-btn">
              📥 Export PDF
            </button>
          </div>

          <div className="stay-roster-filters-panel">
            <div className="stay-picker-single-row">
              <div className="stay-picker-col stay-picker-col--course">
                <label htmlFor="roster-course-filter" className="stay-picker-label">
                  Course
                </label>
                {isStudentLocked ? (
                  <input
                    id="roster-course-filter"
                    type="text"
                    readOnly
                    aria-readonly="true"
                    value={displayedStudentCourse}
                    className="stay-picker-select stay-readonly-field"
                  />
                ) : (
                  <select
                    id="roster-course-filter"
                    value={rosterCourseFilter}
                    onChange={(e) => setRosterCourseFilter(e.target.value)}
                    className="stay-picker-select"
                  >
                    <option value="ALL">All Courses</option>
                    {rosterAvailableCourses.map((course) => (
                      <option key={course} value={course}>
                        {course}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              {!isStudentLocked && showRosterBatchFilter && (
                <div className="stay-picker-col stay-picker-col--batch">
                  <label htmlFor="roster-batch-filter" className="stay-picker-label">
                    Batch
                  </label>
                  <select
                    id="roster-batch-filter"
                    value={rosterBatchFilter}
                    onChange={(e) => setRosterBatchFilter(e.target.value)}
                    className="stay-picker-select"
                  >
                    <option value="ALL">All Batches</option>
                    {rosterAvailableBatches.map((batch) => (
                      <option key={batch} value={batch}>
                        {batch}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {!isStudentLocked && (
                <div className="stay-picker-col stay-picker-col--student">
                  <StudentSearchSelect
                    inputId="roster-student-select"
                    label={<span className="stay-picker-label">Student Name</span>}
                    placeholder="All Students (Search Roll No, name, or district...)"
                    searchPlaceholder="Search Roll No, student name, or district..."
                    students={rosterPickerStudents}
                    selectedStudentId={rosterSelectedStudentId}
                    onSelectStudent={(id) =>
                      setRosterSelectedStudentId(id ? String(id) : '')
                    }
                  />
                </div>
              )}
            </div>

            <div className="stay-roster-secondary-row">
              <div className="stay-filter-pills">
                {[
                  { id: 'all', label: 'All' },
                  { id: 'scheduled', label: 'Scheduled' },
                  { id: 'pending', label: 'Not Set' },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setStatusFilter(tab.id)}
                    className={`stay-filter-pill ${statusFilter === tab.id ? 'active' : ''}`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <div className="stay-toolbar-actions">
                {!isStudentLocked &&
                  (rosterCourseFilter !== 'ALL' ||
                    (showRosterBatchFilter && rosterBatchFilter !== 'ALL') ||
                    rosterSelectedStudentId ||
                    statusFilter !== 'all') && (
                    <button
                      type="button"
                      className="stay-reset-filters-btn"
                      onClick={() => {
                        setRosterCourseFilter('ALL');
                        setRosterBatchFilter('ALL');
                        setRosterSelectedStudentId('');
                        setStatusFilter('all');
                      }}
                    >
                      Reset Filters
                    </button>
                  )}

                <select
                  aria-label="Sort roster records"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                  className="stay-sort-select"
                >
                  <option value="roll_no">Sort: Roll No</option>
                  <option value="name">Sort: Name</option>
                  <option value="district">Sort: District</option>
                </select>
              </div>
            </div>
          </div>

          <div
            className={`stay-table-scroll ${isStudentLocked ? 'stay-table-scroll--no-scroll' : ''
              }`}
          >
            <table className="stay-table">
              <thead>
                <tr>
                  <th>Roll No</th>
                  <th>Student Name</th>
                  <th>District</th>
                  <th>Arrival</th>
                  <th>Departure</th>
                  <th>Parents / Spouse</th>
                  <th className="text-center">Sons</th>
                  <th className="text-center">Daughters</th>
                  <th className="text-center">Brothers</th>
                  <th className="text-center">Sisters</th>
                  <th className="text-center">Total</th>
                  <th className="text-center">Duration</th>
                  <th className="stay-notes-th">Notes</th>
                  <th className="text-center">Action</th>
                </tr>
              </thead>
              <tbody>
                {searchedGridRows.length === 0 ? (
                  <tr>
                    <td colSpan="14" className="stay-empty-row">
                      No student records match the current filter.
                    </td>
                  </tr>
                ) : (
                  searchedGridRows.map((row) => {
                    const stay = allStaysMap[row.id] || {};
                    const rowTotal = calculateRowTotal(stay);
                    const duration = calculateDuration(
                      stay.stay_start_date_time,
                      stay.stay_end_date_time
                    );
                    const isEditingThis = String(row.id) === String(selectedStudentId);

                    return (
                      <tr key={row.id} className={isEditingThis ? 'is-active-row' : ''}>
                        <td className="stay-id-cell">{row.roll_no}</td>
                        <td className="stay-name-cell">
                          {formatStudentFullName(row)}
                        </td>
                        <td>{formatDistrict(row.district)}</td>
                        <td className="stay-time-cell">
                          {formatToDisplay(stay.stay_start_date_time)}
                        </td>
                        <td className="stay-time-cell">
                          {formatToDisplay(stay.stay_end_date_time)}
                        </td>
                        <td className="stay-parents-cell">
                          {cleanTeluguText(stay.family_parents)}
                        </td>
                        <td className="text-center">
                          {Math.max(0, Number(stay.sons_count ?? stay.children_count) || 0)}
                        </td>
                        <td className="text-center">
                          {Math.max(0, Number(stay.daughters_count) || 0)}
                        </td>
                        <td className="text-center">
                          {Math.max(0, Number(stay.brothers_count) || 0)}
                        </td>
                        <td className="text-center">
                          {Math.max(0, Number(stay.sisters_count) || 0)}
                        </td>
                        <td className="text-center">
                          <span
                            className={`stay-total-badge ${rowTotal > 0 ? 'has-members' : ''}`}
                          >
                            {rowTotal}
                          </span>
                        </td>
                        <td className="text-center">
                          {duration ? (
                            <span className="stay-duration-badge">{duration}</span>
                          ) : (
                            <span className="stay-muted-dash">—</span>
                          )}
                        </td>
                        <td className="stay-notes-cell">
                          {stay.stay_notes ? (
                            <>
                              <div className="stay-notes-text">
                                {stay.stay_notes.length > 140 && !expandedNotesIds[row.id]
                                  ? `${stay.stay_notes.slice(0, 140)}...`
                                  : stay.stay_notes}
                              </div>
                              {stay.stay_notes.length > 140 && (
                                <button
                                  type="button"
                                  className="stay-notes-toggle"
                                  onClick={() => toggleNoteExpand(row.id)}
                                >
                                  {expandedNotesIds[row.id] ? 'Show less' : 'Show more'}
                                </button>
                              )}
                            </>
                          ) : (
                            '—'
                          )}
                        </td>
                        <td className="text-center">
                          <button
                            type="button"
                            onClick={() => handleEvaluateClick(row)}
                            className="stay-edit-row-btn"
                          >
                            {isEditingThis ? 'Editing' : 'Edit'}
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
              {searchedGridRows.length > 0 && (
                <tfoot>
                  <tr>
                    <td colSpan="11" className="stay-foot-label">
                      Grand Total Campus Headcount ({filteredTotals.campusStudents} Students +{' '}
                      {filteredTotals.familyMembers} Family):
                    </td>
                    <td colSpan="3" className="stay-foot-value">
                      <span className="stay-grand-pill">
                        {filteredTotals.totalHeadcount} Members
                      </span>
                    </td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}