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
    return 'Supporting Document (either Aadhaar Card or Education Document) is mandatory.';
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
    `SELECT id, title_prefix, first_name, last_name, district, phone, email, course, batch,
            interest, evaluations, photo_url, aadhar_card_url, education_doc_url,
            is_batch_admitted, admitted_at, created_by_user_id, created_at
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
        `SELECT id, title_prefix, first_name, last_name, district, phone, email, course, batch,
                interest, evaluations, photo_url, aadhar_card_url, education_doc_url,
                is_batch_admitted, admitted_at, created_by_user_id, created_at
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
        `SELECT id, title_prefix, first_name, last_name, district, phone, email, course, batch,
                interest, evaluations, photo_url, aadhar_card_url, education_doc_url,
                is_batch_admitted, admitted_at, created_by_user_id, created_at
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

  // 2. Admin admits or removes batch admission for a registered student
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
       RETURNING id, title_prefix, first_name, last_name, district, phone, email, course, batch,
                 interest, evaluations, photo_url, aadhar_card_url, education_doc_url,
                 is_batch_admitted, admitted_at, created_by_user_id, created_at`,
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

  // 3. Check if student exists by Full Name + Phone Number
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

  // 4. Lookup single student profile by email
  if (url.pathname === '/api/students/by-email' && req.method === 'GET') {
    const email = url.searchParams.get('email');
    if (!email || email.trim() === '') {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Email query parameter is required' }));
      return true;
    }

    const result = await pool.query(
      `SELECT id, title_prefix, first_name, last_name, email, course, batch,
              is_batch_admitted, admitted_at, aadhar_card_url, education_doc_url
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
          id: String(s.id),
          full_name: fullName,
          email: s.email,
          course: s.course,
          batch: s.batch || 'ALL',
          is_batch_admitted: Boolean(s.is_batch_admitted),
          admitted_at: s.admitted_at || null,
          aadhar_card_url: s.aadhar_card_url || null,
          education_doc_url: s.education_doc_url || null,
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

  // 5. List all students (Admin & Faculty ONLY)
  if (url.pathname === '/api/students' && req.method === 'GET') {
    const authorized = authorizeRoles(req, res, 'admin', 'faculty');
    if (!authorized) return true;

    const result = await pool.query(`
      SELECT id, title_prefix, first_name, last_name, district, phone, email, course, batch,
             interest, evaluations, photo_url, aadhar_card_url, education_doc_url,
             is_batch_admitted, admitted_at, created_at
      FROM students ORDER BY id ASC;
    `);
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(result.rows));
    return true;
  }

  // 6. Create student profile (All roles with validation & deduplication)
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
        `SELECT id, title_prefix, first_name, last_name, district, phone, email, course, batch,
                interest, evaluations, photo_url, aadhar_card_url, education_doc_url,
                is_batch_admitted, admitted_at, created_at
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
        `SELECT id, title_prefix, first_name, last_name, district, phone, email, course, batch,
                interest, evaluations, photo_url, aadhar_card_url, education_doc_url,
                is_batch_admitted, admitted_at, created_at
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
         interest, photo_url, aadhar_card_url, education_doc_url, is_batch_admitted, created_by_user_id
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb, $10, $11, $12, FALSE, $13)
       RETURNING id, title_prefix, first_name, last_name, district, phone, email, course, batch,
                 interest, evaluations, photo_url, aadhar_card_url, education_doc_url,
                 is_batch_admitted, admitted_at, created_by_user_id, created_at;`,
      [
        String(title_prefix).trim(),
        String(first_name).trim(),
        String(last_name || '').trim(),
        String(district).trim(),
        String(phone).trim(),
        String(email || '').trim(),
        String(course).trim(),
        String(batch).trim(),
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

  // 7. Update student profile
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
           email = $6, course = $7, batch = $8, interest = $9::jsonb, photo_url = $10,
           aadhar_card_url = $11, education_doc_url = $12
       WHERE id = $13
       RETURNING id, title_prefix, first_name, last_name, district, phone, email, course, batch,
                 interest, evaluations, photo_url, aadhar_card_url, education_doc_url,
                 is_batch_admitted, admitted_at, created_by_user_id, created_at;`,
      [
        String(title_prefix).trim(),
        String(first_name).trim(),
        String(last_name || '').trim(),
        String(district).trim(),
        String(phone).trim(),
        String(email || '').trim(),
        String(course).trim(),
        String(batch).trim(),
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

  // 8. Delete student profile (Admin ONLY)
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