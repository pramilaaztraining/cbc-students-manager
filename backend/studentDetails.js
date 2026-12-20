/**
 * ============================================================================
 * @file backend/studentDetails.js
 * @description Student profile CRUD, validation, duplicate detection, file
 * uploads, educational qualifications & referral source persistence, role-based
 * access isolation, normalized `admission_statuses` lookup & lifecycle
 * transitions (`DRAFT`, `PENDING_ADMISSION`, `DOCS_REQUIRED`,
 * `ADMITTED_FEE_PENDING`, `ACTIVE_ENROLLED`, `EXAM_ELIGIBLE`, `EXAM_COMPLETED`,
 * `GRADUATION_CLEARED`, `PASSED_OUT`, `ON_HOLD`), `is_read_only` enforcement,
 * Office Use review controls, and BTC / non-BTC inline admission/rejection
 * workflows (using `''` instead of `NULL` for non-BTC `batch` values).
 *
 * Updates in this revision:
 *  - Fixed parameter binding in `PUT /api/students/:id` so `interest` maps to
 *    `$42::jsonb` and `photo_url` maps to `$43` without shifting later binds.
 *  - Preserved `existing.course` and `existing.batch` fallbacks on partial
 *    updates (`PUT /api/students/:id`) so BTC batch assignments remain intact.
 *  - Isolated `student_status_history` inserts inside a `SAVEPOINT` via
 *    `appendStatusHistorySafely` so audit logging never aborts the main
 *    student transaction block (`25P02`).
 *  - Aligned age eligibility validation to 18–100 inclusive (`ageVal < 18`)
 *    and spouse_name requirement to `['Married', 'Widowed']`.
 * ============================================================================
 */

const fs = require('fs');
const path = require('path');
const multer = require('multer');
const { pool, STUDENTS_UPLOAD_DIR } = require('./db');
const { authorizeRoles } = require('./auth');

// Serverless runtimes (/var/task) have a read-only filesystem outside /tmp
const isServerlessReadOnly = Boolean(
  process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME
);

// Historical batches closed for new admissions
const BLOCKED_BATCHES = new Set([
  'Batch 1',
  'Batch 2',
  'Batch 3',
  'Batch 4',
  'Batch 5',
  'Batch 6',
  'Batch 7',
]);

// Lifecycle states treated as officially admitted/enrolled
const ADMITTED_LIFECYCLE_CODES = new Set([
  'ADMITTED_FEE_PENDING',
  'ACTIVE_ENROLLED',
  'EXAM_ELIGIBLE',
  'EXAM_COMPLETED',
  'GRADUATION_CLEARED',
  'PASSED_OUT',
]);

/**
 * Validates and parses a positive safe integer student ID from a URL segment.
 *
 * @param {string|undefined} rawId
 * @returns {number|null}
 */
const parsePositiveStudentId = (rawId) => {
  if (!rawId || !/^\d+$/.test(String(rawId).trim())) return null;
  const parsed = Number(rawId);
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null;
};

/**
 * Determines whether the caller is authorized to view all student records
 * rather than only their own owned records.
 *
 * @param {object|null} authorized
 * @returns {boolean}
 */
const hasBrowseAllAccess = (authorized) => {
  if (!authorized) return false;
  if (typeof authorized.canBrowseAll === 'boolean') {
    return authorized.canBrowseAll;
  }
  if (typeof authorized.can_browse_all === 'boolean') {
    return authorized.can_browse_all;
  }
  const role = String(authorized.role || '').trim().toLowerCase();
  return Boolean(role && role !== 'student' && role !== 'anonymous');
};

/**
 * Determines whether the caller can edit "FOR OFFICE USE ONLY" review fields.
 *
 * @param {object|null} authorized
 * @returns {boolean}
 */
const canManageOfficeUse = (authorized) => {
  if (!authorized) return false;
  return (
    String(authorized.role || '').trim().toLowerCase() === 'admin' ||
    hasBrowseAllAccess(authorized)
  );
};

/**
 * Checks if a batch name matches the static closed Batch 1–7 list.
 *
 * @param {string|undefined|null} batchValue
 * @returns {boolean}
 */
const isBlockedBatch = (batchValue) => {
  const normalized = String(batchValue || '').trim();
  if (!normalized) return false;
  if (BLOCKED_BATCHES.has(normalized)) return true;
  const match = normalized.match(/^batch\s*(\d+)$/i);
  if (match) {
    const num = Number(match[1]);
    return num >= 1 && num <= 7;
  }
  return false;
};

/**
 * Checks `public.batches` for closed/inactive status, falling back to
 * `isBlockedBatch` if the table is unavailable.
 *
 * @param {string|undefined|null} batchValue
 * @returns {Promise<boolean>}
 */
const isBatchClosedInDb = async (batchValue) => {
  const normalized = String(batchValue || '').trim();
  if (!normalized) return false;
  if (isBlockedBatch(normalized)) return true;

  const digits = normalized.replace(/\D/g, '');
  const upper = normalized.toUpperCase().replace(/\s+/g, '-');

  try {
    const res = await pool.query(
      `SELECT is_active, is_closed, LOWER(status) AS status
       FROM public.batches
       WHERE LOWER(TRIM(batch_name)) = LOWER($1)
          OR UPPER(TRIM(batch_code)) = $2
          OR ($3 <> '' AND COALESCE(NULLIF(regexp_replace(batch_code, '\\D', '', 'g'), '')::INT, -1) = $3::INT)
       LIMIT 1`,
      [normalized, upper, digits]
    );
    if (res.rows.length > 0) {
      const row = res.rows[0];
      return Boolean(row.is_closed) || row.is_active === false || row.status === 'closed';
    }
  } catch {
    // Fallback to static check when batches table is not initialized yet
  }
  return false;
};

/**
 * Returns true for non-BTC courses that require extended personal/family/address fields.
 *
 * @param {string|undefined|null} courseValue
 * @returns {boolean}
 */
const requiresExtendedDetails = (courseValue) => {
  const normalized = String(courseValue || '').trim().toUpperCase();
  return Boolean(normalized && normalized !== 'BTC');
};

/**
 * Computes completed age in years from a `YYYY-MM-DD` date string.
 *
 * @param {string|undefined|null} dobString
 * @returns {number|null}
 */
const calculateCompletedAge = (dobString) => {
  if (!dobString) return null;
  const parts = String(dobString).trim().split('-');
  if (parts.length !== 3) return null;
  const year = Number(parts[0]);
  const month = Number(parts[1]) - 1;
  const day = Number(parts[2]);
  const dob = new Date(Date.UTC(year, month, day));
  if (Number.isNaN(dob.getTime())) return null;

  const now = new Date();
  let age = now.getUTCFullYear() - dob.getUTCFullYear();
  const mDiff = now.getUTCMonth() - dob.getUTCMonth();
  if (mDiff < 0 || (mDiff === 0 && now.getUTCDate() < dob.getUTCDate())) {
    age -= 1;
  }
  return age;
};

// Shared projection list so all student endpoints return consistent shape & date formats
const STUDENT_SELECT_COLUMNS = `
  id, roll_no, title_prefix, first_name, last_name, district, phone, email, course, batch,
  TO_CHAR(date_of_birth, 'YYYY-MM-DD') AS date_of_birth,
  age, mother_tongue, other_languages, gender,
  permanent_address, town, city, state, country, pin_code, nationality,
  father_name, mother_name, marital_status, spouse_name, spouse_occupation,
  children_count, occupation, qualifications, how_did_you_know_cbc,
  office_application_received, office_application_fee_received, office_photograph_received,
  office_reviewed_by, office_decision,
  TO_CHAR(office_decision_date, 'YYYY-MM-DD') AS office_decision_date,
  office_remarks,
  admission_status_id, status_remarks,
  interest, evaluations, photo_url, aadhar_card_url, education_doc_url,
  is_batch_admitted, admitted_at, graduated_at, created_by_user_id, created_at
`;

/**
 * Attaches admission lifecycle metadata and capability flags from `admission_statuses`.
 *
 * @param {Array<object>} rows
 * @returns {Promise<Array<object>>}
 */
const enrichStudentsWithStatus = async (rows) => {
  if (!Array.isArray(rows) || rows.length === 0) return [];
  const statusRes = await pool.query(`
    SELECT
      id, code, label_en, label_te, badge_variant, step_order,
      can_access_portal, can_take_exam, is_read_only, is_terminal
    FROM public.admission_statuses
  `);
  const byId = new Map();
  let defaultStatus = null;
  statusRes.rows.forEach((st) => {
    byId.set(Number(st.id), st);
    if (st.code === 'PENDING_ADMISSION') {
      defaultStatus = st;
    }
  });

  return rows.map((row) => {
    const st = byId.get(Number(row.admission_status_id)) || defaultStatus || null;
    return {
      ...row,
      admission_status_id: st ? st.id : row.admission_status_id || null,
      admission_status_code: st ? st.code : 'PENDING_ADMISSION',
      admission_status_en: st ? st.label_en : 'Pending Admission',
      admission_status_te: st ? st.label_te : 'అడ్మిషన్ పెండింగ్',
      admission_status_variant: st ? st.badge_variant : 'warning',
      admission_status_step: st ? st.step_order : 2,
      can_access_portal: st ? Boolean(st.can_access_portal) : true,
      can_take_exam: st ? Boolean(st.can_take_exam) : false,
      is_read_only: st ? Boolean(st.is_read_only) : false,
      is_terminal: st ? Boolean(st.is_terminal) : false,
    };
  });
};

/**
 * Fetches current lifecycle status flags for a student (used for read-only locks).
 *
 * @param {number} studentId
 * @returns {Promise<object|null>}
 */
const checkStudentLifecycleStatus = async (studentId) => {
  const res = await pool.query(
    `SELECT st.id, st.code, st.label_en, st.label_te,
            COALESCE(st.is_read_only, FALSE) AS is_read_only,
            COALESCE(st.can_access_portal, TRUE) AS can_access_portal,
            COALESCE(st.can_take_exam, FALSE) AS can_take_exam
     FROM students s
     LEFT JOIN public.admission_statuses st ON st.id = s.admission_status_id
     WHERE s.id = $1
     LIMIT 1`,
    [studentId]
  );
  return res.rows[0] || null;
};

/**
 * Resolves an admission status row by numeric ID or canonical status code.
 *
 * @param {{ statusId?: number|string|null, statusCode?: string|null }} [criteria]
 * @returns {Promise<object|null>}
 */
const resolveAdmissionStatusRow = async ({ statusId = null, statusCode = null } = {}) => {
  if (statusId !== null && statusId !== undefined && /^\d+$/.test(String(statusId).trim())) {
    const res = await pool.query(
      'SELECT * FROM public.admission_statuses WHERE id = $1 LIMIT 1',
      [Number(statusId)]
    );
    if (res.rows[0]) return res.rows[0];
  }
  const normalizedCode = String(statusCode || '').trim().toUpperCase();
  if (normalizedCode) {
    const res = await pool.query(
      'SELECT * FROM public.admission_statuses WHERE code = $1 LIMIT 1',
      [normalizedCode]
    );
    if (res.rows[0]) return res.rows[0];
  }
  return null;
};

/**
 * Generates the next unique roll number scoped to the target batch.
 *
 * @param {object} dbClient - Pool or active transaction client.
 * @param {string} course
 * @param {string} batch
 * @param {Date} [referenceDate=new Date()]
 * @param {number|null} [excludeStudentId=null]
 * @returns {Promise<string>}
 */
const generateNextRollNo = async (
  dbClient,
  course,
  batch,
  referenceDate = new Date(),
  excludeStudentId = null
) => {
  const rawCourse = String(course || '').trim().toUpperCase();
  const courseCode =
    String(course || '')
      .trim()
      .replace(/[^A-Za-z0-9]/g, '')
      .toUpperCase() || 'STU';

  const batchMatch = String(batch || '').match(/(\d+)/);
  const batchNo = String(batchMatch ? batchMatch[1] : '0').padStart(2, '0');
  const admYear = new Date(referenceDate).getUTCFullYear();

  const maxRes = await dbClient.query(
    `SELECT COALESCE(
       MAX(NULLIF(SUBSTRING(TRIM(roll_no) FROM '(\\d+)$'), '')::INT),
       0
     ) AS max_seq
     FROM students
     WHERE UPPER(TRIM(COALESCE(batch, ''))) = UPPER(TRIM($1))
       AND roll_no IS NOT NULL
       AND TRIM(roll_no) <> ''
       AND ($2::int IS NULL OR id <> $2::int)`,
    [batch || '', excludeStudentId]
  );

  let nextSeq = (maxRes.rows[0]?.max_seq || 0) + 1;
  let candidate = '';

  while (true) {
    const seqPad = String(nextSeq).padStart(2, '0');
    if (rawCourse === 'BTC') {
      candidate = `BTC_${batchNo}_${seqPad}`;
    } else if (rawCourse.includes('M.DIV') || rawCourse.includes('MDIV')) {
      candidate = `CBC_MDIV_${admYear}_${seqPad}`;
    } else {
      candidate = `CBC_${courseCode}_${admYear}_${seqPad}`;
    }

    const existsRes = await dbClient.query(
      `SELECT 1
       FROM students
       WHERE UPPER(TRIM(COALESCE(batch, ''))) = UPPER(TRIM($1))
         AND UPPER(TRIM(roll_no)) = UPPER(TRIM($2))
         AND ($3::int IS NULL OR id <> $3::int)
       LIMIT 1`,
      [batch || '', candidate, excludeStudentId]
    );
    if (existsRes.rows.length === 0) {
      return candidate;
    }
    nextSeq += 1;
  }
};

/**
 * Retries a write callback when a concurrent roll-number `23505` conflict occurs.
 * Note: Callers running inside an explicit transaction should ensure any failed
 * attempt is isolated or rolled back before retrying.
 *
 * @param {(attempt: number) => Promise<any>} writeFn
 * @param {number} [maxRetries=5]
 * @returns {Promise<any>}
 */
const executeWithRollNoRetry = async (writeFn, maxRetries = 5) => {
  for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
    try {
      return await writeFn(attempt);
    } catch (err) {
      const isRollConflict =
        err?.code === '23505' &&
        (String(err.constraint || '').includes('roll_no') ||
          String(err.detail || '').toLowerCase().includes('roll_no'));

      if (!isRollConflict || attempt === maxRetries) {
        throw err;
      }
    }
  }
};

/**
 * Records a status change in `student_status_history` behind a `SAVEPOINT` so
 * any audit table/constraint issue cannot abort the parent student transaction.
 *
 * @param {object} client - Active PostgreSQL transaction client.
 * @param {{ studentId: number, fromStatusId?: number|null, toStatusId: number, changedBy: string, remarks?: string }} entry
 */
const appendStatusHistorySafely = async (
  client,
  { studentId, fromStatusId, toStatusId, changedBy, remarks }
) => {
  await client.query('SAVEPOINT sp_status_history');
  try {
    await client.query(
      `INSERT INTO public.student_status_history (
         student_id, from_status_id, to_status_id, changed_by, remarks
       )
       VALUES ($1, $2, $3, $4, $5);`,
      [studentId, fromStatusId || null, toStatusId, changedBy, remarks || '']
    );
    await client.query('RELEASE SAVEPOINT sp_status_history');
  } catch (histErr) {
    await client.query('ROLLBACK TO SAVEPOINT sp_status_history');
    console.warn('Non-blocking status history log warning:', histErr.message);
  }
};

// Use in-memory buffers on read-only serverless runtimes and local disk in dev
const storage = isServerlessReadOnly
  ? multer.memoryStorage()
  : multer.diskStorage({
      destination: (_req, _file, cb) => {
        fs.mkdirSync(STUDENTS_UPLOAD_DIR, { recursive: true });
        cb(null, STUDENTS_UPLOAD_DIR);
      },
      filename: (_req, file, cb) => {
        const ext = path.extname(file.originalname).toLowerCase();
        const base = path
          .basename(file.originalname, ext)
          .replace(/[^a-zA-Z0-9_-]/g, '_')
          .slice(0, 40);
        cb(null, `${Date.now()}-${base}${ext}`);
      },
    });

const allowedMimeTypes = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
]);

const multerUpload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (allowedMimeTypes.has(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Unsupported file type. Upload an image, PDF, or Word document.'));
    }
  },
}).fields([
  { name: 'photo', maxCount: 1 },
  { name: 'aadhar_card', maxCount: 1 },
  { name: 'education_document', maxCount: 1 },
]);

const runMulter = (req, res) =>
  new Promise((resolve, reject) => {
    multerUpload(req, res, (err) => {
      if (err) reject(err);
      else resolve();
    });
  });

/**
 * Converts an uploaded Multer file into a data URL (serverless) or `/uploads/students/...` path.
 *
 * @param {object|undefined} fileObj
 * @returns {string|null}
 */
const resolveUploadedFileUrl = (fileObj) => {
  if (!fileObj) return null;
  if (fileObj.buffer) {
    const mime = fileObj.mimetype || 'application/octet-stream';
    return `data:${mime};base64,${fileObj.buffer.toString('base64')}`;
  }
  if (fileObj.filename) {
    return `/uploads/students/${fileObj.filename}`;
  }
  return null;
};

const formatInterestForDb = (interest) => {
  if (!interest) return JSON.stringify([]);
  if (Array.isArray(interest)) return JSON.stringify(interest);
  if (typeof interest === 'string') {
    try {
      const parsed = JSON.parse(interest);
      if (Array.isArray(parsed)) return JSON.stringify(parsed);
    } catch {
      const parts = interest
        .split(',')
        .map((i) => i.trim())
        .filter(Boolean);
      return JSON.stringify(parts);
    }
  }
  return JSON.stringify([]);
};

const formatQualificationsForDb = (qualifications) => {
  if (!qualifications) return JSON.stringify([]);
  if (Array.isArray(qualifications)) return JSON.stringify(qualifications);
  if (typeof qualifications === 'string' && qualifications.trim()) {
    try {
      const parsed = JSON.parse(qualifications);
      if (Array.isArray(parsed)) return JSON.stringify(parsed);
    } catch {
      return JSON.stringify([]);
    }
  }
  return JSON.stringify([]);
};

/**
 * Normalizes extended fields for non-BTC courses while keeping BTC payloads minimal.
 *
 * @param {object} data
 * @returns {object}
 */
const normalizeExtendedFields = (data) => {
  const isExtended = requiresExtendedDetails(data.course);
  const qualificationsJson = formatQualificationsForDb(data.qualifications);
  const howDidYouKnowCbc = String(data.how_did_you_know_cbc || '').trim() || null;

  if (!isExtended) {
    return {
      date_of_birth: null,
      age: null,
      mother_tongue: null,
      other_languages: null,
      gender: null,
      permanent_address: String(data.permanent_address || '').trim() || null,
      town: String(data.town || '').trim() || null,
      city: String(data.city || '').trim() || null,
      state: String(data.state || '').trim() || null,
      country: String(data.country || '').trim() || null,
      pin_code: String(data.pin_code || '').trim() || null,
      nationality: null,
      father_name: null,
      mother_name: null,
      marital_status: null,
      spouse_name: null,
      spouse_occupation: null,
      children_count: 0,
      occupation: null,
      qualifications: qualificationsJson,
      how_did_you_know_cbc: howDidYouKnowCbc,
    };
  }

  const dobRaw = String(data.date_of_birth || '').trim();
  const derivedAge = calculateCompletedAge(dobRaw);
  const fallbackAge =
    data.age !== undefined && data.age !== null && String(data.age).trim() !== ''
      ? Number(data.age)
      : null;

  const finalAge = derivedAge !== null ? derivedAge : fallbackAge;

  const maritalStatus = String(data.marital_status || '').trim();
  const hasSpouse = ['Married', 'Widowed'].includes(maritalStatus);

  const parsedChildren =
    data.children_count !== undefined &&
    data.children_count !== null &&
    String(data.children_count).trim() !== ''
      ? Math.max(0, Number(data.children_count) || 0)
      : 0;

  return {
    date_of_birth: dobRaw || null,
    age: Number.isFinite(finalAge) ? finalAge : null,
    mother_tongue: String(data.mother_tongue || '').trim() || null,
    other_languages: String(data.other_languages || '').trim() || null,
    gender: String(data.gender || '').trim() || null,
    permanent_address: String(data.permanent_address || '').trim() || null,
    town: String(data.town || '').trim() || null,
    city: String(data.city || '').trim() || null,
    state: String(data.state || '').trim() || null,
    country: String(data.country || '').trim() || 'India',
    pin_code: String(data.pin_code || '').trim() || null,
    nationality: String(data.nationality || '').trim() || null,
    father_name: String(data.father_name || '').trim() || null,
    mother_name: String(data.mother_name || '').trim() || null,
    marital_status: maritalStatus || null,
    spouse_name: hasSpouse ? String(data.spouse_name || '').trim() || null : null,
    spouse_occupation: hasSpouse ? String(data.spouse_occupation || '').trim() || null : null,
    children_count: parsedChildren,
    occupation: String(data.occupation || '').trim() || null,
    qualifications: qualificationsJson,
    how_did_you_know_cbc: howDidYouKnowCbc,
  };
};

/**
 * Preserves existing Office Use fields when a non-privileged caller updates a profile.
 *
 * @param {object} data
 * @param {boolean} canEditOffice
 * @param {object|null} [existingRecord=null]
 * @returns {object}
 */
const normalizeOfficeUseFields = (data, canEditOffice, existingRecord = null) => {
  if (!canEditOffice) {
    return {
      office_application_received: existingRecord?.office_application_received || null,
      office_application_fee_received: existingRecord?.office_application_fee_received || null,
      office_photograph_received: existingRecord?.office_photograph_received || null,
      office_reviewed_by: existingRecord?.office_reviewed_by || null,
      office_decision: existingRecord?.office_decision || 'Pending',
      office_decision_date: existingRecord?.office_decision_date || null,
      office_remarks: existingRecord?.office_remarks || null,
    };
  }

  const allowedDecisions = new Set(['Pending', 'Approved', 'Rejected']);
  const rawDecision = String(data.office_decision || 'Pending').trim();
  const normalizedDecision = allowedDecisions.has(rawDecision) ? rawDecision : 'Pending';
  const rawDecisionDate = String(data.office_decision_date || '').trim();

  return {
    office_application_received: String(data.office_application_received || '').trim() || null,
    office_application_fee_received:
      String(data.office_application_fee_received || '').trim() || null,
    office_photograph_received: String(data.office_photograph_received || '').trim() || null,
    office_reviewed_by: String(data.office_reviewed_by || '').trim() || null,
    office_decision: normalizedDecision,
    office_decision_date: rawDecisionDate || null,
    office_remarks: String(data.office_remarks || '').trim() || null,
  };
};

/**
 * Validates required fields for full submissions vs. partial drafts (`isDraftSave`).
 *
 * @param {object} data
 * @param {object} files
 * @param {object|null} [existingRecord=null]
 * @param {boolean} [isDraftSave=false]
 * @param {boolean} [batchIsClosed=false]
 * @returns {string|null}
 */
const validateStudentMandatoryFields = (
  data,
  files,
  existingRecord = null,
  isDraftSave = false,
  batchIsClosed = false
) => {
  const titlePrefix = String(data.title_prefix || '').trim();
  const firstName = String(data.first_name || '').trim();
  const normalizedPhone = String(data.phone || '').replace(/\D/g, '');
  const course = String(data.course ?? existingRecord?.course ?? '').trim();
  const batch = String(data.batch ?? existingRecord?.batch ?? '').trim();
  const district = String(data.district || '').trim();

  if (isDraftSave) {
    if (!firstName) return 'First Name is required to save a draft.';
    if (normalizedPhone.length < 7) {
      return 'A valid Phone Number (minimum 7 digits) is required to save a draft.';
    }
    return null;
  }

  if (!titlePrefix) return 'Title is mandatory.';
  if (!firstName) return 'First Name is mandatory.';
  if (normalizedPhone.length < 7) return 'A valid Phone Number (minimum 7 digits) is mandatory.';
  if (!course) return 'Course is mandatory.';
  if (!requiresExtendedDetails(course) && !batch) return 'Batch is mandatory.';
  if (batch && batchIsClosed && !existingRecord?.id) {
    return `${batch} is closed/blocked. Please select an open batch.`;
  }
  if (!district) return 'District is mandatory.';

  if (requiresExtendedDetails(course)) {
    const dobRaw = String(data.date_of_birth || '').trim();
    if (!dobRaw) {
      return 'Date of Birth is mandatory for D.Th, B.Th, M.Min / M.Div, and M.Th courses.';
    }
    const derivedAge = calculateCompletedAge(dobRaw);
    const ageVal = derivedAge !== null ? derivedAge : Number(data.age);
    if (!Number.isFinite(ageVal) || ageVal < 18 || ageVal > 100) {
      return 'Applicant age must be between 18 and 100 years based on Date of Birth.';
    }
    if (!String(data.mother_tongue || '').trim()) {
      return 'Mother Tongue is mandatory.';
    }
    if (!String(data.gender || '').trim()) {
      return 'Gender is mandatory.';
    }
    if (!String(data.permanent_address || '').trim()) {
      return 'Permanent Address is mandatory.';
    }
    if (!String(data.town || '').trim()) {
      return 'Town is mandatory.';
    }
    if (!String(data.city || '').trim()) {
      return 'City is mandatory.';
    }
    if (!String(data.state || '').trim()) {
      return 'State is mandatory.';
    }
    if (!String(data.country || '').trim()) {
      return 'Country is mandatory.';
    }
    if (!/^\d{5,6}$/.test(String(data.pin_code || '').trim())) {
      return 'A valid 5 or 6-digit Pin Code is mandatory.';
    }
    if (!String(data.nationality || '').trim()) {
      return 'Nationality is mandatory.';
    }
    if (!String(data.father_name || '').trim()) {
      return "Father's Name is mandatory.";
    }
    if (!String(data.mother_name || '').trim()) {
      return "Mother's Name is mandatory.";
    }
    const maritalStatus = String(data.marital_status || '').trim();
    if (!maritalStatus) {
      return 'Marital Status is mandatory.';
    }
    if (
      ['Married', 'Widowed'].includes(maritalStatus) &&
      !String(data.spouse_name || '').trim()
    ) {
      return "Spouse's Name is mandatory when Marital Status is Married or Widowed.";
    }
    if (!String(data.occupation || '').trim()) {
      return 'Your Occupation is mandatory.';
    }
  }

  const hasPhoto = Boolean(
    files.photo?.[0] || data.photo_url || data.photoUrl || existingRecord?.photo_url
  );
  if (!hasPhoto) return 'Passport Photo is mandatory.';

  const hasSupportingDoc = Boolean(
    files.aadhar_card?.[0] ||
      data.aadhar_card_url ||
      files.education_document?.[0] ||
      data.education_doc_url ||
      existingRecord?.aadhar_card_url ||
      existingRecord?.education_doc_url
  );
  if (!hasSupportingDoc) {
    return 'Supporting Document (either ID proof or Education Document) is mandatory.';
  }

  return null;
};

/**
 * Checks for an existing student matching normalized name and digits-only phone.
 *
 * @param {{ title_prefix?: string, first_name?: string, last_name?: string, phone?: string, excludeId?: number|null }} params
 * @returns {Promise<object|null>}
 */
const findExistingStudentByNameAndPhone = async ({
  title_prefix,
  first_name,
  last_name,
  phone,
  excludeId = null,
}) => {
  const fullWithTitle = [title_prefix, first_name, last_name]
    .filter(Boolean)
    .join(' ')
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase();

  const fullFirstLast = [first_name, last_name]
    .filter(Boolean)
    .join(' ')
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase();

  const normalizedPhone = String(phone || '').replace(/\D/g, '');

  if (!fullFirstLast || normalizedPhone.length < 7) {
    return null;
  }

  const params = [fullFirstLast, fullWithTitle, normalizedPhone];
  let excludeClause = '';
  if (excludeId && Number.isInteger(Number(excludeId))) {
    params.push(Number(excludeId));
    excludeClause = `AND id <> $4`;
  }

  const result = await pool.query(
    `SELECT ${STUDENT_SELECT_COLUMNS}
     FROM students
     WHERE (
       LOWER(TRIM(REGEXP_REPLACE(CONCAT_WS(' ', first_name, last_name), '\\s+', ' ', 'g'))) = $1
       OR LOWER(TRIM(REGEXP_REPLACE(CONCAT_WS(' ', title_prefix, first_name, last_name), '\\s+', ' ', 'g'))) = $2
     )
     AND REGEXP_REPLACE(COALESCE(phone, ''), '\\D', '', 'g') = $3
     ${excludeClause}
     LIMIT 1`,
    params
  );

  if (result.rows.length === 0) return null;
  const enriched = await enrichStudentsWithStatus(result.rows);
  return enriched[0];
};

/**
 * Retrieves student profiles owned by `created_by_user_id` or matching login email.
 *
 * @param {object} authorized
 * @returns {Promise<Array<object>>}
 */
const findOwnStudentRecords = async (authorized) => {
  const userId = Number(authorized.userId) || 0;
  let authEmail = String(authorized.email || '').trim().toLowerCase();

  if (userId > 0 && !authEmail) {
    const uRes = await pool.query(
      `SELECT email FROM app_users WHERE id = $1 LIMIT 1`,
      [userId]
    );
    if (uRes.rows[0]?.email) {
      authEmail = String(uRes.rows[0].email).trim().toLowerCase();
    }
  }

  if (userId <= 0 && !authEmail) {
    return [];
  }

  const result = await pool.query(
    `SELECT ${STUDENT_SELECT_COLUMNS}
     FROM students
     WHERE ($1 > 0 AND created_by_user_id = $1)
        OR ($2 <> '' AND LOWER(TRIM(COALESCE(email, ''))) = $2)
     ORDER BY id DESC`,
    [userId, authEmail]
  );

  // Backfill ownership link if matched by email on a previously unlinked record
  if (result.rows.length > 0 && userId > 0 && !result.rows[0].created_by_user_id) {
    await pool.query(
      `UPDATE students
       SET created_by_user_id = $1
       WHERE id = $2 AND created_by_user_id IS NULL`,
      [userId, result.rows[0].id]
    );
    result.rows[0].created_by_user_id = userId;
  }

  return enrichStudentsWithStatus(result.rows);
};

/**
 * Handles `/api/students` and `/api/admission-statuses` HTTP routes.
 *
 * @param {object} req
 * @param {object} res
 * @param {URL} url
 * @param {(req: object) => Promise<object>} parseBody
 * @returns {Promise<boolean>} True if the request matched and was handled.
 */
const handleStudentRoutes = async (req, res, url, parseBody) => {
  const parseStudentPayload = async () => {
    const contentType = (req.headers['content-type'] || '').toLowerCase();
    if (contentType.includes('multipart/form-data')) {
      await runMulter(req, res);
      return { data: req.body || {}, files: req.files || {} };
    }
    const jsonData = await parseBody(req);
    return { data: jsonData, files: {} };
  };

  // List active admission lifecycle statuses
  if (url.pathname === '/api/admission-statuses' && req.method === 'GET') {
    const statusRes = await pool.query(`
      SELECT
        id,
        code,
        label_en,
        label_te,
        description,
        badge_variant,
        step_order,
        can_access_portal,
        can_take_exam,
        is_read_only,
        is_terminal
      FROM public.admission_statuses
      WHERE is_active = TRUE
      ORDER BY step_order ASC, id ASC;
    `);
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(statusRes.rows));
    return true;
  }

  // Transition a student's admission lifecycle status (admin/faculty)
  if (url.pathname.match(/^\/api\/students\/\d+\/status$/) && req.method === 'PUT') {
    const authorized = authorizeRoles(req, res, 'admin', 'faculty');
    if (!authorized) return true;

    const studentId = parsePositiveStudentId(url.pathname.split('/')[3]);
    if (!studentId) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Invalid student ID' }));
      return true;
    }

    const body = await parseBody(req);
    const targetStatus = await resolveAdmissionStatusRow({
      statusId: body.admission_status_id ?? body.status_id ?? null,
      statusCode: body.status_code ?? null,
    });

    if (!targetStatus) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Invalid admission status selected.' }));
      return true;
    }

    const existingRes = await pool.query(
      `SELECT id, roll_no, course, batch, admission_status_id, is_batch_admitted, admitted_at, graduated_at, office_decision
       FROM students
       WHERE id = $1
       LIMIT 1`,
      [studentId]
    );
    const existing = existingRes.rows[0];
    if (!existing) {
      res.writeHead(404, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Student not found.' }));
      return true;
    }

    const remarks = String(body.remarks ?? body.status_remarks ?? '').trim();
    const changedBy = String(
      body.changed_by || authorized.full_name || authorized.email || authorized.role || 'Admin'
    ).trim();

    const shouldBeBatchAdmitted = ADMITTED_LIFECYCLE_CODES.has(targetStatus.code);
    const shouldSetAdmittedAt = shouldBeBatchAdmitted && !existing.admitted_at;
    const shouldSetGraduatedAt = targetStatus.code === 'PASSED_OUT' && !existing.graduated_at;

    let syncedOfficeDecision = existing.office_decision || 'Pending';
    if (shouldBeBatchAdmitted) {
      syncedOfficeDecision = 'Approved';
    } else if (targetStatus.code === 'ON_HOLD') {
      syncedOfficeDecision = 'Rejected';
    } else if (['PENDING_ADMISSION', 'DOCS_REQUIRED', 'DRAFT'].includes(targetStatus.code)) {
      syncedOfficeDecision = 'Pending';
    }

    const client = await pool.connect();
    let updatedRes;
    try {
      await client.query('BEGIN');
      updatedRes = await executeWithRollNoRetry(async () => {
        let assignedRollNo = existing.roll_no;
        if (shouldBeBatchAdmitted && (!assignedRollNo || !String(assignedRollNo).trim())) {
          assignedRollNo = await generateNextRollNo(
            client,
            existing.course,
            existing.batch || '',
            new Date(),
            studentId
          );
        }

        return client.query(
          `UPDATE students
           SET admission_status_id = $1,
               status_remarks = $2,
               roll_no = COALESCE(NULLIF(TRIM($3), ''), roll_no),
               is_batch_admitted = $4::boolean,
               office_decision = $5,
               admitted_at = CASE WHEN $6::boolean THEN CURRENT_TIMESTAMP ELSE admitted_at END,
               graduated_at = CASE WHEN $7::boolean THEN CURRENT_TIMESTAMP ELSE graduated_at END
           WHERE id = $8
           RETURNING ${STUDENT_SELECT_COLUMNS};`,
          [
            targetStatus.id,
            remarks,
            assignedRollNo || '',
            shouldBeBatchAdmitted,
            syncedOfficeDecision,
            shouldSetAdmittedAt,
            shouldSetGraduatedAt,
            studentId,
          ]
        );
      });

      if (Number(existing.admission_status_id) !== Number(targetStatus.id) || remarks) {
        await appendStatusHistorySafely(client, {
          studentId,
          fromStatusId: existing.admission_status_id,
          toStatusId: targetStatus.id,
          changedBy,
          remarks,
        });
      }
      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK').catch(() => {});
      throw err;
    } finally {
      client.release();
    }

    const enriched = await enrichStudentsWithStatus(updatedRes.rows);
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(
      JSON.stringify({
        success: true,
        student: enriched[0],
        status: targetStatus,
      })
    );
    return true;
  }

  // Fetch student profile(s) belonging to the authenticated caller
  if (url.pathname === '/api/students/me' && req.method === 'GET') {
    const authorized = authorizeRoles(req, res, 'admin', 'moderator', 'faculty', 'student', 'anonymous');
    if (!authorized) return true;

    const rows = await findOwnStudentRecords(authorized);

    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(
      JSON.stringify({
        student: rows[0] || null,
        students: rows,
      })
    );
    return true;
  }

  // Update "FOR OFFICE USE ONLY" review fields (admin only)
  if (url.pathname.match(/^\/api\/students\/\d+\/office-use$/) && req.method === 'PUT') {
    const authorized = authorizeRoles(req, res, 'admin');
    if (!authorized) return true;

    const studentId = parsePositiveStudentId(url.pathname.split('/')[3]);
    if (!studentId) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Invalid student ID' }));
      return true;
    }

    const body = await parseBody(req);
    const officeFields = normalizeOfficeUseFields(body, true);

    const existingRes = await pool.query(
      'SELECT id, roll_no, course, batch, admission_status_id, is_batch_admitted, admitted_at FROM students WHERE id = $1 LIMIT 1',
      [studentId]
    );
    if (existingRes.rows.length === 0) {
      res.writeHead(404, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Student not found' }));
      return true;
    }

    const existingStu = existingRes.rows[0];
    let nextStatusRow = await resolveAdmissionStatusRow({
      statusId: body.admission_status_id ?? null,
      statusCode: body.status_code ?? null,
    });

    if (!nextStatusRow) {
      if (officeFields.office_decision === 'Approved') {
        const targetCode = requiresExtendedDetails(existingStu.course)
          ? 'ADMITTED_FEE_PENDING'
          : 'ACTIVE_ENROLLED';
        nextStatusRow = await resolveAdmissionStatusRow({ statusCode: targetCode });
      } else if (officeFields.office_decision === 'Rejected') {
        nextStatusRow = await resolveAdmissionStatusRow({ statusCode: 'ON_HOLD' });
      }
    }

    const shouldBeAdmitted =
      officeFields.office_decision === 'Approved' ||
      Boolean(nextStatusRow && ADMITTED_LIFECYCLE_CODES.has(nextStatusRow.code));

    const client = await pool.connect();
    let result;
    try {
      await client.query('BEGIN');
      result = await executeWithRollNoRetry(async () => {
        let assignedRollNo = existingStu.roll_no;
        if (shouldBeAdmitted && (!assignedRollNo || !String(assignedRollNo).trim())) {
          assignedRollNo = await generateNextRollNo(
            client,
            existingStu.course,
            existingStu.batch || '',
            new Date(),
            studentId
          );
        }

        return client.query(
          `UPDATE students
           SET office_application_received = $1,
               office_application_fee_received = $2,
               office_photograph_received = $3,
               office_reviewed_by = $4,
               office_decision = $5,
               office_decision_date = $6,
               office_remarks = $7,
               admission_status_id = COALESCE($8, admission_status_id),
               status_remarks = COALESCE(NULLIF($9, ''), status_remarks),
               roll_no = COALESCE(NULLIF(TRIM($10), ''), roll_no),
               is_batch_admitted = $11::boolean,
               admitted_at = CASE WHEN $11::boolean AND admitted_at IS NULL THEN CURRENT_TIMESTAMP ELSE admitted_at END
           WHERE id = $12
           RETURNING ${STUDENT_SELECT_COLUMNS}`,
          [
            officeFields.office_application_received,
            officeFields.office_application_fee_received,
            officeFields.office_photograph_received,
            officeFields.office_reviewed_by,
            officeFields.office_decision,
            officeFields.office_decision_date,
            officeFields.office_remarks,
            nextStatusRow ? nextStatusRow.id : null,
            officeFields.office_remarks || '',
            assignedRollNo || '',
            shouldBeAdmitted,
            studentId,
          ]
        );
      });

      if (
        nextStatusRow &&
        Number(existingStu.admission_status_id) !== Number(nextStatusRow.id)
      ) {
        await appendStatusHistorySafely(client, {
          studentId,
          fromStatusId: existingStu.admission_status_id,
          toStatusId: nextStatusRow.id,
          changedBy: officeFields.office_reviewed_by || authorized.email || 'Admin',
          remarks: officeFields.office_remarks || '',
        });
      }
      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK').catch(() => {});
      throw err;
    } finally {
      client.release();
    }

    const enriched = await enrichStudentsWithStatus(result.rows);
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ success: true, student: enriched[0] }));
    return true;
  }

  // Admit, update batch/course, or reject a student application (admin only)
  if (url.pathname.match(/^\/api\/students\/\d+\/admit$/) && req.method === 'PUT') {
    const authorized = authorizeRoles(req, res, 'admin');
    if (!authorized) return true;

    const studentId = parsePositiveStudentId(url.pathname.split('/')[3]);
    if (!studentId) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Invalid student ID' }));
      return true;
    }

    const body = await parseBody(req);
    const {
      batch,
      course,
      admit = true,
      office_decision,
      office_reviewed_by,
      admission_status_code,
    } = body;

    const isRejected =
      admit === false ||
      String(office_decision || '').trim().toLowerCase() === 'rejected' ||
      String(admission_status_code || '').trim().toUpperCase() === 'ON_HOLD';
    const shouldAdmit = !isRejected && Boolean(admit);

    const currentRes = await pool.query(
      `SELECT id, roll_no, course, batch, admission_status_id, office_reviewed_by
       FROM students
       WHERE id = $1
       LIMIT 1`,
      [studentId]
    );
    if (currentRes.rows.length === 0) {
      res.writeHead(404, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Student not found' }));
      return true;
    }

    const currentStu = currentRes.rows[0];
    const effectiveCourse = String(course || '').trim() || currentStu.course;
    const isNonBtcCourse = requiresExtendedDetails(effectiveCourse);
    const rawBatch =
      batch === null
        ? ''
        : String(batch !== undefined ? batch : currentStu.batch || '').trim();
    const effectiveBatch = isNonBtcCourse ? '' : rawBatch;

    if (shouldAdmit && !isNonBtcCourse && (await isBatchClosedInDb(effectiveBatch))) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          error: `${effectiveBatch} is closed/blocked. Please select an open batch.`,
        })
      );
      return true;
    }

    const targetStatusCode = isRejected
      ? 'ON_HOLD'
      : shouldAdmit
        ? isNonBtcCourse
          ? 'ADMITTED_FEE_PENDING'
          : 'ACTIVE_ENROLLED'
        : 'PENDING_ADMISSION';
    const targetStatusRow = await resolveAdmissionStatusRow({
      statusCode: targetStatusCode,
    });

    const nextOfficeDecision = isRejected
      ? 'Rejected'
      : shouldAdmit
        ? 'Approved'
        : 'Pending';
    const reviewerName =
      String(office_reviewed_by || '').trim() ||
      currentStu.office_reviewed_by ||
      authorized.email ||
      'Admin';

    const batchChanged =
      String(currentStu.batch || '').trim().toUpperCase() !==
      String(effectiveBatch || '').trim().toUpperCase();

    const client = await pool.connect();
    let result;
    try {
      await client.query('BEGIN');
      result = await executeWithRollNoRetry(async () => {
        let assignedRollNo = currentStu.roll_no;

        const hasCollisionInTargetBatch = assignedRollNo
          ? (
              await client.query(
                `SELECT 1
                 FROM students
                 WHERE UPPER(TRIM(COALESCE(batch, ''))) = UPPER(TRIM($1))
                   AND UPPER(TRIM(roll_no)) = UPPER(TRIM($2))
                   AND id <> $3
                 LIMIT 1`,
                [effectiveBatch, assignedRollNo, studentId]
              )
            ).rows.length > 0
          : false;

        if (
          shouldAdmit &&
          (!assignedRollNo ||
            !String(assignedRollNo).trim() ||
            batchChanged ||
            hasCollisionInTargetBatch)
        ) {
          assignedRollNo = await generateNextRollNo(
            client,
            effectiveCourse,
            effectiveBatch,
            new Date(),
            studentId
          );
        }

        return client.query(
          `UPDATE students
           SET batch = $1,
               course = $2,
               roll_no = COALESCE(NULLIF(TRIM($3), ''), roll_no),
               is_batch_admitted = $4::boolean,
               office_decision = $5,
               office_reviewed_by = $6,
               office_decision_date = CURRENT_DATE,
               admission_status_id = COALESCE($7, admission_status_id),
               admitted_at = CASE WHEN $4::boolean THEN COALESCE(admitted_at, CURRENT_TIMESTAMP) ELSE NULL END
           WHERE id = $8
           RETURNING ${STUDENT_SELECT_COLUMNS}`,
          [
            effectiveBatch,
            effectiveCourse,
            assignedRollNo || '',
            shouldAdmit,
            nextOfficeDecision,
            reviewerName,
            targetStatusRow ? targetStatusRow.id : null,
            studentId,
          ]
        );
      });

      if (
        targetStatusRow &&
        Number(currentStu.admission_status_id) !== Number(targetStatusRow.id)
      ) {
        await appendStatusHistorySafely(client, {
          studentId,
          fromStatusId: currentStu.admission_status_id,
          toStatusId: targetStatusRow.id,
          changedBy: reviewerName,
          remarks: isRejected
            ? 'Application rejected (On Hold)'
            : shouldAdmit
              ? effectiveBatch
                ? `Admitted to ${effectiveBatch}`
                : `Admitted to ${effectiveCourse}`
              : 'Admission status set to Pending',
        });
      }
      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK').catch(() => {});
      throw err;
    } finally {
      client.release();
    }

    const enriched = await enrichStudentsWithStatus(result.rows);
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ success: true, student: enriched[0] }));
    return true;
  }

  // Duplicate check by full name + phone number
  if (url.pathname === '/api/students/check-exists' && req.method === 'GET') {
    const authorized = authorizeRoles(req, res, 'admin', 'moderator', 'faculty', 'student', 'anonymous');
    if (!authorized) return true;

    const title_prefix = url.searchParams.get('title_prefix') || '';
    const first_name = url.searchParams.get('first_name') || '';
    const last_name = url.searchParams.get('last_name') || '';
    const phone = url.searchParams.get('phone') || '';
    const normalizedPhone = String(phone).replace(/\D/g, '');
    const canBrowseAll = hasBrowseAllAccess(authorized);

    if (normalizedPhone.length < 7) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Valid phone number (minimum 7 digits) is required' }));
      return true;
    }

    let existing = null;
    if (first_name.trim()) {
      existing = await findExistingStudentByNameAndPhone({
        title_prefix,
        first_name,
        last_name,
        phone,
      });
    } else if (canBrowseAll) {
      const phoneRes = await pool.query(
        `SELECT ${STUDENT_SELECT_COLUMNS}
         FROM students
         WHERE REGEXP_REPLACE(COALESCE(phone, ''), '\\D', '', 'g') = $1
         ORDER BY id DESC
         LIMIT 1`,
        [normalizedPhone]
      );
      const enrichedPhoneRows = await enrichStudentsWithStatus(phoneRes.rows);
      existing = enrichedPhoneRows[0] || null;
    }

    const isOwnRecord =
      existing &&
      ((authorized.userId && Number(existing.created_by_user_id) === Number(authorized.userId)) ||
        (authorized.email &&
          String(existing.email || '').trim().toLowerCase() ===
            String(authorized.email).trim().toLowerCase()));

    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(
      JSON.stringify({
        exists: Boolean(existing),
        student: canBrowseAll || isOwnRecord ? existing : null,
      })
    );
    return true;
  }

  // Lookup student profile by email (with user fallback for exam portal)
  if (url.pathname === '/api/students/by-email' && req.method === 'GET') {
    const authorized = authorizeRoles(req, res, 'admin', 'moderator', 'faculty', 'student', 'anonymous');
    if (!authorized) return true;

    const email = url.searchParams.get('email');
    if (!email || email.trim() === '') {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Email query parameter is required' }));
      return true;
    }

    const canBrowseAll = hasBrowseAllAccess(authorized);
    const callerEmail = String(authorized.email || '').trim().toLowerCase();
    if (!canBrowseAll && callerEmail !== email.trim().toLowerCase()) {
      res.writeHead(403, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'You can only view your own student profile.' }));
      return true;
    }

    const result = await pool.query(
      `SELECT ${STUDENT_SELECT_COLUMNS}
       FROM students
       WHERE LOWER(TRIM(email)) = LOWER(TRIM($1))
       ORDER BY id DESC
       LIMIT 1`,
      [email]
    );

    if (result.rows.length > 0) {
      const enriched = await enrichStudentsWithStatus(result.rows);
      const s = enriched[0];
      const fullName = [s.title_prefix, s.first_name, s.last_name]
        .filter(Boolean)
        .join(' ')
        .trim();

      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          ...s,
          id: String(s.id),
          full_name: fullName,
          batch: s.batch || 'ALL',
          is_batch_admitted: Boolean(s.is_batch_admitted),
        })
      );
      return true;
    }

    const userRes = await pool.query(
      `SELECT id, email FROM app_users WHERE LOWER(TRIM(email)) = LOWER(TRIM($1)) LIMIT 1`,
      [email]
    );

    if (userRes.rows.length > 0) {
      const u = userRes.rows[0];
      const fallbackName = u.email.split('@')[0].toUpperCase();
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          id: `USR-${u.id}`,
          full_name: fallbackName,
          email: u.email,
          batch: 'ALL',
          is_batch_admitted: false,
          admission_status_code: 'PENDING_ADMISSION',
          admission_status_en: 'Pending Admission',
          admission_status_te: 'అడ్మిషన్ పెండింగ్',
          can_take_exam: false,
          is_read_only: false,
        })
      );
      return true;
    }

    res.writeHead(404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'No student profile found for this login email' }));
    return true;
  }

  // List all students (staff) or own student profiles (student/anonymous)
  if (url.pathname === '/api/students' && req.method === 'GET') {
    const authorized = authorizeRoles(req, res, 'admin', 'moderator', 'faculty', 'student', 'anonymous');
    if (!authorized) return true;

    if (!hasBrowseAllAccess(authorized)) {
      const ownRows = await findOwnStudentRecords(authorized);
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(ownRows));
      return true;
    }

    const result = await pool.query(`
      SELECT ${STUDENT_SELECT_COLUMNS}
      FROM students ORDER BY id ASC;
    `);
    const enriched = await enrichStudentsWithStatus(result.rows);
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(enriched));
    return true;
  }

  // Create a new student profile or partial draft
  if (url.pathname === '/api/students' && req.method === 'POST') {
    const authorized = authorizeRoles(req, res, 'admin', 'moderator', 'faculty', 'student', 'anonymous');
    if (!authorized) return true;

    const { data, files } = await parseStudentPayload();
    const canBrowseAll = hasBrowseAllAccess(authorized);
    const canEditOffice = canManageOfficeUse(authorized);
    const isDraftSave =
      Boolean(data.save_as_draft) ||
      String(data.status_code || '').trim().toUpperCase() === 'DRAFT';

    const batchIsClosed = await isBatchClosedInDb(data.batch);
    const validationError = validateStudentMandatoryFields(
      data,
      files,
      null,
      isDraftSave,
      batchIsClosed
    );
    if (validationError) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: validationError }));
      return true;
    }

    const existingByNameAndPhone = await findExistingStudentByNameAndPhone({
      title_prefix: data.title_prefix,
      first_name: data.first_name,
      last_name: data.last_name,
      phone: data.phone,
    });

    if (existingByNameAndPhone) {
      const existingName = [
        existingByNameAndPhone.title_prefix,
        existingByNameAndPhone.first_name,
        existingByNameAndPhone.last_name,
      ]
        .filter(Boolean)
        .join(' ')
        .trim();

      const isOwnRecord =
        (authorized.userId &&
          Number(existingByNameAndPhone.created_by_user_id) === Number(authorized.userId)) ||
        (authorized.email &&
          String(existingByNameAndPhone.email || '').trim().toLowerCase() ===
            String(authorized.email).trim().toLowerCase());

      res.writeHead(409, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          error:
            canBrowseAll || isOwnRecord
              ? `Student profile already exists for "${existingName}" with phone "${existingByNameAndPhone.phone}" (ID: ${existingByNameAndPhone.id}, Batch: ${existingByNameAndPhone.batch || 'N/A'}).`
              : 'A student profile with this Full Name and Phone Number already exists. Please contact the CBC office if you need assistance.',
          alreadyExists: true,
          existingStudent: canBrowseAll || isOwnRecord ? existingByNameAndPhone : null,
        })
      );
      return true;
    }

    // Enforce one profile per guest session and assign a synthetic identifier if email is blank
    if (authorized.role === 'anonymous') {
      const existingGuestProfile = await pool.query(
        `SELECT ${STUDENT_SELECT_COLUMNS}
         FROM students
         WHERE created_by_user_id = $1
         LIMIT 1`,
        [authorized.userId]
      );
      if (existingGuestProfile.rows.length > 0) {
        const enrichedGuest = await enrichStudentsWithStatus(existingGuestProfile.rows);
        res.writeHead(409, { 'Content-Type': 'application/json' });
        res.end(
          JSON.stringify({
            error: 'You have already created a student profile in this guest session.',
            alreadyExists: true,
            existingStudent: enrichedGuest[0],
          })
        );
        return true;
      }
      if (!data.email || String(data.email).trim() === '') {
        data.email = authorized.anonymous_id || `anon_${authorized.userId}`;
      }
    } else if (authorized.role === 'student') {
      const accountEmail = String(authorized.email || '').trim().toLowerCase();
      const formEmail = String(data.email || '').trim().toLowerCase();
      const targetEmail = accountEmail || formEmail;
      data.email = targetEmail;

      if (targetEmail) {
        const existingStudentByEmail = await pool.query(
          `SELECT ${STUDENT_SELECT_COLUMNS}
           FROM students
           WHERE LOWER(TRIM(email)) = $1
           LIMIT 1`,
          [targetEmail]
        );

        if (existingStudentByEmail.rows.length > 0) {
          const enrichedEmailRows = await enrichStudentsWithStatus(existingStudentByEmail.rows);
          const existing = enrichedEmailRows[0];
          const existingName = [existing.title_prefix, existing.first_name, existing.last_name]
            .filter(Boolean)
            .join(' ')
            .trim();

          res.writeHead(409, { 'Content-Type': 'application/json' });
          res.end(
            JSON.stringify({
              error: `A student profile already exists under ${targetEmail} (${existingName}, Phone: ${existing.phone || 'N/A'}).`,
              alreadyExists: true,
              existingStudent: existing,
            })
          );
          return true;
        }
      }
    }

    const {
      title_prefix,
      first_name,
      last_name,
      district,
      phone,
      email,
      course,
      batch,
      interest,
      photo_url,
      photoUrl,
      aadhar_card_url,
      education_doc_url,
    } = data;

    const extFields = normalizeExtendedFields(data);
    const officeFields = normalizeOfficeUseFields(data, canEditOffice);
    const normalizedBatch = requiresExtendedDetails(course) ? '' : String(batch || '').trim();

    let initialStatusRow = null;
    if (isDraftSave) {
      initialStatusRow = await resolveAdmissionStatusRow({ statusCode: 'DRAFT' });
    } else if (canEditOffice && data.admission_status_id) {
      initialStatusRow = await resolveAdmissionStatusRow({ statusId: data.admission_status_id });
    }
    if (!initialStatusRow) {
      let defaultCode = 'PENDING_ADMISSION';
      if (canEditOffice && officeFields.office_decision === 'Approved') {
        defaultCode = requiresExtendedDetails(course) ? 'ADMITTED_FEE_PENDING' : 'ACTIVE_ENROLLED';
      } else if (canEditOffice && officeFields.office_decision === 'Rejected') {
        defaultCode = 'ON_HOLD';
      }
      initialStatusRow = await resolveAdmissionStatusRow({ statusCode: defaultCode });
    }

    const initialBatchAdmitted = Boolean(
      initialStatusRow && ADMITTED_LIFECYCLE_CODES.has(initialStatusRow.code)
    );

    const finalPhoto =
      resolveUploadedFileUrl(files.photo?.[0]) || photo_url || photoUrl || null;
    const finalAadharUrl =
      resolveUploadedFileUrl(files.aadhar_card?.[0]) || aadhar_card_url || null;
    const finalEducationDocUrl =
      resolveUploadedFileUrl(files.education_document?.[0]) || education_doc_url || null;

    const interestJson = formatInterestForDb(interest);

    const result = await executeWithRollNoRetry(async () => {
      const generatedRollNo =
        !isDraftSave && String(course || '').trim()
          ? await generateNextRollNo(pool, String(course).trim(), normalizedBatch)
          : '';

      return pool.query(
        `INSERT INTO students (
           roll_no, title_prefix, first_name, last_name, district, phone, email, course, batch,
           date_of_birth, age, mother_tongue, other_languages, gender,
           permanent_address, town, city, state, country, pin_code, nationality,
           father_name, mother_name, marital_status, spouse_name, spouse_occupation,
           children_count, occupation, qualifications, how_did_you_know_cbc,
           office_application_received, office_application_fee_received, office_photograph_received,
           office_reviewed_by, office_decision, office_decision_date, office_remarks,
           admission_status_id, status_remarks,
           interest, photo_url, aadhar_card_url, education_doc_url, is_batch_admitted, admitted_at, created_by_user_id
         )
         VALUES (
           $1, $2, $3, $4, $5, $6, $7, $8, $9,
           $10, $11, $12, $13, $14,
           $15, $16, $17, $18, $19, $20, $21,
           $22, $23, $24, $25, $26,
           $27, $28, $29::jsonb, $30,
           $31, $32, $33,
           $34, $35, $36, $37,
           $38, $39,
           $40::jsonb, $41, $42, $43, $44::boolean,
           CASE WHEN $44::boolean THEN CURRENT_TIMESTAMP ELSE NULL END,
           $45
         )
         RETURNING ${STUDENT_SELECT_COLUMNS};`,
        [
          generatedRollNo || null,
          String(title_prefix || '').trim() || null,
          String(first_name).trim(),
          String(last_name || '').trim(),
          String(district || '').trim() || null,
          String(phone).trim(),
          String(email || '').trim(),
          String(course || '').trim() || null,
          normalizedBatch,
          extFields.date_of_birth,
          extFields.age,
          extFields.mother_tongue,
          extFields.other_languages,
          extFields.gender,
          extFields.permanent_address,
          extFields.town,
          extFields.city,
          extFields.state,
          extFields.country,
          extFields.pin_code,
          extFields.nationality,
          extFields.father_name,
          extFields.mother_name,
          extFields.marital_status,
          extFields.spouse_name,
          extFields.spouse_occupation,
          extFields.children_count,
          extFields.occupation,
          extFields.qualifications,
          extFields.how_did_you_know_cbc,
          officeFields.office_application_received,
          officeFields.office_application_fee_received,
          officeFields.office_photograph_received,
          officeFields.office_reviewed_by,
          officeFields.office_decision,
          officeFields.office_decision_date,
          officeFields.office_remarks,
          initialStatusRow ? initialStatusRow.id : null,
          String(data.status_remarks || officeFields.office_remarks || '').trim(),
          interestJson,
          finalPhoto,
          finalAadharUrl,
          finalEducationDocUrl,
          initialBatchAdmitted,
          authorized.userId || null,
        ]
      );
    });

    const createdStudent = result.rows[0];
    if (createdStudent?.id && initialStatusRow?.id) {
      try {
        await pool.query(
          `INSERT INTO public.student_status_history (
             student_id, from_status_id, to_status_id, changed_by, remarks
           )
           VALUES ($1, NULL, $2, $3, $4);`,
          [
            createdStudent.id,
            initialStatusRow.id,
            authorized.email || authorized.role || 'Applicant',
            isDraftSave ? 'Saved partial draft' : 'Initial registration submitted',
          ]
        );
      } catch (histErr) {
        console.warn('Non-blocking initial history insert warning:', histErr.message);
      }
    }

    const enriched = await enrichStudentsWithStatus(result.rows);
    res.writeHead(201, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(enriched[0]));
    return true;
  }

  // Update an existing student profile while enforcing read-only locks & ownership
  if (url.pathname.startsWith('/api/students/') && req.method === 'PUT') {
    const authorized = authorizeRoles(req, res, 'admin', 'moderator', 'faculty', 'student', 'anonymous');
    if (!authorized) return true;

    const studentId = parsePositiveStudentId(url.pathname.split('/')[3]);
    if (!studentId) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Invalid student ID' }));
      return true;
    }

    const existingRes = await pool.query(
      `SELECT id, roll_no, title_prefix, first_name, last_name, phone, email, course, batch,
              office_application_received, office_application_fee_received, office_photograph_received,
              office_reviewed_by, office_decision,
              TO_CHAR(office_decision_date, 'YYYY-MM-DD') AS office_decision_date,
              office_remarks, admission_status_id, status_remarks,
              photo_url, aadhar_card_url, education_doc_url, is_batch_admitted, admitted_at, graduated_at,
              created_by_user_id
       FROM students
       WHERE id = $1`,
      [studentId]
    );
    if (existingRes.rows.length === 0) {
      res.writeHead(404, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Student not found' }));
      return true;
    }
    const existing = existingRes.rows[0];

    const currentStatusInfo = await checkStudentLifecycleStatus(studentId);
    if (!hasBrowseAllAccess(authorized) && currentStatusInfo?.is_read_only) {
      res.writeHead(403, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          error: `Your student profile is locked in read-only mode (${currentStatusInfo.label_en} / ${currentStatusInfo.label_te}). Contact CBC administration for assistance.`,
        })
      );
      return true;
    }

    const { data, files } = await parseStudentPayload();
    const canEditOffice = canManageOfficeUse(authorized);
    const isDraftSave =
      Boolean(data.save_as_draft) ||
      String(data.status_code || '').trim().toUpperCase() === 'DRAFT';

    // Preserve existing course/batch when omitted in partial updates
    const effectiveCourseForValidation = String(
      data.course !== undefined ? data.course : existing.course || ''
    ).trim();
    const effectiveBatchForValidation = String(
      data.batch !== undefined ? data.batch : existing.batch || ''
    ).trim();

    const batchIsClosed = await isBatchClosedInDb(effectiveBatchForValidation);
    const validationError = validateStudentMandatoryFields(
      { ...data, course: effectiveCourseForValidation, batch: effectiveBatchForValidation },
      files,
      existing,
      isDraftSave,
      batchIsClosed
    );
    if (validationError) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: validationError }));
      return true;
    }

    const isSessionOwner =
      existing.created_by_user_id &&
      Number(existing.created_by_user_id) === Number(authorized.userId);

    if (authorized.role === 'anonymous') {
      if (!isSessionOwner) {
        res.writeHead(403, { 'Content-Type': 'application/json' });
        res.end(
          JSON.stringify({
            error: 'Anonymous users can only edit their own student profile.',
          })
        );
        return true;
      }
    } else if (authorized.role === 'student') {
      const isEmailOwner =
        authorized.email &&
        String(existing.email || '').trim().toLowerCase() ===
          String(authorized.email).trim().toLowerCase();

      if (!isSessionOwner && !isEmailOwner) {
        res.writeHead(403, { 'Content-Type': 'application/json' });
        res.end(
          JSON.stringify({
            error: 'Students can only edit their own student profile.',
          })
        );
        return true;
      }
    }

    const conflictOtherStudent = await findExistingStudentByNameAndPhone({
      title_prefix: data.title_prefix,
      first_name: data.first_name,
      last_name: data.last_name,
      phone: data.phone,
      excludeId: studentId,
    });
    if (conflictOtherStudent) {
      res.writeHead(409, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          error: 'Another student profile already uses this Full Name and Phone Number.',
        })
      );
      return true;
    }

    const {
      title_prefix,
      first_name,
      last_name,
      district,
      phone,
      email,
      course,
      batch,
      interest,
      photo_url,
      photoUrl,
      aadhar_card_url,
      education_doc_url,
    } = data;

    const finalCourse =
      course !== undefined ? String(course || '').trim() || null : existing.course || null;
    const extFields = normalizeExtendedFields({ ...data, course: finalCourse });
    const officeFields = normalizeOfficeUseFields(data, canEditOffice, existing);
    const normalizedBatch = requiresExtendedDetails(finalCourse)
      ? ''
      : batch !== undefined
        ? String(batch || '').trim()
        : String(existing.batch || '').trim();

    let nextStatusRow = null;
    if (canEditOffice && data.admission_status_id) {
      nextStatusRow = await resolveAdmissionStatusRow({ statusId: data.admission_status_id });
    } else if (canEditOffice && data.office_decision !== existing.office_decision) {
      if (officeFields.office_decision === 'Approved') {
        const targetCode = requiresExtendedDetails(finalCourse)
          ? 'ADMITTED_FEE_PENDING'
          : 'ACTIVE_ENROLLED';
        nextStatusRow = await resolveAdmissionStatusRow({ statusCode: targetCode });
      } else if (officeFields.office_decision === 'Rejected') {
        nextStatusRow = await resolveAdmissionStatusRow({ statusCode: 'ON_HOLD' });
      }
    } else if (
      !hasBrowseAllAccess(authorized) &&
      !isDraftSave &&
      ['DRAFT', 'DOCS_REQUIRED'].includes(String(currentStatusInfo?.code || '').toUpperCase())
    ) {
      nextStatusRow = await resolveAdmissionStatusRow({ statusCode: 'PENDING_ADMISSION' });
    }

    const effectiveStatusId = nextStatusRow ? nextStatusRow.id : existing.admission_status_id;
    const effectiveStatusRemarks = canEditOffice
      ? String(data.status_remarks ?? officeFields.office_remarks ?? existing.status_remarks ?? '').trim()
      : existing.status_remarks || '';

    const nextBatchAdmitted = nextStatusRow
      ? ADMITTED_LIFECYCLE_CODES.has(nextStatusRow.code)
      : Boolean(existing.is_batch_admitted);
    const shouldSetGraduated = Boolean(nextStatusRow?.code === 'PASSED_OUT' && !existing.graduated_at);

    const courseOrBatchChanged =
      String(existing.course || '').trim().toUpperCase() !== String(finalCourse || '').trim().toUpperCase() ||
      String(existing.batch || '').trim().toUpperCase() !== normalizedBatch.toUpperCase();

    const uploadedPhoto = resolveUploadedFileUrl(files.photo?.[0]);
    const finalPhoto = uploadedPhoto
      ? uploadedPhoto
      : photo_url !== undefined
        ? photo_url
        : photoUrl !== undefined
          ? photoUrl
          : existing.photo_url;

    const uploadedAadhar = resolveUploadedFileUrl(files.aadhar_card?.[0]);
    const finalAadharUrl = uploadedAadhar
      ? uploadedAadhar
      : aadhar_card_url !== undefined
        ? aadhar_card_url
        : existing.aadhar_card_url;

    const uploadedEdu = resolveUploadedFileUrl(files.education_document?.[0]);
    const finalEducationDocUrl = uploadedEdu
      ? uploadedEdu
      : education_doc_url !== undefined
        ? education_doc_url
        : existing.education_doc_url;

    const interestJson = formatInterestForDb(interest);

    const effectiveEmail =
      String(email || '').trim() ||
      (authorized.role === 'student' && authorized.email ? authorized.email : existing.email || '');
    const effectiveCreatedBy =
      existing.created_by_user_id ||
      (['student', 'anonymous'].includes(authorized.role) ? authorized.userId : null);

    const client = await pool.connect();
    let result;
    try {
      await client.query('BEGIN');
      result = await executeWithRollNoRetry(async () => {
        const resolvedRollNo =
          !isDraftSave && String(finalCourse || '').trim() && (!existing.roll_no || courseOrBatchChanged)
            ? await generateNextRollNo(
                client,
                String(finalCourse).trim(),
                normalizedBatch,
                new Date(),
                studentId
              )
            : existing.roll_no;

        // Keep $42 = interestJson and $43 = finalPhoto aligned with column positions
        return client.query(
          `UPDATE students
           SET roll_no = $1, title_prefix = $2, first_name = $3, last_name = $4, district = $5, phone = $6,
               email = $7, course = $8, batch = $9,
               date_of_birth = $10, age = $11, mother_tongue = $12, other_languages = $13, gender = $14,
               permanent_address = $15, town = $16, city = $17, state = $18, country = $19, pin_code = $20, nationality = $21,
               father_name = $22, mother_name = $23, marital_status = $24, spouse_name = $25, spouse_occupation = $26,
               children_count = $27, occupation = $28, qualifications = $29::jsonb, how_did_you_know_cbc = $30,
               office_application_received = $31, office_application_fee_received = $32, office_photograph_received = $33,
               office_reviewed_by = $34, office_decision = $35, office_decision_date = $36, office_remarks = $37,
               admission_status_id = $38, status_remarks = $39,
               is_batch_admitted = $40::boolean,
               admitted_at = CASE WHEN $40::boolean AND admitted_at IS NULL THEN CURRENT_TIMESTAMP ELSE admitted_at END,
               graduated_at = CASE WHEN $41::boolean THEN CURRENT_TIMESTAMP ELSE graduated_at END,
               interest = $42::jsonb, photo_url = $43,
               aadhar_card_url = $44, education_doc_url = $45,
               created_by_user_id = COALESCE($46, created_by_user_id)
           WHERE id = $47
           RETURNING ${STUDENT_SELECT_COLUMNS};`,
          [
            resolvedRollNo,
            String(title_prefix || '').trim() || null,
            String(first_name).trim(),
            String(last_name || '').trim(),
            String(district || '').trim() || null,
            String(phone).trim(),
            effectiveEmail,
            finalCourse,
            normalizedBatch,
            extFields.date_of_birth,
            extFields.age,
            extFields.mother_tongue,
            extFields.other_languages,
            extFields.gender,
            extFields.permanent_address,
            extFields.town,
            extFields.city,
            extFields.state,
            extFields.country,
            extFields.pin_code,
            extFields.nationality,
            extFields.father_name,
            extFields.mother_name,
            extFields.marital_status,
            extFields.spouse_name,
            extFields.spouse_occupation,
            extFields.children_count,
            extFields.occupation,
            extFields.qualifications,
            extFields.how_did_you_know_cbc,
            officeFields.office_application_received,
            officeFields.office_application_fee_received,
            officeFields.office_photograph_received,
            officeFields.office_reviewed_by,
            officeFields.office_decision,
            officeFields.office_decision_date,
            officeFields.office_remarks,
            effectiveStatusId,
            effectiveStatusRemarks,
            nextBatchAdmitted,
            shouldSetGraduated,
            interestJson,
            finalPhoto,
            finalAadharUrl,
            finalEducationDocUrl,
            effectiveCreatedBy,
            studentId,
          ]
        );
      });

      if (
        nextStatusRow &&
        Number(existing.admission_status_id) !== Number(nextStatusRow.id)
      ) {
        await appendStatusHistorySafely(client, {
          studentId,
          fromStatusId: existing.admission_status_id,
          toStatusId: nextStatusRow.id,
          changedBy: officeFields.office_reviewed_by || authorized.email || 'Student',
          remarks: effectiveStatusRemarks || 'Application updated and submitted',
        });
      }
      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK').catch(() => {});
      throw err;
    } finally {
      client.release();
    }

    const enriched = await enrichStudentsWithStatus(result.rows);
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(enriched[0]));
    return true;
  }

  // Delete a student record (admin only)
  if (url.pathname.startsWith('/api/students/') && req.method === 'DELETE') {
    const authorized = authorizeRoles(req, res, 'admin');
    if (!authorized) return true;

    const studentId = parsePositiveStudentId(url.pathname.split('/')[3]);
    if (!studentId) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Invalid student ID' }));
      return true;
    }
    await pool.query('DELETE FROM students WHERE id = $1', [studentId]);
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ success: true }));
    return true;
  }

  return false;
};

module.exports = {
  handleStudentRoutes,
};