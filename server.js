/**
 * ============================================================================
 * CBC Student Manager & Exam Portal — Main Server Entry Point
 * ============================================================================
 * Delegates all API routes cleanly to modular scenario files in ./backend/:
 *  - ./backend/db.js                  -> PostgreSQL pool, schema & professor-subject seed
 *  - ./backend/auth.js                -> Auth, OTP, Guest sessions, RBAC & Admin
 *  - ./backend/studentDetails.js      -> Student Creation, Validation & Self-Edit
 *  - ./backend/academicEvaluations.js -> Professors, Subjects, Evaluations & Devotions
 *  - ./backend/campusStay.js          -> Post-Graduation Stay & Calendar CRUD
 *  - ./backend/examination.js         -> Exam Schedules, Questions & Scores
 * ============================================================================
 */
const http = require('http');
const fs = require('fs');
const path = require('path');
const { URL } = require('url');

const { pool, initDatabase, UPLOADS_DIR } = require('./backend/db');
const { handleAuthRoutes } = require('./backend/auth');
const { handleStudentRoutes } = require('./backend/studentDetails');
const { handleAcademicEvaluationRoutes } = require('./backend/academicEvaluations');
const { handleCampusStayRoutes } = require('./backend/campusStay');
const { handleExaminationRoutes } = require('./backend/examination');

// Near the top with other route imports:
const { handleChatbotRoutes } = require('./backend/chatbot');

const PORT = process.env.PORT || 5000;

// Ensure DB tables, columns, and professor-subject mappings are initialized once per start
let dbInitPromise = null;
const ensureDbInitialized = () => {
  if (!dbInitPromise) {
    dbInitPromise = initDatabase().catch((err) => {
      dbInitPromise = null;
      throw err;
    });
  }
  return dbInitPromise;
};

// Parse JSON request bodies safely
const parseBody = (req) =>
  new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 15 * 1024 * 1024) {
        reject(new Error('Request payload too large'));
      }
    });
    req.on('end', () => {
      if (!raw || !raw.trim()) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new Error('Invalid JSON payload'));
      }
    });
    req.on('error', reject);
  });

// Serve uploaded files from /uploads/* during local development
const serveStaticUpload = (req, res, pathname) => {
  if (!pathname.startsWith('/uploads/')) return false;

  const safeRelative = pathname.replace(/^\/uploads\//, '').replace(/\.\./g, '');
  const filePath = path.join(UPLOADS_DIR, safeRelative);

  if (!fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
    res.writeHead(404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Uploaded file not found' }));
    return true;
  }

  const ext = path.extname(filePath).toLowerCase();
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
  fs.createReadStream(filePath).pipe(res);
  return true;
};

// Main HTTP / Vercel Serverless request handler
const requestHandler = async (req, res) => {
  // CORS headers for both local dev and cross-origin deployments
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  try {
    await ensureDbInitialized();

    const protocol = req.headers['x-forwarded-proto'] || 'http';
    const host = req.headers.host || 'localhost:5000';
    const url = new URL(req.url, `${protocol}://${host}`);

    // Health check endpoint
    if (url.pathname === '/api/health' && req.method === 'GET') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: true, status: 'healthy' }));
      return;
    }

    // Active flash announcements endpoint (public)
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

    // Static uploaded files
    if (serveStaticUpload(req, res, url.pathname)) return;

    // Modular API route handlers
    if (await handleAuthRoutes(req, res, url, parseBody)) return;
    if (await handleStudentRoutes(req, res, url, parseBody)) return;
    if (await handleAcademicEvaluationRoutes(req, res, url, parseBody)) return;
    if (await handleCampusStayRoutes(req, res, url, parseBody)) return;
    if (await handleExaminationRoutes(req, res, url, parseBody)) return;

    // Inside requestHandler before the 404 fallback:
    if (await handleChatbotRoutes(req, res, url, parseBody)) return;

    // Fallback 404 JSON response
    res.writeHead(404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: `API route not found: ${req.method} ${url.pathname}` }));
  } catch (err) {
    console.error('Server request error:', err);
    if (!res.headersSent) {
      res.writeHead(500, { 'Content-Type': 'application/json' });
    }
    res.end(JSON.stringify({ error: err.message || 'Internal server error' }));
  }
};

// Start standalone HTTP server when run locally (`node server.js` / `npm run dev`)
if (require.main === module) {
  const server = http.createServer(requestHandler);
  server.listen(PORT, () => {
    console.log(`CBC Manager API server running on http://localhost:${PORT}`);
  });
}

// Export handler for Vercel Serverless (@vercel/node)
module.exports = requestHandler;