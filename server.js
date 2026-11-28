const http = require('http');
const { Pool } = require('pg');
const crypto = require('crypto');

const pool = new Pool({
  user: 'postgres',
  host: 'localhost',
  database: 'cbc_db',
  password: 'postgres',
  port: 5432,
});

const hashPassword = (password) => {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.pbkdf2Sync(password, salt, 10000, 64, 'sha512').toString('hex');
  return `${salt}:${hash}`;
};

const verifyPassword = (password, storedHash) => {
  const [salt, originalHash] = storedHash.split(':');
  const hash = crypto.pbkdf2Sync(password, salt, 10000, 64, 'sha512').toString('hex');
  return hash === originalHash;
};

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

  if (url.pathname === '/' && req.method === 'GET') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ status: 'API server with Auth & CBC Manager is running successfully!' }));
    return;
  }

  const parseBody = (req) => {
    return new Promise((resolve, reject) => {
      let body = '';
      req.on('data', chunk => body += chunk);
      req.on('end', () => {
        try {
          resolve(JSON.parse(body));
        } catch (e) {
          reject(e);
        }
      });
    });
  };

  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS roles (
          id SERIAL PRIMARY KEY,
          name VARCHAR(50) UNIQUE NOT NULL
      );
    `);
    await pool.query(`
      INSERT INTO roles (name) VALUES ('admin'), ('faculty'), ('student') 
      ON CONFLICT (name) DO NOTHING;
    `);
    await pool.query(`
      CREATE TABLE IF NOT EXISTS app_users (
          id SERIAL PRIMARY KEY,
          email VARCHAR(255) UNIQUE NOT NULL,
          password_hash VARCHAR(255),
          role_id INTEGER REFERENCES roles(id) DEFAULT 3,
          is_active BOOLEAN DEFAULT TRUE,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);
    await pool.query(`
      ALTER TABLE app_users ADD COLUMN IF NOT EXISTS password_hash VARCHAR(255);
    `);
    await pool.query(`
      ALTER TABLE students ADD COLUMN IF NOT EXISTS interest JSONB DEFAULT '[]'::jsonb;
    `);
    await pool.query(`
      ALTER TABLE students ADD COLUMN IF NOT EXISTS title_prefix VARCHAR(50);
    `);
    await pool.query(`
      CREATE TABLE IF NOT EXISTS student_stays (
          student_id INTEGER PRIMARY KEY,
          stay_start_date_time TIMESTAMP,
          stay_end_date_time TIMESTAMP,
          family_parents VARCHAR(100),
          sons_count INTEGER DEFAULT 0,
          daughters_count INTEGER DEFAULT 0,
          brothers_count INTEGER DEFAULT 0,
          sisters_count INTEGER DEFAULT 0,
          stay_notes TEXT,
          updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    const formatInterestForDb = (interest) => {
      if (!interest) return JSON.stringify([]);
      if (Array.isArray(interest)) return JSON.stringify(interest);
      if (typeof interest === 'string') {
        try {
          const parsed = JSON.parse(interest);
          if (Array.isArray(parsed)) return JSON.stringify(parsed);
        } catch (e) {
          const parts = interest.split(',').map(i => i.trim()).filter(Boolean);
          return JSON.stringify(parts);
        }
      }
      return JSON.stringify([]);
    };

    if (url.pathname === '/api/auth/register' && req.method === 'POST') {
      const { email, password } = await parseBody(req);
      if (!email || !password) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Email and password are required' }));
        return;
      }

      const existingUser = await pool.query(`SELECT * FROM app_users WHERE email = $1`, [email]);
      if (existingUser.rows.length > 0 && existingUser.rows[0].password_hash) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Account already registered. Please log in.' }));
        return;
      }

      const hashedPassword = hashPassword(password);
      let user;

      if (existingUser.rows.length > 0) {
        const updateRes = await pool.query(`
          UPDATE app_users 
          SET password_hash = $1 
          WHERE email = $2 
          RETURNING id, email, (SELECT name FROM roles WHERE id = role_id) AS role;
        `, [hashedPassword, email]);
        user = updateRes.rows[0];
      } else {
        const insertRes = await pool.query(`
          INSERT INTO app_users (email, password_hash, role_id) 
          VALUES ($1, $2, 3) 
          RETURNING id, email, (SELECT name FROM roles WHERE id = role_id) AS role;
        `, [email, hashedPassword]);
        user = insertRes.rows[0];
      }

      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ success: true, message: 'Registration successful', user }));
      return;
    }

    if (url.pathname === '/api/auth/login' && req.method === 'POST') {
      const { email, password } = await parseBody(req);
      if (!email || !password) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Email and password are required' }));
        return;
      }

      const userQuery = `
        SELECT u.id, u.email, u.password_hash, r.name AS role 
        FROM app_users u 
        JOIN roles r ON u.role_id = r.id 
        WHERE u.email = $1
      `;
      const result = await pool.query(userQuery, [email]);

      if (result.rows.length === 0 || !result.rows[0].password_hash) {
        res.writeHead(401, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Invalid email or account not registered' }));
        return;
      }

      const user = result.rows[0];
      const isValid = verifyPassword(password, user.password_hash);

      if (!isValid) {
        res.writeHead(401, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Incorrect password' }));
        return;
      }

      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ 
        success: true, 
        message: 'Login successful',
        user: { id: user.id, email: user.email, role: user.role }
      }));
      return;
    }

    if (url.pathname === '/api/students' && req.method === 'GET') {
      const query = `
        SELECT id, title_prefix, first_name, last_name, district, phone, email, course, batch, interest, photo_url, created_at
        FROM students ORDER BY id ASC;
      `;
      const result = await pool.query(query);
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(result.rows));
      return;
    }

    if (url.pathname === '/api/students' && req.method === 'POST') {
      const data = await parseBody(req);
      const { title_prefix, first_name, last_name, district, phone, email, course, batch, interest, photo_url, photoUrl } = data;
      const finalTitlePrefix = (title_prefix && title_prefix.trim() !== '') ? title_prefix : null;
      const finalPhoto = photo_url || photoUrl || null;
      const interestJson = formatInterestForDb(interest);

      const query = `
        INSERT INTO students (title_prefix, first_name, last_name, district, phone, email, course, batch, interest, photo_url)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb, $10)
        RETURNING id, title_prefix, first_name, last_name, district, phone, email, course, batch, interest, photo_url, created_at;
      `;
      const result = await pool.query(query, [finalTitlePrefix, first_name, last_name, district, phone, email, course, batch, interestJson, finalPhoto]);

      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(result.rows[0]));
      return;
    }

    if (url.pathname.startsWith('/api/students/') && req.method === 'PUT') {
      const studentId = url.pathname.split('/')[3];
      const data = await parseBody(req);
      const { title_prefix, first_name, last_name, district, phone, email, course, batch, interest, photo_url, photoUrl } = data;
      const finalTitlePrefix = (title_prefix && title_prefix.trim() !== '') ? title_prefix : null;
      const finalPhoto = photo_url || photoUrl || null;
      const interestJson = formatInterestForDb(interest);

      const query = `
        UPDATE students 
        SET title_prefix = $1, first_name = $2, last_name = $3, district = $4, phone = $5, email = $6, course = $7, batch = $8, interest = $9::jsonb, photo_url = $10
        WHERE id = $11
        RETURNING id, title_prefix, first_name, last_name, district, phone, email, course, batch, interest, photo_url, created_at;
      `;
      const result = await pool.query(query, [finalTitlePrefix, first_name, last_name, district, phone, email, course, batch, interestJson, finalPhoto, Number(studentId)]);

      if (result.rows.length === 0) {
        res.writeHead(404, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Student not found' }));
        return;
      }

      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(result.rows[0]));
      return;
    }

    if (url.pathname.startsWith('/api/students/') && req.method === 'DELETE') {
      const studentId = url.pathname.split('/')[3];
      await pool.query('DELETE FROM students WHERE id = $1', [Number(studentId)]);
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ success: true }));
      return;
    }

    res.writeHead(404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Endpoint not found' }));

  } catch (err) {
    console.error('Server error:', err);
    res.writeHead(500, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: err.message }));
  }
});

const PORT = 5000;
server.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});