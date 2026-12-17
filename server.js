/**
 * ============================================================================
 * @file server.js
 * @description CBC Student Manager & Exam Portal — Main Server Entry Point
 *
 * Responsibilities:
 *  - Runs standalone locally (`node server.js`) and as a Serverless Function
 *    on Vercel via `api/index.js`.
 *  - Configures CORS (including PATCH for batch status toggles), request
 *    timeouts, JSON body parsing (up to 120 MB to support single/multiple
 *    30–35 MB Base64 PDF/video proofs), and secure static file serving for
 *    `/uploads/*`.
 *  - Performs lazy, timeout-guarded PostgreSQL schema & seed initialization
 *    (`initDatabase`, `ensurePrayerRequestsTable`, and
 *    `ensureBatchesSchemaAndSeed`).
 *  - Delegates domain-specific API endpoints to modular `./backend/*` handlers.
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
const {
  ensureBatchesSchemaAndSeed,
  handleBatchRoutes,
} = require('./backend/batches');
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

// Load local .env / .env.local automatically when running outside Vercel
if (!process.env.VERCEL) {
  try {
    require('dotenv').config({ path: '.env.local' });
    require('dotenv').config();
  } catch {
    // Fallback if dotenv is not installed; use `node --env-file=.env server.js`
  }
}

const PORT = Number(process.env.API_PORT || 5000);
const IS_VERCEL = Boolean(process.env.VERCEL);
// Vercel enforces a 4.5 MB payload cap and 10s default Hobby timeout
const MAX_BODY_BYTES = Number(
  process.env.MAX_BODY_BYTES || (IS_VERCEL ? 4.5 * 1024 * 1024 : 120 * 1024 * 1024)
);
const ROUTE_TIMEOUT_MS = Number(
  process.env.ROUTE_TIMEOUT_MS || (IS_VERCEL ? 9000 : 60000)
);
const DB_INIT_TIMEOUT_MS = Number(process.env.DB_INIT_TIMEOUT_MS || 4500);

const ALLOWED_ORIGINS = String(process.env.ALLOWED_ORIGINS || '')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

// ============================================================================
// Database Initialization (Singleton Promise with Cold-Start Timeout Guard)
// ============================================================================

let dbInitPromise = null;
let isDbInitialized = false;

const ensureDbInitialized = () => {
  if (isDbInitialized) return Promise.resolve();

  if (!dbInitPromise) {
    dbInitPromise = Promise.race([
      (async () => {
        await initDatabase();
        await ensurePrayerRequestsTable();
        await ensureBatchesSchemaAndSeed();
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

// ============================================================================
// Request & Response Utilities
// ============================================================================

/**
 * Reads and parses a JSON request body up to `MAX_BODY_BYTES` without abruptly
 * resetting the TCP socket (`req.destroy()`), allowing a clean HTTP 413 JSON
 * response with CORS headers if the limit is ever exceeded.
 *
 * @param {import('http').IncomingMessage} req
 * @returns {Promise<Object>}
 */
const parseBody = (req) =>
  new Promise((resolve, reject) => {
    const chunks = [];
    let totalBytes = 0;
    let limitExceeded = false;

    req.on('data', (chunk) => {
      const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      totalBytes += buf.length;

      if (totalBytes > MAX_BODY_BYTES) {
        limitExceeded = true;
        chunks.length = 0; // Free buffered memory immediately while draining stream
        return;
      }

      if (!limitExceeded) {
        chunks.push(buf);
      }
    });

    req.on('end', () => {
      if (limitExceeded) {
        const limitMb = Math.round(MAX_BODY_BYTES / (1024 * 1024));
        const err = new Error(
          `Request payload exceeds the ${limitMb} MB maximum size limit.`
        );
        err.code = 'LIMIT_FILE_SIZE';
        err.statusCode = 413;
        reject(err);
        return;
      }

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

const attachResponseHelpers = (res) => {
  res.status = (code) => {
    res.statusCode = code;
    return res;
  };
  res.json = (data) => {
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
    res.setHeader('Vary', 'Origin');
  } else if (!origin) {
    res.setHeader('Access-Control-Allow-Origin', ALLOWED_ORIGINS[0]);
  }

  // PATCH included for admin batch active/closed toggles
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
};

const serveStaticUpload = (res, pathname) => {
  if (!pathname.startsWith('/uploads/')) return false;

  let decodedRelative = '';
  try {
    decodedRelative = decodeURIComponent(pathname.replace(/^\/uploads\//, ''));
  } catch {
    res.writeHead(400, {
      'Content-Type': 'application/json',
      'X-Content-Type-Options': 'nosniff',
    });
    res.end(JSON.stringify({ error: 'Invalid upload path encoding' }));
    return true;
  }

  const normalizedRoot = path.resolve(UPLOADS_DIR);
  const candidatePath = path.resolve(normalizedRoot, decodedRelative);

  if (
    candidatePath !== normalizedRoot &&
    !candidatePath.startsWith(`${normalizedRoot}${path.sep}`)
  ) {
    res.writeHead(403, {
      'Content-Type': 'application/json',
      'X-Content-Type-Options': 'nosniff',
    });
    res.end(JSON.stringify({ error: 'Invalid upload file path' }));
    return true;
  }

  if (!fs.existsSync(candidatePath) || !fs.statSync(candidatePath).isFile()) {
    res.writeHead(404, {
      'Content-Type': 'application/json',
      'X-Content-Type-Options': 'nosniff',
    });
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
    '.mp4': 'video/mp4',
    '.webm': 'video/webm',
    '.doc': 'application/msword',
    '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  };

  res.writeHead(200, {
    'Content-Type': mimeMap[ext] || 'application/octet-stream',
    'X-Content-Type-Options': 'nosniff',
  });
  fs.createReadStream(candidatePath).pipe(res);
  return true;
};

const sendFormattedError = (res, err) => {
  if (err?.code === 'LIMIT_FILE_SIZE') {
    const limitLabel =
      err.field === 'aadhar_card'
        ? '5 MB'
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
        field: err.field || null,
      })
    );
    return;
  }

  if (err?.name === 'MulterError') {
    if (!res.headersSent) {
      res.writeHead(400, {
        'Content-Type': 'application/json',
        'X-Content-Type-Options': 'nosniff',
      });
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

  if (err?.code === '23505') {
    statusCode = 409;
    message = err.detail || 'A record with these unique values already exists.';
  } else if (err?.code === '22P02') {
    statusCode = 400;
    message = 'Invalid input format for database field.';
  } else if (
    err?.code === '57014' ||
    err?.code === 'ETIMEDOUT' ||
    err?.code === 'ECONNREFUSED'
  ) {
    statusCode = 504;
    message =
      'Database connection or query timed out. Verify PostgreSQL is running with no open locks.';
  }

  if (!res.headersSent) {
    res.writeHead(statusCode, {
      'Content-Type': 'application/json',
      'X-Content-Type-Options': 'nosniff',
    });
  }
  res.end(JSON.stringify({ error: message }));
};

// ============================================================================
// Main HTTP Request Router
// ============================================================================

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
      res.writeHead(504, {
        'Content-Type': 'application/json',
        'X-Content-Type-Options': 'nosniff',
      });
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

    if (url.pathname === '/api/health' && req.method === 'GET') {
      res.writeHead(200, {
        'Content-Type': 'application/json',
        'X-Content-Type-Options': 'nosniff',
      });
      res.end(JSON.stringify({ ok: true, status: 'healthy' }));
      return;
    }

    await ensureDbInitialized();
    if (isTimedOut) return;

    if (url.pathname === '/api/announcements' && req.method === 'GET') {
      const annRes = await pool.query(`
        SELECT id, message, is_active, created_at
        FROM announcements
        WHERE is_active = TRUE
        ORDER BY created_at DESC
        LIMIT 20;
      `);
      if (isTimedOut) return;
      res.writeHead(200, {
        'Content-Type': 'application/json',
        'X-Content-Type-Options': 'nosniff',
      });
      res.end(JSON.stringify(annRes.rows));
      return;
    }

    if (serveStaticUpload(res, url.pathname)) return;

    if (await handlePrayerRequestRoutes(req, res, url, parseBody)) return;
    if (isTimedOut) return;

    // Fee Payments & Semester Fee Plan Routes
    if (url.pathname === '/api/fees' && req.method === 'GET') {
      req.query = Object.fromEntries(url.searchParams.entries());
      attachResponseHelpers(res);
      return await Promise.resolve(getSemesterFees(req, res));
    }

    if (url.pathname === '/api/fees/plan' && req.method === 'POST') {
      req.body = await parseBody(req);
      attachResponseHelpers(res);
      return await Promise.resolve(upsertSemesterFeePlan(req, res));
    }

    if (url.pathname === '/api/fees/seed-4-semesters' && req.method === 'POST') {
      req.body = await parseBody(req);
      attachResponseHelpers(res);
      return await Promise.resolve(seedFourSemesterPlan(req, res));
    }

    if (url.pathname === '/api/fees/installment' && req.method === 'POST') {
      req.body = await parseBody(req);
      attachResponseHelpers(res);
      return await Promise.resolve(recordInstallmentPayment(req, res));
    }

    if (url.pathname === '/api/course-curriculum' && req.method === 'GET') {
      req.query = Object.fromEntries(url.searchParams.entries());
      attachResponseHelpers(res);
      return await Promise.resolve(getCourseCurriculum(req, res));
    }

    // Domain Module Routers
    if (await handleBatchRoutes(req, res, url, parseBody)) return;
    if (await handleCurriculumRoutes(req, res, url)) return;
    if (await handleAuthRoutes(req, res, url, parseBody)) return;
    if (await handleStudentRoutes(req, res, url, parseBody)) return;
    if (await handleAcademicEvaluationRoutes(req, res, url, parseBody)) return;
    if (await handleCampusStayRoutes(req, res, url, parseBody)) return;
    if (await handleExaminationRoutes(req, res, url, parseBody)) return;
    if (await handleFacultyDocumentRoutes(req, res, url, parseBody)) return;
    if (await handleChatbotRoutes(req, res, url, parseBody)) return;

    if (!res.headersSent) {
      res.writeHead(404, {
        'Content-Type': 'application/json',
        'X-Content-Type-Options': 'nosniff',
      });
      res.end(
        JSON.stringify({ error: `API route not found: ${req.method} ${url.pathname}` })
      );
    }
  } catch (err) {
    console.error('Server request error:', err);
    if (!isTimedOut) {
      sendFormattedError(res, err);
    }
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

if (require.main === module) {
  const server = http.createServer(requestHandler);
  server.headersTimeout = 65000;
  server.requestTimeout = 65000;
  server.listen(PORT, () => {
    console.log(`CBC Manager API server running on http://localhost:${PORT}`);
    ensureDbInitialized()
      .then(() => console.log('PostgreSQL database schema & seed ready.'))
      .catch((err) => console.error('Initial DB warmup failed:', err.message));
  });
}

module.exports = requestHandler;