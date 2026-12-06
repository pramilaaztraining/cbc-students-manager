/**
 * ============================================================================
 * @file backend/auth.js
 * @description Authentication, JWT signing/verification, RBAC middleware,
 * guest sessions, registration, login (with user-friendly guidance when no
 * accounts exist yet or an email is unregistered), OTP verification, and
 * admin user management.
 * ============================================================================
 */

const crypto = require('crypto');
const { pool } = require('./db');

const JWT_SECRET = process.env.JWT_SECRET || 'cbc_portal_super_secret_key_change_in_prod';
const otpStore = new Map();

/**
 * Hashes a plaintext password using PBKDF2-SHA512 with a random 16-byte salt.
 *
 * @param {string} password - Plaintext password
 * @returns {string} `salt:hash` string
 */
const hashPassword = (password) => {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.pbkdf2Sync(password, salt, 10000, 64, 'sha512').toString('hex');
  return `${salt}:${hash}`;
};

/**
 * Verifies a plaintext password against a stored `salt:hash` string.
 *
 * @param {string} password - Plaintext password
 * @param {string} storedHash - Stored `salt:hash` value
 * @returns {boolean} True when password matches
 */
const verifyPassword = (password, storedHash) => {
  if (!storedHash || !storedHash.includes(':')) return false;
  const [salt, originalHash] = storedHash.split(':');
  const hash = crypto.pbkdf2Sync(password, salt, 10000, 64, 'sha512').toString('hex');
  return hash === originalHash;
};

/**
 * Encodes a JSON object as URL-safe Base64 without padding.
 *
 * @param {Object} obj - Data object to encode
 * @returns {string} Base64URL string
 */
const base64UrlEncode = (obj) =>
  Buffer.from(JSON.stringify(obj))
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');

/**
 * Signs an HS256 JWT token valid for `expiresInSeconds` (default 7 days).
 *
 * @param {Object} payload - Token claims
 * @param {number} [expiresInSeconds=604800] - Expiration duration in seconds
 * @returns {string} Signed JWT
 */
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

/**
 * Verifies an HS256 JWT token signature and expiration timestamp.
 *
 * @param {string|null} token - Bearer JWT string
 * @returns {Object|null} Decoded claims or null if invalid/expired
 */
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
  if (signature !== expectedSig) return null;

  try {
    const padded = encodedPayload.replace(/-/g, '+').replace(/_/g, '/');
    const payload = JSON.parse(Buffer.from(padded, 'base64').toString('utf8'));
    if (payload.exp && Math.floor(Date.now() / 1000) > payload.exp) return null;
    return payload;
  } catch {
    return null;
  }
};

/**
 * Validates the `Authorization: Bearer <token>` header and attaches `req.user`.
 *
 * @param {import('http').IncomingMessage} req
 * @param {import('http').ServerResponse} res
 * @returns {Object|null} Authenticated user claims or null
 */
const authenticateRequest = (req, res) => {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;
  const decoded = verifyJwt(token);
  if (!decoded) {
    res.writeHead(401, { 'Content-Type': 'application/json' });
    res.end(
      JSON.stringify({
        error: 'Your session has expired or is invalid. Please sign in again to continue.',
      })
    );
    return null;
  }
  req.user = decoded;
  return decoded;
};

/**
 * Enforces role-based access control for protected API endpoints.
 *
 * @param {import('http').IncomingMessage} req
 * @param {import('http').ServerResponse} res
 * @param {...string} allowedRoles - Permitted role names
 * @returns {Object|null} Authenticated user claims or null
 */
const authorizeRoles = (req, res, ...allowedRoles) => {
  const user = authenticateRequest(req, res);
  if (!user) return null;
  const userRoles = Array.isArray(user.roles) ? user.roles : [user.role].filter(Boolean);
  const hasPermission = userRoles.some((r) => allowedRoles.includes(r));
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

/**
 * Looks up and safely links an existing `students` record (whether admitted or
 * Pending Office Approval) to the authenticated `app_users` account.
 * Never inserts a new `students` row and swallows any non-critical DB error
 * so login/registration never fails with a `roll_no` conflict.
 *
 * @param {Object} params - User identity parameters
 * @returns {Promise<Object|null>} Matching student record or null
 */
const findAndLinkExistingStudent = async ({ userId, email, fullName }) => {
  const numericUserId = Number(userId) || 0;
  const cleanEmail = String(email || '').trim().toLowerCase();
  const normalizedName = String(fullName || '')
    .replace(/[_.-]+/g, ' ')
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase();

  if (numericUserId <= 0 && !cleanEmail && !normalizedName) {
    return null;
  }

  try {
    const existingRes = await pool.query(
      `SELECT id, roll_no, title_prefix, first_name, last_name, email, phone, course, batch,
              office_decision, is_batch_admitted, created_by_user_id
       FROM students
       WHERE ($1 > 0 AND created_by_user_id = $1)
          OR ($2 <> '' AND LOWER(TRIM(COALESCE(email, ''))) = $2)
          OR (
            $3 <> ''
            AND (
              LOWER(TRIM(REGEXP_REPLACE(CONCAT_WS(' ', first_name, last_name), '[_\\s]+', ' ', 'g'))) = $3
              OR LOWER(TRIM(REGEXP_REPLACE(CONCAT_WS(' ', title_prefix, first_name, last_name), '[_\\s]+', ' ', 'g'))) = $3
            )
          )
       ORDER BY id DESC
       LIMIT 1`,
      [numericUserId, cleanEmail, normalizedName]
    );

    if (existingRes.rows.length === 0) {
      return null;
    }

    const stu = existingRes.rows[0];
    if (numericUserId > 0 && !stu.created_by_user_id) {
      await pool.query(
        `UPDATE students
         SET created_by_user_id = $1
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

/**
 * Handles all `/api/auth/*`, `/api/profile`, and `/api/admin/users*` routes.
 *
 * @param {import('http').IncomingMessage} req
 * @param {import('http').ServerResponse} res
 * @param {URL} url
 * @param {Function} parseBody
 * @returns {Promise<boolean>} True if the route was matched and handled
 */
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
      res.end(JSON.stringify({ error: 'Please enter both your email address and a password.' }));
      return true;
    }

    if (String(password).length < 6) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Please choose a password that is at least 6 characters long.' }));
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
          error: 'An account with this email already exists. Please switch to the Login tab to sign in.',
        })
      );
      return true;
    }

    const hashedPassword = hashPassword(password);
    const displayName =
      (full_name && String(full_name).trim()) || normalizedEmail.split('@')[0];
    let userRow;

    if (anonymousUserId && Number.isInteger(Number(anonymousUserId))) {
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
        [normalizedEmail, hashedPassword, displayName, Number(anonymousUserId)]
      );
      if (upgradeRes.rows.length > 0) {
        userRow = upgradeRes.rows[0];
        await pool.query(
          `UPDATE students
           SET email = $1
           WHERE created_by_user_id = $2 AND (email IS NULL OR email LIKE 'anon_%')`,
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
      fullName: userRow.full_name,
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

  // 3. Login (Supports email or username; returns friendly non-technical guidance)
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

    // Check whether any registered user accounts exist yet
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
          error: 'Your account is currently inactive. Please contact the CBC office administrator for assistance.',
        })
      );
      return true;
    }

    if (!verifyPassword(password, user.password_hash)) {
      res.writeHead(401, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          code: 'INVALID_PASSWORD',
          error: 'The password you entered is incorrect. Please check your password and try again.',
        })
      );
      return true;
    }

    const linkedStudent =
      user.role === 'student'
        ? await findAndLinkExistingStudent({
            userId: user.id,
            email: user.email,
            fullName: user.full_name,
          })
        : null;

    const tokenPayload = {
      userId: user.id,
      email: user.email,
      full_name: user.full_name || (user.email ? user.email.split('@')[0] : 'Student'),
      is_anonymous: Boolean(user.is_anonymous),
      role: user.role,
      roles: [user.role],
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
    const authUser = authorizeRoles(req, res, 'admin', 'faculty', 'student');
    if (!authUser) return true;

    const { currentPassword, newPassword } = await parseBody(req);
    if (!currentPassword || !newPassword || String(newPassword).length < 6) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          error: 'Please provide your current password and a new password (at least 6 characters).',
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
      res.end(JSON.stringify({ error: 'Your current password did not match. Please try again.' }));
      return true;
    }

    const newHash = hashPassword(newPassword);
    await pool.query(`UPDATE app_users SET password_hash = $1 WHERE id = $2`, [
      newHash,
      authUser.userId,
    ]);

    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ success: true, message: 'Your password has been updated successfully!' }));
    return true;
  }

  // 5. Send & Verify OTP
  if (url.pathname === '/api/auth/send-otp' && req.method === 'POST') {
    const { email } = await parseBody(req);
    const normalizedEmail = String(email || '').trim().toLowerCase();

    if (!normalizedEmail) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Please enter your email address to receive a verification code.' }));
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
            error: 'Your account is currently inactive. Please contact the CBC office administrator.',
          })
        );
        return true;
      }
      const linkedStudent =
        u.role === 'student'
          ? await findAndLinkExistingStudent({
              userId: u.id,
              email: u.email,
              fullName: u.full_name,
            })
          : null;

      matchedUser = {
        userId: u.id,
        email: u.email,
        full_name: u.full_name || u.email.split('@')[0],
        is_anonymous: false,
        role: u.role,
        roles: [u.role],
        studentId: linkedStudent?.id || null,
      };
    } else {
      const studentRes = await pool.query(
        `SELECT id, title_prefix, first_name, last_name, email, batch, course, created_by_user_id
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
    otpStore.set(normalizedEmail, {
      otp,
      expiresAt: Date.now() + 10 * 60 * 1000,
      user: matchedUser,
    });

    console.log(`[CBC OTP] Email: ${normalizedEmail} | Code: ${otp}`);

    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ success: true, message: 'A 6-digit verification code has been sent!' }));
    return true;
  }

  if (url.pathname === '/api/auth/verify-otp' && req.method === 'POST') {
    const { email, otp } = await parseBody(req);
    const normalizedEmail = String(email || '').trim().toLowerCase();
    const submittedOtp = String(otp || '').trim();

    const record = otpStore.get(normalizedEmail);
    if (!record || Date.now() > record.expiresAt || record.otp !== submittedOtp) {
      res.writeHead(401, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          error: 'That verification code is invalid or has expired. Please request a new code and try again.',
        })
      );
      return true;
    }

    otpStore.delete(normalizedEmail);
    const token = signJwt(record.user);

    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(
      JSON.stringify({
        success: true,
        message: 'Email verified! Signing you in now.',
        token,
        user: record.user,
      })
    );
    return true;
  }

  // 6. Profile & Admin User Management
  if (url.pathname === '/api/profile' && req.method === 'GET') {
    const user = authorizeRoles(req, res, 'admin', 'faculty', 'student', 'anonymous');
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
    const allowedRoleNames = ['admin', 'faculty', 'student', 'anonymous'];
    if (!allowedRoleNames.includes(role)) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Please select a valid user role.' }));
      return true;
    }

    const updateRes = await pool.query(
      `UPDATE app_users
       SET role = $1,
           role_id = (SELECT id FROM roles WHERE name = $1)
       WHERE id = $2
       RETURNING id, email, full_name, is_active,
                 COALESCE((SELECT name FROM roles WHERE id = role_id), role) AS role`,
      [role, Number(userId)]
    );
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ success: true, user: updateRes.rows[0] }));
    return true;
  }

  if (url.pathname === '/api/admin/users/status' && req.method === 'PUT') {
    const adminUser = authorizeRoles(req, res, 'admin');
    if (!adminUser) return true;

    const { userId, isActive } = await parseBody(req);
    if (typeof isActive !== 'boolean') {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'A valid active status (true or false) is required.' }));
      return true;
    }

    const updateRes = await pool.query(
      `UPDATE app_users
       SET is_active = $1
       WHERE id = $2
       RETURNING id, email, full_name, is_active,
                 COALESCE((SELECT name FROM roles WHERE id = role_id), role) AS role`,
      [isActive, Number(userId)]
    );
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ success: true, user: updateRes.rows[0] }));
    return true;
  }

  return false;
};

module.exports = {
  authenticateRequest,
  authorizeRoles,
  handleAuthRoutes,
  verifyJwt,
};