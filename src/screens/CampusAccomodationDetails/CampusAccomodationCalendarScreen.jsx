/**
 * ============================================================================
 * @file CampusAccomodationCalendarScreen.jsx
 * @description Manages student campus stay windows, accompanying family
 *              headcount, and the Campus Accommodation & Guest Roster.
 *              - Auto-populates and locks Course and Student Name as read-only
 *                for logged-in students while keeping full filters for
 *                staff/admin users.
 *              - Locks the roster to the student's enrolled course and removes
 *                roster scrollbars when logged in as a student.
 *              - Displays only the student's name in the locked student field
 *                without ID prefixes.
 *              - Shows Batch filters ONLY when BTC is selected.
 *              - Displays formatted Roll Numbers (BTC_<BATCH>_<SEQ> or
 *                CBC_<COURSE>_<YEAR>_<SEQ>) and exports watermarked PDFs.
 * ============================================================================
 */

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import StudentSearchSelect from '../../components/common/StudentSearchSelect';
import { apiFetch } from '../../utils/api';
import { applyJsPdfWatermark } from '../../utils/pdfWatermark';
import './CampusAccomodationCalendarScreen.css';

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

const isBtcCourse = (val) => normalizeCourseKey(val) === 'BTC';

// Formats Roll Number: BTC_<BATCH>_<SEQ> for BTC; CBC_<COURSE>_<YEAR>_<SEQ> otherwise
const formatStudentRollNo = (student = {}) => {
  if (student.roll_no && String(student.roll_no).trim()) {
    return String(student.roll_no).trim();
  }
  const course = String(student.course || '').trim().toUpperCase().replace(/\s+/g, '');
  const seq = String(student.id ?? '').padStart(2, '0');
  if (!seq || (!student.id && /^0+$/.test(seq))) return '—';

  if (course === 'BTC') {
    const batchNum = String(student.batch || '').replace(/\D+/g, '').padStart(2, '0');
    return batchNum ? `BTC_${batchNum}_${seq}` : `BTC_${seq}`;
  }

  const courseCode =
    course === 'D.TH' || course === 'DTH'
      ? 'DTH'
      : course === 'B.TH' || course === 'BTH'
        ? 'BTH'
        : course.includes('M.MIN') || course.includes('M.DIV')
          ? 'MMIN'
          : course === 'M.TH' || course === 'MTH'
            ? 'MTH'
            : course.replace(/[^A-Z0-9]/g, '') || 'GEN';

  const year = student.created_at
    ? new Date(student.created_at).getFullYear()
    : new Date().getFullYear();

  return `CBC_${courseCode}_${year}_${seq}`;
};

const resolveDisplayRollNo = (student = {}) => formatStudentRollNo(student) || '—';

const formatStudentNameOnly = (student = {}) => {
  if (!student) return '—';
  if (student.first_name || student.last_name) {
    const joined = [student.first_name, student.last_name]
      .map((part) => String(part || '').trim())
      .filter(Boolean)
      .join(' ');
    if (joined) return joined;
  }

  const fallbackName = [
    student.student_name,
    student.full_name,
    student.name,
  ]
    .map((part) => String(part || '').trim())
    .find(Boolean);

  return fallbackName || '—';
};

const toLocalDateTimeInput = (val) => {
  if (!val) return '';
  const str = String(val).trim();
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(str)) {
    return str.slice(0, 16);
  }
  const parsed = new Date(str);
  if (isNaN(parsed.getTime())) return str.slice(0, 16);
  const year = parsed.getFullYear();
  const month = String(parsed.getMonth() + 1).padStart(2, '0');
  const day = String(parsed.getDate()).padStart(2, '0');
  const hours = String(parsed.getHours()).padStart(2, '0');
  const minutes = String(parsed.getMinutes()).padStart(2, '0');
  return `${year}-${month}-${day}T${hours}:${minutes}`;
};

export default function StayCalendarScreen({
  rows = [],
  authorizedApiFetch,
  currentUser,
}) {
  const fetchWithAuth = useCallback(
    (endpoint, options = {}) => {
      if (typeof authorizedApiFetch === 'function') {
        return authorizedApiFetch(endpoint, options);
      }
      return apiFetch(endpoint, options);
    },
    [authorizedApiFetch]
  );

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

  const enrichedRows = useMemo(
    () =>
      (Array.isArray(rows) ? rows : []).map((row) => ({
        ...row,
        roll_no: resolveDisplayRollNo(row),
      })),
    [rows]
  );

  const activeStudentRecord = useMemo(() => {
    if (!isStudentLocked || enrichedRows.length === 0) return null;

    const possibleIds = [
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
  }, [isStudentLocked, enrichedRows, currentUser]);

  const [pickerCourseFilter, setPickerCourseFilter] = useState('ALL');
  const [pickerBatchFilter, setPickerBatchFilter] = useState('ALL');

  const [selectedStudentId, setSelectedStudentId] = useState('');
  const [allStaysMap, setAllStaysMap] = useState({});
  const [isLoadingStays, setIsLoadingStays] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [statusBanner, setStatusBanner] = useState(null);

  // Roster Filters (Course -> [BTC Batch] -> Student Name + Status & Sort)
  const [rosterCourseFilter, setRosterCourseFilter] = useState('ALL');
  const [rosterBatchFilter, setRosterBatchFilter] = useState('ALL');
  const [rosterSelectedStudentId, setRosterSelectedStudentId] = useState('');
  const [statusFilter, setStatusFilter] = useState('all'); // 'all' | 'scheduled' | 'pending'
  const [sortBy, setSortBy] = useState('roll_no');
  const [expandedNotesIds, setExpandedNotesIds] = useState({});
  const [stayData, setStayData] = useState(INITIAL_STAY_STATE);

  const showPickerBatchFilter = !isStudentLocked && isBtcCourse(pickerCourseFilter);
  const showRosterBatchFilter = !isStudentLocked && isBtcCourse(rosterCourseFilter);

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

  const pickerAvailableBatches = useMemo(() => {
    if (!showPickerBatchFilter) return [];
    const set = new Set();
    enrichedRows.forEach((s) => {
      if (isBtcCourse(s.course) && s.batch && String(s.batch).trim()) {
        set.add(String(s.batch).trim());
      }
    });
    return Array.from(set).sort();
  }, [enrichedRows, showPickerBatchFilter]);

  const pickerFilteredStudents = useMemo(() => {
    return enrichedRows.filter((s) => {
      if (!matchesCourseFilter(s.course, pickerCourseFilter)) {
        return false;
      }
      if (
        showPickerBatchFilter &&
        pickerBatchFilter !== 'ALL' &&
        String(s.batch || '').trim() !== pickerBatchFilter
      ) {
        return false;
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

  const rosterAvailableBatches = useMemo(() => {
    if (!showRosterBatchFilter) return [];
    const set = new Set();
    rosterCourseMatchedRows.forEach((s) => {
      if (isBtcCourse(s.course) && s.batch && String(s.batch).trim()) {
        set.add(String(s.batch).trim());
      }
    });
    return Array.from(set).sort();
  }, [rosterCourseMatchedRows, showRosterBatchFilter]);

  useEffect(() => {
    if (isStudentLocked) return;
    if (rosterBatchFilter === 'ALL') return;
    if (!rosterAvailableBatches.includes(rosterBatchFilter)) {
      setRosterBatchFilter('ALL');
    }
  }, [isStudentLocked, rosterAvailableBatches, rosterBatchFilter]);

  const rosterPickerStudents = useMemo(() => {
    return rosterCourseMatchedRows.filter((s) => {
      if (
        showRosterBatchFilter &&
        rosterBatchFilter !== 'ALL' &&
        String(s.batch || '').trim() !== rosterBatchFilter
      ) {
        return false;
      }
      return true;
    });
  }, [rosterCourseMatchedRows, showRosterBatchFilter, rosterBatchFilter]);

  useEffect(() => {
    if (isStudentLocked || !rosterSelectedStudentId) return;
    const stillInRosterList = rosterPickerStudents.some(
      (s) => String(s.id) === String(rosterSelectedStudentId)
    );
    if (!stillInRosterList) {
      setRosterSelectedStudentId('');
    }
  }, [isStudentLocked, rosterPickerStudents, rosterSelectedStudentId]);

  const toggleNoteExpand = (id) => {
    setExpandedNotesIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const getMinDepartureDateTime = (startIso) => {
    if (!startIso) return '';
    const start = new Date(startIso);
    if (isNaN(start.getTime())) return '';

    const minEnd = new Date(start.getTime() + MIN_STAY_MS);
    const year = minEnd.getFullYear();
    const month = String(minEnd.getMonth() + 1).padStart(2, '0');
    const day = String(minEnd.getDate()).padStart(2, '0');
    const hours = String(minEnd.getHours()).padStart(2, '0');
    const minutes = String(minEnd.getMinutes()).padStart(2, '0');

    return `${year}-${month}-${day}T${hours}:${minutes}`;
  };

  const formatToDisplay = (isoString) => {
    if (!isoString) return '—';
    const date = new Date(isoString);
    if (isNaN(date.getTime())) return '—';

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

  const formatDistrict = (districtStr) => {
    if (!districtStr) return 'N/A';
    return String(districtStr).replace(/[[\]()]/g, '').trim() || 'N/A';
  };

  const cleanTeluguText = (text) => {
    if (!text || text === 'N/A') return '—';
    const cleaned = String(text)
      .split(',')
      .map((part) => part.split('/')[0].replace(/[\u0C00-\u0C7F]/g, '').trim())
      .filter(Boolean)
      .join(', ');
    return cleaned || '—';
  };

  const calculateDuration = (startIso, endIso) => {
    if (!startIso || !endIso) return null;
    const start = new Date(startIso);
    const end = new Date(endIso);
    if (isNaN(start.getTime()) || isNaN(end.getTime()) || end <= start) return null;

    const totalHours = Math.floor((end - start) / (1000 * 60 * 60));
    const days = Math.floor(totalHours / 24);
    const hours = totalHours % 24;

    if (days === 0 && hours === 0) return '< 1h';
    if (days === 0) return `${hours}h`;
    if (hours === 0) return `${days}d`;
    return `${days}d ${hours}h`;
  };

  const calculateRowTotal = (stay = {}) => {
    const parentCount = stay.family_parents
      ? String(stay.family_parents)
          .split(',')
          .filter((s) => s.trim().length > 0).length
      : 0;
    const sons = Number(stay.sons_count ?? stay.children_count) || 0;
    const daughters = Number(stay.daughters_count) || 0;
    const brothers = Number(stay.brothers_count) || 0;
    const sisters = Number(stay.sisters_count) || 0;
    return parentCount + sons + daughters + brothers + sisters;
  };

  useEffect(() => {
    let isMounted = true;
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
              if (res.ok) {
                const data = await res.json();
                return [row.id, data];
              }
            } catch {
              return null;
            }
            return null;
          })
        );

        if (!isMounted) return;
        const nextMap = {};
        results.forEach((entry) => {
          if (entry && entry[1]) {
            nextMap[entry[0]] = entry[1];
          }
        });
        setAllStaysMap(nextMap);
      } finally {
        if (isMounted) setIsLoadingStays(false);
      }
    };

    loadAllStays();
    return () => {
      isMounted = false;
    };
  }, [enrichedRows, fetchWithAuth]);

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
      sons_count: Number(data.sons_count ?? data.children_count) || 0,
      daughters_count: Number(data.daughters_count) || 0,
      brothers_count: Number(data.brothers_count) || 0,
      sisters_count: Number(data.sisters_count) || 0,
      stay_notes: data.stay_notes || '',
    });
  }, []);

  const handleStudentSelect = useCallback(
    async (studentId, cachedStaysMap = {}) => {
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
      if (cachedStaysMap[studentId]) {
        populateFormFromData(cachedStaysMap[studentId]);
      }

      try {
        const res = await fetchWithAuth(`/api/student-stays/${studentId}`);
        if (res.ok) {
          const data = await res.json();
          populateFormFromData(data);
          setAllStaysMap((prev) => ({ ...prev, [studentId]: data }));
        }
      } catch (err) {
        console.error('Error fetching student stay details:', err);
      }
    },
    [isStudentLocked, activeStudentRecord, populateFormFromData, fetchWithAuth]
  );

  // Auto-populate and lock course + student name for logged-in students
  useEffect(() => {
    if (!isStudentLocked || !activeStudentRecord) return;
    if (activeStudentRecord.course) {
      setPickerCourseFilter(activeStudentRecord.course);
      setRosterCourseFilter(activeStudentRecord.course);
    }
    setRosterBatchFilter('ALL');
    setRosterSelectedStudentId(String(activeStudentRecord.id));
    if (String(selectedStudentId) !== String(activeStudentRecord.id)) {
      handleStudentSelect(activeStudentRecord.id, allStaysMap);
    }
  }, [
    isStudentLocked,
    activeStudentRecord,
    selectedStudentId,
    allStaysMap,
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
      handleStudentSelect('', allStaysMap);
    }
  }, [isStudentLocked, pickerFilteredStudents, selectedStudentId, allStaysMap, handleStudentSelect]);

  const handleEvaluateClick = (row) => {
    if (isStudentLocked) {
      if (activeStudentRecord) {
        handleStudentSelect(activeStudentRecord.id, allStaysMap);
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    setPickerCourseFilter('ALL');
    setPickerBatchFilter('ALL');
    handleStudentSelect(row.id, allStaysMap);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const minDepartureDateTime = getMinDepartureDateTime(stayData.stay_start_date_time);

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

  const handleDepartureWheel = (e) => {
    if (
      minDepartureDateTime &&
      stayData.stay_end_date_time &&
      stayData.stay_end_date_time <= minDepartureDateTime &&
      e.deltaY > 0
    ) {
      e.preventDefault();
    }
  };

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
    currentUser?.course ||
    '—';

  const displayedStudentNameOnly = formatStudentNameOnly(
    selectedStudentObj || activeStudentRecord || currentUser || {}
  );

  const handleSubmit = async (e) => {
    e.preventDefault();
    const targetId = selectedStudentId || activeStudentRecord?.id;
    if (!targetId) return;

    if (stayData.stay_start_date_time && stayData.stay_end_date_time) {
      const diffMs =
        new Date(stayData.stay_end_date_time) - new Date(stayData.stay_start_date_time);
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
      family_parents: stayData.family_parents.join(', '),
    };

    try {
      const res = await fetchWithAuth(`/api/student-stays/${targetId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (res.ok) {
        const refreshedRes = await fetchWithAuth(`/api/student-stays/${targetId}`);
        if (refreshedRes.ok) {
          const freshData = await refreshedRes.json();
          setAllStaysMap((prev) => ({ ...prev, [targetId]: freshData }));
        }

        const savedRollNo = selectedStudentObj?.roll_no || `#${targetId}`;
        setStatusBanner({
          type: 'success',
          text: `Saved stay schedule for Student ${savedRollNo}.`,
        });
        if (!isStudentLocked) {
          setSelectedStudentId('');
          setStayData(INITIAL_STAY_STATE);
        }
      } else {
        const errData = await res.json().catch(() => ({}));
        setStatusBanner({
          type: 'error',
          text: errData.error || 'Failed to save stay details. Please try again.',
        });
      }
    } catch (err) {
      console.error('Error saving student stays:', err);
      setStatusBanner({ type: 'error', text: 'Network error while saving stay details.' });
    } finally {
      setIsSaving(false);
    }
  };

  const formDurationPreview = calculateDuration(
    stayData.stay_start_date_time,
    stayData.stay_end_date_time
  );

  const formFamilyCount =
    stayData.family_parents.length +
    Number(stayData.sons_count || 0) +
    Number(stayData.daughters_count || 0) +
    Number(stayData.brothers_count || 0) +
    Number(stayData.sisters_count || 0);

  const stats = useMemo(() => {
    let scheduledCount = 0;
    let totalFamily = 0;

    enrichedRows.forEach((row) => {
      const stay = allStaysMap[row.id];
      if (stay && (stay.stay_start_date_time || stay.stay_end_date_time)) {
        scheduledCount += 1;
      }
      if (stay) {
        totalFamily += calculateRowTotal(stay);
      }
    });

    return {
      totalStudents: enrichedRows.length,
      scheduledCount,
      totalFamily,
      grandHeadcount: scheduledCount + totalFamily,
    };
  }, [enrichedRows, allStaysMap]);

  const searchedGridRows = useMemo(() => {
    return enrichedRows
      .filter((row) => {
        if (isStudentLocked && activeStudentRecord) {
          if (String(row.id) !== String(activeStudentRecord.id)) return false;
        }

        const stay = allStaysMap[row.id] || {};
        const isScheduled = Boolean(stay.stay_start_date_time || stay.stay_end_date_time);

        if (statusFilter === 'scheduled' && !isScheduled) return false;
        if (statusFilter === 'pending' && isScheduled) return false;

        if (!isStudentLocked && !matchesCourseFilter(row.course, rosterCourseFilter)) {
          return false;
        }
        if (
          showRosterBatchFilter &&
          rosterBatchFilter !== 'ALL' &&
          String(row.batch || '').trim() !== rosterBatchFilter
        ) {
          return false;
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
          const nameA = `${a.first_name || ''} ${a.last_name || ''}`.trim();
          const nameB = `${b.first_name || ''} ${b.last_name || ''}`.trim();
          return nameA.localeCompare(nameB, undefined, { sensitivity: 'base', numeric: true });
        }
        if (sortBy === 'district') {
          return formatDistrict(a.district).localeCompare(formatDistrict(b.district), undefined, {
            sensitivity: 'base',
          });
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

  const filteredTotals = useMemo(() => {
    let campusStudents = 0;
    let familyMembers = 0;

    searchedGridRows.forEach((row) => {
      const stay = allStaysMap[row.id] || {};
      const isStayingOnCampus = Boolean(stay.stay_start_date_time || stay.stay_end_date_time);
      if (isStayingOnCampus) {
        campusStudents += 1;
      }
      familyMembers += calculateRowTotal(stay);
    });

    return {
      campusStudents,
      familyMembers,
      totalHeadcount: campusStudents + familyMembers,
    };
  }, [searchedGridRows, allStaysMap]);

  const exportSectionToPDF = () => {
    const doc = new jsPDF('landscape');
    const pageWidth = doc.internal.pageSize.getWidth();

    doc.setFontSize(8);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(37, 99, 235);
    doc.text('CAMPUS ACCOMMODATION', 14, 12);

    doc.setFontSize(15);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(15, 23, 42);
    doc.text('CBC: Campus - Family Accommodation Summary', 14, 19);

    doc.setFontSize(8.5);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(71, 85, 105);
    doc.text(
      `Generated on ${new Date().toLocaleDateString('en-US', {
        month: 'short',
        day: '2-digit',
        year: 'numeric',
      })} • Filter: ${statusFilter.toUpperCase()} (${searchedGridRows.length} Records)`,
      14,
      24.5
    );

    const kpiCards = [
      { label: 'TOTAL STUDENTS', value: String(stats.totalStudents), accent: [100, 116, 139] },
      { label: 'SCHEDULED STAYS', value: String(stats.scheduledCount), accent: [37, 99, 235] },
      { label: 'FAMILY MEMBERS', value: String(stats.totalFamily), accent: [217, 119, 6] },
      { label: 'TOTAL HEADCOUNT', value: String(stats.grandHeadcount), accent: [5, 150, 105] },
    ];

    const cardWidth = 31;
    const cardHeight = 16;
    const cardGap = 3;
    const totalCardsWidth = kpiCards.length * cardWidth + (kpiCards.length - 1) * cardGap;
    let startX = pageWidth - 14 - totalCardsWidth;
    const startY = 9.5;

    kpiCards.forEach((card) => {
      doc.setFillColor(248, 250, 252);
      doc.setDrawColor(203, 213, 225);
      doc.setLineWidth(0.3);
      doc.roundedRect(startX, startY, cardWidth, cardHeight, 2, 2, 'FD');

      doc.setFillColor(...card.accent);
      doc.rect(startX, startY, cardWidth, 1.4, 'F');

      doc.setFontSize(6.2);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(100, 116, 139);
      doc.text(card.label, startX + 3, startY + 6.2);

      doc.setFontSize(12);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(15, 23, 42);
      doc.text(card.value, startX + 3, startY + 13.2);

      startX += cardWidth + cardGap;
    });

    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.4);
    doc.line(14, 28.5, pageWidth - 14, 28.5);

    const tableColumns = [
      'Roll No',
      'Student Name',
      'District',
      'Arrival',
      'Departure',
      'Parents / Guard. / Spouse',
      'Sons',
      'Daughters',
      'Brothers',
      'Sisters',
      'Total',
      'Duration',
      'Notes',
    ];

    const tableRows = searchedGridRows.map((row) => {
      const stay = allStaysMap[row.id] || {};
      return [
        row.roll_no,
        `${row.first_name || ''} ${row.last_name || ''}`.trim(),
        formatDistrict(row.district),
        formatToDisplay(stay.stay_start_date_time),
        formatToDisplay(stay.stay_end_date_time),
        cleanTeluguText(stay.family_parents),
        stay.sons_count ?? stay.children_count ?? 0,
        stay.daughters_count ?? 0,
        stay.brothers_count ?? 0,
        stay.sisters_count ?? 0,
        calculateRowTotal(stay),
        calculateDuration(stay.stay_start_date_time, stay.stay_end_date_time) || '—',
        stay.stay_notes || '—',
      ];
    });

    autoTable(doc, {
      head: [tableColumns],
      body: tableRows,
      startY: 31.5,
      theme: 'grid',
      styles: { fontSize: 7, cellPadding: 3 },
      headStyles: { fillColor: [30, 58, 138] },
      showFoot: 'lastPage',
      footStyles: { fillColor: [16, 185, 129], textColor: [255, 255, 255], fontStyle: 'bold' },
      foot: [
        [
          {
            content: `Grand Total Campus Headcount (${filteredTotals.campusStudents} Students + ${filteredTotals.familyMembers} Family):`,
            colSpan: 10,
            styles: { halign: 'right' },
          },
          {
            content: `${filteredTotals.totalHeadcount} Members`,
            colSpan: 3,
            styles: { halign: 'center' },
          },
        ],
      ],
    });

    applyJsPdfWatermark(doc);
    doc.save('CBC_Campus_Accommodation_Summary.pdf');
  };

  const hasSelectedStudentForForm = Boolean(selectedStudentId || activeStudentRecord?.id);

  return (
    <div className="stay-centered-page">
      <div className="stay-main-shell-card">
        <div className="stay-hero-header">
          <div>
            <h2 className="stay-hero-title">Campus Accommodation &amp; Stay Schedule</h2>
            <p className="stay-hero-subtitle">
              Configure student stay windows, accompanying family headcount, and room notes.
            </p>
          </div>
          <span className="stay-access-badge">{roleBadgeLabel}</span>
        </div>

        <div className="stay-kpi-strip">
          <div className="stay-kpi-card">
            <span className="stay-kpi-label">Total Students</span>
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

        {statusBanner && (
          <div className={`stay-toast stay-toast--${statusBanner.type}`}>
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
                    onSelectStudent={(id) => handleStudentSelect(id, allStaysMap)}
                  />
                </div>

                {selectedStudentObj ? (
                  <div className="stay-active-pill">
                    <span className="stay-active-dot" />
                    <span>
                      Editing:{' '}
                      <strong>
                        {selectedStudentObj.roll_no} • {formatStudentNameOnly(selectedStudentObj)}
                      </strong>
                      {selectedStudentObj.district
                        ? ` (${formatDistrict(selectedStudentObj.district)})`
                        : ''}
                    </span>
                    <button
                      type="button"
                      className="stay-clear-btn"
                      onClick={() => handleStudentSelect('', allStaysMap)}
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
              <h4>No Student Selected</h4>
              <p>
                Choose a student above to set arrival/departure times and accompanying family counts.
              </p>
            </div>
          ) : (
            <div className="stay-editor-body">
              <div className="stay-panel">
                <div className="stay-panel-head">
                  <div>
                    <h3 className="stay-panel-title">
                      1. Campus Stay Window{' '}
                      <span className="stay-telugu">(గ్రాడ్యుయేషన్ వసతి &amp; సమయం)</span>
                    </h3>
                  </div>
                  {formDurationPreview && (
                    <span className="stay-live-badge">⏱ Duration: {formDurationPreview}</span>
                  )}
                </div>

                <div className="stay-grid-2">
                  <div className="stay-field">
                    <label className="stay-label">
                      Arrival Date &amp; Time (Mmm/DD/YYYY) <span className="stay-req">*</span>
                    </label>
                    <input
                      type="datetime-local"
                      value={stayData.stay_start_date_time}
                      onChange={(e) => handleInputChange('stay_start_date_time', e.target.value)}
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
                    <label className="stay-label">
                      Departure Date &amp; Time (Min {MIN_STAY_HOURS}h after Arrival){' '}
                      <span className="stay-req">*</span>
                    </label>
                    <input
                      type="datetime-local"
                      min={minDepartureDateTime || undefined}
                      disabled={!stayData.stay_start_date_time}
                      value={stayData.stay_end_date_time}
                      onChange={(e) => handleInputChange('stay_end_date_time', e.target.value)}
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
                      <span className="stay-label-hint">Tick all members accompanying the student</span>
                    </div>

                    <div className="stay-chip-grid" role="group" aria-label="Parents, Guardian, or Spouse">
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
                      ].map((item) => (
                        <div key={item.key} className="stay-count-box">
                          <span className="stay-count-title">{item.label}</span>
                          <input
                            type="number"
                            min="0"
                            value={stayData[item.key]}
                            onChange={(e) =>
                              handleInputChange(item.key, Math.max(0, Number(e.target.value)))
                            }
                            className="stay-count-input"
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              <div className="stay-panel">
                <label className="stay-label">3. Stay Notes &amp; Special Room Requirements</label>
                <textarea
                  rows="2"
                  value={stayData.stay_notes}
                  onChange={(e) => handleInputChange('stay_notes', e.target.value)}
                  placeholder="Enter room allocation, accessibility needs, or arrival remarks..."
                  className="stay-textarea"
                />
              </div>

              <div className="stay-form-footer">
                {!isStudentLocked && (
                  <button
                    type="button"
                    className="stay-btn-secondary"
                    onClick={() => handleStudentSelect('', allStaysMap)}
                  >
                    Cancel
                  </button>
                )}
                <button type="submit" className="stay-btn-primary" disabled={isSaving}>
                  {isSaving
                    ? 'Saving...'
                    : `Save Stay Details (${selectedStudentObj?.roll_no || `#${selectedStudentId || activeStudentRecord?.id}`})`}
                </button>
              </div>
            </div>
          )}
        </form>

        <div className="stay-roster-section">
          <div className="stay-table-header-row">
            <div className="stay-table-title-group">
              <h3 className="stay-table-heading">Campus Accommodation &amp; Guest Roster</h3>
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
            className={`stay-table-scroll ${
              isStudentLocked ? 'stay-table-scroll--no-scroll' : ''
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
                          {row.first_name} {row.last_name}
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
                          {stay.sons_count ?? stay.children_count ?? 0}
                        </td>
                        <td className="text-center">{stay.daughters_count ?? 0}</td>
                        <td className="text-center">{stay.brothers_count ?? 0}</td>
                        <td className="text-center">{stay.sisters_count ?? 0}</td>
                        <td className="text-center">
                          <span className={`stay-total-badge ${rowTotal > 0 ? 'has-members' : ''}`}>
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