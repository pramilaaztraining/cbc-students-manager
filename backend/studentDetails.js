/**
 * ============================================================================
 * @file backend/studentDetails.js
 * @description Student profile creation, validation, deduplication, file upload
 * handling, educational qualifications & referral source persistence, strict
 * role-based data isolation (Admin & Faculty see all students; Student &
 * Anonymous roles are strictly restricted to their own record), Admin-only
 * "FOR OFFICE USE ONLY" review fields, and batch admission endpoints.
 * ============================================================================
 */

const fs = require('fs');
const path = require('path');
const multer = require('multer');
const { pool, STUDENTS_UPLOAD_DIR } = require('./db');
const { authorizeRoles } = require('./auth');

// Closed/graduated batches that cannot be selected for new student registrations
const BLOCKED_BATCHES = new Set([
  'Batch 1',
  'Batch 2',
  'Batch 3',
  'Batch 4',
  'Batch 5',
  'Batch 6',
  'Batch 7',
]);

/**
 * Checks whether a batch label falls into the closed Batch 1–7 range.
 *
 * @param {string} batchValue - Batch string submitted by client.
 * @returns {boolean} True if the batch is blocked.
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
 * Determines whether extended admission fields are required (D.Th, B.Th, M.Min / M.Div, M.Th).
 * BTC courses only require core contact, course, batch, and document fields.
 *
 * @param {string} courseValue - Course name.
 * @returns {boolean} True for all non-BTC courses.
 */
const requiresExtendedDetails = (courseValue) => {
  const normalized = String(courseValue || '').trim().toUpperCase();
  return Boolean(normalized && normalized !== 'BTC');
};

/**
 * Computes exact completed age in years from a YYYY-MM-DD Date of Birth string.
 *
 * @param {string} dobString - Date string in YYYY-MM-DD format.
 * @returns {number|null} Completed years or null if invalid.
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

// Shared SELECT column list ensuring consistent student payloads across all endpoints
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
  interest, evaluations, photo_url, aadhar_card_url, education_doc_url,
  is_batch_admitted, admitted_at, created_by_user_id, created_at
`;

/**
 * Generates the next sequential roll number guaranteed unique within the target batch.
 * Uses MAX trailing sequence (instead of COUNT) so deleted rows never cause collisions.
 * Formats:
 *  - BTC: BTC_<batchNo>_<seq>
 *  - M.Div: CBC_MDIV_<year>_<seq>
 *  - Others: CBC_<COURSE>_<year>_<seq>
 *
 * @param {object} client - PostgreSQL pool or transaction client.
 * @param {string} course - Enrolled course.
 * @param {string} batch - Assigned batch.
 * @param {Date} [referenceDate=new Date()] - Admission/creation timestamp.
 * @param {number|null} [excludeStudentId=null] - Student ID to exclude during updates.
 * @returns {Promise<string>} Per-batch unique formatted roll number.
 */
const generateNextRollNo = async (
  client,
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

  const maxRes = await client.query(
    `SELECT COALESCE(
       MAX(NULLIF(SUBSTRING(TRIM(roll_no) FROM '(\\d+)$'), '')::INT),
       0
     ) AS max_seq
     FROM students
     WHERE UPPER(TRIM(COALESCE(course, ''))) = UPPER(TRIM($1))
       AND UPPER(TRIM(COALESCE(batch, ''))) = UPPER(TRIM($2))
       AND roll_no IS NOT NULL
       AND TRIM(roll_no) <> ''
       AND ($3::int IS NULL OR id <> $3::int)`,
    [course || '', batch || '', excludeStudentId]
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

    // Check uniqueness strictly within the target batch (matching idx_students_batch_roll_no_unique)
    const existsRes = await client.query(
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
 * Executes an INSERT/UPDATE operation that assigns a roll_no and retries automatically
 * if a concurrent request triggers a `23505` unique_violation on `idx_students_batch_roll_no_unique`.
 *
 * @param {Function} writeFn - Async callback receiving `attempt` (0-indexed) and returning query result.
 * @param {number} [maxRetries=5] - Maximum retry attempts.
 * @returns {Promise<any>} Result of `writeFn`.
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

// Detect Vercel / AWS Lambda read-only serverless environment
const isServerlessReadOnly = Boolean(
  process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME
);

// Use memoryStorage on serverless runtimes (read-only /var/task) and diskStorage locally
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
 * Converts an uploaded Multer file into either a Base64 data URL (serverless)
 * or a local `/uploads/students/<filename>` path (local disk).
 *
 * @param {object} fileObj - Multer file object.
 * @returns {string|null} Resolved URL or data URI.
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

/**
 * Serializes ministry/interest selections into a JSON array string for PostgreSQL JSONB storage.
 *
 * @param {Array|string} interest - Raw interest input.
 * @returns {string} JSON array string.
 */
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

/**
 * Serializes educational qualifications array or JSON string into a valid JSON array
 * string for PostgreSQL JSONB storage.
 *
 * @param {Array|string} qualifications - Raw qualifications input from FormData or JSON body.
 * @returns {string} Valid JSON array string.
 */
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
 * Normalizes extended admission form fields (returns null/default values for BTC).
 *
 * @param {object} data - Request payload.
 * @returns {object} Sanitized extended fields.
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
  const hasSpouse = ['Married', 'Engaged', 'Widowed'].includes(maritalStatus);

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
 * Normalizes Admin-only "FOR OFFICE USE ONLY" fields.
 * Non-admin callers preserve existing values (or 'Pending' on initial creation).
 *
 * @param {object} data - Request payload.
 * @param {boolean} isAdmin - True if caller has admin role.
 * @param {object|null} [existingRecord=null] - Existing student record on update.
 * @returns {object} Sanitized office-use fields.
 */
const normalizeOfficeUseFields = (data, isAdmin, existingRecord = null) => {
  if (!isAdmin) {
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

// ==================== VALIDATION & DEDUPLICATION HELPERS ====================

/**
 * Validates all mandatory fields for both BTC and extended courses, plus uploaded files.
 *
 * @param {object} data - Request body fields.
 * @param {object} files - Multer uploaded files map.
 * @param {object|null} [existingRecord=null] - Existing record when editing.
 * @returns {string|null} Human-readable validation error message or null if valid.
 */
const validateStudentMandatoryFields = (data, files, existingRecord = null) => {
  const titlePrefix = String(data.title_prefix || '').trim();
  const firstName = String(data.first_name || '').trim();
  const normalizedPhone = String(data.phone || '').replace(/\D/g, '');
  const course = String(data.course || '').trim();
  const batch = String(data.batch || '').trim();
  const district = String(data.district || '').trim();

  if (!titlePrefix) return 'Title is mandatory.';
  if (!firstName) return 'First Name is mandatory.';
  if (normalizedPhone.length < 7) return 'A valid Phone Number (minimum 7 digits) is mandatory.';
  if (!course) return 'Course is mandatory.';
  if (!batch) return 'Batch is mandatory.';
  if (isBlockedBatch(batch)) {
    return `${batch} is closed/blocked. Please select Batch 8 or later.`;
  }
  if (!district) return 'District is mandatory.';

  // Extended validation strictly for non-BTC courses (D.Th, B.Th, M.Min / M.Div, M.Th)
  if (requiresExtendedDetails(course)) {
    const dobRaw = String(data.date_of_birth || '').trim();
    if (!dobRaw) {
      return 'Date of Birth is mandatory for D.Th, B.Th, M.Min / M.Div, and M.Th courses.';
    }
    const derivedAge = calculateCompletedAge(dobRaw);
    const ageVal = derivedAge !== null ? derivedAge : Number(data.age);
    if (!Number.isFinite(ageVal) || ageVal <= 18 || ageVal > 100) {
      return 'Applicant age must be greater than 18 years based on Date of Birth.';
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
    if (['Married', 'Engaged'].includes(maritalStatus) && !String(data.spouse_name || '').trim()) {
      return "Spouse's Name is mandatory when Marital Status is Married or Engaged.";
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
 * Checks whether a student profile already exists with the same Full Name and Phone Number.
 *
 * @param {object} params - Lookup parameters.
 * @returns {Promise<object|null>} Matching student row or null.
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

  return result.rows.length > 0 ? result.rows[0] : null;
};

/**
 * Strictly resolves ONLY the student record(s) owned by the authenticated user
 * (`created_by_user_id` or verified `email`). Never matches by arbitrary phone
 * numbers or shared first names so students can never view another student's data.
 *
 * @param {object} authorized - Decoded auth payload ({ userId, role, email }).
 * @returns {Promise<Array<object>>} Owned student profile rows ordered newest first.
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

  if (result.rows.length > 0 && userId > 0 && !result.rows[0].created_by_user_id) {
    await pool.query(
      `UPDATE students
       SET created_by_user_id = $1
       WHERE id = $2 AND created_by_user_id IS NULL`,
      [userId, result.rows[0].id]
    );
    result.rows[0].created_by_user_id = userId;
  }

  return result.rows;
};

// ==================== STUDENT ROUTES HANDLER ====================

/**
 * Handles all `/api/students` HTTP routes with strict RBAC isolation.
 *
 * @param {object} req - Node HTTP request.
 * @param {object} res - Node HTTP response.
 * @param {URL} url - Parsed request URL.
 * @param {Function} parseBody - JSON body parser helper.
 * @returns {Promise<boolean>} True if the route was handled, false otherwise.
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

  // 1. Fetch current logged-in student or anonymous user's own profile ONLY
  if (url.pathname === '/api/students/me' && req.method === 'GET') {
    const authorized = authorizeRoles(req, res, 'admin', 'faculty', 'student', 'anonymous');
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

  // 2. Admin-only endpoint to update "FOR OFFICE USE ONLY" review fields directly
  if (url.pathname.match(/^\/api\/students\/\d+\/office-use$/) && req.method === 'PUT') {
    const authorized = authorizeRoles(req, res, 'admin');
    if (!authorized) return true;

    const studentId = Number(url.pathname.split('/')[3]);
    if (!Number.isInteger(studentId)) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Invalid student ID' }));
      return true;
    }

    const body = await parseBody(req);
    const officeFields = normalizeOfficeUseFields(body, true);

    const result = await pool.query(
      `UPDATE students
       SET office_application_received = $1,
           office_application_fee_received = $2,
           office_photograph_received = $3,
           office_reviewed_by = $4,
           office_decision = $5,
           office_decision_date = $6,
           office_remarks = $7
       WHERE id = $8
       RETURNING ${STUDENT_SELECT_COLUMNS}`,
      [
        officeFields.office_application_received,
        officeFields.office_application_fee_received,
        officeFields.office_photograph_received,
        officeFields.office_reviewed_by,
        officeFields.office_decision,
        officeFields.office_decision_date,
        officeFields.office_remarks,
        studentId,
      ]
    );

    if (result.rows.length === 0) {
      res.writeHead(404, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Student not found' }));
      return true;
    }

    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ success: true, student: result.rows[0] }));
    return true;
  }

  // 3. Admin admits or revokes batch admission for a registered student
  if (url.pathname.match(/^\/api\/students\/\d+\/admit$/) && req.method === 'PUT') {
    const authorized = authorizeRoles(req, res, 'admin');
    if (!authorized) return true;

    const studentId = Number(url.pathname.split('/')[3]);
    if (!Number.isInteger(studentId)) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Invalid student ID' }));
      return true;
    }

    const { batch, course, admit = true } = await parseBody(req);
    const shouldAdmit = Boolean(admit);

    if (shouldAdmit && (!batch || !String(batch).trim())) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Please select a Batch before admitting the student.' }));
      return true;
    }

    if (shouldAdmit && isBlockedBatch(batch)) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: `${batch} is closed/blocked. Please select Batch 8 or later.` }));
      return true;
    }

    const currentRes = await pool.query(
      `SELECT id, roll_no, course, batch FROM students WHERE id = $1 LIMIT 1`,
      [studentId]
    );
    if (currentRes.rows.length === 0) {
      res.writeHead(404, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Student not found' }));
      return true;
    }

    const currentStu = currentRes.rows[0];
    const effectiveBatch = String(batch || '').trim() || currentStu.batch;
    const effectiveCourse = String(course || '').trim() || currentStu.course;

    const batchChanged =
      String(currentStu.batch || '').trim().toUpperCase() !==
      String(effectiveBatch || '').trim().toUpperCase();

    const result = await executeWithRollNoRetry(async () => {
      let assignedRollNo = currentStu.roll_no;

      // Ensure roll_no exists and is unique within the target batch
      const hasCollisionInTargetBatch = assignedRollNo
        ? (
            await pool.query(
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
        (!assignedRollNo || !String(assignedRollNo).trim() || batchChanged || hasCollisionInTargetBatch)
      ) {
        assignedRollNo = await generateNextRollNo(
          pool,
          effectiveCourse,
          effectiveBatch,
          new Date(),
          studentId
        );
      }

      return pool.query(
        `UPDATE students
         SET batch = $1,
             course = $2,
             roll_no = COALESCE(NULLIF(TRIM($3), ''), roll_no),
             is_batch_admitted = $4::boolean,
             admitted_at = CASE WHEN $4::boolean THEN CURRENT_TIMESTAMP ELSE NULL END
         WHERE id = $5
         RETURNING ${STUDENT_SELECT_COLUMNS}`,
        [effectiveBatch, effectiveCourse, assignedRollNo || '', shouldAdmit, studentId]
      );
    });

    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ success: true, student: result.rows[0] }));
    return true;
  }

  // 4. Duplicate check by Full Name + Phone Number
  // Admin & Faculty receive the full record; Student & Anonymous only receive boolean `exists`
  // (or their own record if they already own it) so another student's PII is never leaked.
  if (url.pathname === '/api/students/check-exists' && req.method === 'GET') {
    const authorized = authorizeRoles(req, res, 'admin', 'faculty', 'student', 'anonymous');
    if (!authorized) return true;

    const title_prefix = url.searchParams.get('title_prefix') || '';
    const first_name = url.searchParams.get('first_name') || '';
    const last_name = url.searchParams.get('last_name') || '';
    const phone = url.searchParams.get('phone') || '';
    const normalizedPhone = String(phone).replace(/\D/g, '');
    const isStaff = ['admin', 'faculty'].includes(authorized.role);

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
    } else if (isStaff) {
      const phoneRes = await pool.query(
        `SELECT ${STUDENT_SELECT_COLUMNS}
         FROM students
         WHERE REGEXP_REPLACE(COALESCE(phone, ''), '\\D', '', 'g') = $1
         ORDER BY id DESC
         LIMIT 1`,
        [normalizedPhone]
      );
      existing = phoneRes.rows[0] || null;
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
        student: isStaff || isOwnRecord ? existing : null,
      })
    );
    return true;
  }

  // 5. Lookup single student profile by email (Admin/Faculty can query any email;
  // Student/Anonymous can ONLY query their own authenticated email)
  if (url.pathname === '/api/students/by-email' && req.method === 'GET') {
    const authorized = authorizeRoles(req, res, 'admin', 'faculty', 'student', 'anonymous');
    if (!authorized) return true;

    const email = url.searchParams.get('email');
    if (!email || email.trim() === '') {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Email query parameter is required' }));
      return true;
    }

    const isStaff = ['admin', 'faculty'].includes(authorized.role);
    const callerEmail = String(authorized.email || '').trim().toLowerCase();
    if (!isStaff && callerEmail !== email.trim().toLowerCase()) {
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
      const s = result.rows[0];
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
        })
      );
      return true;
    }

    res.writeHead(404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'No student profile found for this login email' }));
    return true;
  }

  // 6. List students: ONLY Admin & Faculty receive all records;
  // Student & Anonymous strictly receive ONLY their own record(s)
  if (url.pathname === '/api/students' && req.method === 'GET') {
    const authorized = authorizeRoles(req, res, 'admin', 'faculty', 'student', 'anonymous');
    if (!authorized) return true;

    if (authorized.role === 'student' || authorized.role === 'anonymous') {
      const ownRows = await findOwnStudentRecords(authorized);
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(ownRows));
      return true;
    }

    const result = await pool.query(`
      SELECT ${STUDENT_SELECT_COLUMNS}
      FROM students ORDER BY id ASC;
    `);
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(result.rows));
    return true;
  }

  // 7. Create student profile (All roles; Office Use fields strictly Admin-only)
  if (url.pathname === '/api/students' && req.method === 'POST') {
    const authorized = authorizeRoles(req, res, 'admin', 'faculty', 'student', 'anonymous');
    if (!authorized) return true;

    const { data, files } = await parseStudentPayload();
    const isStaff = ['admin', 'faculty'].includes(authorized.role);

    const validationError = validateStudentMandatoryFields(data, files);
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
            isStaff || isOwnRecord
              ? `Student profile already exists for "${existingName}" with phone "${existingByNameAndPhone.phone}" (ID: ${existingByNameAndPhone.id}, Batch: ${existingByNameAndPhone.batch || 'N/A'}).`
              : 'A student profile with this Full Name and Phone Number already exists. Please contact the CBC office if you need assistance.',
          alreadyExists: true,
          existingStudent: isStaff || isOwnRecord ? existingByNameAndPhone : null,
        })
      );
      return true;
    }

    if (authorized.role === 'anonymous') {
      const existingGuestProfile = await pool.query(
        `SELECT ${STUDENT_SELECT_COLUMNS}
         FROM students
         WHERE created_by_user_id = $1
         LIMIT 1`,
        [authorized.userId]
      );
      if (existingGuestProfile.rows.length > 0) {
        res.writeHead(409, { 'Content-Type': 'application/json' });
        res.end(
          JSON.stringify({
            error: 'You have already created a student profile in this guest session.',
            alreadyExists: true,
            existingStudent: existingGuestProfile.rows[0],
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
          const existing = existingStudentByEmail.rows[0];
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
    const officeFields = normalizeOfficeUseFields(data, authorized.role === 'admin');

    const finalPhoto =
      resolveUploadedFileUrl(files.photo?.[0]) || photo_url || photoUrl || null;
    const finalAadharUrl =
      resolveUploadedFileUrl(files.aadhar_card?.[0]) || aadhar_card_url || null;
    const finalEducationDocUrl =
      resolveUploadedFileUrl(files.education_document?.[0]) || education_doc_url || null;

    const interestJson = formatInterestForDb(interest);

    const result = await executeWithRollNoRetry(async () => {
      const generatedRollNo = await generateNextRollNo(
        pool,
        String(course).trim(),
        String(batch).trim()
      );

      return pool.query(
        `INSERT INTO students (
           roll_no, title_prefix, first_name, last_name, district, phone, email, course, batch,
           date_of_birth, age, mother_tongue, other_languages, gender,
           permanent_address, town, city, state, country, pin_code, nationality,
           father_name, mother_name, marital_status, spouse_name, spouse_occupation,
           children_count, occupation, qualifications, how_did_you_know_cbc,
           office_application_received, office_application_fee_received, office_photograph_received,
           office_reviewed_by, office_decision, office_decision_date, office_remarks,
           interest, photo_url, aadhar_card_url, education_doc_url, is_batch_admitted, created_by_user_id
         )
         VALUES (
           $1, $2, $3, $4, $5, $6, $7, $8, $9,
           $10, $11, $12, $13, $14,
           $15, $16, $17, $18, $19, $20, $21,
           $22, $23, $24, $25, $26,
           $27, $28, $29::jsonb, $30,
           $31, $32, $33,
           $34, $35, $36, $37,
           $38::jsonb, $39, $40, $41, FALSE, $42
         )
         RETURNING ${STUDENT_SELECT_COLUMNS};`,
        [
          generatedRollNo,
          String(title_prefix).trim(),
          String(first_name).trim(),
          String(last_name || '').trim(),
          String(district).trim(),
          String(phone).trim(),
          String(email || '').trim(),
          String(course).trim(),
          String(batch).trim(),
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
          interestJson,
          finalPhoto,
          finalAadharUrl,
          finalEducationDocUrl,
          authorized.userId || null,
        ]
      );
    });

    res.writeHead(201, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(result.rows[0]));
    return true;
  }

  // 8. Update student profile (Admin & Faculty can edit any student;
  // Student & Anonymous can ONLY edit their own record)
  if (url.pathname.startsWith('/api/students/') && req.method === 'PUT') {
    const authorized = authorizeRoles(req, res, 'admin', 'faculty', 'student', 'anonymous');
    if (!authorized) return true;

    const studentId = Number(url.pathname.split('/')[3]);
    if (!Number.isInteger(studentId)) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Invalid student ID' }));
      return true;
    }

    const existingRes = await pool.query(
      `SELECT id, roll_no, title_prefix, first_name, last_name, phone, email, course, batch,
              office_application_received, office_application_fee_received, office_photograph_received,
              office_reviewed_by, office_decision,
              TO_CHAR(office_decision_date, 'YYYY-MM-DD') AS office_decision_date,
              office_remarks,
              photo_url, aadhar_card_url, education_doc_url, is_batch_admitted, created_by_user_id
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

    const { data, files } = await parseStudentPayload();

    const validationError = validateStudentMandatoryFields(data, files, existing);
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

    const extFields = normalizeExtendedFields(data);
    const officeFields = normalizeOfficeUseFields(data, authorized.role === 'admin', existing);

    const courseOrBatchChanged =
      String(existing.course || '').trim().toUpperCase() !== String(course).trim().toUpperCase() ||
      String(existing.batch || '').trim().toUpperCase() !== String(batch).trim().toUpperCase();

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

    const result = await executeWithRollNoRetry(async () => {
      const resolvedRollNo =
        !existing.roll_no || courseOrBatchChanged
          ? await generateNextRollNo(
              pool,
              String(course).trim(),
              String(batch).trim(),
              new Date(),
              studentId
            )
          : existing.roll_no;

      return pool.query(
        `UPDATE students 
         SET roll_no = $1, title_prefix = $2, first_name = $3, last_name = $4, district = $5, phone = $6,
             email = $7, course = $8, batch = $9,
             date_of_birth = $10, age = $11, mother_tongue = $12, other_languages = $13, gender = $14,
             permanent_address = $15, town = $16, city = $17, state = $18, country = $19, pin_code = $20, nationality = $21,
             father_name = $22, mother_name = $23, marital_status = $24, spouse_name = $25, spouse_occupation = $26,
             children_count = $27, occupation = $28, qualifications = $29::jsonb, how_did_you_know_cbc = $30,
             office_application_received = $31, office_application_fee_received = $32, office_photograph_received = $33,
             office_reviewed_by = $34, office_decision = $35, office_decision_date = $36, office_remarks = $37,
             interest = $38::jsonb, photo_url = $39,
             aadhar_card_url = $40, education_doc_url = $41,
             created_by_user_id = COALESCE($42, created_by_user_id)
         WHERE id = $43
         RETURNING ${STUDENT_SELECT_COLUMNS};`,
        [
          resolvedRollNo,
          String(title_prefix).trim(),
          String(first_name).trim(),
          String(last_name || '').trim(),
          String(district).trim(),
          String(phone).trim(),
          effectiveEmail,
          String(course).trim(),
          String(batch).trim(),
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
          interestJson,
          finalPhoto,
          finalAadharUrl,
          finalEducationDocUrl,
          effectiveCreatedBy,
          studentId,
        ]
      );
    });

    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(result.rows[0]));
    return true;
  }

  // 9. Delete student profile (Admin ONLY)
  if (url.pathname.startsWith('/api/students/') && req.method === 'DELETE') {
    const authorized = authorizeRoles(req, res, 'admin');
    if (!authorized) return true;

    const studentId = Number(url.pathname.split('/')[3]);
    if (!Number.isInteger(studentId)) {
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