/**
 * ============================================================================
 * @file server.js
 * @description CBC Student Manager & Exam Portal — Main HTTP & Serverless Entry
 *
 *              Responsibilities:
 *              - Runs both standalone locally (`node server.js`) and as a
 *                Vercel Serverless Function via `api/index.js`.
 *              - Applies CORS headers, JSON payload size limits, route-level
 *                timeout guards, and safe static `/uploads/*` file serving.
 *              - Initializes PostgreSQL schema and seed data once per warm
 *                process via `ensureDbInitialized()` (including consolidating
 *                family records into `public.student_family_members` and
 *                dropping any legacy `NOT NULL` constraint on `students.email`).
 *              - Serves `GET /api/admission-statuses` directly with a schema
 *                fallback so the frontend never gets a 404/500 on startup.
 *              - Dispatches requests to modular domain handlers under
 *                `./backend/*`, including `PUT /api/students/:id/admit` in
 *                `./backend/studentAdmitRoute` and `PUT /api/students/:id` in
 *                `./backend/studentDetails`.
 * ============================================================================
 */

const http = require('http');
const fs = require('fs');
const path = require('path');
const { URL } = require('url');

const { pool, initDatabase, UPLOADS_DIR } = require('./backend/db');
const {
  ensurePrayerRequestsTable,
  handlePrayerRequestRoutes,
} = require('./backend/prayerRequests');
const {
  ensureBatchesSchemaAndSeed,
  handleBatchRoutes,
} = require('./backend/batches');
const { handleAuthRoutes } = require('./backend/auth');
const { handleStudentAdmitRoute } = require('./backend/studentAdmitRoute');
const { handleStudentRoutes } = require('./backend/studentDetails');
const { handleAcademicEvaluationRoutes } = require('./backend/academicEvaluations');
const { handleCampusStayRoutes } = require('./backend/campusStay');
const { handleExaminationRoutes } = require('./backend/examination');
const { handleCurriculumRoutes } = require('./backend/curriculum');
const { handleFacultyDocumentRoutes } = require('./backend/facultyDocuments');
const { handleDigitalLibraryRoutes } = require('./backend/digitalLibrary');
const { handleChatbotRoutes } = require('./backend/chatbot');
const {
  getCourseSchedules,
  getSemesterFees,
  upsertSemesterFeePlan,
  seedFourSemesterPlan,
  recordInstallmentPayment,
  getCourseCurriculum,
} = require('./backend/feePayments');

if (!process.env.VERCEL) {
  try {
    require('dotenv').config({ path: '.env.local' });
    require('dotenv').config();
  } catch {
    // Fallback if dotenv is not installed
  }
}

const PORT = Number(process.env.API_PORT || 5000);
const IS_VERCEL = Boolean(process.env.VERCEL);

const MAX_BODY_BYTES = Number(
  process.env.MAX_BODY_BYTES || (IS_VERCEL ? 4.5 * 1024 * 1024 : 120 * 1024 * 1024)
);
const ROUTE_TIMEOUT_MS = Number(
  process.env.ROUTE_TIMEOUT_MS || (IS_VERCEL ? 9000 : 60000)
);
const DB_INIT_TIMEOUT_MS = Number(
  process.env.DB_INIT_TIMEOUT_MS || (IS_VERCEL ? 8000 : 10000)
);

const ALLOWED_ORIGINS = String(process.env.ALLOWED_ORIGINS || '')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

let dbInitPromise = null;
let isDbInitialized = false;

const ensureDbInitialized = () => {
  if (isDbInitialized) return Promise.resolve();

  if (!dbInitPromise) {
    let initTimerId = null;
    dbInitPromise = Promise.race([
      (async () => {
        await initDatabase();
        await ensurePrayerRequestsTable();
        await ensureBatchesSchemaAndSeed();
      })(),
      new Promise((_, reject) => {
        initTimerId = setTimeout(() => {
          const timeoutErr = new Error(
            'Database schema initialization timed out. Check PostgreSQL connectivity or open pgAdmin locks.'
          );
          timeoutErr.statusCode = 504;
          reject(timeoutErr);
        }, DB_INIT_TIMEOUT_MS);
      }),
    ])
      .then(() => {
        isDbInitialized = true;
      })
      .catch((err) => {
        dbInitPromise = null;
        throw err;
      })
      .finally(() => {
        if (initTimerId) clearTimeout(initTimerId);
      });
  }

  return dbInitPromise;
};

const isMultipartRequest = (req) => {
  const contentType = String(req.headers['content-type'] || '').toLowerCase();
  return contentType.includes('multipart/form-data');
};

const parseBody = (req) =>
  new Promise((resolve, reject) => {
    if (isMultipartRequest(req)) return resolve({});

    const chunks = [];
    let totalBytes = 0;
    let limitExceeded = false;
    let settled = false;

    const fail = (err) => {
      if (settled) return;
      settled = true;
      reject(err);
    };

    const succeed = (val) => {
      if (settled) return;
      settled = true;
      resolve(val);
    };

    req.on('data', (chunk) => {
      if (settled) return;
      const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      totalBytes += buf.length;
      if (totalBytes > MAX_BODY_BYTES) {
        limitExceeded = true;
        chunks.length = 0;
        return;
      }
      if (!limitExceeded) chunks.push(buf);
    });

    req.on('end', () => {
      if (limitExceeded) {
        const limitMb = Math.round(MAX_BODY_BYTES / (1024 * 1024));
        const err = new Error(`Request payload exceeds the ${limitMb} MB maximum size limit.`);
        err.code = 'FUNCTION_PAYLOAD_TOO_LARGE';
        err.statusCode = 413;
        return fail(err);
      }

      if (totalBytes === 0) return succeed({});
      const raw = Buffer.concat(chunks, totalBytes).toString('utf8').trim();
      if (!raw) return succeed({});

      try {
        succeed(JSON.parse(raw));
      } catch {
        const err = new Error('Invalid JSON payload');
        err.statusCode = 400;
        fail(err);
      }
    });

    req.on('error', fail);
  });

const attachResponseHelpers = (res, isTimedOutRef) => {
  res.status = (code) => {
    res.statusCode = code;
    return res;
  };
  res.json = (data) => {
    if (isTimedOutRef?.() || res.writableEnded) return;
    if (!res.headersSent) {
      res.writeHead(res.statusCode || 200, {
        'Content-Type': 'application/json',
        'X-Content-Type-Options': 'nosniff',
      });
    }
    res.end(JSON.stringify(data));
  };
};

const applyCorsHeaders = (req, res) => {
  const origin = req.headers.origin;
  if (ALLOWED_ORIGINS.length === 0) {
    res.setHeader('Access-Control-Allow-Origin', '*');
  } else if (origin && ALLOWED_ORIGINS.includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Credentials', 'true');
    res.setHeader('Vary', 'Origin');
  } else if (!origin && ALLOWED_ORIGINS[0]) {
    res.setHeader('Access-Control-Allow-Origin', ALLOWED_ORIGINS[0]);
  }
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
};

const serveStaticUpload = (res, pathname) => {
  if (!pathname.startsWith('/uploads/')) return false;

  let decodedRelative = '';
  try {
    decodedRelative = decodeURIComponent(pathname.replace(/^\/uploads\//, ''));
  } catch {
    if (!res.headersSent && !res.writableEnded) {
      res.writeHead(400, { 'Content-Type': 'application/json', 'X-Content-Type-Options': 'nosniff' });
      res.end(JSON.stringify({ error: 'Invalid upload path encoding' }));
    }
    return true;
  }

  const normalizedRoot = path.resolve(UPLOADS_DIR);
  const candidatePath = path.resolve(normalizedRoot, decodedRelative);

  if (candidatePath !== normalizedRoot && !candidatePath.startsWith(`${normalizedRoot}${path.sep}`)) {
    if (!res.headersSent && !res.writableEnded) {
      res.writeHead(403, { 'Content-Type': 'application/json', 'X-Content-Type-Options': 'nosniff' });
      res.end(JSON.stringify({ error: 'Invalid upload file path' }));
    }
    return true;
  }

  if (!fs.existsSync(candidatePath) || !fs.statSync(candidatePath).isFile()) {
    if (!res.headersSent && !res.writableEnded) {
      res.writeHead(404, { 'Content-Type': 'application/json', 'X-Content-Type-Options': 'nosniff' });
      res.end(JSON.stringify({ error: 'Uploaded file not found' }));
    }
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
    '.mp4': 'video/mp4',
    '.webm': 'video/webm',
    '.doc': 'application/msword',
    '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  };

  if (!res.headersSent && !res.writableEnded) {
    res.writeHead(200, {
      'Content-Type': mimeMap[ext] || 'application/octet-stream',
      'X-Content-Type-Options': 'nosniff',
    });
    fs.createReadStream(candidatePath).pipe(res);
  }
  return true;
};

const sendFormattedError = (res, err) => {
  if (res.writableEnded || res.destroyed) return;

  if (err?.code === 'LIMIT_FILE_SIZE' || err?.code === 'FUNCTION_PAYLOAD_TOO_LARGE') {
    const isSupportingDoc =
      err.field === 'supporting_document' ||
      err.field === 'aadhar_card' ||
      err.field === 'education_document';
    const isPhoto = err.field === 'photo';

    const limitLabel = isPhoto
      ? '1 MB'
      : isSupportingDoc
        ? '4 MB'
        : `${Math.round(MAX_BODY_BYTES / (1024 * 1024))} MB`;

    if (!res.headersSent) {
      res.writeHead(413, {
        'Content-Type': 'application/json',
        'X-Content-Type-Options': 'nosniff',
      });
    }
    res.end(
      JSON.stringify({
        error: `Uploaded payload exceeds the ${limitLabel} maximum size limit.`,
        code: 'FUNCTION_PAYLOAD_TOO_LARGE',
        field: err.field || null,
      })
    );
    return;
  }

  if (err?.name === 'MulterError') {
    if (!res.headersSent) {
      res.writeHead(400, { 'Content-Type': 'application/json', 'X-Content-Type-Options': 'nosniff' });
    }
    res.end(JSON.stringify({ error: `File upload error: ${err.message}`, field: err.field || null }));
    return;
  }

  let statusCode = err?.statusCode || 500;
  let message = err?.message || 'Internal server error';

  if (err?.code === '23505') {
    statusCode = 409;
    message = err.detail || 'A record with these unique values already exists.';
  } else if (err?.code === '23503') {
    statusCode = 409;
    message = err.detail || 'Referenced record does not exist or cannot be linked.';
  } else if (err?.code === '22P02') {
    statusCode = 400;
    message = 'Invalid input format for database field.';
  } else if (
    err?.code === '57014' ||
    err?.code === 'ETIMEDOUT' ||
    err?.code === 'ECONNREFUSED'
  ) {
    statusCode = 504;
    message = 'Database connection or query timed out. Verify PostgreSQL is running with no open locks.';
  }

  if (!res.headersSent) {
    res.writeHead(statusCode, { 'Content-Type': 'application/json', 'X-Content-Type-Options': 'nosniff' });
  }
  res.end(JSON.stringify({ error: message }));
};

const requestHandler = async (req, res) => {
  applyCorsHeaders(req, res);

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  let isTimedOut = false;
  const timeoutTimer = setTimeout(() => {
    isTimedOut = true;
    if (!res.headersSent && !res.writableEnded) {
      res.writeHead(504, { 'Content-Type': 'application/json', 'X-Content-Type-Options': 'nosniff' });
      res.end(
        JSON.stringify({
          error: 'Server request timed out. Please verify PostgreSQL has no uncommitted locks and try again.',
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

    if (url.pathname === '/api/health' && req.method === 'GET') {
      if (!res.headersSent && !res.writableEnded) {
        res.writeHead(200, { 'Content-Type': 'application/json', 'X-Content-Type-Options': 'nosniff' });
        res.end(JSON.stringify({ ok: true, status: 'healthy' }));
      }
      return;
    }

    await ensureDbInitialized();
    if (isTimedOut || res.writableEnded) return;

    if (url.pathname === '/api/announcements' && req.method === 'GET') {
      let annRes;
      try {
        annRes = await pool.query(`
          SELECT id, message, is_active, created_at
          FROM public.announcements
          WHERE COALESCE(is_active, TRUE) = TRUE
            AND deleted_at IS NULL
          ORDER BY created_at DESC
          LIMIT 20;
        `);
      } catch (annErr) {
        if (annErr?.code === '42703') {
          annRes = await pool.query(`
            SELECT id, message, is_active, created_at
            FROM public.announcements
            WHERE COALESCE(is_active, TRUE) = TRUE
            ORDER BY created_at DESC
            LIMIT 20;
          `);
        } else {
          throw annErr;
        }
      }
      if (isTimedOut || res.writableEnded) return;
      if (!res.headersSent) {
        res.writeHead(200, { 'Content-Type': 'application/json', 'X-Content-Type-Options': 'nosniff' });
      }
      res.end(JSON.stringify(annRes.rows || []));
      return;
    }

    if (url.pathname === '/api/admission-statuses' && req.method === 'GET') {
      let statusRes;
      try {
        statusRes = await pool.query(`
          SELECT id, code, label_en, label_te, description, badge_variant,
                 step_order, can_access_portal, can_take_exam, is_read_only,
                 is_terminal, is_active
          FROM public.admission_statuses
          WHERE COALESCE(is_active, TRUE) = TRUE
          ORDER BY step_order ASC, id ASC
        `);
      } catch (statusErr) {
        if (statusErr?.code === '42703') {
          statusRes = await pool.query(`
            SELECT id, code, label_en, label_te, description, badge_variant,
                   can_access_portal, can_take_exam, is_read_only
            FROM public.admission_statuses
            ORDER BY id ASC
          `);
        } else {
          throw statusErr;
        }
      }
      if (isTimedOut || res.writableEnded) return;
      if (!res.headersSent) {
        res.writeHead(200, {
          'Content-Type': 'application/json',
          'X-Content-Type-Options': 'nosniff',
        });
      }
      res.end(JSON.stringify(statusRes.rows || []));
      return;
    }

    if (serveStaticUpload(res, url.pathname)) return;

    if (await handlePrayerRequestRoutes(req, res, url, parseBody)) return;
    if (isTimedOut || res.writableEnded) return;

    if (url.pathname === '/api/fees/schedules' && req.method === 'GET') {
      req.query = Object.fromEntries(url.searchParams.entries());
      attachResponseHelpers(res, () => isTimedOut);
      return await Promise.resolve(getCourseSchedules(req, res, url));
    }

    if (url.pathname === '/api/fees' && req.method === 'GET') {
      req.query = Object.fromEntries(url.searchParams.entries());
      attachResponseHelpers(res, () => isTimedOut);
      return await Promise.resolve(getSemesterFees(req, res, url));
    }

    if (url.pathname === '/api/fees/plan' && req.method === 'POST') {
      req.body = await parseBody(req);
      attachResponseHelpers(res, () => isTimedOut);
      return await Promise.resolve(upsertSemesterFeePlan(req, res, url, parseBody));
    }

    if (url.pathname === '/api/fees/seed-4-semesters' && req.method === 'POST') {
      req.body = await parseBody(req);
      attachResponseHelpers(res, () => isTimedOut);
      return await Promise.resolve(seedFourSemesterPlan(req, res, url, parseBody));
    }

    if (url.pathname === '/api/fees/installment' && req.method === 'POST') {
      req.body = await parseBody(req);
      attachResponseHelpers(res, () => isTimedOut);
      return await Promise.resolve(recordInstallmentPayment(req, res, url, parseBody));
    }

    if (url.pathname === '/api/course-curriculum' && req.method === 'GET') {
      req.query = Object.fromEntries(url.searchParams.entries());
      attachResponseHelpers(res, () => isTimedOut);
      return await Promise.resolve(getCourseCurriculum(req, res, url));
    }

    if (await handleDigitalLibraryRoutes(req, res, url)) return;
    if (await handleBatchRoutes(req, res, url, parseBody)) return;
    // Register /api/course-curriculum before handleCurriculumRoutes so feePayments owns it
    if (await handleCurriculumRoutes(req, res, url)) return;
    if (await handleAuthRoutes(req, res, url, parseBody)) return;
    // Register /api/students/:id/admit before generic /api/students routes
    if (await handleStudentAdmitRoute(req, res, url, parseBody)) return;
    if (await handleStudentRoutes(req, res, url, parseBody)) return;
    if (await handleAcademicEvaluationRoutes(req, res, url, parseBody)) return;
    if (await handleCampusStayRoutes(req, res, url, parseBody)) return;
    if (await handleExaminationRoutes(req, res, url, parseBody)) return;
    if (await handleFacultyDocumentRoutes(req, res, url, parseBody)) return;
    if (await handleChatbotRoutes(req, res, url, parseBody)) return;

    if (!res.headersSent && !res.writableEnded) {
      res.writeHead(404, { 'Content-Type': 'application/json', 'X-Content-Type-Options': 'nosniff' });
      res.end(JSON.stringify({ error: `API route not found: ${req.method} ${url.pathname}` }));
    }
  } catch (err) {
    console.error('Server request error:', err);
    if (!isTimedOut && !res.writableEnded) sendFormattedError(res, err);
  } finally {
    clearRouteTimer();
  }
};

process.on('uncaughtException', (err) => {
  console.error('Uncaught exception in server:', err);
});

process.on('unhandledRejection', (reason) => {
  console.error('Unhandled rejection in server:', reason);
});

if (require.main === module) {
  const server = http.createServer(requestHandler);
  server.headersTimeout = 65000;
  server.requestTimeout = 65000;
  server.on('error', (err) => {
    console.error('HTTP server error:', err);
  });
  server.listen(PORT, () => {
    console.log(`CBC Manager API server running on http://localhost:${PORT}`);
    ensureDbInitialized()
      .then(() => console.log('PostgreSQL database schema & seed ready.'))
      .catch((err) => console.error('Initial DB warmup failed:', err.message));
  });
}

module.exports = requestHandler;