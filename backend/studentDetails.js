/**
 * @file backend/studentDetails.js
 * @description Student profile creation, validation, deduplication, file upload
 * handling, self-lookup, Admin-only "FOR OFFICE USE ONLY" review fields, and
 * batch admission endpoints.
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

// Returns true for D.Th, B.Th, M.Min / M.Div, M.Th (any course other than BTC)
const requiresExtendedDetails = (courseValue) => {
  const normalized = String(courseValue || '').trim().toUpperCase();
  return Boolean(normalized && normalized !== 'BTC');
};

// Computes exact completed years from a YYYY-MM-DD Date of Birth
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

// Shared SELECT column list for consistent student payloads
const STUDENT_SELECT_COLUMNS = `
  id, title_prefix, first_name, last_name, district, phone, email, course, batch,
  TO_CHAR(date_of_birth, 'YYYY-MM-DD') AS date_of_birth,
  age, mother_tongue, other_languages, gender,
  permanent_address, town, city, state, country, pin_code, nationality,
  father_name, mother_name, marital_status, spouse_name, spouse_occupation,
  children_count, occupation,
  office_application_received, office_application_fee_received, office_photograph_received,
  office_reviewed_by, office_decision,
  TO_CHAR(office_decision_date, 'YYYY-MM-DD') AS office_decision_date,
  office_remarks,
  interest, evaluations, photo_url, aadhar_card_url, education_doc_url,
  is_batch_admitted, admitted_at, created_by_user_id, created_at
`;

// Detect Vercel / read-only serverless environment
const isServerlessReadOnly = Boolean(
  process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME
);

// Use memoryStorage on Vercel (read-only /var/task) and diskStorage locally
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

// Convert uploaded file to a data URL when in memoryStorage, or /uploads/students/<filename> on disk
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

// Normalize extended admission form fields (null/empty defaults for BTC)
const normalizeExtendedFields = (data) => {
  const isExtended = requiresExtendedDetails(data.course);
  if (!isExtended) {
    return {
      date_of_birth: null,
      age: null,
      mother_tongue: null,
      other_languages: null,
      gender: null,
      permanent_address: null,
      town: null,
      city: null,
      state: null,
      country: null,
      pin_code: null,
      nationality: null,
      father_name: null,
      mother_name: null,
      marital_status: null,
      spouse_name: null,
      spouse_occupation: null,
      children_count: 0,
      occupation: null,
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
  const hasSpouse = ['Married', 'Engaged'].includes(maritalStatus);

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
  };
};

// Normalize Admin-only "FOR OFFICE USE ONLY" fields (non-admins preserve existing or default values)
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

// ==================== STUDENT ROUTES HANDLER ====================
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

  // 1. Fetch current logged-in student or anonymous user's own profile
  if (url.pathname === '/api/students/me' && req.method === 'GET') {
    const authorized = authorizeRoles(req, res, 'admin', 'faculty', 'student', 'anonymous');
    if (!authorized) return true;

    const phoneParam = String(url.searchParams.get('phone') || '').replace(/\D/g, '');
    const firstNameParam = String(url.searchParams.get('first_name') || '').trim().toLowerCase();

    let result = { rows: [] };

    if (authorized.role === 'student' && authorized.email) {
      result = await pool.query(
        `SELECT ${STUDENT_SELECT_COLUMNS}
         FROM students
         WHERE LOWER(TRIM(email)) = LOWER(TRIM($1))
            OR created_by_user_id = $2
            OR ($3 <> '' AND LENGTH($3) >= 7 AND REGEXP_REPLACE(COALESCE(phone, ''), '\\D', '', 'g') = $3)
         ORDER BY id DESC
         LIMIT 1`,
        [authorized.email, authorized.userId, phoneParam]
      );
    } else if (authorized.role === 'anonymous') {
      result = await pool.query(
        `SELECT ${STUDENT_SELECT_COLUMNS}
         FROM students
         WHERE created_by_user_id = $1
            OR ($2 <> '' AND LENGTH($2) >= 7 AND REGEXP_REPLACE(COALESCE(phone, ''), '\\D', '', 'g') = $2)
            OR ($3 <> '' AND LOWER(TRIM(first_name)) = $3 AND $2 <> '' AND REGEXP_REPLACE(COALESCE(phone, ''), '\\D', '', 'g') = $2)
         ORDER BY id DESC
         LIMIT 1`,
        [authorized.userId, phoneParam, firstNameParam]
      );
    }

    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ student: result.rows[0] || null }));
    return true;
  }

  // 2. Admin-only endpoint to update "FOR OFFICE USE ONLY" section directly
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

  // 3. Admin admits or removes batch admission for a registered student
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

    const result = await pool.query(
      `UPDATE students
       SET batch = COALESCE(NULLIF(TRIM($1), ''), batch),
           course = COALESCE(NULLIF(TRIM($2), ''), course),
           is_batch_admitted = $3::boolean,
           admitted_at = CASE WHEN $3::boolean THEN CURRENT_TIMESTAMP ELSE NULL END
       WHERE id = $4
       RETURNING ${STUDENT_SELECT_COLUMNS}`,
      [batch || '', course || '', shouldAdmit, studentId]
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

  // 4. Check if student exists by Full Name + Phone Number
  if (url.pathname === '/api/students/check-exists' && req.method === 'GET') {
    const authorized = authorizeRoles(req, res, 'admin', 'faculty', 'student', 'anonymous');
    if (!authorized) return true;

    const title_prefix = url.searchParams.get('title_prefix') || '';
    const first_name = url.searchParams.get('first_name') || '';
    const last_name = url.searchParams.get('last_name') || '';
    const phone = url.searchParams.get('phone') || '';

    if (!first_name.trim() || String(phone).replace(/\D/g, '').length < 7) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'First name and valid phone number are required' }));
      return true;
    }

    const existing = await findExistingStudentByNameAndPhone({
      title_prefix,
      first_name,
      last_name,
      phone,
    });

    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(
      JSON.stringify({
        exists: Boolean(existing),
        student: existing,
      })
    );
    return true;
  }

  // 5. Lookup single student profile by email
  if (url.pathname === '/api/students/by-email' && req.method === 'GET') {
    const email = url.searchParams.get('email');
    if (!email || email.trim() === '') {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Email query parameter is required' }));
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

  // 6. List all students (Admin & Faculty ONLY)
  if (url.pathname === '/api/students' && req.method === 'GET') {
    const authorized = authorizeRoles(req, res, 'admin', 'faculty');
    if (!authorized) return true;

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

      res.writeHead(409, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          error: `Student profile already exists for "${existingName}" with phone "${existingByNameAndPhone.phone}" (ID: ${existingByNameAndPhone.id}, Batch: ${existingByNameAndPhone.batch || 'N/A'}).`,
          alreadyExists: true,
          existingStudent: existingByNameAndPhone,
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
      const targetEmail = String(data.email || authorized.email || '').trim().toLowerCase();
      data.email = targetEmail;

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

    const result = await pool.query(
      `INSERT INTO students (
         title_prefix, first_name, last_name, district, phone, email, course, batch,
         date_of_birth, age, mother_tongue, other_languages, gender,
         permanent_address, town, city, state, country, pin_code, nationality,
         father_name, mother_name, marital_status, spouse_name, spouse_occupation,
         children_count, occupation,
         office_application_received, office_application_fee_received, office_photograph_received,
         office_reviewed_by, office_decision, office_decision_date, office_remarks,
         interest, photo_url, aadhar_card_url, education_doc_url, is_batch_admitted, created_by_user_id
       )
       VALUES (
         $1, $2, $3, $4, $5, $6, $7, $8,
         $9, $10, $11, $12, $13,
         $14, $15, $16, $17, $18, $19, $20,
         $21, $22, $23, $24, $25,
         $26, $27,
         $28, $29, $30,
         $31, $32, $33, $34,
         $35::jsonb, $36, $37, $38, FALSE, $39
       )
       RETURNING ${STUDENT_SELECT_COLUMNS};`,
      [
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

    res.writeHead(201, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(result.rows[0]));
    return true;
  }

  // 8. Update student profile (Office Use fields strictly Admin-only)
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
      `SELECT id, title_prefix, first_name, last_name, phone, email,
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

    if (authorized.role === 'anonymous') {
      const isSessionOwner =
        existing.created_by_user_id &&
        Number(existing.created_by_user_id) === Number(authorized.userId);

      const existingName = [existing.first_name, existing.last_name]
        .filter(Boolean)
        .join(' ')
        .replace(/\s+/g, ' ')
        .toLowerCase();
      const incomingName = [data.first_name, data.last_name]
        .filter(Boolean)
        .join(' ')
        .replace(/\s+/g, ' ')
        .toLowerCase();
      const existingPhone = String(existing.phone || '').replace(/\D/g, '');
      const incomingPhone = String(data.phone || '').replace(/\D/g, '');

      const isNamePhoneOwner =
        existingName &&
        existingName === incomingName &&
        existingPhone.length >= 7 &&
        existingPhone === incomingPhone;

      if (!isSessionOwner && !isNamePhoneOwner) {
        res.writeHead(403, { 'Content-Type': 'application/json' });
        res.end(
          JSON.stringify({
            error: 'Anonymous users can only edit their own student profile.',
          })
        );
        return true;
      }
    } else if (authorized.role === 'student') {
      const isSessionOwner =
        existing.created_by_user_id &&
        Number(existing.created_by_user_id) === Number(authorized.userId);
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
          error: `Another student profile (ID: ${conflictOtherStudent.id}) already uses this Full Name and Phone Number.`,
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

    const result = await pool.query(
      `UPDATE students 
       SET title_prefix = $1, first_name = $2, last_name = $3, district = $4, phone = $5,
           email = $6, course = $7, batch = $8,
           date_of_birth = $9, age = $10, mother_tongue = $11, other_languages = $12, gender = $13,
           permanent_address = $14, town = $15, city = $16, state = $17, country = $18, pin_code = $19, nationality = $20,
           father_name = $21, mother_name = $22, marital_status = $23, spouse_name = $24, spouse_occupation = $25,
           children_count = $26, occupation = $27,
           office_application_received = $28, office_application_fee_received = $29, office_photograph_received = $30,
           office_reviewed_by = $31, office_decision = $32, office_decision_date = $33, office_remarks = $34,
           interest = $35::jsonb, photo_url = $36,
           aadhar_card_url = $37, education_doc_url = $38
       WHERE id = $39
       RETURNING ${STUDENT_SELECT_COLUMNS};`,
      [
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
        studentId,
      ]
    );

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