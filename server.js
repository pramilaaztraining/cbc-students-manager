/**
 * ============================================================================
 * CBC Student Manager & Exam Portal — Main Server Entry Point
 * ============================================================================
 * Runs as a standalone HTTP server locally (`node server.js`) and as a
 * Serverless Function handler on Vercel via `api/index.js`.
 *
 * Delegates domain routes to modular files in ./backend/:
 *  - ./backend/db.js                  -> PostgreSQL pool, schema & seeds
 *  - ./backend/auth.js                -> Auth, OTP, Guest sessions, RBAC & Admin
 *  - ./backend/studentDetails.js      -> Student Creation, Validation & Self-Edit
 *  - ./backend/academicEvaluations.js -> Professors, Subjects, Evaluations & Devotions
 *  - ./backend/campusStay.js          -> Campus Accommodation & Calendar CRUD
 *  - ./backend/examination.js         -> Exam Schedules, Questions & Scores
 *  - ./backend/feePayments.js         -> Semester Fee Plans & Installment Tracking
 *  - ./backend/curriculum.js          -> Complete Curriculum Hierarchy (`GET /api/curriculum`)
 *  - ./backend/facultyDocuments.js    -> Faculty Resource Uploads & SMTP Email Distribution
 *  - ./backend/chatbot.js             -> Portal Help Assistant (`POST /api/chatbot`)
 *
 * Also handles public Prayer Requests (`POST /api/prayer-requests`, `GET /api/prayer-requests`).
 * ============================================================================
 */

const http = require('http');
const fs = require('fs');
const path = require('path');
const { URL } = require('url');

// Database connection pool, schema initializer, and local upload directory path
const { pool, initDatabase, UPLOADS_DIR } = require('./backend/db');

// Modular domain route handlers
const { handleAuthRoutes } = require('./backend/auth');
const { handleStudentRoutes } = require('./backend/studentDetails');
const { handleAcademicEvaluationRoutes } = require('./backend/academicEvaluations');
const { handleCampusStayRoutes } = require('./backend/campusStay');
const { handleExaminationRoutes } = require('./backend/examination');
const { handleCurriculumRoutes } = require('./backend/curriculum');
const { handleFacultyDocumentRoutes } = require('./backend/facultyDocuments');
const { handleChatbotRoutes } = require('./backend/chatbot');

// Semester fee and legacy course curriculum handlers
const {
  getSemesterFees,
  upsertSemesterFeePlan,
  seedFourSemesterPlan,
  recordInstallmentPayment,
  getCourseCurriculum,
} = require('./backend/feePayments');

// Server runtime configuration
const PORT = Number(process.env.PORT || 5000);
const MAX_BODY_BYTES = 25 * 1024 * 1024; // 25 MB limit for JSON payloads (including base64 uploads)
const ROUTE_TIMEOUT_MS = Number(process.env.ROUTE_TIMEOUT_MS || 12000); // Prevent pending requests on DB locks
const DB_INIT_TIMEOUT_MS = Number(process.env.DB_INIT_TIMEOUT_MS || 4500);
const PRAYER_NOTIFICATION_EMAIL = String(
  process.env.PRAYER_REQUEST_EMAIL || process.env.SMTP_TO || 'cbc4abc@gmail.com'
).trim();

// Optional comma-separated CORS allowlist (defaults to `*` when unset)
const ALLOWED_ORIGINS = String(process.env.ALLOWED_ORIGINS || '')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

/**
 * Ensures database tables, columns, and seed mappings are initialized once
 * per process lifetime with a bounded timeout so stalled DDL locks never hang routes.
 *
 * @returns {Promise<void>}
 */
let dbInitPromise = null;
let isDbInitialized = false;

const ensurePrayerRequestsTable = async () => {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS public.prayer_requests (
      id SERIAL PRIMARY KEY,
      requester_name VARCHAR(160) NOT NULL DEFAULT 'Believer',
      contact_info VARCHAR(200) DEFAULT '',
      category VARCHAR(80) NOT NULL DEFAULT 'general',
      prayer_request TEXT NOT NULL,
      is_anonymous BOOLEAN NOT NULL DEFAULT FALSE,
      status VARCHAR(40) NOT NULL DEFAULT 'received',
      recipient_email VARCHAR(200) DEFAULT '',
      submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);
  await pool.query(`
    CREATE INDEX IF NOT EXISTS idx_prayer_requests_submitted_at
    ON public.prayer_requests (submitted_at DESC, id DESC);
  `);
};

const ensureDbInitialized = () => {
  if (isDbInitialized) {
    return Promise.resolve();
  }
  if (!dbInitPromise) {
    dbInitPromise = Promise.race([
      (async () => {
        await initDatabase();
        await ensurePrayerRequestsTable();
      })(),
      new Promise((_, reject) =>
        setTimeout(() => {
          const timeoutErr = new Error(
            'Database schema initialization timed out. Check PostgreSQL connectivity or open pgAdmin locks.'
          );
          timeoutErr.statusCode = 504;
          reject(timeoutErr);
        }, DB_INIT_TIMEOUT_MS)
      ),
    ])
      .then(() => {
        isDbInitialized = true;
      })
      .catch((err) => {
        dbInitPromise = null;
        throw err;
      });
  }
  return dbInitPromise;
};

/**
 * Reads and parses the incoming request body as JSON using byte-accurate buffers.
 * Returns an empty object `{}` for empty bodies.
 *
 * @param {import('http').IncomingMessage} req - Incoming HTTP request stream
 * @returns {Promise<Object>} Parsed JSON object
 */
const parseBody = (req) =>
  new Promise((resolve, reject) => {
    const chunks = [];
    let totalBytes = 0;

    req.on('data', (chunk) => {
      const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      totalBytes += buf.length;
      if (totalBytes > MAX_BODY_BYTES) {
        const err = new Error('Request payload exceeds the 25 MB maximum size limit.');
        err.code = 'LIMIT_FILE_SIZE';
        err.statusCode = 413;
        req.destroy();
        reject(err);
        return;
      }
      chunks.push(buf);
    });

    req.on('end', () => {
      if (totalBytes === 0) {
        return resolve({});
      }
      const raw = Buffer.concat(chunks, totalBytes).toString('utf8').trim();
      if (!raw) {
        return resolve({});
      }
      try {
        resolve(JSON.parse(raw));
      } catch {
        const err = new Error('Invalid JSON payload');
        err.statusCode = 400;
        reject(err);
      }
    });

    req.on('error', reject);
  });

/**
 * Attaches Express-compatible `res.status()` and `res.json()` helpers
 * onto Node's native `http.ServerResponse`.
 *
 * @param {import('http').ServerResponse} res - Outgoing HTTP response
 */
const attachResponseHelpers = (res) => {
  res.status = (code) => {
    res.statusCode = code;
    return res;
  };
  res.json = (data) => {
    if (!res.headersSent) {
      res.writeHead(res.statusCode || 200, { 'Content-Type': 'application/json' });
    }
    res.end(JSON.stringify(data));
  };
};

/**
 * Applies CORS headers safely for browser and API clients.
 *
 * @param {import('http').IncomingMessage} req - Incoming HTTP request
 * @param {import('http').ServerResponse} res - Outgoing HTTP response
 */
const applyCorsHeaders = (req, res) => {
  const origin = req.headers.origin;
  if (ALLOWED_ORIGINS.length === 0) {
    res.setHeader('Access-Control-Allow-Origin', '*');
  } else if (origin && ALLOWED_ORIGINS.includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
  } else if (!origin) {
    res.setHeader('Access-Control-Allow-Origin', ALLOWED_ORIGINS[0]);
  }

  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
};

/**
 * Serves files under `/uploads/*` from `UPLOADS_DIR` (primarily for local development).
 * Prevents directory traversal using resolved paths within `UPLOADS_DIR`.
 *
 * @param {import('http').IncomingMessage} req - Incoming HTTP request
 * @param {import('http').ServerResponse} res - Outgoing HTTP response
 * @param {string} pathname - Normalized URL pathname
 * @returns {boolean} `true` if handled as an upload request, `false` otherwise
 */
const serveStaticUpload = (req, res, pathname) => {
  if (!pathname.startsWith('/uploads/')) {
    return false;
  }

  let decodedRelative = '';
  try {
    decodedRelative = decodeURIComponent(pathname.replace(/^\/uploads\//, ''));
  } catch {
    res.writeHead(400, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Invalid upload path encoding' }));
    return true;
  }

  const normalizedRoot = path.resolve(UPLOADS_DIR);
  const candidatePath = path.resolve(normalizedRoot, decodedRelative);

  // Guard against `../` path traversal outside UPLOADS_DIR
  if (
    candidatePath !== normalizedRoot &&
    !candidatePath.startsWith(`${normalizedRoot}${path.sep}`)
  ) {
    res.writeHead(403, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Invalid upload file path' }));
    return true;
  }

  if (!fs.existsSync(candidatePath) || !fs.statSync(candidatePath).isFile()) {
    res.writeHead(404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Uploaded file not found' }));
    return true;
  }

  const ext = path.extname(candidatePath).toLowerCase();
  const mimeMap = {
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.png': 'image/png',
    '.webp': 'image/webp',
    '.gif': 'image/gif',
    '.pdf': 'application/pdf',
    '.doc': 'application/msword',
    '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  };

  res.writeHead(200, {
    'Content-Type': mimeMap[ext] || 'application/octet-stream',
  });
  fs.createReadStream(candidatePath).pipe(res);
  return true;
};

/**
 * Normalizes Multer / upload / PostgreSQL / payload errors into clean HTTP status codes
 * so invalid or duplicate requests return structured JSON instead of crashing the server.
 *
 * @param {import('http').ServerResponse} res - Outgoing HTTP response
 * @param {Error & { code?: string, field?: string, statusCode?: number, detail?: string }} err
 */
const sendFormattedError = (res, err) => {
  if (err?.code === 'LIMIT_FILE_SIZE') {
    const limitLabel = err.field === 'aadhar_card' ? '5 MB' : '25 MB';
    if (!res.headersSent) {
      res.writeHead(413, { 'Content-Type': 'application/json' });
    }
    res.end(
      JSON.stringify({
        error: `Uploaded file exceeds the ${limitLabel} maximum size limit.`,
        field: err.field || null,
      })
    );
    return;
  }

  if (err?.name === 'MulterError') {
    if (!res.headersSent) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
    }
    res.end(
      JSON.stringify({
        error: `File upload error: ${err.message}`,
        field: err.field || null,
      })
    );
    return;
  }

  // PostgreSQL unique violation (`23505`), invalid input syntax (`22P02`), or lock/query timeout (`57014`)
  let statusCode = err?.statusCode || 500;
  let message = err?.message || 'Internal server error';

  if (err?.code === '23505') {
    statusCode = 409;
    message = err.detail || 'A record with these unique values already exists.';
  } else if (err?.code === '22P02') {
    statusCode = 400;
    message = 'Invalid input format for database field.';
  } else if (err?.code === '57014' || err?.code === 'ETIMEDOUT' || err?.code === 'ECONNREFUSED') {
    statusCode = 504;
    message = 'Database connection or query timed out. Verify PostgreSQL is running with no open locks.';
  }

  if (!res.headersSent) {
    res.writeHead(statusCode, { 'Content-Type': 'application/json' });
  }
  res.end(JSON.stringify({ error: message }));
};

/**
 * Optionally dispatches a prayer request notification email via `nodemailer`
 * if installed and `SMTP_HOST` is configured in the environment.
 *
 * @param {Object} prayerRecord - Saved prayer request row
 * @returns {Promise<boolean>} `true` if sent via SMTP, `false` otherwise
 */
const trySendPrayerEmail = async (prayerRecord) => {
  if (!process.env.SMTP_HOST || !PRAYER_NOTIFICATION_EMAIL) {
    return false;
  }
  try {
    // Dynamically loaded only when SMTP_HOST is configured
    const nodemailer = require('nodemailer');
    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT || 587),
      secure: String(process.env.SMTP_SECURE || '').toLowerCase() === 'true',
      auth:
        process.env.SMTP_USER && process.env.SMTP_PASS
          ? {
            user: process.env.SMTP_USER,
            pass: process.env.SMTP_PASS,
          }
          : undefined,
    });

    await transporter.sendMail({
      from: process.env.SMTP_FROM || process.env.SMTP_USER || PRAYER_NOTIFICATION_EMAIL,
      to: PRAYER_NOTIFICATION_EMAIL,
      subject: `[CBC Prayer Request] ${prayerRecord.category} — ${prayerRecord.requester_name}`,
      text: [
        `Name: ${prayerRecord.requester_name}`,
        `Anonymous: ${prayerRecord.is_anonymous ? 'Yes' : 'No'}`,
        `Contact: ${prayerRecord.contact_info || 'Not provided'}`,
        `Category: ${prayerRecord.category}`,
        `Submitted At: ${prayerRecord.submitted_at}`,
        '',
        'Prayer Request:',
        prayerRecord.prayer_request,
      ].join('\n'),
    });
    return true;
  } catch (mailErr) {
    console.warn('Prayer request email notification skipped/failed:', mailErr.message);
    return false;
  }
};

/**
 * Handles `POST /api/prayer-requests` and `GET /api/prayer-requests`.
 *
 * @param {import('http').IncomingMessage} req
 * @param {import('http').ServerResponse} res
 * @param {URL} url
 * @returns {Promise<boolean>} `true` if matched and handled
 */
const handlePrayerRequestRoutes = async (req, res, url) => {
  if (url.pathname !== '/api/prayer-requests') {
    return false;
  }

  if (req.method === 'POST') {
    const body = await parseBody(req);
    const prayerText = String(body.prayer_request || body.prayerText || body.message || '').trim();
    if (!prayerText) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Prayer request text is required.' }));
      return true;
    }

    const isAnonymous = Boolean(body.is_anonymous);
    const requesterName = isAnonymous
      ? 'Anonymous'
      : String(body.name || body.requester_name || 'Believer').trim() || 'Believer';
    const contactInfo = isAnonymous
      ? ''
      : String(body.contact || body.contact_info || '').trim();
    const category = String(body.category || 'general').trim() || 'general';

    const insertRes = await pool.query(
      `
        INSERT INTO public.prayer_requests (
          requester_name,
          contact_info,
          category,
          prayer_request,
          is_anonymous,
          status,
          recipient_email
        )
        VALUES ($1, $2, $3, $4, $5, 'received', $6)
        RETURNING *;
      `,
      [
        requesterName.slice(0, 160),
        contactInfo.slice(0, 200),
        category.slice(0, 80),
        prayerText,
        isAnonymous,
        PRAYER_NOTIFICATION_EMAIL,
      ]
    );

    const saved = insertRes.rows[0];
    const emailed = await trySendPrayerEmail(saved);

    res.writeHead(201, { 'Content-Type': 'application/json' });
    res.end(
      JSON.stringify({
        ok: true,
        emailed,
        recipientEmail: PRAYER_NOTIFICATION_EMAIL,
        prayerRequest: saved,
      })
    );
    return true;
  }

  if (req.method === 'GET') {
    const rowsRes = await pool.query(`
      SELECT
        id,
        requester_name,
        contact_info,
        category,
        prayer_request,
        is_anonymous,
        status,
        recipient_email,
        submitted_at
      FROM public.prayer_requests
      ORDER BY submitted_at DESC, id DESC
      LIMIT 100;
    `);
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(rowsRes.rows));
    return true;
  }

  res.writeHead(405, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({ error: `Method ${req.method} not allowed on /api/prayer-requests` }));
  return true;
};

/**
 * Serves `GET /api/curriculum/catalog` directly from PostgreSQL tables:
 *  - `public.courses` (linked via `track_key`, `course_name`, `course_aliases`)
 *  - `public.course_sections` (linked via `track_key` + `section_key`, `badge_code`, `label`, `telugu_label`)
 *  - `public.course_subjects` (linked via `track_key` + `section_key`, `subject_name`, `semester`, `credit_hours`)
 *
 * @param {import('http').ServerResponse} res - Outgoing HTTP response
 * @returns {Promise<void>}
 */
const handleCurriculumCatalog = async (res) => {
  const [coursesRes, sectionsRes, subjectsRes] = await Promise.all([
    pool.query(`
      SELECT id, track_key, course_name, title, subtitle, course_aliases, display_order, is_active
      FROM public.courses
      WHERE COALESCE(is_active, TRUE) = TRUE
      ORDER BY display_order ASC, id ASC
    `),
    pool.query(`
      SELECT id, track_key, section_key, badge_code, label, telugu_label, display_order
      FROM public.course_sections
      ORDER BY display_order ASC, id ASC
    `),
    pool.query(`
      SELECT id, track_key, section_key, subject_key, subject_name, semester, credit_hours, aliases, display_order, is_active
      FROM public.course_subjects
      WHERE COALESCE(is_active, TRUE) = TRUE
      ORDER BY display_order ASC, id ASC
    `),
  ]);

  // Build lookup map: track_key (e.g., 'dth_bth') -> course_name (e.g., 'D.Th & B.Th')
  const trackToCourseName = new Map();
  const courses = coursesRes.rows.map((c) => {
    const code = String(c.course_name || c.track_key || '').trim();
    trackToCourseName.set(String(c.track_key || '').trim().toLowerCase(), code);
    return {
      ...c,
      code,
      course_code: code,
      title: String(c.title || code).trim(),
      subtitle: String(c.subtitle || '').trim(),
      aliases: Array.isArray(c.course_aliases) ? c.course_aliases : [],
    };
  });

  // Normalize sections (e.g., BTC, Y1-S1, Y1-S2, Y2-S1, Y2-S2)
  const sections = sectionsRes.rows.map((sec) => {
    const tKey = String(sec.track_key || '').trim().toLowerCase();
    const courseCode = trackToCourseName.get(tKey) || sec.track_key;
    return {
      ...sec,
      course_code: courseCode,
      code: String(sec.badge_code || sec.section_key || '').trim(),
      title: String(sec.label || sec.section_key || '').trim(),
      subtitle: String(sec.telugu_label || '').trim(),
    };
  });

  // Normalize subjects linked to track_key and section_key
  const subjects = subjectsRes.rows.map((sub) => {
    const tKey = String(sub.track_key || '').trim().toLowerCase();
    const courseCode = trackToCourseName.get(tKey) || sub.track_key;
    return {
      ...sub,
      source_table: 'course_subjects',
      course_code: courseCode,
      section_code: String(sub.section_key || '').trim(),
      subject_name: String(sub.subject_name || '').trim(),
      year_semester: String(sub.semester || 'General / All Semesters').trim(),
      credits: sub.credit_hours ?? null,
    };
  });

  res.writeHead(200, { 'Content-Type': 'application/json' });
  res.end(
    JSON.stringify({
      courses,
      sections,
      subjects,
    })
  );
};

/**
 * Unified HTTP and Vercel Serverless request handler.
 * Applies CORS headers, installs a safety timeout guard so requests never stay
 * stuck in `(pending)`, initializes PostgreSQL, and delegates domain routes.
 *
 * @param {import('http').IncomingMessage} req - Incoming HTTP request
 * @param {import('http').ServerResponse} res - Outgoing HTTP response
 * @returns {Promise<void>}
 */
const requestHandler = async (req, res) => {
  applyCorsHeaders(req, res);

  // Respond immediately to CORS preflight checks
  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  // Safety timer: guarantee no HTTP request hangs indefinitely in `(pending)`
  const timeoutTimer = setTimeout(() => {
    if (!res.headersSent && !res.writableEnded) {
      res.writeHead(504, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          error:
            'Server request timed out. Please verify PostgreSQL has no uncommitted locks and try again.',
        })
      );
    }
  }, ROUTE_TIMEOUT_MS);

  const clearRouteTimer = () => clearTimeout(timeoutTimer);
  res.on('finish', clearRouteTimer);
  res.on('close', clearRouteTimer);

  try {
    const protocol = req.headers['x-forwarded-proto'] || 'http';
    const host = req.headers.host || `localhost:${PORT}`;
    const url = new URL(req.url || '/', `${protocol}://${host}`);

    // Fast health-check endpoint before DB query
    if (url.pathname === '/api/health' && req.method === 'GET') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: true, status: 'healthy' }));
      return;
    }

    // Initialize database schema/seed once before database-backed routes
    await ensureDbInitialized();

    // Public active announcements banner endpoint
    if (url.pathname === '/api/announcements' && req.method === 'GET') {
      const annRes = await pool.query(`
        SELECT id, message, is_active, created_at
        FROM announcements
        WHERE is_active = TRUE
        ORDER BY created_at DESC
        LIMIT 20;
      `);
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(annRes.rows));
      return;
    }

    // Local static uploads (`/uploads/*`)
    if (serveStaticUpload(req, res, url.pathname)) {
      return;
    }

    // Public Prayer Request submission & review routes (`/api/prayer-requests`)
    if (await handlePrayerRequestRoutes(req, res, url)) {
      return;
    }

    // Semester Fee & Installment Management routes
    if (url.pathname === '/api/fees' && req.method === 'GET') {
      req.query = Object.fromEntries(url.searchParams.entries());
      attachResponseHelpers(res);
      return getSemesterFees(req, res);
    }

    if (url.pathname === '/api/fees/plan' && req.method === 'POST') {
      req.body = await parseBody(req);
      attachResponseHelpers(res);
      return upsertSemesterFeePlan(req, res);
    }

    if (url.pathname === '/api/fees/seed-4-semesters' && req.method === 'POST') {
      req.body = await parseBody(req);
      attachResponseHelpers(res);
      return seedFourSemesterPlan(req, res);
    }

    if (url.pathname === '/api/fees/installment' && req.method === 'POST') {
      req.body = await parseBody(req);
      attachResponseHelpers(res);
      return recordInstallmentPayment(req, res);
    }

    // Legacy course curriculum endpoint
    if (url.pathname === '/api/course-curriculum' && req.method === 'GET') {
      req.query = Object.fromEntries(url.searchParams.entries());
      attachResponseHelpers(res);
      return getCourseCurriculum(req, res);
    }

    // Normalized flat curriculum catalog (`GET /api/curriculum/catalog`)
    if (url.pathname === '/api/curriculum/catalog' && req.method === 'GET') {
      return handleCurriculumCatalog(res);
    }

    // Complete Curriculum Hierarchy endpoint (`GET /api/curriculum`)
    if (await handleCurriculumRoutes(req, res, url)) return;

    // Modular backend domain route handlers
    if (await handleAuthRoutes(req, res, url, parseBody)) return;
    if (await handleStudentRoutes(req, res, url, parseBody)) return;
    if (await handleAcademicEvaluationRoutes(req, res, url, parseBody)) return;
    if (await handleCampusStayRoutes(req, res, url, parseBody)) return;
    if (await handleExaminationRoutes(req, res, url, parseBody)) return;
    if (await handleFacultyDocumentRoutes(req, res, url, parseBody)) return;
    if (await handleChatbotRoutes(req, res, url, parseBody)) return;

    // Fallback 404 JSON response for unmatched API/server paths
    if (!res.headersSent) {
      res.writeHead(404, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: `API route not found: ${req.method} ${url.pathname}` }));
    }
  } catch (err) {
    console.error('Server request error:', err);
    sendFormattedError(res, err);
  } finally {
    clearRouteTimer();
  }
};

// Prevent unhandled stream/Multer errors from crashing the local server process
process.on('uncaughtException', (err) => {
  console.error('Uncaught exception in server:', err);
});

process.on('unhandledRejection', (reason) => {
  console.error('Unhandled rejection in server:', reason);
});

// Start local HTTP server only when executed directly (`node server.js`)
if (require.main === module) {
  const server = http.createServer(requestHandler);
  server.listen(PORT, () => {
    console.log(`CBC Manager API server running on http://localhost:${PORT}`);
    // Warm up database initialization asynchronously on startup
    ensureDbInitialized()
      .then(() => console.log('PostgreSQL database schema & seed ready.'))
      .catch((err) => console.error('Initial DB warmup failed:', err.message));
  });
}

// Export request handler for Vercel Serverless Functions (`api/index.js`)
module.exports = requestHandler;