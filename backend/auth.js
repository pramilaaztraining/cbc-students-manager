const crypto = require('crypto');
const { pool } = require('./db');

const JWT_SECRET = process.env.JWT_SECRET || 'cbc_portal_super_secret_key_change_in_prod';
const otpStore = new Map();

const hashPassword = (password) => {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.pbkdf2Sync(password, salt, 10000, 64, 'sha512').toString('hex');
  return `${salt}:${hash}`;
};

const verifyPassword = (password, storedHash) => {
  if (!storedHash || !storedHash.includes(':')) return false;
  const [salt, originalHash] = storedHash.split(':');
  const hash = crypto.pbkdf2Sync(password, salt, 10000, 64, 'sha512').toString('hex');
  return hash === originalHash;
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

const authenticateRequest = (req, res) => {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;
  const decoded = verifyJwt(token);
  if (!decoded) {
    res.writeHead(401, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Unauthorized: Valid authentication token required' }));
    return null;
  }
  req.user = decoded;
  return decoded;
};

const authorizeRoles = (req, res, ...allowedRoles) => {
  const user = authenticateRequest(req, res);
  if (!user) return null;
  const userRoles = Array.isArray(user.roles) ? user.roles : [user.role].filter(Boolean);
  const hasPermission = userRoles.some((r) => allowedRoles.includes(r));
  if (!hasPermission) {
    res.writeHead(403, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Access denied: Insufficient role permissions' }));
    return null;
  }
  return user;
};

const handleAuthRoutes = async (req, res, url, parseBody) => {
  // 1. Anonymous / Guest Session
  if (url.pathname === '/api/auth/anonymous' && req.method === 'POST') {
    const anonymousId = `anon_${crypto.randomUUID()}`;
    const insertRes = await pool.query(
      `INSERT INTO app_users (full_name, is_anonymous, anonymous_id, role_id)
       VALUES ('Guest User', TRUE, $1, (SELECT id FROM roles WHERE name = 'anonymous'))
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
        message: 'Guest session created',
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
      res.end(JSON.stringify({ error: 'Email and password are required' }));
      return true;
    }

    if (String(password).length < 6) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Password must be at least 6 characters long' }));
      return true;
    }

    const existingUser = await pool.query(
      `SELECT * FROM app_users WHERE LOWER(TRIM(email)) = $1`,
      [normalizedEmail]
    );
    if (existingUser.rows.length > 0 && existingUser.rows[0].password_hash) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Account already registered. Please log in.' }));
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
             is_anonymous = FALSE,
             role_id = (SELECT id FROM roles WHERE name = 'student')
         WHERE id = $4 AND is_anonymous = TRUE
         RETURNING id, email, full_name, is_anonymous,
                   (SELECT name FROM roles WHERE id = role_id) AS role`,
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
         SET password_hash = $1, full_name = COALESCE($2, full_name), is_anonymous = FALSE
         WHERE LOWER(TRIM(email)) = $3
         RETURNING id, email, full_name, is_anonymous,
                   (SELECT name FROM roles WHERE id = role_id) AS role`,
        [hashedPassword, displayName, normalizedEmail]
      );
      userRow = updateRes.rows[0];
    } else if (!userRow) {
      const insertRes = await pool.query(
        `INSERT INTO app_users (email, password_hash, full_name, is_anonymous, role_id)
         VALUES ($1, $2, $3, FALSE, (SELECT id FROM roles WHERE name = 'student'))
         RETURNING id, email, full_name, is_anonymous,
                   (SELECT name FROM roles WHERE id = role_id) AS role`,
        [normalizedEmail, hashedPassword, displayName]
      );
      userRow = insertRes.rows[0];
    }

    await pool.query(
      `INSERT INTO user_profiles (user_id) VALUES ($1) ON CONFLICT (user_id) DO NOTHING`,
      [userRow.id]
    );

    const tokenPayload = {
      userId: userRow.id,
      email: userRow.email,
      full_name: userRow.full_name,
      is_anonymous: false,
      role: userRow.role,
      roles: [userRow.role],
    };
    const token = signJwt(tokenPayload);

    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(
      JSON.stringify({
        success: true,
        message: 'Registration successful',
        token,
        user: tokenPayload,
      })
    );
    return true;
  }

  // 3. Login
  if (url.pathname === '/api/auth/login' && req.method === 'POST') {
    const { email, password } = await parseBody(req);
    const normalizedEmail = String(email || '').trim().toLowerCase();

    if (!normalizedEmail || !password) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Email and password are required' }));
      return true;
    }

    const result = await pool.query(
      `SELECT u.id, u.email, u.full_name, u.password_hash, u.is_active, u.is_anonymous, r.name AS role
       FROM app_users u
       JOIN roles r ON u.role_id = r.id
       WHERE LOWER(TRIM(u.email)) = $1`,
      [normalizedEmail]
    );

    if (result.rows.length === 0 || !result.rows[0].password_hash) {
      res.writeHead(401, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Invalid email or account not registered' }));
      return true;
    }

    const user = result.rows[0];
    if (user.is_active === false) {
      res.writeHead(403, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Account is deactivated. Contact administrator.' }));
      return true;
    }

    if (!verifyPassword(password, user.password_hash)) {
      res.writeHead(401, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Incorrect password' }));
      return true;
    }

    const tokenPayload = {
      userId: user.id,
      email: user.email,
      full_name: user.full_name || user.email.split('@')[0],
      is_anonymous: Boolean(user.is_anonymous),
      role: user.role,
      roles: [user.role],
    };
    const token = signJwt(tokenPayload);

    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(
      JSON.stringify({
        success: true,
        message: 'Login successful',
        token,
        user: tokenPayload,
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
        JSON.stringify({ error: 'Current password and new password (min 6 chars) are required' })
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
      res.end(JSON.stringify({ error: 'Current password is incorrect' }));
      return true;
    }

    const newHash = hashPassword(newPassword);
    await pool.query(`UPDATE app_users SET password_hash = $1 WHERE id = $2`, [
      newHash,
      authUser.userId,
    ]);

    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ success: true, message: 'Password updated successfully' }));
    return true;
  }

  // 5. Send & Verify OTP
  if (url.pathname === '/api/auth/send-otp' && req.method === 'POST') {
    const { email } = await parseBody(req);
    const normalizedEmail = String(email || '').trim().toLowerCase();

    if (!normalizedEmail) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Email address is required' }));
      return true;
    }

    let matchedUser = null;
    const appUserRes = await pool.query(
      `SELECT u.id, u.email, u.full_name, u.is_active, r.name AS role
       FROM app_users u
       JOIN roles r ON u.role_id = r.id
       WHERE LOWER(TRIM(u.email)) = $1
       LIMIT 1`,
      [normalizedEmail]
    );

    if (appUserRes.rows.length > 0) {
      const u = appUserRes.rows[0];
      if (u.is_active === false) {
        res.writeHead(403, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'This account is inactive.' }));
        return true;
      }
      matchedUser = {
        userId: u.id,
        email: u.email,
        full_name: u.full_name || u.email.split('@')[0],
        is_anonymous: false,
        role: u.role,
        roles: [u.role],
      };
    } else {
      const studentRes = await pool.query(
        `SELECT id, title_prefix, first_name, last_name, email, batch, course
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
          userId: s.id,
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
      res.end(JSON.stringify({ error: 'This email is not whitelisted.' }));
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
    res.end(JSON.stringify({ success: true, message: 'Verification code sent!' }));
    return true;
  }

  if (url.pathname === '/api/auth/verify-otp' && req.method === 'POST') {
    const { email, otp } = await parseBody(req);
    const normalizedEmail = String(email || '').trim().toLowerCase();
    const submittedOtp = String(otp || '').trim();

    const record = otpStore.get(normalizedEmail);
    if (!record || Date.now() > record.expiresAt || record.otp !== submittedOtp) {
      res.writeHead(401, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Invalid or expired verification code' }));
      return true;
    }

    otpStore.delete(normalizedEmail);
    const token = signJwt(record.user);

    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(
      JSON.stringify({
        success: true,
        message: 'Verification successful',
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
              r.name AS role
       FROM app_users u
       JOIN roles r ON u.role_id = r.id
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
      res.end(JSON.stringify({ error: 'Invalid role specified' }));
      return true;
    }

    const updateRes = await pool.query(
      `UPDATE app_users
       SET role_id = (SELECT id FROM roles WHERE name = $1)
       WHERE id = $2
       RETURNING id, email, full_name, is_active, (SELECT name FROM roles WHERE id = role_id) AS role`,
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
      res.end(JSON.stringify({ error: 'Boolean isActive is required' }));
      return true;
    }

    const updateRes = await pool.query(
      `UPDATE app_users
       SET is_active = $1
       WHERE id = $2
       RETURNING id, email, full_name, is_active, (SELECT name FROM roles WHERE id = role_id) AS role`,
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