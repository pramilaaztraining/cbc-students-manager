/**
 * ============================================================================
 * @file backend/digitalLibrary.js
 * @description Authenticated digital library PDF delivery routes.
 *
 * Security controls:
 *  - Verifies Bearer JWT via `authenticateRequest` (401 on missing/invalid).
 *  - Rejects guest/anonymous sessions (403).
 *  - Allows `admin` and `faculty` immediately; for `student`, verifies an
 *    active, approved/admitted record in `students` joined with `admission_statuses`.
 *  - Resolves requested book IDs through a strict allowlist and path-traversal
 *    check against the resolved books directory.
 *  - Attaches stream error handling so mid-flight read failures fail cleanly.
 * ============================================================================
 */

const fs = require('fs');
const path = require('path');
const { pool } = require('./db');
const { authenticateRequest } = require('./auth');

/**
 * Candidate PDF directories in priority order:
 *  1. Explicit `CBC_LIBRARY_BOOKS_DIR` override
 *  2. `storage/books` (recommended non-public location)
 *  3. `public/books` (fallback for existing local setups)
 */
const CANDIDATE_BOOK_DIRS = [
  process.env.CBC_LIBRARY_BOOKS_DIR,
  path.join(__dirname, '..', 'storage', 'books'),
  path.join(__dirname, '..', 'public', 'books'),
].filter(Boolean);

const LIBRARY_BOOKS_DIR = path.resolve(
  CANDIDATE_BOOK_DIRS.find((dir) => fs.existsSync(dir)) || CANDIDATE_BOOK_DIRS[0]
);

/** Allowlisted catalog mapping safe book IDs to server-side PDF filenames. */
const BOOK_CATALOG = Object.freeze({
  'btc-handbook-en': 'CBC_BTC_Handbook_English.pdf',
  'btc-handbook-te': 'CBC_BTC_Handbook_Telugu.pdf',
  'ot-survey': 'CBC_Old_Testament_Survey.pdf',
  'nt-survey': 'CBC_New_Testament_Survey.pdf',
  'evangelism-missions': 'CBC_Evangelism_Missions_Telugu.pdf',
  'homiletics-guide': 'CBC_Hermeneutics_Homiletics.pdf',
});

const ADMITTED_STATUS_CODES = new Set([
  'ADMITTED_FEE_PENDING',
  'ACTIVE_ENROLLED',
  'EXAM_ELIGIBLE',
  'EXAM_COMPLETED',
  'GRADUATION_CLEARED',
  'PASSED_OUT',
]);

/**
 * Confirms whether the authenticated user is staff or an approved student
 * eligible to read/download CBC Digital Library PDFs.
 */
const isApprovedLibraryUser = async (authUser) => {
  if (!authUser || authUser.is_anonymous) return false;

  const role = String(authUser.role || '').toLowerCase();
  if (role === 'admin' || role === 'faculty') return true;
  if (role !== 'student') return false;

  const userId = Number(authUser.userId || authUser.id) || 0;
  const email = String(authUser.email || '').trim().toLowerCase();
  if (userId <= 0 && !email) return false;

  const res = await pool.query(
    `SELECT s.id,
            s.course,
            s.batch,
            s.office_decision,
            s.is_batch_admitted,
            st.code AS admission_status_code,
            st.can_access_portal
     FROM students s
     LEFT JOIN admission_statuses st ON s.admission_status_id = st.id
     WHERE ($1 > 0 AND s.created_by_user_id = $1)
        OR ($2 <> '' AND LOWER(TRIM(COALESCE(s.email, ''))) = $2)
     ORDER BY s.id DESC
     LIMIT 1`,
    [userId, email]
  );

  const student = res.rows[0];
  if (!student) return false;

  const canAccessPortal =
    student.can_access_portal !== undefined
      ? Boolean(student.can_access_portal)
      : true;
  if (!canAccessPortal) return false;

  const statusCode = String(student.admission_status_code || '')
    .trim()
    .toUpperCase();
  const decision = String(student.office_decision || '')
    .trim()
    .toLowerCase();

  return (
    ADMITTED_STATUS_CODES.has(statusCode) ||
    decision === 'approved' ||
    Boolean(student.is_batch_admitted)
  );
};

/**
 * Handles `/api/library/books` and `/api/library/books/:bookId/file`.
 */
const handleDigitalLibraryRoutes = async (req, res, url) => {
  const match = url.pathname.match(/^\/api\/library\/books\/([a-z0-9-]+)\/file$/i);

  if (url.pathname === '/api/library/books' && req.method === 'GET') {
    const authUser = authenticateRequest(req, res);
    if (!authUser) return true;

    const allowed = await isApprovedLibraryUser(authUser);
    if (!allowed) {
      res.writeHead(403, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          error: 'Approved student login is required to access CBC Digital Library.',
        })
      );
      return true;
    }

    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ books: Object.keys(BOOK_CATALOG) }));
    return true;
  }

  if (!match || req.method !== 'GET') return false;

  const authUser = authenticateRequest(req, res);
  if (!authUser) return true;

  const allowed = await isApprovedLibraryUser(authUser);
  if (!allowed) {
    res.writeHead(403, { 'Content-Type': 'application/json' });
    res.end(
      JSON.stringify({
        error: 'Approved student login is required to download or view this PDF.',
      })
    );
    return true;
  }

  const bookId = match[1].toLowerCase();
  const fileName = BOOK_CATALOG[bookId];
  if (!fileName) {
    res.writeHead(404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Requested library book was not found.' }));
    return true;
  }

  // Guard against directory traversal even after allowlist lookup
  const resolvedPath = path.resolve(LIBRARY_BOOKS_DIR, fileName);
  if (
    resolvedPath !== LIBRARY_BOOKS_DIR &&
    !resolvedPath.startsWith(`${LIBRARY_BOOKS_DIR}${path.sep}`)
  ) {
    res.writeHead(403, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Invalid book file path.' }));
    return true;
  }

  if (!fs.existsSync(resolvedPath) || !fs.statSync(resolvedPath).isFile()) {
    res.writeHead(404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Book PDF file is missing on server.' }));
    return true;
  }

  const forceDownload = url.searchParams.get('download') === '1';
  const disposition = forceDownload
    ? `attachment; filename="${fileName}"`
    : `inline; filename="${fileName}"`;

  res.writeHead(200, {
    'Content-Type': 'application/pdf',
    'Content-Disposition': disposition,
    'Cache-Control': 'private, no-store',
    'X-Content-Type-Options': 'nosniff',
  });

  const stream = fs.createReadStream(resolvedPath);
  stream.on('error', (err) => {
    console.error('Digital library PDF stream error:', err);
    if (!res.headersSent && !res.writableEnded) {
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Unable to stream requested PDF.' }));
    } else if (!res.writableEnded) {
      res.destroy();
    }
  });
  stream.pipe(res);
  return true;
};

module.exports = { handleDigitalLibraryRoutes };