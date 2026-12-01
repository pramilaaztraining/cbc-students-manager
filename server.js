/**
 * ============================================================================
 * CBC Student Manager & Exam Portal — Main Server Entry Point
 * ============================================================================
 * Delegates all API routes cleanly to modular scenario files in ./backend/:
 *  - ./backend/db.js                  -> PostgreSQL pool & schema initialization
 *  - ./backend/auth.js                -> Auth, OTP, Guest sessions, RBAC & Admin
 *  - ./backend/studentDetails.js      -> Student Creation, Validation & Self-Edit
 *  - ./backend/academicEvaluations.js -> Academic Evaluations CRUD
 *  - ./backend/campusStay.js          -> Post-Graduation Stay & Calendar CRUD
 *  - ./backend/examination.js         -> Exam Schedules, Questions & Scores
 * ============================================================================
 */

const http = require('http');
const fs = require('fs');
const path = require('path');

const { initDatabase, UPLOAD_ROOT } = require('./backend/db');
const { handleAuthRoutes } = require('./backend/auth');
const { handleStudentRoutes } = require('./backend/studentDetails');
const { handleAcademicEvaluationRoutes } = require('./backend/academicEvaluations');
const { handleCampusStayRoutes } = require('./backend/campusStay');
const { handleExaminationRoutes } = require('./backend/examination');

const ANNOUNCEMENTS_DIR = path.join(
  __dirname,
  'src',
  'assets',
  'images',
  'announcements'
);
fs.mkdirSync(ANNOUNCEMENTS_DIR, { recursive: true });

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

const parseBody = (req) =>
  new Promise((resolve, reject) => {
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

  // Static uploaded student files & announcement assets
  if (url.pathname.startsWith('/uploads/') && req.method === 'GET') {
    if (serveStaticFromRoot(UPLOAD_ROOT, /^\/uploads\/?/, url.pathname, res)) return;
  }

  if (url.pathname.startsWith('/announcements-assets/') && req.method === 'GET') {
    if (
      serveStaticFromRoot(
        ANNOUNCEMENTS_DIR,
        /^\/announcements-assets\/?/,
        url.pathname,
        res,
        { 'Cache-Control': 'no-store' }
      )
    ) {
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

  // Health check
  if (url.pathname === '/' && req.method === 'GET') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ status: 'CBC Modular API Server is running!' }));
    return;
  }

  // Delegate requests to each scenario module in order
  try {
    if (await handleAuthRoutes(req, res, url, parseBody)) return;
    if (await handleStudentRoutes(req, res, url, parseBody)) return;
    if (await handleAcademicEvaluationRoutes(req, res, url, parseBody)) return;
    if (await handleCampusStayRoutes(req, res, url, parseBody)) return;
    if (await handleExaminationRoutes(req, res, url, parseBody)) return;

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