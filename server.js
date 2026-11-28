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

// Helper to get today's server local date in YYYY-MM-DD format
const getTodayServerDate = () => {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

// Initialize database tables and seed initial quiz questions once on startup
const initDatabase = async () => {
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

  // Exam Questions Table (supports 2, 3, or 4 options)
  await pool.query(`
    CREATE TABLE IF NOT EXISTS exam_questions (
        id SERIAL PRIMARY KEY,
        subject VARCHAR(100) NOT NULL,
        question_text TEXT NOT NULL,
        option_a TEXT NOT NULL,
        option_b TEXT NOT NULL,
        option_c TEXT NULL,
        option_d TEXT NULL,
        correct_option CHAR(1) NOT NULL CHECK (correct_option IN ('A', 'B', 'C', 'D')),
        marks INT NOT NULL DEFAULT 1,
        is_active BOOLEAN NOT NULL DEFAULT TRUE,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );
  `);
  await pool.query(`
    CREATE INDEX IF NOT EXISTS idx_exam_questions_subject ON exam_questions (subject);
  `);

  // Student Exam Submissions & Scores Table
  await pool.query(`
    CREATE TABLE IF NOT EXISTS exam_submissions (
        id SERIAL PRIMARY KEY,
        student_name VARCHAR(150) NOT NULL,
        student_id VARCHAR(80) NOT NULL,
        subject VARCHAR(100) NOT NULL,
        exam_date DATE NOT NULL,
        score INT NOT NULL,
        total_marks INT NOT NULL,
        answers_json TEXT,
        submitted_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );
  `);
  await pool.query(`
    CREATE INDEX IF NOT EXISTS idx_exam_submissions_student_id ON exam_submissions (student_id);
  `);
  await pool.query(`
    CREATE INDEX IF NOT EXISTS idx_exam_submissions_subject ON exam_submissions (subject);
  `);

  // Seed default questions only if exam_questions is currently empty
  const countRes = await pool.query(`SELECT COUNT(*)::int AS count FROM exam_questions`);
  if (countRes.rows[0].count === 0) {
    await pool.query(`
      INSERT INTO exam_questions
        (subject, question_text, option_a, option_b, option_c, option_d, correct_option, marks)
      VALUES
        ('SCIENCE QUIZ', 'Rabbits are born blind.', 'True', 'False', NULL, NULL, 'A', 1),
        ('SCIENCE QUIZ', 'What makes up nearly all (99%) of a Giant Panda''s Diet?', 'Bamboo', 'Strawberries', 'Bananas', NULL, 'A', 1),
        ('SCIENCE QUIZ', 'Mice live up to 10 years', 'True', 'False', NULL, NULL, 'B', 1),
        ('SCIENCE QUIZ', 'What is the name of the phobia that involves an abnormal fear of spiders?', 'Agoraphobia', 'Arachnophobia', NULL, NULL, 'B', 1),
        ('SCIENCE QUIZ', 'What is the largest type of ''big cat'' in the world?', 'Tiger', 'Puma', NULL, NULL, 'A', 1),
        ('SCIENCE QUIZ', 'Crocodiles have no sweat glands so they use their mouths to release heat.', 'True', 'False', NULL, NULL, 'A', 1),
        ('SCIENCE QUIZ', 'Are butterflies insects?', 'Yes', 'No', NULL, NULL, 'A', 1),
        ('SCIENCE QUIZ', 'What are female elephants called?', 'Nelly', 'Cows', 'Horses', NULL, 'B', 1);
    `);
  }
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
    res.end(
      JSON.stringify({
        status: 'API server with Auth, CBC Manager & Live Exam Portal is running successfully!',
      })
    );
    return;
  }

  const parseBody = (req) => {
    return new Promise((resolve, reject) => {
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
  };

  try {
    const formatInterestForDb = (interest) => {
      if (!interest) return JSON.stringify([]);
      if (Array.isArray(interest)) return JSON.stringify(interest);
      if (typeof interest === 'string') {
        try {
          const parsed = JSON.parse(interest);
          if (Array.isArray(parsed)) return JSON.stringify(parsed);
        } catch (e) {
          const parts = interest
            .split(',')
            .map((i) => i.trim())
            .filter(Boolean);
          return JSON.stringify(parts);
        }
      }
      return JSON.stringify([]);
    };

    // ==================== AUTH ROUTES ====================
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
        const updateRes = await pool.query(
          `
          UPDATE app_users 
          SET password_hash = $1 
          WHERE email = $2 
          RETURNING id, email, (SELECT name FROM roles WHERE id = role_id) AS role;
        `,
          [hashedPassword, email]
        );
        user = updateRes.rows[0];
      } else {
        const insertRes = await pool.query(
          `
          INSERT INTO app_users (email, password_hash, role_id) 
          VALUES ($1, $2, 3) 
          RETURNING id, email, (SELECT name FROM roles WHERE id = role_id) AS role;
        `,
          [email, hashedPassword]
        );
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
      res.end(
        JSON.stringify({
          success: true,
          message: 'Login successful',
          user: { id: user.id, email: user.email, role: user.role },
        })
      );
      return;
    }

    // ==================== STUDENTS ROUTES ====================
    // Lookup logged-in student by email for auto-filling exam Name & ID
    if (url.pathname === '/api/students/by-email' && req.method === 'GET') {
      const email = url.searchParams.get('email');
      if (!email || email.trim() === '') {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Email query parameter is required' }));
        return;
      }

      const result = await pool.query(
        `SELECT id, title_prefix, first_name, last_name, email, course, batch
         FROM students
         WHERE LOWER(TRIM(email)) = LOWER(TRIM($1))
         ORDER BY id DESC
         LIMIT 1`,
        [email]
      );

      if (result.rows.length === 0) {
        res.writeHead(404, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'No student profile found for this login email' }));
        return;
      }

      const s = result.rows[0];
      const fullName = [s.title_prefix, s.first_name, s.last_name]
        .filter(Boolean)
        .join(' ')
        .trim();

      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          id: s.id,
          full_name: fullName,
          email: s.email,
          course: s.course,
          batch: s.batch,
        })
      );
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
      const {
        title_prefix,
        first_name,
        last_name,
        district,
        phone,
        email,
        course,
        batch,
        interest,
        photo_url,
        photoUrl,
      } = data;
      const finalTitlePrefix = title_prefix && title_prefix.trim() !== '' ? title_prefix : null;
      const finalPhoto = photo_url || photoUrl || null;
      const interestJson = formatInterestForDb(interest);

      const query = `
        INSERT INTO students (title_prefix, first_name, last_name, district, phone, email, course, batch, interest, photo_url)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb, $10)
        RETURNING id, title_prefix, first_name, last_name, district, phone, email, course, batch, interest, photo_url, created_at;
      `;
      const result = await pool.query(query, [
        finalTitlePrefix,
        first_name,
        last_name,
        district,
        phone,
        email,
        course,
        batch,
        interestJson,
        finalPhoto,
      ]);

      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(result.rows[0]));
      return;
    }

    if (url.pathname.startsWith('/api/students/') && req.method === 'PUT') {
      const studentId = url.pathname.split('/')[3];
      const data = await parseBody(req);
      const {
        title_prefix,
        first_name,
        last_name,
        district,
        phone,
        email,
        course,
        batch,
        interest,
        photo_url,
        photoUrl,
      } = data;
      const finalTitlePrefix = title_prefix && title_prefix.trim() !== '' ? title_prefix : null;
      const finalPhoto = photo_url || photoUrl || null;
      const interestJson = formatInterestForDb(interest);

      const query = `
        UPDATE students 
        SET title_prefix = $1, first_name = $2, last_name = $3, district = $4, phone = $5, email = $6, course = $7, batch = $8, interest = $9::jsonb, photo_url = $10
        WHERE id = $11
        RETURNING id, title_prefix, first_name, last_name, district, phone, email, course, batch, interest, photo_url, created_at;
      `;
      const result = await pool.query(query, [
        finalTitlePrefix,
        first_name,
        last_name,
        district,
        phone,
        email,
        course,
        batch,
        interestJson,
        finalPhoto,
        Number(studentId),
      ]);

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

    // ==================== LIVE EXAM PORTAL ROUTES ====================
    // 1. Fetch & shuffle questions for a given subject
    if (url.pathname === '/api/exams/questions' && req.method === 'GET') {
      const subject = url.searchParams.get('subject');
      if (!subject || subject.trim() === '') {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Subject query parameter is required' }));
        return;
      }

      const result = await pool.query(
        `SELECT id, subject, question_text, option_a, option_b, option_c, option_d, marks
         FROM exam_questions
         WHERE LOWER(subject) = LOWER($1) AND is_active = TRUE`,
        [subject.trim()]
      );

      // Fisher-Yates shuffle on the server so question order changes on every load
      const questions = [...result.rows];
      for (let i = questions.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [questions[i], questions[j]] = [questions[j], questions[i]];
      }

      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ questions, serverDate: getTodayServerDate() }));
      return;
    }

    // 2. Grade submitted exam & store verified student details + current date + score
    if (url.pathname === '/api/exams/submit' && req.method === 'POST') {
      const { studentName, studentId, email, subject, answers } = await parseBody(req);

      if (!subject || !answers) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Subject and answers are required' }));
        return;
      }

      // Resolve verified Student ID and Full Name from the students database table
      let verifiedStudentId = studentId ? String(studentId).trim() : '';
      let verifiedStudentName = studentName ? String(studentName).trim() : '';

      if (verifiedStudentId && /^\d+$/.test(verifiedStudentId)) {
        const stuRes = await pool.query(
          `SELECT id, title_prefix, first_name, last_name
           FROM students WHERE id = $1 LIMIT 1`,
          [Number(verifiedStudentId)]
        );
        if (stuRes.rows.length > 0) {
          const s = stuRes.rows[0];
          verifiedStudentId = String(s.id);
          verifiedStudentName = [s.title_prefix, s.first_name, s.last_name]
            .filter(Boolean)
            .join(' ')
            .trim();
        }
      } else if (email && email.trim() !== '') {
        const stuRes = await pool.query(
          `SELECT id, title_prefix, first_name, last_name
           FROM students WHERE LOWER(TRIM(email)) = LOWER(TRIM($1)) LIMIT 1`,
          [email]
        );
        if (stuRes.rows.length > 0) {
          const s = stuRes.rows[0];
          verifiedStudentId = String(s.id);
          verifiedStudentName = [s.title_prefix, s.first_name, s.last_name]
            .filter(Boolean)
            .join(' ')
            .trim();
        }
      }

      if (!verifiedStudentName || !verifiedStudentId) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(
          JSON.stringify({
            error:
              'Logged-in student record not found in database. Please create your student profile first.',
          })
        );
        return;
      }

      // Always enforce server's current date so it cannot be altered by the student
      const lockedExamDate = getTodayServerDate();

      const keyResult = await pool.query(
        `SELECT id, correct_option, marks
         FROM exam_questions
         WHERE LOWER(subject) = LOWER($1) AND is_active = TRUE`,
        [subject.trim()]
      );

      let score = 0;
      let totalMarks = 0;

      keyResult.rows.forEach((q) => {
        const qMarks = Number(q.marks) || 1;
        totalMarks += qMarks;
        const chosen = (answers[q.id] || '').toString().trim().toUpperCase();
        if (chosen && chosen === q.correct_option.trim().toUpperCase()) {
          score += qMarks;
        }
      });

      const insertResult = await pool.query(
        `INSERT INTO exam_submissions
          (student_name, student_id, subject, exam_date, score, total_marks, answers_json)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         RETURNING id, student_name, student_id, subject, exam_date, score, total_marks, submitted_at`,
        [
          verifiedStudentName,
          verifiedStudentId,
          subject.trim(),
          lockedExamDate,
          score,
          totalMarks,
          JSON.stringify(answers),
        ]
      );

      res.writeHead(201, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          success: true,
          message: 'Exam submitted and score saved successfully',
          submission: insertResult.rows[0],
          score,
          totalMarks,
        })
      );
      return;
    }

    // 3. List all exam submissions (optional filter by ?subject= or ?studentId=)
    if (url.pathname === '/api/exams/submissions' && req.method === 'GET') {
      const subject = url.searchParams.get('subject');
      const studentId = url.searchParams.get('studentId');

      const conditions = [];
      const params = [];

      if (subject && subject.trim() !== '') {
        params.push(subject.trim());
        conditions.push(`LOWER(subject) = LOWER($${params.length})`);
      }
      if (studentId && studentId.trim() !== '') {
        params.push(studentId.trim());
        conditions.push(`LOWER(student_id) = LOWER($${params.length})`);
      }

      const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
      const result = await pool.query(
        `SELECT id, student_name, student_id, subject, exam_date, score, total_marks, submitted_at
         FROM exam_submissions
         ${whereClause}
         ORDER BY submitted_at DESC`,
        params
      );

      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(result.rows));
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
initDatabase()
  .then(() => {
    server.listen(PORT, () => {
      console.log(`Server running on http://localhost:${PORT}`);
    });
  })
  .catch((err) => {
    console.error('Failed to initialize database:', err);
    process.exit(1);
  });