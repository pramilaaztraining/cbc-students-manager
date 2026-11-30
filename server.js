const http = require('http');
const fs = require('fs');
const path = require('path');
const { Pool } = require('pg');
const crypto = require('crypto');
const multer = require('multer');

const isProduction = Boolean(process.env.DATABASE_URL);

const pool = isProduction
  ? new Pool({
      connectionString: process.env.DATABASE_URL,
      ssl: { rejectUnauthorized: false },
    })
  : new Pool({
      user: process.env.PGUSER || 'postgres',
      host: process.env.PGHOST || 'localhost',
      database: process.env.PGDATABASE || 'cbc_db',
      password: process.env.PGPASSWORD || 'postgres',
      port: Number(process.env.PGPORT) || 5432,
    });

const UPLOAD_ROOT = path.join(__dirname, 'uploads');
const STUDENTS_UPLOAD_DIR = path.join(UPLOAD_ROOT, 'students');
fs.mkdirSync(STUDENTS_UPLOAD_DIR, { recursive: true });

const ANNOUNCEMENTS_DIR = path.join(
  __dirname,
  'src',
  'assets',
  'images',
  'announcements'
);
fs.mkdirSync(ANNOUNCEMENTS_DIR, { recursive: true });

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, STUDENTS_UPLOAD_DIR),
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

const MIME_BY_EXT = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.pdf': 'application/pdf',
  '.doc': 'application/msword',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
};

const serveStaticFromRoot = (rootDir, prefixRegex, urlPathname, res, extraHeaders = {}) => {
  const relativePath = decodeURIComponent(urlPathname.replace(prefixRegex, ''));
  const resolvedPath = path.resolve(rootDir, relativePath);

  if (!resolvedPath.startsWith(rootDir + path.sep) && resolvedPath !== rootDir) {
    res.writeHead(403, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Forbidden' }));
    return true;
  }

  if (!fs.existsSync(resolvedPath) || !fs.statSync(resolvedPath).isFile()) {
    return false;
  }

  const ext = path.extname(resolvedPath).toLowerCase();
  res.writeHead(200, {
    'Content-Type': MIME_BY_EXT[ext] || 'application/octet-stream',
    ...extraHeaders,
  });
  fs.createReadStream(resolvedPath).pipe(res);
  return true;
};

const serveUploadedFile = (urlPathname, res) =>
  serveStaticFromRoot(UPLOAD_ROOT, /^\/uploads\/?/, urlPathname, res);

const serveAnnouncementFile = (urlPathname, res) =>
  serveStaticFromRoot(
    ANNOUNCEMENTS_DIR,
    /^\/announcements-assets\/?/,
    urlPathname,
    res,
    { 'Cache-Control': 'no-store' }
  );

const hashPassword = (password) => {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.pbkdf2Sync(password, salt, 10000, 64, 'sha512').toString('hex');
  return `${salt}:${hash}`;
};

const verifyPassword = (password, storedHash) => {
  const [salt, originalHash] = storedHash.split(':');
  const hash = crypto.pbkdf2Sync(password, salt, 10000, 64, 'sha512').toString('hex');
  return hash === originalHash;
};

// In-memory OTP store: email -> { otp, expiresAt, user }
const otpStore = new Map();

const getTodayServerDate = () => {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const initDatabase = async () => {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS roles (
        id SERIAL PRIMARY KEY,
        name VARCHAR(50) UNIQUE NOT NULL
    );
  `);
  await pool.query(`
    INSERT INTO roles (name) VALUES ('admin'), ('faculty'), ('student') 
    ON CONFLICT (name) DO NOTHING;
  `);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS app_users (
        id SERIAL PRIMARY KEY,
        email VARCHAR(255) UNIQUE NOT NULL,
        password_hash VARCHAR(255),
        role_id INTEGER REFERENCES roles(id) DEFAULT 3,
        is_active BOOLEAN DEFAULT TRUE,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );
  `);
  await pool.query(`
    ALTER TABLE app_users ADD COLUMN IF NOT EXISTS password_hash VARCHAR(255);
  `);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS students (
        id SERIAL PRIMARY KEY,
        title_prefix VARCHAR(50),
        first_name VARCHAR(150) NOT NULL,
        last_name VARCHAR(150),
        district VARCHAR(150),
        phone VARCHAR(50),
        email VARCHAR(255),
        course VARCHAR(100),
        batch VARCHAR(100),
        interest JSONB DEFAULT '[]'::jsonb,
        photo_url TEXT,
        aadhar_card_url TEXT,
        education_doc_url TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );
  `);
  await pool.query(`
    ALTER TABLE students ADD COLUMN IF NOT EXISTS interest JSONB DEFAULT '[]'::jsonb;
  `);
  await pool.query(`
    ALTER TABLE students ADD COLUMN IF NOT EXISTS title_prefix VARCHAR(50);
  `);
  await pool.query(`
    ALTER TABLE students ADD COLUMN IF NOT EXISTS aadhar_card_url TEXT;
  `);
  await pool.query(`
    ALTER TABLE students ADD COLUMN IF NOT EXISTS education_doc_url TEXT;
  `);

  const legacyPhotos = await pool.query(
    `SELECT id, photo_url FROM students WHERE photo_url LIKE 'data:image/%'`
  );
  for (const row of legacyPhotos.rows) {
    const match = /^data:image\/([a-zA-Z0-9+.-]+);base64,(.+)$/.exec(row.photo_url);
    if (match) {
      const ext = match[1] === 'jpeg' ? 'jpg' : match[1].replace(/[^a-z0-9]/gi, '');
      const filename = `migrated-${row.id}-${Date.now()}.${ext}`;
      fs.writeFileSync(
        path.join(STUDENTS_UPLOAD_DIR, filename),
        Buffer.from(match[2], 'base64')
      );
      await pool.query(`UPDATE students SET photo_url = $1 WHERE id = $2`, [
        `/uploads/students/${filename}`,
        row.id,
      ]);
    }
  }

  await pool.query(`
    CREATE TABLE IF NOT EXISTS student_stays (
        student_id INTEGER PRIMARY KEY,
        stay_start_date_time TIMESTAMP,
        stay_end_date_time TIMESTAMP,
        family_parents VARCHAR(100),
        sons_count INTEGER DEFAULT 0,
        daughters_count INTEGER DEFAULT 0,
        brothers_count INTEGER DEFAULT 0,
        sisters_count INTEGER DEFAULT 0,
        stay_notes TEXT,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );
  `);
  await pool.query(`
    ALTER TABLE student_stays
      ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP;
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS exam_questions (
        id SERIAL PRIMARY KEY,
        subject VARCHAR(100) NOT NULL,
        question_text TEXT NOT NULL,
        option_a TEXT NOT NULL,
        option_b TEXT NOT NULL,
        option_c TEXT NULL,
        option_d TEXT NULL,
        correct_option CHAR(1) NOT NULL CHECK (correct_option IN ('A', 'B', 'C', 'D')),
        marks INT NOT NULL DEFAULT 1,
        is_active BOOLEAN NOT NULL DEFAULT TRUE,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );
  `);
  await pool.query(`
    CREATE INDEX IF NOT EXISTS idx_exam_questions_subject ON exam_questions (subject);
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS exam_submissions (
        id SERIAL PRIMARY KEY,
        student_name VARCHAR(150) NOT NULL,
        student_id VARCHAR(80) NOT NULL,
        subject VARCHAR(100) NOT NULL,
        exam_date DATE NOT NULL,
        score INT NOT NULL,
        total_marks INT NOT NULL,
        answers_json TEXT,
        submitted_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );
  `);
  await pool.query(`
    CREATE INDEX IF NOT EXISTS idx_exam_submissions_student_id ON exam_submissions (student_id);
  `);
  await pool.query(`
    CREATE INDEX IF NOT EXISTS idx_exam_submissions_subject ON exam_submissions (subject);
  `);

  await pool.query(`
    DELETE FROM exam_submissions a
    USING exam_submissions b
    WHERE a.id > b.id
      AND TRIM(a.student_id) = TRIM(b.student_id)
      AND LOWER(TRIM(a.subject)) = LOWER(TRIM(b.subject));
  `);
  await pool.query(`
    CREATE UNIQUE INDEX IF NOT EXISTS uq_exam_submission_student_subject
    ON exam_submissions (TRIM(student_id), LOWER(TRIM(subject)));
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS exam_schedules (
        id SERIAL PRIMARY KEY,
        batch VARCHAR(100) NOT NULL DEFAULT 'ALL',
        subject VARCHAR(100) NOT NULL,
        exam_date DATE NOT NULL,
        is_enabled BOOLEAN NOT NULL DEFAULT TRUE,
        enabled_by VARCHAR(150),
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );
  `);
  await pool.query(`
    ALTER TABLE exam_schedules
      ADD COLUMN IF NOT EXISTS batch VARCHAR(100) NOT NULL DEFAULT 'ALL';
  `);
  await pool.query(`
    DROP INDEX IF EXISTS uq_exam_schedule_subject_date;
  `);
  await pool.query(`
    CREATE UNIQUE INDEX IF NOT EXISTS uq_exam_schedule_batch_subject_date
      ON exam_schedules (LOWER(TRIM(batch)), LOWER(TRIM(subject)), exam_date);
  `);

  const countRes = await pool.query(`SELECT COUNT(*)::int AS count FROM exam_questions`);
  if (countRes.rows[0].count === 0) {
    await pool.query(`
      INSERT INTO exam_questions
        (subject, question_text, option_a, option_b, option_c, option_d, correct_option, marks)
      VALUES
        ('SCIENCE QUIZ', 'Rabbits are born blind.', 'True', 'False', NULL, NULL, 'A', 1),
        ('SCIENCE QUIZ', 'What makes up nearly all (99%) of a Giant Panda''s Diet?', 'Bamboo', 'Strawberries', 'Bananas', NULL, 'A', 1),
        ('SCIENCE QUIZ', 'Mice live up to 10 years', 'True', 'False', NULL, NULL, 'B', 1),
        ('SCIENCE QUIZ', 'What is the name of the phobia that involves an abnormal fear of spiders?', 'Agoraphobia', 'Arachnophobia', NULL, NULL, 'B', 1),
        ('SCIENCE QUIZ', 'What is the largest type of ''big cat'' in the world?', 'Tiger', 'Puma', NULL, NULL, 'A', 1),
        ('SCIENCE QUIZ', 'Crocodiles have no sweat glands so they use their mouths to release heat.', 'True', 'False', NULL, NULL, 'A', 1),
        ('SCIENCE QUIZ', 'Are butterflies insects?', 'Yes', 'No', NULL, NULL, 'A', 1),
        ('SCIENCE QUIZ', 'What are female elephants called?', 'Nelly', 'Cows', 'Horses', NULL, 'B', 1);
    `);
  }
};

const getStudentBatch = async ({ studentId, email }) => {
  if (studentId && /^\d+$/.test(String(studentId).trim())) {
    const res = await pool.query(
      `SELECT batch FROM students WHERE id = $1 LIMIT 1`,
      [Number(String(studentId).trim())]
    );
    if (res.rows.length > 0 && res.rows[0].batch) {
      return String(res.rows[0].batch).trim();
    }
  }
  if (email && String(email).trim() !== '') {
    const res = await pool.query(
      `SELECT batch FROM students WHERE LOWER(TRIM(email)) = LOWER(TRIM($1)) ORDER BY id DESC LIMIT 1`,
      [String(email).trim()]
    );
    if (res.rows.length > 0 && res.rows[0].batch) {
      return String(res.rows[0].batch).trim();
    }
  }
  return 'ALL';
};

const isSubjectEnabledForBatchAndDate = async (batch, subject, dateStr) => {
  const normalizedBatch = (batch || 'ALL').trim();
  const res = await pool.query(
    `SELECT is_enabled
     FROM exam_schedules
     WHERE LOWER(TRIM(subject)) = LOWER(TRIM($1))
       AND exam_date = $2
       AND (
         LOWER(TRIM(batch)) = LOWER(TRIM($3))
         OR LOWER(TRIM(batch)) = 'all'
       )
     ORDER BY CASE WHEN LOWER(TRIM(batch)) = LOWER(TRIM($3)) THEN 0 ELSE 1 END
     LIMIT 1`,
    [subject, dateStr, normalizedBatch]
  );
  return res.rows.length > 0 && res.rows[0].is_enabled === true;
};

const server = http.createServer(async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  const url = new URL(req.url, `http://${req.headers.host}`);

  if (url.pathname.startsWith('/uploads/') && req.method === 'GET') {
    if (serveUploadedFile(url.pathname, res)) {
      return;
    }
  }

  if (url.pathname.startsWith('/announcements-assets/') && req.method === 'GET') {
    if (serveAnnouncementFile(url.pathname, res)) {
      return;
    }
  }

  if (url.pathname === '/api/announcements' && req.method === 'GET') {
    fs.mkdirSync(ANNOUNCEMENTS_DIR, { recursive: true });
    fs.readdir(ANNOUNCEMENTS_DIR, (err, files) => {
      if (err) {
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Unable to read Announcements folder' }));
        return;
      }

      const imageFiles = files
        .filter((file) => /\.(png|jpe?g|webp|gif)$/i.test(file))
        .map((file) => {
          const fullPath = path.join(ANNOUNCEMENTS_DIR, file);
          const stat = fs.statSync(fullPath);
          if (!stat.isFile()) return null;
          return {
            name: file,
            url: `/announcements-assets/${encodeURIComponent(file)}?t=${Math.floor(stat.mtimeMs)}`,
            mtimeMs: stat.mtimeMs,
          };
        })
        .filter(Boolean)
        .sort((a, b) => b.mtimeMs - a.mtimeMs);

      res.writeHead(200, {
        'Content-Type': 'application/json',
        'Cache-Control': 'no-store',
      });
      res.end(JSON.stringify(imageFiles));
    });
    return;
  }

  if (url.pathname === '/' && req.method === 'GET') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(
      JSON.stringify({
        status: 'API server with Auth, CBC Manager & Live Exam Portal is running successfully!',
      })
    );
    return;
  }

  const parseBody = (req) => {
    return new Promise((resolve, reject) => {
      let body = '';
      req.on('data', (chunk) => (body += chunk));
      req.on('end', () => {
        try {
          resolve(JSON.parse(body || '{}'));
        } catch (e) {
          reject(e);
        }
      });
    });
  };

  const parseStudentPayload = async (req, res) => {
    const contentType = (req.headers['content-type'] || '').toLowerCase();
    if (contentType.includes('multipart/form-data')) {
      await runMulter(req, res);
      return {
        data: req.body || {},
        files: req.files || {},
      };
    }
    const jsonData = await parseBody(req);
    return {
      data: jsonData,
      files: {},
    };
  };

  try {
    const formatInterestForDb = (interest) => {
      if (!interest) return JSON.stringify([]);
      if (Array.isArray(interest)) return JSON.stringify(interest);
      if (typeof interest === 'string') {
        try {
          const parsed = JSON.parse(interest);
          if (Array.isArray(parsed)) return JSON.stringify(parsed);
        } catch (e) {
          const parts = interest
            .split(',')
            .map((i) => i.trim())
            .filter(Boolean);
          return JSON.stringify(parts);
        }
      }
      return JSON.stringify([]);
    };

    // ==================== AUTH ROUTES (OTP + PASSWORD) ====================
    if (url.pathname === '/api/auth/send-otp' && req.method === 'POST') {
      const { email } = await parseBody(req);
      const normalizedEmail = String(email || '').trim().toLowerCase();

      if (!normalizedEmail) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Email address is required' }));
        return;
      }

      // 1. Check if email exists in whitelisted app_users table
      let matchedUser = null;
      const appUserRes = await pool.query(
        `SELECT u.id, u.email, u.is_active, r.name AS role
         FROM app_users u
         JOIN roles r ON u.role_id = r.id
         WHERE LOWER(TRIM(u.email)) = $1
         LIMIT 1`,
        [normalizedEmail]
      );

      if (appUserRes.rows.length > 0) {
        const u = appUserRes.rows[0];
        if (u.is_active === false) {
          res.writeHead(403, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: 'This account is inactive. Contact administrator.' }));
          return;
        }
        matchedUser = { id: u.id, email: u.email, role: u.role };
      } else {
        // 2. Fallback: check if email exists in registered students table
        const studentRes = await pool.query(
          `SELECT id, title_prefix, first_name, last_name, email, batch, course
           FROM students
           WHERE LOWER(TRIM(email)) = $1
           ORDER BY id DESC
           LIMIT 1`,
          [normalizedEmail]
        );

        if (studentRes.rows.length > 0) {
          const s = studentRes.rows[0];
          const fullName = [s.title_prefix, s.first_name, s.last_name]
            .filter(Boolean)
            .join(' ')
            .trim();
          matchedUser = {
            id: s.id,
            email: s.email,
            name: fullName,
            batch: s.batch || 'ALL',
            course: s.course || '',
            role: 'student',
          };
        }
      }

      if (!matchedUser) {
        res.writeHead(403, { 'Content-Type': 'application/json' });
        res.end(
          JSON.stringify({
            error: 'This email is not authorized/whitelisted. Please contact CBC admin.',
          })
        );
        return;
      }

      const otp = String(crypto.randomInt(100000, 1000000));
      otpStore.set(normalizedEmail, {
        otp,
        expiresAt: Date.now() + 10 * 60 * 1000, // Valid for 10 minutes
        user: matchedUser,
      });

      console.log(`\n========================================`);
      console.log(`[CBC OTP] Email: ${normalizedEmail}`);
      console.log(`[CBC OTP] Verification Code: ${otp}`);
      console.log(`========================================\n`);

      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          success: true,
          message: 'Verification code sent! (Check server terminal console if email service is not configured)',
        })
      );
      return;
    }

    if (url.pathname === '/api/auth/verify-otp' && req.method === 'POST') {
      const { email, otp } = await parseBody(req);
      const normalizedEmail = String(email || '').trim().toLowerCase();
      const submittedOtp = String(otp || '').trim();

      if (!normalizedEmail || !submittedOtp) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Email and 6-digit verification code are required' }));
        return;
      }

      const record = otpStore.get(normalizedEmail);
      if (!record) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'No verification code requested for this email. Request a new code.' }));
        return;
      }

      if (Date.now() > record.expiresAt) {
        otpStore.delete(normalizedEmail);
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Verification code has expired. Please request a new one.' }));
        return;
      }

      if (record.otp !== submittedOtp) {
        res.writeHead(401, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Invalid 6-digit verification code. Please try again.' }));
        return;
      }

      otpStore.delete(normalizedEmail);

      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          success: true,
          message: 'Verification successful',
          user: record.user,
        })
      );
      return;
    }

    if (url.pathname === '/api/auth/register' && req.method === 'POST') {
      const { email, password } = await parseBody(req);
      if (!email || !password) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Email and password are required' }));
        return;
      }

      const existingUser = await pool.query(`SELECT * FROM app_users WHERE email = $1`, [email]);
      if (existingUser.rows.length > 0 && existingUser.rows[0].password_hash) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Account already registered. Please log in.' }));
        return;
      }

      const hashedPassword = hashPassword(password);
      let user;

      if (existingUser.rows.length > 0) {
        const updateRes = await pool.query(
          `
          UPDATE app_users 
          SET password_hash = $1 
          WHERE email = $2 
          RETURNING id, email, (SELECT name FROM roles WHERE id = role_id) AS role;
        `,
          [hashedPassword, email]
        );
        user = updateRes.rows[0];
      } else {
        const insertRes = await pool.query(
          `
          INSERT INTO app_users (email, password_hash, role_id) 
          VALUES ($1, $2, 3) 
          RETURNING id, email, (SELECT name FROM roles WHERE id = role_id) AS role;
        `,
          [email, hashedPassword]
        );
        user = insertRes.rows[0];
      }

      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ success: true, message: 'Registration successful', user }));
      return;
    }

    if (url.pathname === '/api/auth/login' && req.method === 'POST') {
      const { email, password } = await parseBody(req);
      if (!email || !password) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Email and password are required' }));
        return;
      }

      const userQuery = `
        SELECT u.id, u.email, u.password_hash, r.name AS role 
        FROM app_users u 
        JOIN roles r ON u.role_id = r.id 
        WHERE u.email = $1
      `;
      const result = await pool.query(userQuery, [email]);

      if (result.rows.length === 0 || !result.rows[0].password_hash) {
        res.writeHead(401, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Invalid email or account not registered' }));
        return;
      }

      const user = result.rows[0];
      const isValid = verifyPassword(password, user.password_hash);

      if (!isValid) {
        res.writeHead(401, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Incorrect password' }));
        return;
      }

      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          success: true,
          message: 'Login successful',
          user: { id: user.id, email: user.email, role: user.role },
        })
      );
      return;
    }

    // ==================== STUDENTS ROUTES ====================
    if (url.pathname === '/api/students/by-email' && req.method === 'GET') {
      const email = url.searchParams.get('email');
      if (!email || email.trim() === '') {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Email query parameter is required' }));
        return;
      }

      const result = await pool.query(
        `SELECT id, title_prefix, first_name, last_name, email, course, batch, aadhar_card_url, education_doc_url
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
            aadhar_card_url: s.aadhar_card_url || null,
            education_doc_url: s.education_doc_url || null,
          })
        );
        return;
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
          })
        );
        return;
      }

      res.writeHead(404, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'No student profile found for this login email' }));
      return;
    }

    if (url.pathname === '/api/students' && req.method === 'GET') {
      const query = `
        SELECT id, title_prefix, first_name, last_name, district, phone, email, course, batch,
               interest, photo_url, aadhar_card_url, education_doc_url, created_at
        FROM students ORDER BY id ASC;
      `;
      const result = await pool.query(query);
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(result.rows));
      return;
    }

    if (url.pathname === '/api/students' && req.method === 'POST') {
      const { data, files } = await parseStudentPayload(req, res);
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

      const finalTitlePrefix =
        title_prefix && String(title_prefix).trim() !== '' ? String(title_prefix).trim() : null;
      const finalPhoto = files.photo?.[0]
        ? `/uploads/students/${files.photo[0].filename}`
        : photo_url || photoUrl || null;
      const finalAadharUrl = files.aadhar_card?.[0]
        ? `/uploads/students/${files.aadhar_card[0].filename}`
        : aadhar_card_url || null;
      const finalEducationDocUrl = files.education_document?.[0]
        ? `/uploads/students/${files.education_document[0].filename}`
        : education_doc_url || null;

      const interestJson = formatInterestForDb(interest);

      const query = `
        INSERT INTO students (
          title_prefix, first_name, last_name, district, phone, email, course, batch,
          interest, photo_url, aadhar_card_url, education_doc_url
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb, $10, $11, $12)
        RETURNING id, title_prefix, first_name, last_name, district, phone, email, course, batch,
                  interest, photo_url, aadhar_card_url, education_doc_url, created_at;
      `;
      const result = await pool.query(query, [
        finalTitlePrefix,
        first_name || '',
        last_name || '',
        district || '',
        phone || '',
        email || '',
        course || '',
        batch || '',
        interestJson,
        finalPhoto,
        finalAadharUrl,
        finalEducationDocUrl,
      ]);

      res.writeHead(201, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(result.rows[0]));
      return;
    }

    if (url.pathname.startsWith('/api/students/') && req.method === 'PUT') {
      const studentId = Number(url.pathname.split('/')[3]);
      if (!Number.isInteger(studentId)) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Invalid student ID' }));
        return;
      }

      const existingRes = await pool.query(
        `SELECT photo_url, aadhar_card_url, education_doc_url FROM students WHERE id = $1`,
        [studentId]
      );
      if (existingRes.rows.length === 0) {
        res.writeHead(404, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Student not found' }));
        return;
      }
      const existing = existingRes.rows[0];

      const { data, files } = await parseStudentPayload(req, res);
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

      const finalTitlePrefix =
        title_prefix && String(title_prefix).trim() !== '' ? String(title_prefix).trim() : null;
      const finalPhoto = files.photo?.[0]
        ? `/uploads/students/${files.photo[0].filename}`
        : photo_url !== undefined
          ? photo_url
          : photoUrl !== undefined
            ? photoUrl
            : existing.photo_url;
      const finalAadharUrl = files.aadhar_card?.[0]
        ? `/uploads/students/${files.aadhar_card[0].filename}`
        : aadhar_card_url !== undefined
          ? aadhar_card_url
          : existing.aadhar_card_url;
      const finalEducationDocUrl = files.education_document?.[0]
        ? `/uploads/students/${files.education_document[0].filename}`
        : education_doc_url !== undefined
          ? education_doc_url
          : existing.education_doc_url;

      const interestJson = formatInterestForDb(interest);

      const query = `
        UPDATE students 
        SET title_prefix = $1, first_name = $2, last_name = $3, district = $4, phone = $5,
            email = $6, course = $7, batch = $8, interest = $9::jsonb, photo_url = $10,
            aadhar_card_url = $11, education_doc_url = $12
        WHERE id = $13
        RETURNING id, title_prefix, first_name, last_name, district, phone, email, course, batch,
                  interest, photo_url, aadhar_card_url, education_doc_url, created_at;
      `;
      const result = await pool.query(query, [
        finalTitlePrefix,
        first_name || '',
        last_name || '',
        district || '',
        phone || '',
        email || '',
        course || '',
        batch || '',
        interestJson,
        finalPhoto,
        finalAadharUrl,
        finalEducationDocUrl,
        studentId,
      ]);

      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(result.rows[0]));
      return;
    }

    if (url.pathname.startsWith('/api/students/') && req.method === 'DELETE') {
      const studentId = Number(url.pathname.split('/')[3]);
      if (!Number.isInteger(studentId)) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Invalid student ID' }));
        return;
      }
      await pool.query('DELETE FROM students WHERE id = $1', [studentId]);
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ success: true }));
      return;
    }

    // ==================== STUDENT STAYS ROUTES ====================
    if (url.pathname.startsWith('/api/student-stays/') && req.method === 'GET') {
      const studentId = Number(url.pathname.split('/')[3]);
      if (!Number.isInteger(studentId)) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Invalid student ID' }));
        return;
      }

      const result = await pool.query(
        `SELECT student_id, stay_start_date_time, stay_end_date_time,
                family_parents, sons_count, daughters_count, brothers_count, sisters_count,
                stay_notes, updated_at
         FROM student_stays
         WHERE student_id = $1`,
        [studentId]
      );

      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(result.rows[0] || null));
      return;
    }

    if (url.pathname.startsWith('/api/student-stays/') && req.method === 'PUT') {
      const studentId = Number(url.pathname.split('/')[3]);
      if (!Number.isInteger(studentId)) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Invalid student ID' }));
        return;
      }

      const {
        stay_start_date_time,
        stay_end_date_time,
        family_parents,
        sons_count,
        daughters_count,
        brothers_count,
        sisters_count,
        stay_notes,
      } = await parseBody(req);

      if (stay_start_date_time && stay_end_date_time) {
        const diffMs = new Date(stay_end_date_time) - new Date(stay_start_date_time);
        if (Number.isNaN(diffMs) || diffMs < 2 * 60 * 60 * 1000) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(
            JSON.stringify({
              error: 'Departure Date & Time must be at least 2 hours after Arrival Date & Time.',
            })
          );
          return;
        }
      }

      const upsertResult = await pool.query(
        `INSERT INTO student_stays (
           student_id, stay_start_date_time, stay_end_date_time,
           family_parents, sons_count, daughters_count, brothers_count, sisters_count,
           stay_notes, updated_at
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, CURRENT_TIMESTAMP)
         ON CONFLICT (student_id)
         DO UPDATE SET
           stay_start_date_time = EXCLUDED.stay_start_date_time,
           stay_end_date_time = EXCLUDED.stay_end_date_time,
           family_parents = EXCLUDED.family_parents,
           sons_count = EXCLUDED.sons_count,
           daughters_count = EXCLUDED.daughters_count,
           brothers_count = EXCLUDED.brothers_count,
           sisters_count = EXCLUDED.sisters_count,
           stay_notes = EXCLUDED.stay_notes,
           updated_at = CURRENT_TIMESTAMP
         RETURNING student_id, stay_start_date_time, stay_end_date_time,
                   family_parents, sons_count, daughters_count, brothers_count, sisters_count,
                   stay_notes, updated_at`,
        [
          studentId,
          stay_start_date_time || null,
          stay_end_date_time || null,
          family_parents || '',
          Number(sons_count) || 0,
          Number(daughters_count) || 0,
          Number(brothers_count) || 0,
          Number(sisters_count) || 0,
          stay_notes || '',
        ]
      );

      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(upsertResult.rows[0]));
      return;
    }

    // ==================== EXAM SCHEDULE & LIVE EXAM PORTAL ROUTES ====================
    if (url.pathname === '/api/exams/schedule' && req.method === 'GET') {
      const targetDate = url.searchParams.get('date') || getTodayServerDate();
      const batchParam = url.searchParams.get('batch');

      let queryText = `
        SELECT id, batch, subject, exam_date, is_enabled, enabled_by, updated_at
        FROM exam_schedules
        WHERE exam_date = $1
      `;
      const params = [targetDate];

      if (batchParam && batchParam.trim() !== '') {
        params.push(batchParam.trim());
        queryText += ` AND (LOWER(TRIM(batch)) = LOWER(TRIM($2)) OR LOWER(TRIM(batch)) = 'all')`;
      }

      queryText += ` ORDER BY subject ASC`;
      const result = await pool.query(queryText, params);

      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ date: targetDate, batch: batchParam || null, schedules: result.rows }));
      return;
    }

    if (url.pathname === '/api/exams/schedule/toggle' && req.method === 'POST') {
      const { batch, subject, examDate, isEnabled, enabledBy } = await parseBody(req);
      const targetDate = examDate || getTodayServerDate();
      const targetBatch = (batch || 'ALL').trim();

      if (!subject || typeof isEnabled !== 'boolean') {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Subject and boolean isEnabled are required' }));
        return;
      }

      if (enabledBy) {
        const roleCheck = await pool.query(
          `SELECT r.name AS role
           FROM app_users u JOIN roles r ON u.role_id = r.id
           WHERE LOWER(TRIM(u.email)) = LOWER(TRIM($1)) LIMIT 1`,
          [enabledBy]
        );
        if (roleCheck.rows.length > 0 && roleCheck.rows[0].role === 'student') {
          res.writeHead(403, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: 'Only faculty or admin examiners can enable exams.' }));
          return;
        }
      }

      const upsertRes = await pool.query(
        `INSERT INTO exam_schedules (batch, subject, exam_date, is_enabled, enabled_by, updated_at)
         VALUES ($1, $2, $3, $4, $5, CURRENT_TIMESTAMP)
         ON CONFLICT (LOWER(TRIM(batch)), LOWER(TRIM(subject)), exam_date)
         DO UPDATE SET
           is_enabled = EXCLUDED.is_enabled,
           enabled_by = EXCLUDED.enabled_by,
           updated_at = CURRENT_TIMESTAMP
         RETURNING id, batch, subject, exam_date, is_enabled, enabled_by, updated_at`,
        [targetBatch, subject.trim(), targetDate, isEnabled, enabledBy || null]
      );

      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ success: true, schedule: upsertRes.rows[0] }));
      return;
    }

    if (url.pathname === '/api/exams/questions' && req.method === 'GET') {
      const subject = url.searchParams.get('subject');
      if (!subject || subject.trim() === '') {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Subject query parameter is required' }));
        return;
      }

      const todayDate = getTodayServerDate();
      const studentIdParam = url.searchParams.get('studentId');
      const emailParam = url.searchParams.get('email');
      const batchParam = url.searchParams.get('batch');
      const resolvedBatch =
        batchParam && batchParam.trim() !== ''
          ? batchParam.trim()
          : await getStudentBatch({ studentId: studentIdParam, email: emailParam });

      const enabledToday = await isSubjectEnabledForBatchAndDate(
        resolvedBatch,
        subject,
        todayDate
      );
      if (!enabledToday) {
        res.writeHead(403, { 'Content-Type': 'application/json' });
        res.end(
          JSON.stringify({
            error: `"${subject.trim()}" has not been enabled for batch "${resolvedBatch}" today (${todayDate}).`,
            notEnabledToday: true,
          })
        );
        return;
      }

      const result = await pool.query(
        `SELECT id, subject, question_text, option_a, option_b, option_c, option_d, marks
         FROM exam_questions
         WHERE LOWER(subject) = LOWER($1) AND is_active = TRUE`,
        [subject.trim()]
      );

      const questions = [...result.rows];
      for (let i = questions.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [questions[i], questions[j]] = [questions[j], questions[i]];
      }

      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          questions,
          serverDate: todayDate,
          batch: resolvedBatch,
        })
      );
      return;
    }

    if (url.pathname === '/api/exams/submit' && req.method === 'POST') {
      const { studentName, studentId, email, subject, answers } = await parseBody(req);

      if (!subject || !answers) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Subject and answers are required' }));
        return;
      }

      let verifiedStudentId = studentId ? String(studentId).trim() : '';
      let verifiedStudentName = studentName ? String(studentName).trim() : '';

      if (verifiedStudentId && /^\d+$/.test(verifiedStudentId)) {
        const stuRes = await pool.query(
          `SELECT id, title_prefix, first_name, last_name
           FROM students WHERE id = $1 LIMIT 1`,
          [Number(verifiedStudentId)]
        );
        if (stuRes.rows.length > 0) {
          const s = stuRes.rows[0];
          verifiedStudentId = String(s.id);
          verifiedStudentName = [s.title_prefix, s.first_name, s.last_name]
            .filter(Boolean)
            .join(' ')
            .trim();
        }
      } else if (email && email.trim() !== '') {
        const stuRes = await pool.query(
          `SELECT id, title_prefix, first_name, last_name
           FROM students WHERE LOWER(TRIM(email)) = LOWER(TRIM($1)) LIMIT 1`,
          [email]
        );
        if (stuRes.rows.length > 0) {
          const s = stuRes.rows[0];
          verifiedStudentId = String(s.id);
          verifiedStudentName = [s.title_prefix, s.first_name, s.last_name]
            .filter(Boolean)
            .join(' ')
            .trim();
        }
      }

      if (!verifiedStudentName || !verifiedStudentId) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(
          JSON.stringify({
            error:
              'Logged-in student record not found in database. Please create your student profile first.',
          })
        );
        return;
      }

      const lockedExamDate = getTodayServerDate();
      const studentBatch = await getStudentBatch({ studentId: verifiedStudentId, email });
      const enabledToday = await isSubjectEnabledForBatchAndDate(
        studentBatch,
        subject,
        lockedExamDate
      );

      if (!enabledToday) {
        res.writeHead(403, { 'Content-Type': 'application/json' });
        res.end(
          JSON.stringify({
            error: `"${subject.trim()}" is not enabled for your batch (${studentBatch}) today (${lockedExamDate}).`,
            notEnabledToday: true,
          })
        );
        return;
      }

      const existingAttempt = await pool.query(
        `SELECT id, score, total_marks, exam_date
         FROM exam_submissions
         WHERE TRIM(student_id) = $1 AND LOWER(TRIM(subject)) = LOWER($2)
         LIMIT 1`,
        [verifiedStudentId, subject.trim()]
      );

      if (existingAttempt.rows.length > 0) {
        const prev = existingAttempt.rows[0];
        res.writeHead(409, { 'Content-Type': 'application/json' });
        res.end(
          JSON.stringify({
            error: `You have already completed "${subject.trim()}" (Score: ${prev.score}/${prev.total_marks}). Re-attempting the same exam is not allowed. Please select an unattempted subject.`,
            alreadyAttempted: true,
            existingSubmission: prev,
          })
        );
        return;
      }

      const keyResult = await pool.query(
        `SELECT id, correct_option, marks
         FROM exam_questions
         WHERE LOWER(subject) = LOWER($1) AND is_active = TRUE`,
        [subject.trim()]
      );

      const unansweredIds = keyResult.rows
        .filter((q) => {
          const chosen = (answers[q.id] || '').toString().trim().toUpperCase();
          return !['A', 'B', 'C', 'D'].includes(chosen);
        })
        .map((q) => q.id);

      if (unansweredIds.length > 0) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(
          JSON.stringify({
            error: `All ${keyResult.rows.length} questions must be answered before submitting (${unansweredIds.length} unanswered).`,
          })
        );
        return;
      }

      let score = 0;
      let totalMarks = 0;

      keyResult.rows.forEach((q) => {
        const qMarks = Number(q.marks) || 1;
        totalMarks += qMarks;
        const chosen = (answers[q.id] || '').toString().trim().toUpperCase();
        if (chosen && chosen === q.correct_option.trim().toUpperCase()) {
          score += qMarks;
        }
      });

      const insertResult = await pool.query(
        `INSERT INTO exam_submissions
          (student_name, student_id, subject, exam_date, score, total_marks, answers_json)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         RETURNING id, student_name, student_id, subject, exam_date, score, total_marks, submitted_at`,
        [
          verifiedStudentName,
          verifiedStudentId,
          subject.trim(),
          lockedExamDate,
          score,
          totalMarks,
          JSON.stringify(answers),
        ]
      );

      res.writeHead(201, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          success: true,
          message: 'Exam submitted and score saved successfully',
          submission: insertResult.rows[0],
          score,
          totalMarks,
        })
      );
      return;
    }

    if (url.pathname === '/api/exams/submissions' && req.method === 'GET') {
      const subject = url.searchParams.get('subject');
      const studentId = url.searchParams.get('studentId');

      const conditions = [];
      const params = [];

      if (subject && subject.trim() !== '') {
        params.push(subject.trim());
        conditions.push(`LOWER(TRIM(subject)) = LOWER($${params.length})`);
      }
      if (studentId && studentId.trim() !== '') {
        params.push(studentId.trim());
        conditions.push(`TRIM(student_id) = $${params.length}`);
      }

      const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
      const result = await pool.query(
        `SELECT id, student_name, student_id, subject, exam_date, score, total_marks, submitted_at
         FROM exam_submissions
         ${whereClause}
         ORDER BY submitted_at DESC`,
        params
      );

      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(result.rows));
      return;
    }

    res.writeHead(404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Endpoint not found' }));
  } catch (err) {
    console.error('Server error:', err);
    res.writeHead(500, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: err.message }));
  }
});

const PORT = Number(process.env.PORT) || 5000;
initDatabase()
  .then(() => {
    server.listen(PORT, () => {
      console.log(`Server running on port ${PORT}`);
    });
  })
  .catch((err) => {
    console.error('Failed to initialize database:', err);
    process.exit(1);
  });