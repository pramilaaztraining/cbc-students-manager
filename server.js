/**
 * ============================================================================
 * @file server.js
 * @description CBC Student Manager & Exam Portal — Main Server Entry Point
 *
 * Responsibilities:
 *  - Runs standalone locally (`node server.js`) and as a Serverless Function
 *    on Vercel via `api/index.js`.
 *  - Configures CORS, request timeouts, JSON body parsing (up to 25 MB),
 *    and secure static file serving for `/uploads/*`.
 *  - Performs lazy, timeout-guarded PostgreSQL schema & seed initialization
 *    (`initDatabase` and `ensurePrayerRequestsTable`).
 *  - Delegates domain-specific API endpoints to modular `./backend/*` handlers:
 *      • `./backend/prayerRequests`      -> POST / GET /api/prayer-requests
 *      • `./backend/feePayments`         -> GET / POST /api/fees* & /api/course-curriculum
 *      • `./backend/curriculum`          -> GET /api/curriculum & /api/curriculum/catalog
 *      • `./backend/auth`                -> /api/auth/*
 *      • `./backend/studentDetails`      -> /api/students/*
 *      • `./backend/academicEvaluations` -> /api/evaluations/*
 *      • `./backend/campusStay`          -> /api/campus-stay/*
 *      • `./backend/examination`         -> /api/exams/*
 *      • `./backend/facultyDocuments`    -> /api/faculty-documents/*
 *      • `./backend/chatbot`             -> /api/chatbot/*
 * ============================================================================
 */

const http = require('http');
const fs = require('fs');
const path = require('path');
const { URL } = require('url');

// Database pool, schema initializer, and local uploads directory path
const { pool, initDatabase, UPLOADS_DIR } = require('./backend/db');

// Modular domain route handlers
const {
  ensurePrayerRequestsTable,
  handlePrayerRequestRoutes,
} = require('./backend/prayerRequests');
const { handleAuthRoutes } = require('./backend/auth');
const { handleStudentRoutes } = require('./backend/studentDetails');
const { handleAcademicEvaluationRoutes } = require('./backend/academicEvaluations');
const { handleCampusStayRoutes } = require('./backend/campusStay');
const { handleExaminationRoutes } = require('./backend/examination');
const { handleCurriculumRoutes } = require('./backend/curriculum');
const { handleFacultyDocumentRoutes } = require('./backend/facultyDocuments');
const { handleChatbotRoutes } = require('./backend/chatbot');
const {
  getSemesterFees,
  upsertSemesterFeePlan,
  seedFourSemesterPlan,
  recordInstallmentPayment,
  getCourseCurriculum,
} = require('./backend/feePayments');

// ============================================================================
// Server Configuration & Constants
// ============================================================================

const PORT = Number(process.env.PORT || 5000);
const MAX_BODY_BYTES = 25 * 1024 * 1024; // 25 MB maximum JSON payload size
const ROUTE_TIMEOUT_MS = Number(process.env.ROUTE_TIMEOUT_MS || 12000); // Per-request timeout guard
const DB_INIT_TIMEOUT_MS = Number(process.env.DB_INIT_TIMEOUT_MS || 4500); // Cold-start DB init timeout

// Optional comma-separated allowlist for CORS origins (defaults to '*' when unset)
const ALLOWED_ORIGINS = String(process.env.ALLOWED_ORIGINS || '')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

// ============================================================================
// Database Initialization (Singleton Promise with Cold-Start Timeout Guard)
// ============================================================================

let dbInitPromise = null;
let isDbInitialized = false;

/**
 * Ensures PostgreSQL tables and seed data are initialized once per server
 * lifecycle. Guards against hanging connections or uncommitted pgAdmin locks
 * using `DB_INIT_TIMEOUT_MS`.
 *
 * @returns {Promise<void>}
 */
const ensureDbInitialized = () => {
  if (isDbInitialized) return Promise.resolve();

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
        // Reset promise so subsequent requests can retry initialization
        dbInitPromise = null;
        throw err;
      });
  }

  return dbInitPromise;
};

// ============================================================================
// Request & Response Utilities
// ============================================================================

/**
 * Reads and parses a JSON request body up to `MAX_BODY_BYTES`.
 * Note: Multipart (`multipart/form-data`) file uploads bypass `parseBody`
 * and are parsed directly inside `backend/studentDetails.js` or
 * `backend/facultyDocuments.js`.
 *
 * @param {import('http').IncomingMessage} req
 * @returns {Promise<Object>}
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
      if (totalBytes === 0) return resolve({});
      const raw = Buffer.concat(chunks, totalBytes).toString('utf8').trim();
      if (!raw) return resolve({});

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
 * Attaches Express-style `.status(code)` and `.json(data)` convenience methods
 * to Node's native `http.ServerResponse` for handlers written with Express signatures
 * (such as `backend/feePayments.js`).
 *
 * @param {import('http').ServerResponse} res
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
 * Applies Cross-Origin Resource Sharing (CORS) headers to every incoming request.
 *
 * @param {import('http').IncomingMessage} req
 * @param {import('http').ServerResponse} res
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
 * Serves uploaded student/faculty assets from `UPLOADS_DIR` under `/uploads/*`,
 * enforcing path-traversal protection so files outside `UPLOADS_DIR` cannot be read.
 *
 * @param {import('http').ServerResponse} res
 * @param {string} pathname
 * @returns {boolean} True if the request matched `/uploads/` and was handled.
 */
const serveStaticUpload = (res, pathname) => {
  if (!pathname.startsWith('/uploads/')) return false;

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

  // Prevent directory traversal outside UPLOADS_DIR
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

  res.writeHead(200, { 'Content-Type': mimeMap[ext] || 'application/octet-stream' });
  fs.createReadStream(candidatePath).pipe(res);
  return true;
};

/**
 * Formats upload, validation, PostgreSQL, and timeout errors into consistent
 * JSON HTTP responses.
 *
 * @param {import('http').ServerResponse} res
 * @param {any} err
 */
const sendFormattedError = (res, err) => {
  // File size limit exceeded (5 MB for Aadhaar/ID proof, 25 MB for general files)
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

  // Multer / multipart form parsing errors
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

  let statusCode = err?.statusCode || 500;
  let message = err?.message || 'Internal server error';

  // Map common PostgreSQL SQLSTATE error codes to clear HTTP statuses
  if (err?.code === '23505') {
    // unique_violation
    statusCode = 409;
    message = err.detail || 'A record with these unique values already exists.';
  } else if (err?.code === '22P02') {
    // invalid_text_representation
    statusCode = 400;
    message = 'Invalid input format for database field.';
  } else if (
    err?.code === '57014' || // query_canceled (statement timeout)
    err?.code === 'ETIMEDOUT' ||
    err?.code === 'ECONNREFUSED'
  ) {
    statusCode = 504;
    message =
      'Database connection or query timed out. Verify PostgreSQL is running with no open locks.';
  }

  if (!res.headersSent) {
    res.writeHead(statusCode, { 'Content-Type': 'application/json' });
  }
  res.end(JSON.stringify({ error: message }));
};

// ============================================================================
// Main HTTP Request Router
// ============================================================================

/**
 * Primary HTTP request handler exported for Vercel (`api/index.js`) and
 * bound to `http.createServer` when run directly via Node.
 *
 * @param {import('http').IncomingMessage} req
 * @param {import('http').ServerResponse} res
 */
const requestHandler = async (req, res) => {
  applyCorsHeaders(req, res);

  // Handle CORS preflight requests immediately
  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  // Guard against hung requests so clients receive a clean 504 instead of hanging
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

    // Lightweight liveness check (does not require DB initialization)
    if (url.pathname === '/api/health' && req.method === 'GET') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: true, status: 'healthy' }));
      return;
    }

    // Ensure database schema & seed data are ready before handling data routes
    await ensureDbInitialized();

    // Public active flash announcements banner feed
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

    // Static uploaded files (/uploads/*)
    if (serveStaticUpload(res, url.pathname)) return;

    // Public prayer request submission & admin listing (/api/prayer-requests)
    if (await handlePrayerRequestRoutes(req, res, url, parseBody)) return;

    // ------------------------------------------------------------------------
    // Fee Payments & Semester Fee Plan Routes (`backend/feePayments.js`)
    // ------------------------------------------------------------------------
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

    if (url.pathname === '/api/course-curriculum' && req.method === 'GET') {
      req.query = Object.fromEntries(url.searchParams.entries());
      attachResponseHelpers(res);
      return getCourseCurriculum(req, res);
    }

    // ------------------------------------------------------------------------
    // Domain Module Routers
    // ------------------------------------------------------------------------
    if (await handleCurriculumRoutes(req, res, url)) return;
    if (await handleAuthRoutes(req, res, url, parseBody)) return;
    if (await handleStudentRoutes(req, res, url, parseBody)) return;
    if (await handleAcademicEvaluationRoutes(req, res, url, parseBody)) return;
    if (await handleCampusStayRoutes(req, res, url, parseBody)) return;
    if (await handleExaminationRoutes(req, res, url, parseBody)) return;
    if (await handleFacultyDocumentRoutes(req, res, url, parseBody)) return;
    if (await handleChatbotRoutes(req, res, url, parseBody)) return;

    // Fallback 404 for unmatched API endpoints
    if (!res.headersSent) {
      res.writeHead(404, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({ error: `API route not found: ${req.method} ${url.pathname}` })
      );
    }
  } catch (err) {
    console.error('Server request error:', err);
    sendFormattedError(res, err);
  } finally {
    clearRouteTimer();
  }
};

// ============================================================================
// Process-Level Error Guards & Local Server Startup
// ============================================================================

process.on('uncaughtException', (err) => {
  console.error('Uncaught exception in server:', err);
});

process.on('unhandledRejection', (reason) => {
  console.error('Unhandled rejection in server:', reason);
});

// Start HTTP listener only when executed directly (`node server.js`), not when imported by Vercel
if (require.main === module) {
  const server = http.createServer(requestHandler);
  server.listen(PORT, () => {
    console.log(`CBC Manager API server running on http://localhost:${PORT}`);
    ensureDbInitialized()
      .then(() => console.log('PostgreSQL database schema & seed ready.'))
      .catch((err) => console.error('Initial DB warmup failed:', err.message));
  });
}

module.exports = requestHandler;