const fs = require('fs');
const path = require('path');
const { Pool } = require('pg');

const isProduction = Boolean(process.env.DATABASE_URL);

const pool = isProduction
  ? new Pool({
      connectionString: process.env.DATABASE_URL,
      ssl: { rejectUnauthorized: false },
    })
  : new Pool({
      user: process.env.PGUSER || 'postgres',
      host: process.env.PGHOST || 'localhost',
      database: process.env.PGDATABASE || 'cbc_db',
      password: process.env.PGPASSWORD || 'postgres',
      port: Number(process.env.PGPORT) || 5432,
    });

const UPLOAD_ROOT = path.join(__dirname, '..', 'uploads');
const STUDENTS_UPLOAD_DIR = path.join(UPLOAD_ROOT, 'students');
fs.mkdirSync(STUDENTS_UPLOAD_DIR, { recursive: true });

const initDatabase = async () => {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS roles (
        id SERIAL PRIMARY KEY,
        name VARCHAR(50) UNIQUE NOT NULL
    );
  `);
  await pool.query(`
    INSERT INTO roles (name) VALUES ('admin'), ('faculty'), ('student'), ('anonymous')
    ON CONFLICT (name) DO NOTHING;
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS app_users (
        id SERIAL PRIMARY KEY,
        email VARCHAR(255) UNIQUE,
        password_hash VARCHAR(255),
        full_name VARCHAR(150),
        is_anonymous BOOLEAN DEFAULT FALSE,
        anonymous_id VARCHAR(100) UNIQUE,
        role_id INTEGER REFERENCES roles(id) DEFAULT 3,
        is_active BOOLEAN DEFAULT TRUE,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );
  `);
  await pool.query(`ALTER TABLE app_users ALTER COLUMN email DROP NOT NULL;`);
  await pool.query(`ALTER TABLE app_users ADD COLUMN IF NOT EXISTS password_hash VARCHAR(255);`);
  await pool.query(`ALTER TABLE app_users ADD COLUMN IF NOT EXISTS full_name VARCHAR(150);`);
  await pool.query(`ALTER TABLE app_users ADD COLUMN IF NOT EXISTS is_anonymous BOOLEAN DEFAULT FALSE;`);
  await pool.query(`ALTER TABLE app_users ADD COLUMN IF NOT EXISTS anonymous_id VARCHAR(100) UNIQUE;`);
  await pool.query(`ALTER TABLE app_users ADD COLUMN IF NOT EXISTS is_active BOOLEAN DEFAULT TRUE;`);

  await pool.query(`ALTER TABLE students ADD COLUMN IF NOT EXISTS is_batch_admitted BOOLEAN DEFAULT FALSE;`);
  await pool.query(`ALTER TABLE students ADD COLUMN IF NOT EXISTS admitted_at TIMESTAMP;`);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS user_profiles (
        user_id INTEGER PRIMARY KEY REFERENCES app_users(id) ON DELETE CASCADE,
        avatar_url TEXT,
        bio TEXT,
        phone VARCHAR(30),
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS students (
        id SERIAL PRIMARY KEY,
        title_prefix VARCHAR(50),
        first_name VARCHAR(150) NOT NULL,
        last_name VARCHAR(150),
        district VARCHAR(150),
        phone VARCHAR(50),
        email VARCHAR(255),
        course VARCHAR(100),
        batch VARCHAR(100),
        interest JSONB DEFAULT '[]'::jsonb,
        evaluations JSONB DEFAULT '[]'::jsonb,
        photo_url TEXT,
        aadhar_card_url TEXT,
        education_doc_url TEXT,
        created_by_user_id INTEGER REFERENCES app_users(id) ON DELETE SET NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );
  `);
  await pool.query(`ALTER TABLE students ADD COLUMN IF NOT EXISTS interest JSONB DEFAULT '[]'::jsonb;`);
  await pool.query(`ALTER TABLE students ADD COLUMN IF NOT EXISTS evaluations JSONB DEFAULT '[]'::jsonb;`);
  await pool.query(`ALTER TABLE students ADD COLUMN IF NOT EXISTS title_prefix VARCHAR(50);`);
  await pool.query(`ALTER TABLE students ADD COLUMN IF NOT EXISTS aadhar_card_url TEXT;`);
  await pool.query(`ALTER TABLE students ADD COLUMN IF NOT EXISTS education_doc_url TEXT;`);
  await pool.query(
    `ALTER TABLE students ADD COLUMN IF NOT EXISTS created_by_user_id INTEGER REFERENCES app_users(id) ON DELETE SET NULL;`
  );

  // Migrate legacy base64 photos to disk files
  const legacyPhotos = await pool.query(
    `SELECT id, photo_url FROM students WHERE photo_url LIKE 'data:image/%'`
  );
  for (const row of legacyPhotos.rows) {
    const match = /^data:image\/([a-zA-Z0-9+.-]+);base64,(.+)$/.exec(row.photo_url);
    if (match) {
      const ext = match[1] === 'jpeg' ? 'jpg' : match[1].replace(/[^a-z0-9]/gi, '');
      const filename = `migrated-${row.id}-${Date.now()}.${ext}`;
      fs.writeFileSync(
        path.join(STUDENTS_UPLOAD_DIR, filename),
        Buffer.from(match[2], 'base64')
      );
      await pool.query(`UPDATE students SET photo_url = $1 WHERE id = $2`, [
        `/uploads/students/${filename}`,
        row.id,
      ]);
    }
  }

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
  await pool.query(`
    ALTER TABLE student_stays
      ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP;
  `);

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
  await pool.query(`CREATE INDEX IF NOT EXISTS idx_exam_questions_subject ON exam_questions (subject);`);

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
  await pool.query(`CREATE INDEX IF NOT EXISTS idx_exam_submissions_student_id ON exam_submissions (student_id);`);
  await pool.query(`CREATE INDEX IF NOT EXISTS idx_exam_submissions_subject ON exam_submissions (subject);`);

  await pool.query(`
    DELETE FROM exam_submissions a
    USING exam_submissions b
    WHERE a.id > b.id
      AND TRIM(a.student_id) = TRIM(b.student_id)
      AND LOWER(TRIM(a.subject)) = LOWER(TRIM(b.subject));
  `);
  await pool.query(`
    CREATE UNIQUE INDEX IF NOT EXISTS uq_exam_submission_student_subject
    ON exam_submissions (TRIM(student_id), LOWER(TRIM(subject)));
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS exam_schedules (
        id SERIAL PRIMARY KEY,
        batch VARCHAR(100) NOT NULL DEFAULT 'ALL',
        subject VARCHAR(100) NOT NULL,
        exam_date DATE NOT NULL,
        is_enabled BOOLEAN NOT NULL DEFAULT TRUE,
        enabled_by VARCHAR(150),
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );
  `);
  await pool.query(`ALTER TABLE exam_schedules ADD COLUMN IF NOT EXISTS batch VARCHAR(100) NOT NULL DEFAULT 'ALL';`);
  await pool.query(`DROP INDEX IF EXISTS uq_exam_schedule_subject_date;`);
  await pool.query(`
    CREATE UNIQUE INDEX IF NOT EXISTS uq_exam_schedule_batch_subject_date
      ON exam_schedules (LOWER(TRIM(batch)), LOWER(TRIM(subject)), exam_date);
  `);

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

module.exports = {
  pool,
  initDatabase,
  UPLOAD_ROOT,
  STUDENTS_UPLOAD_DIR,
};