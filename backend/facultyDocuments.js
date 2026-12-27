/**
 * ============================================================================
 * @file backend/facultyDocuments.js
 * @description Faculty-only document upload, PostgreSQL storage organized by
 *              Course & Year/Semester, authenticated binary download endpoint,
 *              and Nodemailer SMTP batch email distribution.
 *
 * Updates in this revision:
 *  - Safely strips trailing `\r\n` in `parseMultipartFormData` so binary file
 *    uploads are never truncated.
 *  - Clarified in SMTP email body that direct `/api/.../download` links
 *    require portal login (to avoid confusion with 401 in email clients).
 *  - Returns `404` on `DELETE /api/faculty-documents/:id` when no row matches.
 *  - Enforces strict `faculty`-only RBAC on faculty document management and
 *    batch email routes, and aligns recipient queries with normalized
 *    `course_id` / `batch_id` joins (with legacy column fallback).
 * ============================================================================
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const nodemailer = require('nodemailer');
const { pool } = require('./db');
const { authorizeRoles } = require('./auth');

const UPLOAD_DIR = path.join(__dirname, '..', 'uploads', 'faculty_docs');

const sendJson = (res, statusCode, payload) => {
  if (!res.headersSent) {
    res.writeHead(statusCode, { 'Content-Type': 'application/json' });
  }
  res.end(JSON.stringify(payload));
};

const ensureUploadDir = () => {
  if (!fs.existsSync(UPLOAD_DIR)) {
    fs.mkdirSync(UPLOAD_DIR, { recursive: true });
  }
};

let tableReady = false;
const ensureFacultyDocsTable = async () => {
  if (tableReady) return;
  ensureUploadDir();

  await pool.query(`
    CREATE TABLE IF NOT EXISTS public.faculty_documents (
      id SERIAL PRIMARY KEY,
      title VARCHAR(255) NOT NULL,
      description TEXT,
      course VARCHAR(100) NOT NULL DEFAULT 'ALL',
      year_semester VARCHAR(150) NOT NULL DEFAULT 'General / All Semesters',
      batch VARCHAR(100) NOT NULL DEFAULT 'ALL',
      subject VARCHAR(150),
      whatsapp_group_link TEXT,
      original_filename VARCHAR(255) NOT NULL,
      stored_filename VARCHAR(255) NOT NULL,
      mime_type VARCHAR(150) NOT NULL DEFAULT 'application/octet-stream',
      file_size BIGINT NOT NULL DEFAULT 0,
      uploaded_by_id INTEGER,
      uploaded_by_name VARCHAR(200),
      emailed_count INTEGER NOT NULL DEFAULT 0,
      last_emailed_at TIMESTAMP,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );
  `);

  await pool.query(`
    ALTER TABLE public.faculty_documents
    ADD COLUMN IF NOT EXISTS year_semester VARCHAR(150) NOT NULL DEFAULT 'General / All Semesters';
  `);

  tableReady = true;
};

const parseMultipartFormData = (req) =>
  new Promise((resolve, reject) => {
    const contentType = req.headers['content-type'] || '';
    const boundaryMatch = contentType.match(/boundary=(?:"([^"]+)"|([^;]+))/i);
    if (!boundaryMatch) {
      return reject(new Error('Invalid multipart/form-data boundary.'));
    }

    const boundary = `--${boundaryMatch[1] || boundaryMatch[2]}`;
    const chunks = [];

    req.on('data', (chunk) => chunks.push(chunk));
    req.on('error', (err) => reject(err));
    req.on('end', () => {
      try {
        const buffer = Buffer.concat(chunks);
        const raw = buffer.toString('latin1');
        const parts = raw.split(boundary).slice(1, -1);

        const fields = {};
        let file = null;

        for (const part of parts) {
          const trimmed = part.startsWith('\r\n') ? part.slice(2) : part;
          const headerEndIdx = trimmed.indexOf('\r\n\r\n');
          if (headerEndIdx === -1) continue;

          const headerBlock = trimmed.slice(0, headerEndIdx);
          let bodyLatin1 = trimmed.slice(headerEndIdx + 4);
          if (bodyLatin1.endsWith('\r\n')) {
            bodyLatin1 = bodyLatin1.slice(0, -2);
          }

          const nameMatch = headerBlock.match(/name="([^"]+)"/i);
          if (!nameMatch) continue;
          const fieldName = nameMatch[1];

          const filenameMatch = headerBlock.match(/filename="([^"]*)"/i);
          if (filenameMatch && filenameMatch[1]) {
            const typeMatch = headerBlock.match(/Content-Type:\s*([^\r\n]+)/i);
            const fileBuffer = Buffer.from(bodyLatin1, 'latin1');
            file = {
              fieldName,
              originalFilename: path.basename(filenameMatch[1]),
              mimeType: typeMatch ? typeMatch[1].trim() : 'application/octet-stream',
              buffer: fileBuffer,
              size: fileBuffer.length,
            };
          } else {
            fields[fieldName] = Buffer.from(bodyLatin1, 'latin1').toString('utf8');
          }
        }

        resolve({ fields, file });
      } catch (err) {
        reject(err);
      }
    });
  });

const normalizeCourseCompact = (val) =>
  String(val || '')
    .trim()
    .toUpperCase()
    .replace(/\s+/g, '');

const matchesStudentCourse = (studentCourse, filterCourse) => {
  if (!filterCourse || filterCourse === 'ALL') return true;
  const s = normalizeCourseCompact(studentCourse);
  const f = normalizeCourseCompact(filterCourse);
  if (f === 'M.MIN/M.DIV' || f === 'M.DIV/M.MIN' || f === 'M.MIN' || f === 'M.DIV') {
    return ['M.MIN', 'M.DIV', 'M.MIN/M.DIV', 'M.DIV/M.MIN'].includes(s);
  }
  return s === f;
};

const queryStudentRecipients = async () => {
  try {
    const res = await pool.query(`
      SELECT
        s.id,
        s.first_name,
        s.last_name,
        s.email,
        COALESCE(c.course_name, c.track_key, '') AS course,
        COALESCE(b.name, b.code, '') AS batch
      FROM public.students s
      LEFT JOIN public.courses c ON c.id = s.course_id
      LEFT JOIN public.batches b ON b.id = s.batch_id
      WHERE s.email IS NOT NULL AND TRIM(s.email) <> '' AND s.deleted_at IS NULL
    `);
    return res.rows || [];
  } catch (err) {
    if (err?.code !== '42703' && err?.code !== '42P01') throw err;
    const fallback = await pool.query(`
      SELECT id, first_name, last_name, email, course, batch
      FROM public.students
      WHERE email IS NOT NULL AND TRIM(email) <> ''
    `);
    return fallback.rows || [];
  }
};

const createSmtpTransporter = () => {
  const host = process.env.SMTP_HOST;
  const port = Number(process.env.SMTP_PORT || 465);
  const secure = String(process.env.SMTP_SECURE || 'true').toLowerCase() === 'true';
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;

  if (!host || !user || !pass) {
    throw new Error(
      'SMTP credentials are missing in .env (SMTP_HOST, SMTP_USER, SMTP_PASS).'
    );
  }

  return nodemailer.createTransport({
    host,
    port,
    secure,
    auth: { user, pass },
  });
};

const handleFacultyDocumentRoutes = async (req, res, url, parseBody) => {
  const pathname = url.pathname;
  if (!pathname.startsWith('/api/faculty-documents')) {
    return false;
  }

  try {
    await ensureFacultyDocsTable();

    if (pathname === '/api/faculty-documents' && req.method === 'GET') {
      const authorized = authorizeRoles(req, res, 'faculty');
      if (!authorized) return true;

      const result = await pool.query(
        `SELECT id, title, description, course, year_semester, batch, subject,
                whatsapp_group_link, original_filename, mime_type, file_size,
                uploaded_by_name, emailed_count, last_emailed_at, created_at
         FROM public.faculty_documents
         ORDER BY course ASC, year_semester ASC, created_at DESC`
      );

      sendJson(res, 200, { success: true, documents: result.rows });
      return true;
    }

    if (pathname === '/api/faculty-documents' && req.method === 'POST') {
      const authorized = authorizeRoles(req, res, 'faculty');
      if (!authorized) return true;

      const { fields, file } = await parseMultipartFormData(req);
      if (!file || !file.buffer || file.size === 0) {
        sendJson(res, 400, { error: 'Please select a document file to upload.' });
        return true;
      }

      const maxBytes = 25 * 1024 * 1024;
      if (file.size > maxBytes) {
        sendJson(res, 400, { error: 'File size exceeds 25 MB limit.' });
        return true;
      }

      const title = String(fields.title || file.originalFilename).trim();
      const description = String(fields.description || '').trim();
      const course = String(fields.course || 'ALL').trim();
      const yearSemester = String(
        fields.year_semester || 'General / All Semesters'
      ).trim();
      const batch = String(fields.batch || 'ALL').trim();
      const subject = String(fields.subject || '').trim();
      const whatsappGroupLink = String(fields.whatsapp_group_link || '').trim();

      const ext = path.extname(file.originalFilename);
      const storedFilename = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${ext}`;
      const diskPath = path.join(UPLOAD_DIR, storedFilename);
      await fs.promises.writeFile(diskPath, file.buffer);

      const uploaderName =
        authorized.fullName || authorized.name || authorized.email || 'Faculty';

      const insertRes = await pool.query(
        `INSERT INTO public.faculty_documents (
          title, description, course, year_semester, batch, subject, whatsapp_group_link,
          original_filename, stored_filename, mime_type, file_size,
          uploaded_by_id, uploaded_by_name
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
        RETURNING *`,
        [
          title,
          description,
          course,
          yearSemester,
          batch,
          subject,
          whatsappGroupLink,
          file.originalFilename,
          storedFilename,
          file.mimeType,
          file.size,
          authorized.userId || null,
          uploaderName,
        ]
      );

      sendJson(res, 201, { success: true, document: insertRes.rows[0] });
      return true;
    }

    const downloadMatch = pathname.match(/^\/api\/faculty-documents\/(\d+)\/download$/);
    if (downloadMatch && req.method === 'GET') {
      const authorized = authorizeRoles(req, res, 'faculty', 'admin', 'student');
      if (!authorized) return true;

      const docId = Number(downloadMatch[1]);
      const docRes = await pool.query(
        `SELECT original_filename, stored_filename, mime_type
         FROM public.faculty_documents
         WHERE id = $1 LIMIT 1`,
        [docId]
      );

      if (docRes.rows.length === 0) {
        sendJson(res, 404, { error: 'Document not found.' });
        return true;
      }

      const doc = docRes.rows[0];
      const diskPath = path.join(UPLOAD_DIR, doc.stored_filename);
      if (!fs.existsSync(diskPath)) {
        sendJson(res, 404, { error: 'Uploaded file is missing on server storage.' });
        return true;
      }

      const stat = await fs.promises.stat(diskPath);
      const safeAsciiName = String(doc.original_filename || 'document').replace(
        /[^\x20-\x7E"]/g,
        '_'
      );
      res.writeHead(200, {
        'Content-Type': doc.mime_type || 'application/octet-stream',
        'Content-Length': stat.size,
        'Access-Control-Expose-Headers': 'Content-Disposition',
        'Content-Disposition': `attachment; filename="${safeAsciiName}"; filename*=UTF-8''${encodeURIComponent(
          doc.original_filename
        )}`,
      });
      fs.createReadStream(diskPath).pipe(res);
      return true;
    }

    const emailMatch = pathname.match(/^\/api\/faculty-documents\/(\d+)\/send-email$/);
    if (emailMatch && req.method === 'POST') {
      const authorized = authorizeRoles(req, res, 'faculty');
      if (!authorized) return true;

      const docId = Number(emailMatch[1]);
      const body = await parseBody(req);

      const docRes = await pool.query(
        `SELECT * FROM public.faculty_documents WHERE id = $1 LIMIT 1`,
        [docId]
      );
      if (docRes.rows.length === 0) {
        sendJson(res, 404, { error: 'Document not found.' });
        return true;
      }
      const doc = docRes.rows[0];

      const targetCourse = String(body.course || doc.course || 'ALL').trim();
      const targetBatch = String(body.batch || doc.batch || 'ALL').trim();
      const customMessage = String(body.customMessage || doc.description || '').trim();
      const attachFile = body.attachFile !== false;

      const studentRows = await queryStudentRecipients();

      const recipients = studentRows
        .filter((stu) => matchesStudentCourse(stu.course, targetCourse))
        .filter(
          (stu) =>
            targetBatch === 'ALL' ||
            String(stu.batch || '').trim().toUpperCase() === targetBatch.toUpperCase()
        )
        .map((stu) => String(stu.email).trim())
        .filter((email) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email));

      const uniqueEmails = Array.from(new Set(recipients));
      if (uniqueEmails.length === 0) {
        sendJson(res, 400, {
          error: `No students with valid email addresses found for Course: ${targetCourse}, Batch: ${targetBatch}.`,
        });
        return true;
      }

      const baseUrl =
        process.env.PUBLIC_APP_URL ||
        `${req.headers['x-forwarded-proto'] || 'http'}://${req.headers.host}`;
      const downloadUrl = `${baseUrl}/api/faculty-documents/${doc.id}/download`;

      const transporter = createSmtpTransporter();
      const fromName = process.env.SMTP_FROM_NAME || 'CBC Faculty';
      const diskPath = path.join(UPLOAD_DIR, doc.stored_filename);
      const attachments =
        attachFile && fs.existsSync(diskPath)
          ? [{ filename: doc.original_filename, path: diskPath }]
          : [];

      const subjectLine = `[CBC Study Material] ${doc.title}${doc.subject ? ` — ${doc.subject}` : ''
        }`;

      const textBody = [
        `Dear Students (${targetCourse} • ${doc.year_semester} • Batch: ${targetBatch}),`,
        '',
        `A new study resource has been shared by ${doc.uploaded_by_name || 'Faculty'}:`,
        `• Title: ${doc.title}`,
        `• Year & Semester: ${doc.year_semester}`,
        doc.subject ? `• Subject: ${doc.subject}` : null,
        customMessage ? `\nNotes:\n${customMessage}` : null,
        '',
        `Portal Download Link (sign in required): ${downloadUrl}`,
        attachFile ? '(The document is also attached directly to this email.)' : '',
        '',
        'Blessings,',
        fromName,
      ]
        .filter((line) => line !== null)
        .join('\n');

      await transporter.sendMail({
        from: `"${fromName}" <${process.env.SMTP_USER}>`,
        to: process.env.SMTP_USER,
        bcc: uniqueEmails,
        subject: subjectLine,
        text: textBody,
        attachments,
      });

      const updateRes = await pool.query(
        `UPDATE public.faculty_documents
         SET emailed_count = emailed_count + $1,
             last_emailed_at = NOW()
         WHERE id = $2
         RETURNING *`,
        [uniqueEmails.length, doc.id]
      );

      sendJson(res, 200, {
        success: true,
        sentCount: uniqueEmails.length,
        document: updateRes.rows[0],
        message: `Email sent successfully via SMTP to ${uniqueEmails.length} student(s).`,
      });
      return true;
    }

    const deleteMatch = pathname.match(/^\/api\/faculty-documents\/(\d+)$/);
    if (deleteMatch && req.method === 'DELETE') {
      const authorized = authorizeRoles(req, res, 'faculty');
      if (!authorized) return true;

      const docId = Number(deleteMatch[1]);
      const delRes = await pool.query(
        `DELETE FROM public.faculty_documents WHERE id = $1 RETURNING stored_filename`,
        [docId]
      );

      if (delRes.rows.length === 0) {
        sendJson(res, 404, { error: 'Document not found.' });
        return true;
      }

      const diskPath = path.join(UPLOAD_DIR, delRes.rows[0].stored_filename);
      await fs.promises.unlink(diskPath).catch(() => { });

      sendJson(res, 200, { success: true });
      return true;
    }

    return false;
  } catch (err) {
    console.error('Faculty documents route error:', err);
    sendJson(res, 500, { error: err.message || 'Faculty document operation failed.' });
    return true;
  }
};

module.exports = { handleFacultyDocumentRoutes };