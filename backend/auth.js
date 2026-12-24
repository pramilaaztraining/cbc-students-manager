/**
 * ============================================================================
 * @file backend/auth.js
 * @description Authentication, JWT signing/verification, RBAC middleware,
 * guest sessions, registration, login, PostgreSQL-persisted OTP login
 * verification, and password reset OTP delivery & verification.
 *
 * Normalized Schema & Audit Updates:
 *  - Resolves `course` and `batch` via `LEFT JOIN public.courses` and
 *    `LEFT JOIN public.batches` instead of querying dropped `students` columns.
 *  - Reads `office_decision` from `LEFT JOIN public.student_office_reviews`.
 *  - Filters active student lookups with `s.deleted_at IS NULL` to respect
 *    soft-delete columns.
 *
 * Update (2026-12):
 *  - Added `getAuthUser` helper alias over `getOptionalBearerUser` and exported
 *    both `getAuthUser` and `getOptionalBearerUser` to fix the
 *    `getAuthUser is not a function` error in `backend/studentDetails.js`.
 * ============================================================================
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const nodemailer = require('nodemailer');
const { pool } = require('./db');

const DEFAULT_ADMIN_CC_EMAIL = 'pramilaaztraining@gmail.com';
const DEFAULT_FALLBACK_EMAIL = 'pramilaaztraining@gmail.com';
const MAX_OTP_ATTEMPTS = 5;

const ensureEnvLoaded = () => {
  const hasSmtpUser = Boolean(process.env.SMTP_USER || process.env.EMAIL_USER);
  const hasSmtpPass = Boolean(process.env.SMTP_PASS || process.env.EMAIL_PASS);
  if (hasSmtpUser && hasSmtpPass) {
    return;
  }

  const rootDir = path.resolve(__dirname, '..');
  const candidateFiles = ['.env.local', '.env.development', '.env'];

  for (const fileName of candidateFiles) {
    const fullPath = path.join(rootDir, fileName);
    if (!fs.existsSync(fullPath)) continue;

    if (typeof process.loadEnvFile === 'function') {
      try {
        process.loadEnvFile(fullPath);
      } catch {
        // Fallback to manual parser below if needed
      }
    }

    const raw = fs.readFileSync(fullPath, 'utf8');
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eqIdx = trimmed.indexOf('=');
      if (eqIdx <= 0) continue;
      const key = trimmed.slice(0, eqIdx).trim();
      let val = trimmed.slice(eqIdx + 1).trim();
      if (
        (val.startsWith('"') && val.endsWith('"')) ||
        (val.startsWith("'") && val.endsWith("'"))
      ) {
        val = val.slice(1, -1);
      }
      if (!process.env[key]) {
        process.env[key] = val;
      }
    }
  }
};

ensureEnvLoaded();

if (!process.env.JWT_SECRET) {
  console.warn(
    'JWT_SECRET is not set in environment; using fallback development secret. Set JWT_SECRET in production.'
  );
}

const JWT_SECRET =
  process.env.JWT_SECRET || 'cbc_portal_super_secret_key_change_in_prod';

let resetOtpTableReady = false;
let loginOtpTableReady = false;

const parsePositiveId = (rawValue) => {
  if (rawValue === null || rawValue === undefined) return null;
  const str = String(rawValue).trim();
  if (!/^\d+$/.test(str)) return null;
  const num = Number(str);
  return Number.isSafeInteger(num) && num > 0 ? num : null;
};

// Map legacy `user` role rows in public.roles to `student` for RBAC checks
const normalizeRoleName = (role) => {
  const clean = String(role || '').trim().toLowerCase();
  if (clean === 'user') return 'student';
  return clean;
};

const ensureResetOtpTable = async () => {
  if (resetOtpTableReady) return;
  await pool.query(`
    CREATE TABLE IF NOT EXISTS password_reset_otps (
      email TEXT PRIMARY KEY,
      otp TEXT NOT NULL,
      user_id INTEGER,
      role TEXT,
      attempts INTEGER NOT NULL DEFAULT 0,
      expires_at BIGINT NOT NULL,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  await pool.query(`
    ALTER TABLE password_reset_otps
      ADD COLUMN IF NOT EXISTS attempts INTEGER NOT NULL DEFAULT 0;
  `);
  resetOtpTableReady = true;
};

const ensureLoginOtpTable = async () => {
  if (loginOtpTableReady) return;
  await pool.query(`
    CREATE TABLE IF NOT EXISTS login_otps (
      email TEXT PRIMARY KEY,
      otp TEXT NOT NULL,
      user_payload JSONB NOT NULL,
      attempts INTEGER NOT NULL DEFAULT 0,
      expires_at BIGINT NOT NULL,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  await pool.query(`
    ALTER TABLE login_otps
      ADD COLUMN IF NOT EXISTS attempts INTEGER NOT NULL DEFAULT 0;
  `);
  loginOtpTableReady = true;
};

const saveLoginOtpRecord = async ({ email, otp, userPayload, expiresAt }) => {
  await ensureLoginOtpTable();
  await pool.query(
    `INSERT INTO login_otps (email, otp, user_payload, attempts, expires_at, updated_at)
     VALUES ($1, $2, $3::jsonb, 0, $4, NOW())
     ON CONFLICT (email)
     DO UPDATE SET otp = EXCLUDED.otp,
                   user_payload = EXCLUDED.user_payload,
                   attempts = 0,
                   expires_at = EXCLUDED.expires_at,
                   updated_at = NOW()`,
    [email, otp, JSON.stringify(userPayload), expiresAt]
  );
};

const getLoginOtpRecord = async (email) => {
  await ensureLoginOtpTable();
  const res = await pool.query(
    `SELECT email, otp, user_payload, attempts, expires_at
     FROM login_otps
     WHERE email = $1
     LIMIT 1`,
    [email]
  );
  if (res.rows.length === 0) return null;
  const row = res.rows[0];
  return {
    email: row.email,
    otp: String(row.otp || '').trim(),
    userPayload:
      typeof row.user_payload === 'string'
        ? JSON.parse(row.user_payload)
        : row.user_payload || {},
    attempts: Number(row.attempts) || 0,
    expiresAt: Number(row.expires_at),
  };
};

const incrementLoginOtpAttempts = async (email) => {
  await ensureLoginOtpTable();
  const res = await pool.query(
    `UPDATE login_otps
     SET attempts = attempts + 1, updated_at = NOW()
     WHERE email = $1
     RETURNING attempts`,
    [email]
  );
  const attempts = Number(res.rows[0]?.attempts) || MAX_OTP_ATTEMPTS;
  if (attempts >= MAX_OTP_ATTEMPTS) {
    await pool.query(`DELETE FROM login_otps WHERE email = $1`, [email]);
  }
};

const deleteLoginOtpRecord = async (email) => {
  await ensureLoginOtpTable();
  await pool.query(`DELETE FROM login_otps WHERE email = $1`, [email]);
};

const saveResetOtpRecord = async ({ email, otp, userId, role, expiresAt }) => {
  await ensureResetOtpTable();
  await pool.query(
    `INSERT INTO password_reset_otps (email, otp, user_id, role, attempts, expires_at, updated_at)
     VALUES ($1, $2, $3, $4, 0, $5, NOW())
     ON CONFLICT (email)
     DO UPDATE SET otp = EXCLUDED.otp,
                   user_id = EXCLUDED.user_id,
                   role = EXCLUDED.role,
                   attempts = 0,
                   expires_at = EXCLUDED.expires_at,
                   updated_at = NOW()`,
    [email, otp, userId, role, expiresAt]
  );
};

const getResetOtpRecord = async (email) => {
  await ensureResetOtpTable();
  const res = await pool.query(
    `SELECT email, otp, user_id, role, attempts, expires_at
     FROM password_reset_otps
     WHERE email = $1
     LIMIT 1`,
    [email]
  );
  if (res.rows.length === 0) return null;
  const row = res.rows[0];
  return {
    email: row.email,
    otp: String(row.otp || '').trim(),
    userId: row.user_id ? Number(row.user_id) : null,
    role: row.role || null,
    attempts: Number(row.attempts) || 0,
    expiresAt: Number(row.expires_at),
  };
};

const incrementResetOtpAttempts = async (email) => {
  await ensureResetOtpTable();
  const res = await pool.query(
    `UPDATE password_reset_otps
     SET attempts = attempts + 1, updated_at = NOW()
     WHERE email = $1
     RETURNING attempts`,
    [email]
  );
  const attempts = Number(res.rows[0]?.attempts) || MAX_OTP_ATTEMPTS;
  if (attempts >= MAX_OTP_ATTEMPTS) {
    await pool.query(`DELETE FROM password_reset_otps WHERE email = $1`, [email]);
  }
};

const deleteResetOtpRecord = async (email) => {
  await ensureResetOtpTable();
  await pool.query(`DELETE FROM password_reset_otps WHERE email = $1`, [email]);
};

const getOptionalBearerUser = (req) => {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  return verifyJwt(token);
};

// Update (2026-12): Alias expected by backend/studentDetails.js for optional bearer auth
const getAuthUser = (req) => getOptionalBearerUser(req);

const createMailTransporter = () => {
  ensureEnvLoaded();

  const user = String(
    process.env.SMTP_USER || process.env.EMAIL_USER || ''
  ).trim();
  const pass = String(
    process.env.SMTP_PASS || process.env.EMAIL_PASS || ''
  ).replace(/\s+/g, '');
  const host = String(
    process.env.SMTP_HOST ||
      process.env.MAIL_HOST ||
      (user.toLowerCase().endsWith('@gmail.com') ? 'smtp.gmail.com' : '')
  ).trim();
  const port = Number(process.env.SMTP_PORT || process.env.MAIL_PORT || 587);
  const secure =
    String(process.env.SMTP_SECURE || '').trim().toLowerCase() === 'true' ||
    port === 465;

  if (!host || !user || !pass) {
    const envSource = process.env.VERCEL
      ? 'Vercel Project Environment Variables'
      : '.env.local';
    throw new Error(
      `Missing SMTP variables in ${envSource} (SMTP_HOST=${Boolean(host)}, SMTP_USER=${Boolean(user)}, SMTP_PASS=${Boolean(pass)}).`
    );
  }

  return nodemailer.createTransport({
    host,
    port,
    secure,
    auth: { user, pass },
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000,
  });
};

const resolveResetCcAddress = (toEmail) => {
  const rawCc = process.env.SMTP_CC !== undefined ? process.env.SMTP_CC : DEFAULT_ADMIN_CC_EMAIL;
  const ccEmail = String(rawCc).trim().toLowerCase();
  if (!ccEmail || ccEmail === String(toEmail || '').trim().toLowerCase()) {
    return undefined;
  }
  return ccEmail;
};

const resolveResetFallbackAddress = () => {
  const rawFallback =
    process.env.SMTP_FALLBACK_TO !== undefined
      ? process.env.SMTP_FALLBACK_TO
      : DEFAULT_FALLBACK_EMAIL;
  return String(rawFallback).trim().toLowerCase();
};

const buildResetOtpContent = ({
  targetAccountEmail,
  otp,
  greetingName,
  fallbackReason = '',
}) => {
  const isFallbackNotice = Boolean(fallbackReason);
  const subject = isFallbackNotice
    ? `CBC Manager Portal — Fallback Reset Code for ${targetAccountEmail}`
    : 'CBC Manager Portal — Password Reset Verification Code';

  const textLines = [
    `Hello ${greetingName},`,
    '',
    `We received a password reset request for account: ${targetAccountEmail}`,
    `Your 6-digit password reset code is: ${otp}`,
  ];

  if (isFallbackNotice) {
    textLines.push(
      '',
      `Note: Direct delivery to ${targetAccountEmail} encountered an issue (${fallbackReason}), so this code was routed to the fallback inbox.`
    );
  }

  textLines.push(
    '',
    'This code will expire in 10 minutes. If you did not request a password reset, please ignore this email.'
  );

  const fallbackHtmlBlock = isFallbackNotice
    ? `
        <p style="margin: 0 0 12px; padding: 10px 12px; background: #fef3c7; border: 1px solid #fcd34d; border-radius: 6px; font-size: 13px; color: #78350f;">
          Direct delivery to <strong>${targetAccountEmail}</strong> failed (${fallbackReason}). Share this code with the user so they can complete their reset.
        </p>
      `
    : '';

  const html = `
    <div style="font-family: Arial, sans-serif; line-height: 1.5; color: #0f172a; max-width: 480px;">
      <h2 style="margin: 0 0 12px; color: #1e3a8a;">Password Reset Verification</h2>
      <p style="margin: 0 0 12px;">Hello <strong>${greetingName}</strong>,</p>
      <p style="margin: 0 0 12px;">
        We received a password reset request for <strong>${targetAccountEmail}</strong>.
        Use the 6-digit verification code below to reset your CBC Manager Portal password:
      </p>
      ${fallbackHtmlBlock}
      <div style="font-size: 24px; font-weight: 700; letter-spacing: 6px; padding: 12px 16px; background: #eff6ff; border: 1px solid #bfdbfe; border-radius: 8px; display: inline-block; color: #1e3a8a; margin-bottom: 14px;">
        ${otp}
      </div>
      <p style="margin: 0; font-size: 13px; color: #475569;">
        This code expires in 10 minutes. If you did not request this, please ignore this email.
      </p>
    </div>
  `;

  return { subject, text: textLines.join('\n'), html };
};

const sendResetOtpEmail = async ({ toEmail, otp, fullName = '' }) => {
  const transporter = createMailTransporter();
  const fromAddress = String(
    process.env.SMTP_FROM || process.env.SMTP_USER || process.env.EMAIL_USER || ''
  ).trim();
  const cleanToEmail = String(toEmail || '').trim().toLowerCase();
  const ccAddress = resolveResetCcAddress(cleanToEmail);
  const fallbackAddress = resolveResetFallbackAddress();
  const greetingName =
    String(fullName || '').trim() || cleanToEmail.split('@')[0] || 'User';

  const primaryContent = buildResetOtpContent({
    targetAccountEmail: cleanToEmail,
    otp,
    greetingName,
  });

  const mailOptions = {
    from: fromAddress,
    to: cleanToEmail,
    subject: primaryContent.subject,
    text: primaryContent.text,
    html: primaryContent.html,
  };

  if (ccAddress) {
    mailOptions.cc = ccAddress;
  }

  try {
    await transporter.sendMail(mailOptions);
    return { deliveredTo: cleanToEmail, usedFallback: false };
  } catch (primaryErr) {
    if (!fallbackAddress) {
      throw primaryErr;
    }

    console.warn(
      `Direct reset OTP delivery to ${cleanToEmail} failed (${primaryErr?.message || primaryErr}). Falling back to ${fallbackAddress}...`
    );

    const fallbackContent = buildResetOtpContent({
      targetAccountEmail: cleanToEmail,
      otp,
      greetingName,
      fallbackReason: primaryErr?.message || 'SMTP delivery error',
    });

    await transporter.sendMail({
      from: fromAddress,
      to: fallbackAddress,
      subject: fallbackContent.subject,
      text: fallbackContent.text,
      html: fallbackContent.html,
    });

    return { deliveredTo: fallbackAddress, usedFallback: true };
  }
};

const hashPassword = (password) => {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto
    .pbkdf2Sync(password, salt, 10000, 64, 'sha512')
    .toString('hex');
  return `${salt}:${hash}`;
};

const verifyPassword = (password, storedHash) => {
  if (!storedHash || typeof storedHash !== 'string' || !storedHash.includes(':')) {
    return false;
  }
  const [salt, originalHash] = storedHash.split(':');
  if (!salt || !originalHash) return false;
  const computedHex = crypto
    .pbkdf2Sync(password, salt, 10000, 64, 'sha512')
    .toString('hex');
  const a = Buffer.from(computedHex, 'hex');
  const b = Buffer.from(originalHash, 'hex');
  if (a.length !== b.length || a.length === 0) return false;
  return crypto.timingSafeEqual(a, b);
};

const base64UrlEncode = (obj) =>
  Buffer.from(JSON.stringify(obj))
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');

const signJwt = (payload, expiresInSeconds = 7 * 24 * 60 * 60) => {
  const header = { alg: 'HS256', typ: 'JWT' };
  const now = Math.floor(Date.now() / 1000);
  const fullPayload = { ...payload, iat: now, exp: now + expiresInSeconds };
  const encodedHeader = base64UrlEncode(header);
  const encodedPayload = base64UrlEncode(fullPayload);
  const signature = crypto
    .createHmac('sha256', JWT_SECRET)
    .update(`${encodedHeader}.${encodedPayload}`)
    .digest('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
  return `${encodedHeader}.${encodedPayload}.${signature}`;
};

const verifyJwt = (token) => {
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [encodedHeader, encodedPayload, signature] = parts;
  const expectedSig = crypto
    .createHmac('sha256', JWT_SECRET)
    .update(`${encodedHeader}.${encodedPayload}`)
    .digest('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');

  const sigBuf = Buffer.from(signature);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const padded = encodedPayload.replace(/-/g, '+').replace(/_/g, '/');
    const payload = JSON.parse(Buffer.from(padded, 'base64').toString('utf8'));
    if (payload.exp && Math.floor(Date.now() / 1000) > payload.exp) return null;
    return payload;
  } catch {
    return null;
  }
};

const authenticateRequest = (req, res) => {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ')
    ? authHeader.slice(7).trim()
    : null;
  const decoded = verifyJwt(token);
  if (!decoded) {
    res.writeHead(401, { 'Content-Type': 'application/json' });
    res.end(
      JSON.stringify({
        error:
          'Your session has expired or is invalid. Please sign in again to continue.',
      })
    );
    return null;
  }
  req.user = decoded;
  return decoded;
};

const authorizeRoles = (req, res, ...allowedRoles) => {
  const user = authenticateRequest(req, res);
  if (!user) return null;
  const normalizedAllowed = allowedRoles.map(normalizeRoleName);
  const userRoles = (
    Array.isArray(user.roles) ? user.roles : [user.role].filter(Boolean)
  ).map(normalizeRoleName);
  const hasPermission = userRoles.some((r) => normalizedAllowed.includes(r));
  if (!hasPermission) {
    res.writeHead(403, { 'Content-Type': 'application/json' });
    res.end(
      JSON.stringify({
        error: 'You do not have permission to perform this action.',
      })
    );
    return null;
  }
  return user;
};

const findAndLinkExistingStudent = async ({ userId, email }) => {
  const numericUserId = Number(userId) || 0;
  const cleanEmail = String(email || '').trim().toLowerCase();

  if (numericUserId <= 0 && !cleanEmail) {
    return null;
  }

  try {
    // Updated for normalized `public.students` (course/batch joined, office_decision from review table)
    const existingRes = await pool.query(
      `SELECT s.id, s.roll_no, s.title_prefix, s.first_name, s.last_name,
              s.email, s.phone, s.course_id, s.batch_id,
              COALESCE(c.track_key, c.course_name, '') AS course,
              COALESCE(b.batch_name, b.batch_code, '') AS batch,
              r.decision AS office_decision,
              s.is_batch_admitted, s.created_by_user_id
       FROM public.students s
       LEFT JOIN public.courses c ON c.id = s.course_id
       LEFT JOIN public.batches b ON b.id = s.batch_id
       LEFT JOIN public.student_office_reviews r ON r.student_id = s.id
       WHERE s.deleted_at IS NULL
         AND (
           ($1 > 0 AND s.created_by_user_id = $1)
           OR ($2 <> '' AND LOWER(TRIM(COALESCE(s.email, ''))) = $2)
         )
       ORDER BY s.id DESC
       LIMIT 1`,
      [numericUserId, cleanEmail]
    );

    if (existingRes.rows.length === 0) {
      return null;
    }

    const stu = existingRes.rows[0];
    if (numericUserId > 0 && !stu.created_by_user_id) {
      await pool.query(
        `UPDATE public.students
         SET created_by_user_id = $1,
             updated_by_user_id = $1
         WHERE id = $2 AND created_by_user_id IS NULL`,
        [numericUserId, stu.id]
      );
      stu.created_by_user_id = numericUserId;
    }

    return stu;
  } catch (err) {
    console.warn('Non-blocking student lookup warning:', err.message);
    return null;
  }
};

const handleAuthRoutes = async (req, res, url, parseBody) => {
  // 1. Anonymous / Guest Session
  if (url.pathname === '/api/auth/anonymous' && req.method === 'POST') {
    const anonymousId = `anon_${crypto.randomUUID()}`;
    const insertRes = await pool.query(
      `INSERT INTO app_users (full_name, role, is_anonymous, anonymous_id, role_id)
       VALUES ('Guest User', 'anonymous', TRUE, $1, (SELECT id FROM roles WHERE name = 'anonymous'))
       RETURNING id, full_name, is_anonymous, anonymous_id`,
      [anonymousId]
    );

    const guest = insertRes.rows[0];
    const tokenPayload = {
      userId: guest.id,
      full_name: guest.full_name,
      anonymous_id: guest.anonymous_id,
      is_anonymous: true,
      role: 'anonymous',
      roles: ['anonymous'],
    };
    const token = signJwt(tokenPayload);

    res.writeHead(201, { 'Content-Type': 'application/json' });
    res.end(
      JSON.stringify({
        success: true,
        message: 'Guest session started! You can now create your student profile.',
        token,
        user: tokenPayload,
      })
    );
    return true;
  }

  // 2. Register & Upgrade Anonymous -> Registered
  if (url.pathname === '/api/auth/register' && req.method === 'POST') {
    const { email, password, full_name, anonymousUserId } = await parseBody(req);
    const normalizedEmail = String(email || '').trim().toLowerCase();

    if (!normalizedEmail || !password) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          error: 'Please enter both your email address and a password.',
        })
      );
      return true;
    }

    if (String(password).length < 6) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          error: 'Please choose a password that is at least 6 characters long.',
        })
      );
      return true;
    }

    const existingUser = await pool.query(
      `SELECT * FROM app_users WHERE LOWER(TRIM(email)) = $1`,
      [normalizedEmail]
    );
    if (existingUser.rows.length > 0 && existingUser.rows[0].password_hash) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          error:
            'An account with this email already exists. Please switch to the Login tab to sign in.',
        })
      );
      return true;
    }

    const hashedPassword = hashPassword(password);
    const displayName =
      (full_name && String(full_name).trim()) || normalizedEmail.split('@')[0];
    let userRow;

    const cleanAnonId = parsePositiveId(anonymousUserId);
    if (cleanAnonId) {
      const upgradeRes = await pool.query(
        `UPDATE app_users
         SET email = $1,
             password_hash = $2,
             full_name = $3,
             role = 'student',
             is_anonymous = FALSE,
             role_id = (SELECT id FROM roles WHERE name = 'student')
         WHERE id = $4 AND is_anonymous = TRUE
         RETURNING id, email, full_name, is_anonymous,
                   COALESCE((SELECT name FROM roles WHERE id = role_id), role, 'student') AS role`,
        [normalizedEmail, hashedPassword, displayName, cleanAnonId]
      );
      if (upgradeRes.rows.length > 0) {
        userRow = upgradeRes.rows[0];
        await pool.query(
          `UPDATE public.students
           SET email = $1,
               updated_by_user_id = $2
           WHERE created_by_user_id = $2
             AND deleted_at IS NULL
             AND (email IS NULL OR email LIKE 'anon_%')`,
          [normalizedEmail, userRow.id]
        );
      }
    }

    if (!userRow && existingUser.rows.length > 0) {
      const updateRes = await pool.query(
        `UPDATE app_users
         SET password_hash = $1,
             full_name = COALESCE($2, full_name),
             role = 'student',
             is_anonymous = FALSE,
             role_id = COALESCE(role_id, (SELECT id FROM roles WHERE name = 'student'))
         WHERE LOWER(TRIM(email)) = $3
         RETURNING id, email, full_name, is_anonymous,
                   COALESCE((SELECT name FROM roles WHERE id = role_id), role, 'student') AS role`,
        [hashedPassword, displayName, normalizedEmail]
      );
      userRow = updateRes.rows[0];
    } else if (!userRow) {
      const insertRes = await pool.query(
        `INSERT INTO app_users (email, password_hash, full_name, role, is_anonymous, role_id)
         VALUES ($1, $2, $3, 'student', FALSE, (SELECT id FROM roles WHERE name = 'student'))
         RETURNING id, email, full_name, is_anonymous,
                   COALESCE((SELECT name FROM roles WHERE id = role_id), role, 'student') AS role`,
        [normalizedEmail, hashedPassword, displayName]
      );
      userRow = insertRes.rows[0];
    }

    await pool.query(
      `INSERT INTO user_profiles (user_id) VALUES ($1) ON CONFLICT (user_id) DO NOTHING`,
      [userRow.id]
    );

    const linkedStudent = await findAndLinkExistingStudent({
      userId: userRow.id,
      email: userRow.email,
    });

    const tokenPayload = {
      userId: userRow.id,
      email: userRow.email,
      full_name: userRow.full_name,
      is_anonymous: false,
      role: userRow.role,
      roles: [userRow.role],
      studentId: linkedStudent?.id || null,
    };
    const token = signJwt(tokenPayload);

    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(
      JSON.stringify({
        success: true,
        message: 'Welcome! Your account has been created successfully.',
        token,
        user: tokenPayload,
        student: linkedStudent,
      })
    );
    return true;
  }

  // 3. Login
  if (url.pathname === '/api/auth/login' && req.method === 'POST') {
    const { email, password } = await parseBody(req);
    const normalizedIdentifier = String(email || '').trim().toLowerCase();

    if (!normalizedIdentifier || !password) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          code: 'MISSING_CREDENTIALS',
          error: 'Please enter both your email address and password to sign in.',
        })
      );
      return true;
    }

    const registeredCountRes = await pool.query(
      `SELECT COUNT(*)::int AS total
       FROM app_users
       WHERE COALESCE(is_anonymous, FALSE) = FALSE
         AND password_hash IS NOT NULL`
    );

    if ((registeredCountRes.rows[0]?.total || 0) === 0) {
      res.writeHead(404, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          code: 'NO_USERS_IN_DB',
          error:
            'Welcome to CBC Manager! No accounts have been set up yet—please select the Register tab above to create your account and get started.',
        })
      );
      return true;
    }

    const result = await pool.query(
      `SELECT u.id,
              u.email,
              u.full_name,
              u.password_hash,
              u.is_active,
              u.is_anonymous,
              COALESCE(r.name, u.role, 'student') AS role
       FROM app_users u
       LEFT JOIN roles r ON u.role_id = r.id
       WHERE LOWER(TRIM(COALESCE(u.email, ''))) = $1
          OR LOWER(TRIM(COALESCE(u.full_name, ''))) = $1
       ORDER BY u.id ASC
       LIMIT 1`,
      [normalizedIdentifier]
    );

    if (result.rows.length === 0 || !result.rows[0].password_hash) {
      res.writeHead(401, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          code: 'USER_NOT_FOUND',
          error:
            "We couldn't find an account with this email address. Please switch to the Register tab above to create your account, or double-check your email and try again.",
        })
      );
      return true;
    }

    const user = result.rows[0];
    if (user.is_active === false) {
      res.writeHead(403, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          code: 'ACCOUNT_INACTIVE',
          error:
            'Your account is currently inactive. Please contact the CBC office administrator for assistance.',
        })
      );
      return true;
    }

    if (!verifyPassword(password, user.password_hash)) {
      res.writeHead(401, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          code: 'INVALID_PASSWORD',
          error:
            'The password you entered is incorrect. Please check your password and try again.',
        })
      );
      return true;
    }

    const normalizedUserRole = normalizeRoleName(user.role);
    const linkedStudent =
      normalizedUserRole === 'student'
        ? await findAndLinkExistingStudent({
            userId: user.id,
            email: user.email,
          })
        : null;

    const tokenPayload = {
      userId: user.id,
      email: user.email,
      full_name:
        user.full_name || (user.email ? user.email.split('@')[0] : 'Student'),
      is_anonymous: Boolean(user.is_anonymous),
      role: normalizedUserRole,
      roles: [normalizedUserRole],
      studentId: linkedStudent?.id || null,
    };
    const token = signJwt(tokenPayload);

    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(
      JSON.stringify({
        success: true,
        message: 'Signed in successfully!',
        token,
        user: tokenPayload,
        student: linkedStudent,
      })
    );
    return true;
  }

  // 4. Change Password
  if (url.pathname === '/api/auth/change-password' && req.method === 'POST') {
    const authUser = authenticateRequest(req, res);
    if (!authUser) return true;

    const { currentPassword, newPassword } = await parseBody(req);
    if (!currentPassword || !newPassword || String(newPassword).length < 6) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          error:
            'Please provide your current password and a new password (at least 6 characters).',
        })
      );
      return true;
    }

    const userRes = await pool.query(
      `SELECT password_hash FROM app_users WHERE id = $1`,
      [authUser.userId]
    );
    if (
      userRes.rows.length === 0 ||
      !verifyPassword(currentPassword, userRes.rows[0].password_hash)
    ) {
      res.writeHead(401, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          error: 'Your current password did not match. Please try again.',
        })
      );
      return true;
    }

    const newHash = hashPassword(newPassword);
    await pool.query(`UPDATE app_users SET password_hash = $1 WHERE id = $2`, [
      newHash,
      authUser.userId,
    ]);

    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(
      JSON.stringify({
        success: true,
        message: 'Your password has been updated successfully!',
      })
    );
    return true;
  }

  // 4B. Forgot Password
  if (url.pathname === '/api/auth/forgot-password' && req.method === 'POST') {
    const bearerUser = getOptionalBearerUser(req);
    const { email, anonymousUserId } = await parseBody(req);
    const normalizedEmail = String(email || bearerUser?.email || '')
      .trim()
      .toLowerCase();

    if (!normalizedEmail) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          error:
            'Please enter an email address to receive a password reset code.',
        })
      );
      return true;
    }

    const existingAccountRes = await pool.query(
      `SELECT u.id,
              u.email,
              u.full_name,
              u.is_active,
              u.is_anonymous,
              COALESCE(r.name, u.role, 'student') AS role
       FROM app_users u
       LEFT JOIN roles r ON u.role_id = r.id
       WHERE LOWER(TRIM(COALESCE(u.email, ''))) = $1
       ORDER BY u.id ASC
       LIMIT 1`,
      [normalizedEmail]
    );

    let targetUser = existingAccountRes.rows[0] || null;

    const cleanAnonId = parsePositiveId(anonymousUserId);
    const sessionUserId =
      cleanAnonId || (bearerUser?.userId ? parsePositiveId(bearerUser.userId) : null);

    if (!targetUser && sessionUserId) {
      const anonRes = await pool.query(
        `SELECT u.id,
                u.email,
                u.full_name,
                u.is_active,
                u.is_anonymous,
                COALESCE(r.name, u.role, 'anonymous') AS role
         FROM app_users u
         LEFT JOIN roles r ON u.role_id = r.id
         WHERE u.id = $1
         LIMIT 1`,
        [sessionUserId]
      );
      targetUser = anonRes.rows[0] || null;
    }

    if (targetUser && targetUser.is_active === false) {
      res.writeHead(403, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          error:
            'This account is currently marked inactive. Please contact the CBC office administrator.',
        })
      );
      return true;
    }

    const resetOtp = String(crypto.randomInt(100000, 1000000));
    const expiresAt = Date.now() + 10 * 60 * 1000;

    await saveResetOtpRecord({
      email: normalizedEmail,
      otp: resetOtp,
      userId: targetUser ? targetUser.id : null,
      role: targetUser ? normalizeRoleName(targetUser.role) : null,
      expiresAt,
    });

    try {
      const delivery = await sendResetOtpEmail({
        toEmail: normalizedEmail,
        otp: resetOtp,
        fullName: targetUser?.full_name || bearerUser?.full_name || '',
      });

      const responseMessage = delivery.usedFallback
        ? `Direct delivery to ${normalizedEmail} could not be completed; the 6-digit reset code was sent to ${delivery.deliveredTo}.`
        : 'A 6-digit password reset code has been sent to your email.';

      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          success: true,
          message: responseMessage,
          usedFallback: delivery.usedFallback,
        })
      );
    } catch (mailErr) {
      await deleteResetOtpRecord(normalizedEmail);
      console.error('Failed to send password reset OTP email:', mailErr);
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          error: `Email delivery failed: ${
            mailErr?.message || 'Please verify your SMTP configuration.'
          }`,
        })
      );
    }
    return true;
  }

  // 4C. Reset Password
  if (url.pathname === '/api/auth/reset-password' && req.method === 'POST') {
    const { email, otp, newPassword, full_name, role } = await parseBody(req);
    const normalizedEmail = String(email || '').trim().toLowerCase();
    const submittedOtp = String(otp || '').trim();

    if (!normalizedEmail || !submittedOtp || !newPassword) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          error:
            'Email address, verification code, and new password are required.',
        })
      );
      return true;
    }

    if (String(newPassword).length < 6) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          error: 'Your new password must be at least 6 characters long.',
        })
      );
      return true;
    }

    const record = await getResetOtpRecord(normalizedEmail);
    if (!record || Date.now() > record.expiresAt) {
      if (record) await deleteResetOtpRecord(normalizedEmail);
      res.writeHead(401, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          error:
            'That reset code is invalid or has expired. Please request a new code and try again.',
        })
      );
      return true;
    }

    if (record.otp !== submittedOtp) {
      await incrementResetOtpAttempts(normalizedEmail);
      res.writeHead(401, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          error:
            'That reset code is invalid or has expired. Please request a new code and try again.',
        })
      );
      return true;
    }

    const newHash = hashPassword(String(newPassword));
    const displayName =
      (full_name && String(full_name).trim()) || normalizedEmail.split('@')[0];

    let updatedUserRow = null;

    if (record.userId) {
      const updRes = await pool.query(
        `UPDATE app_users
         SET email = COALESCE(NULLIF(TRIM(email), ''), $1),
             password_hash = $2,
             full_name = COALESCE(NULLIF(TRIM(full_name), ''), $3),
             is_anonymous = CASE WHEN is_anonymous = TRUE THEN FALSE ELSE is_anonymous END
         WHERE id = $4
         RETURNING id, email, full_name, is_anonymous,
                   COALESCE((SELECT name FROM roles WHERE id = role_id), role, 'student') AS role`,
        [normalizedEmail, newHash, displayName, record.userId]
      );
      updatedUserRow = updRes.rows[0] || null;
    }

    if (!updatedUserRow) {
      const byEmailRes = await pool.query(
        `SELECT id FROM app_users WHERE LOWER(TRIM(COALESCE(email, ''))) = $1 LIMIT 1`,
        [normalizedEmail]
      );

      if (byEmailRes.rows.length > 0) {
        const updByEmail = await pool.query(
          `UPDATE app_users
           SET password_hash = $1,
               full_name = COALESCE(NULLIF(TRIM(full_name), ''), $2)
           WHERE id = $3
           RETURNING id, email, full_name, is_anonymous,
                     COALESCE((SELECT name FROM roles WHERE id = role_id), role, 'student') AS role`,
          [newHash, displayName, byEmailRes.rows[0].id]
        );
        updatedUserRow = updByEmail.rows[0] || null;
      } else {
        const candidateRole = normalizeRoleName(role || 'student');
        const allowedResetRoles = new Set(['student', 'anonymous', 'guest']);
        const requestedRole = allowedResetRoles.has(candidateRole) ? candidateRole : 'student';
        const insRes = await pool.query(
          `INSERT INTO app_users (email, password_hash, full_name, role, is_anonymous, role_id)
           VALUES (
             $1,
             $2,
             $3,
             $4::text,
             $5,
             COALESCE((SELECT id FROM roles WHERE name = $4::text), (SELECT id FROM roles WHERE name = 'student'))
           )
           RETURNING id, email, full_name, is_anonymous,
                     COALESCE((SELECT name FROM roles WHERE id = role_id), role, $4::text) AS role`,
          [
            normalizedEmail,
            newHash,
            displayName,
            requestedRole,
            requestedRole === 'anonymous' || requestedRole === 'guest',
          ]
        );
        updatedUserRow = insRes.rows[0] || null;
      }
    }

    if (updatedUserRow?.id) {
      await pool.query(
        `INSERT INTO user_profiles (user_id) VALUES ($1) ON CONFLICT (user_id) DO NOTHING`,
        [updatedUserRow.id]
      );
    }

    await deleteResetOtpRecord(normalizedEmail);

    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(
      JSON.stringify({
        success: true,
        message:
          'Password reset successfully! You can now sign in with your new password.',
        role: updatedUserRow?.role ? normalizeRoleName(updatedUserRow.role) : null,
      })
    );
    return true;
  }

  // 5. Send & Verify Login OTP
  if (url.pathname === '/api/auth/send-otp' && req.method === 'POST') {
    const { email } = await parseBody(req);
    const normalizedEmail = String(email || '').trim().toLowerCase();

    if (!normalizedEmail) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          error:
            'Please enter your email address to receive a verification code.',
        })
      );
      return true;
    }

    let matchedUser = null;
    const appUserRes = await pool.query(
      `SELECT u.id, u.email, u.full_name, u.is_active, COALESCE(r.name, u.role, 'student') AS role
       FROM app_users u
       LEFT JOIN roles r ON u.role_id = r.id
       WHERE LOWER(TRIM(u.email)) = $1
       LIMIT 1`,
      [normalizedEmail]
    );

    if (appUserRes.rows.length > 0) {
      const u = appUserRes.rows[0];
      if (u.is_active === false) {
        res.writeHead(403, { 'Content-Type': 'application/json' });
        res.end(
          JSON.stringify({
            error:
              'Your account is currently inactive. Please contact the CBC office administrator.',
          })
        );
        return true;
      }
      const normalizedRole = normalizeRoleName(u.role);
      const linkedStudent =
        normalizedRole === 'student'
          ? await findAndLinkExistingStudent({
              userId: u.id,
              email: u.email,
            })
          : null;

      matchedUser = {
        userId: u.id,
        email: u.email,
        full_name: u.full_name || u.email.split('@')[0],
        is_anonymous: false,
        role: normalizedRole,
        roles: [normalizedRole],
        studentId: linkedStudent?.id || null,
      };
    } else {
      // Updated for normalized `public.students` (course/batch joined from lookup tables)
      const studentRes = await pool.query(
        `SELECT s.id, s.title_prefix, s.first_name, s.last_name, s.email,
                COALESCE(c.track_key, c.course_name, '') AS course,
                COALESCE(b.batch_name, b.batch_code, '') AS batch,
                s.created_by_user_id
         FROM public.students s
         LEFT JOIN public.courses c ON c.id = s.course_id
         LEFT JOIN public.batches b ON b.id = s.batch_id
         WHERE s.deleted_at IS NULL
           AND LOWER(TRIM(s.email)) = $1
         ORDER BY s.id DESC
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
          userId: Number(s.created_by_user_id) || 0,
          studentId: s.id,
          email: s.email,
          full_name: fullName,
          batch: s.batch || 'ALL',
          course: s.course || '',
          is_anonymous: false,
          role: 'student',
          roles: ['student'],
        };
      }
    }

    if (!matchedUser) {
      res.writeHead(403, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          error:
            "We couldn't find a registered account or student profile with this email address. Please switch to the Register tab to create your account first.",
        })
      );
      return true;
    }

    const otp = String(crypto.randomInt(100000, 1000000));
    await saveLoginOtpRecord({
      email: normalizedEmail,
      otp,
      userPayload: matchedUser,
      expiresAt: Date.now() + 10 * 60 * 1000,
    });

    if (process.env.NODE_ENV !== 'production') {
      console.log(`[CBC OTP] Email: ${normalizedEmail} | Code: ${otp}`);
    }

    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(
      JSON.stringify({
        success: true,
        message: 'A 6-digit verification code has been sent!',
      })
    );
    return true;
  }

  if (url.pathname === '/api/auth/verify-otp' && req.method === 'POST') {
    const { email, otp } = await parseBody(req);
    const normalizedEmail = String(email || '').trim().toLowerCase();
    const submittedOtp = String(otp || '').trim();

    const record = await getLoginOtpRecord(normalizedEmail);
    if (!record || Date.now() > record.expiresAt) {
      if (record) await deleteLoginOtpRecord(normalizedEmail);
      res.writeHead(401, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          error:
            'That verification code is invalid or has expired. Please request a new code and try again.',
        })
      );
      return true;
    }

    if (record.otp !== submittedOtp) {
      await incrementLoginOtpAttempts(normalizedEmail);
      res.writeHead(401, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          error:
            'That verification code is invalid or has expired. Please request a new code and try again.',
        })
      );
      return true;
    }

    await deleteLoginOtpRecord(normalizedEmail);
    const token = signJwt(record.userPayload);

    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(
      JSON.stringify({
        success: true,
        message: 'Email verified! Signing you in now.',
        token,
        user: record.userPayload,
      })
    );
    return true;
  }

  // 6. Profile & Admin User Management
  if (url.pathname === '/api/profile' && req.method === 'GET') {
    const user = authenticateRequest(req, res);
    if (!user) return true;

    const profileRes = await pool.query(
      `SELECT avatar_url, bio, phone FROM user_profiles WHERE user_id = $1`,
      [user.userId]
    );

    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(
      JSON.stringify({
        user,
        profile: profileRes.rows[0] || { avatar_url: null, bio: '', phone: '' },
      })
    );
    return true;
  }

  if (url.pathname === '/api/admin/users' && req.method === 'GET') {
    const adminUser = authorizeRoles(req, res, 'admin');
    if (!adminUser) return true;

    const usersRes = await pool.query(
      `SELECT u.id, u.email, u.full_name, u.is_anonymous, u.anonymous_id, u.is_active, u.created_at,
              COALESCE(r.name, u.role, 'student') AS role
       FROM app_users u
       LEFT JOIN roles r ON u.role_id = r.id
       ORDER BY u.created_at DESC`
    );
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(usersRes.rows));
    return true;
  }

  if (url.pathname === '/api/admin/users/role' && req.method === 'PUT') {
    const adminUser = authorizeRoles(req, res, 'admin');
    if (!adminUser) return true;

    const { userId, role } = await parseBody(req);
    const targetUserId = parsePositiveId(userId);
    const normalizedRole = normalizeRoleName(role);
    const allowedRoleNames = ['admin', 'faculty', 'student', 'anonymous'];
    if (!targetUserId || !allowedRoleNames.includes(normalizedRole)) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Please select a valid user and role.' }));
      return true;
    }

    const updateRes = await pool.query(
      `UPDATE app_users
       SET role = $1,
           role_id = (SELECT id FROM roles WHERE name = $1)
       WHERE id = $2
       RETURNING id, email, full_name, is_active,
                 COALESCE((SELECT name FROM roles WHERE id = role_id), role) AS role`,
      [normalizedRole, targetUserId]
    );

    if (updateRes.rows.length === 0) {
      res.writeHead(404, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'User not found.' }));
      return true;
    }

    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ success: true, user: updateRes.rows[0] }));
    return true;
  }

  if (url.pathname === '/api/admin/users/status' && req.method === 'PUT') {
    const adminUser = authorizeRoles(req, res, 'admin');
    if (!adminUser) return true;

    const { userId, isActive } = await parseBody(req);
    const targetUserId = parsePositiveId(userId);
    if (!targetUserId || typeof isActive !== 'boolean') {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          error: 'A valid user ID and active status (true or false) are required.',
        })
      );
      return true;
    }

    const updateRes = await pool.query(
      `UPDATE app_users
       SET is_active = $1
       WHERE id = $2
       RETURNING id, email, full_name, is_active,
                 COALESCE((SELECT name FROM roles WHERE id = role_id), role) AS role`,
      [isActive, targetUserId]
    );

    if (updateRes.rows.length === 0) {
      res.writeHead(404, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'User not found.' }));
      return true;
    }

    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ success: true, user: updateRes.rows[0] }));
    return true;
  }

  return false;
};

module.exports = {
  authenticateRequest,
  authorizeRoles,
  getAuthUser,
  getOptionalBearerUser,
  handleAuthRoutes,
  verifyJwt,
};