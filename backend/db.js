/**
 * @file backend/db.js
 * @description PostgreSQL connection pool, upload directory resolution,
 * idempotent schema creation, migrations, and professor-subject seed data.
 */

const fs = require('fs');
const path = require('path');
const { Pool } = require('pg');

// Detect Vercel or AWS Lambda read-only serverless runtimes (/var/task)
const isServerlessReadOnly = Boolean(
  process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME
);

// Upload directory paths (used for local disk storage; Vercel uses in-memory Base64 data URLs)
const UPLOADS_DIR = isServerlessReadOnly
  ? path.join('/tmp', 'uploads')
  : path.join(__dirname, '..', 'uploads');

const STUDENTS_UPLOAD_DIR = path.join(UPLOADS_DIR, 'students');

// Create upload folders safely without crashing on read-only serverless filesystems
try {
  fs.mkdirSync(STUDENTS_UPLOAD_DIR, { recursive: true });
} catch (err) {
  console.warn('Skipping uploads directory creation on read-only filesystem:', err.message);
}

// Configure PostgreSQL connection pool (supports DATABASE_URL in production or local PG_* env vars)
const isProductionDb = Boolean(
  process.env.DATABASE_URL &&
    !process.env.DATABASE_URL.includes('localhost') &&
    !process.env.DATABASE_URL.includes('127.0.0.1')
);

const pool = process.env.DATABASE_URL
  ? new Pool({
      connectionString: process.env.DATABASE_URL,
      ssl: isProductionDb ? { rejectUnauthorized: false } : false,
    })
  : new Pool({
      host: process.env.PGHOST || 'localhost',
      port: Number(process.env.PGPORT || 5432),
      user: process.env.PGUSER || 'postgres',
      password: process.env.PGPASSWORD || 'postgres',
      database: process.env.PGDATABASE || 'cbc_db',
    });

/**
 * Initializes all required tables, seeds professor-subject mappings,
 * and applies column migrations idempotently.
 *
 * @returns {Promise<void>}
 */
const initDatabase = async () => {
  // 1. Application users table (Admin, Faculty, Student, and Anonymous/Guest accounts)
  await pool.query(`
    CREATE TABLE IF NOT EXISTS app_users (
      id SERIAL PRIMARY KEY,
      full_name VARCHAR(150),
      email VARCHAR(255) UNIQUE,
      password_hash TEXT,
      role VARCHAR(30) NOT NULL DEFAULT 'student',
      is_anonymous BOOLEAN NOT NULL DEFAULT FALSE,
      anonymous_id VARCHAR(120) UNIQUE,
      otp_code VARCHAR(20),
      otp_expires_at TIMESTAMP,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );
  `);

  // 2. Core student profiles table (includes extended fields & Admin-only Office Use fields)
  await pool.query(`
    CREATE TABLE IF NOT EXISTS students (
      id SERIAL PRIMARY KEY,
      title_prefix VARCHAR(20),
      first_name VARCHAR(100) NOT NULL,
      last_name VARCHAR(100),
      district VARCHAR(120),
      phone VARCHAR(30),
      email VARCHAR(255),
      course VARCHAR(100),
      batch VARCHAR(50),
      date_of_birth DATE,
      age INTEGER,
      mother_tongue VARCHAR(100),
      other_languages TEXT,
      gender VARCHAR(20),
      permanent_address TEXT,
      town VARCHAR(120),
      city VARCHAR(120),
      state VARCHAR(120),
      country VARCHAR(100) DEFAULT 'India',
      pin_code VARCHAR(20),
      nationality VARCHAR(100) DEFAULT 'Indian',
      father_name VARCHAR(150),
      mother_name VARCHAR(150),
      marital_status VARCHAR(30),
      spouse_name VARCHAR(150),
      spouse_occupation VARCHAR(150),
      children_count INTEGER DEFAULT 0,
      occupation VARCHAR(150),
      office_application_received VARCHAR(150),
      office_application_fee_received VARCHAR(150),
      office_photograph_received VARCHAR(150),
      office_reviewed_by VARCHAR(150),
      office_decision VARCHAR(30) DEFAULT 'Pending',
      office_decision_date DATE,
      office_remarks TEXT,
      interest JSONB DEFAULT '[]'::jsonb,
      evaluations JSONB DEFAULT '[]'::jsonb,
      photo_url TEXT,
      aadhar_card_url TEXT,
      education_doc_url TEXT,
      is_batch_admitted BOOLEAN DEFAULT FALSE,
      admitted_at TIMESTAMP,
      created_by_user_id INTEGER REFERENCES app_users(id) ON DELETE SET NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );
  `);

  // Ensure newer columns exist on pre-existing databases
  await pool.query(`ALTER TABLE students ADD COLUMN IF NOT EXISTS title_prefix VARCHAR(20);`);
  await pool.query(`ALTER TABLE students ADD COLUMN IF NOT EXISTS date_of_birth DATE;`);
  await pool.query(`ALTER TABLE students ADD COLUMN IF NOT EXISTS age INTEGER;`);
  await pool.query(`ALTER TABLE students ADD COLUMN IF NOT EXISTS mother_tongue VARCHAR(100);`);
  await pool.query(`ALTER TABLE students ADD COLUMN IF NOT EXISTS other_languages TEXT;`);
  await pool.query(`ALTER TABLE students ADD COLUMN IF NOT EXISTS gender VARCHAR(20);`);
  await pool.query(`ALTER TABLE students ADD COLUMN IF NOT EXISTS permanent_address TEXT;`);
  await pool.query(`ALTER TABLE students ADD COLUMN IF NOT EXISTS town VARCHAR(120);`);
  await pool.query(`ALTER TABLE students ADD COLUMN IF NOT EXISTS city VARCHAR(120);`);
  await pool.query(`ALTER TABLE students ADD COLUMN IF NOT EXISTS state VARCHAR(120);`);
  await pool.query(`ALTER TABLE students ADD COLUMN IF NOT EXISTS country VARCHAR(100) DEFAULT 'India';`);
  await pool.query(`ALTER TABLE students ADD COLUMN IF NOT EXISTS pin_code VARCHAR(20);`);
  await pool.query(`ALTER TABLE students ADD COLUMN IF NOT EXISTS nationality VARCHAR(100) DEFAULT 'Indian';`);
  await pool.query(`ALTER TABLE students ADD COLUMN IF NOT EXISTS father_name VARCHAR(150);`);
  await pool.query(`ALTER TABLE students ADD COLUMN IF NOT EXISTS mother_name VARCHAR(150);`);
  await pool.query(`ALTER TABLE students ADD COLUMN IF NOT EXISTS marital_status VARCHAR(30);`);
  await pool.query(`ALTER TABLE students ADD COLUMN IF NOT EXISTS spouse_name VARCHAR(150);`);
  await pool.query(`ALTER TABLE students ADD COLUMN IF NOT EXISTS spouse_occupation VARCHAR(150);`);
  await pool.query(`ALTER TABLE students ADD COLUMN IF NOT EXISTS children_count INTEGER DEFAULT 0;`);
  await pool.query(`ALTER TABLE students ADD COLUMN IF NOT EXISTS occupation VARCHAR(150);`);

  // Admin-only "FOR OFFICE USE ONLY" columns
  await pool.query(`ALTER TABLE students ADD COLUMN IF NOT EXISTS office_application_received VARCHAR(150);`);
  await pool.query(`ALTER TABLE students ADD COLUMN IF NOT EXISTS office_application_fee_received VARCHAR(150);`);
  await pool.query(`ALTER TABLE students ADD COLUMN IF NOT EXISTS office_photograph_received VARCHAR(150);`);
  await pool.query(`ALTER TABLE students ADD COLUMN IF NOT EXISTS office_reviewed_by VARCHAR(150);`);
  await pool.query(`ALTER TABLE students ADD COLUMN IF NOT EXISTS office_decision VARCHAR(30) DEFAULT 'Pending';`);
  await pool.query(`ALTER TABLE students ADD COLUMN IF NOT EXISTS office_decision_date DATE;`);
  await pool.query(`ALTER TABLE students ADD COLUMN IF NOT EXISTS office_remarks TEXT;`);

  await pool.query(`ALTER TABLE students ADD COLUMN IF NOT EXISTS interest JSONB DEFAULT '[]'::jsonb;`);
  await pool.query(`ALTER TABLE students ADD COLUMN IF NOT EXISTS evaluations JSONB DEFAULT '[]'::jsonb;`);
  await pool.query(`ALTER TABLE students ADD COLUMN IF NOT EXISTS photo_url TEXT;`);
  await pool.query(`ALTER TABLE students ADD COLUMN IF NOT EXISTS aadhar_card_url TEXT;`);
  await pool.query(`ALTER TABLE students ADD COLUMN IF NOT EXISTS education_doc_url TEXT;`);
  await pool.query(`ALTER TABLE students ADD COLUMN IF NOT EXISTS is_batch_admitted BOOLEAN DEFAULT FALSE;`);
  await pool.query(`ALTER TABLE students ADD COLUMN IF NOT EXISTS admitted_at TIMESTAMP;`);
  await pool.query(`ALTER TABLE students ADD COLUMN IF NOT EXISTS created_by_user_id INTEGER;`);

  // 3. Professors, Subjects, and Professor-Subjects join table
  await pool.query(`
    CREATE TABLE IF NOT EXISTS public.professors (
      professor_id SERIAL PRIMARY KEY,
      lecturer_key VARCHAR(50) UNIQUE NOT NULL,
      lecturer_name VARCHAR(100) NOT NULL
    );
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS public.subjects (
      subject_id SERIAL PRIMARY KEY,
      subject_key VARCHAR(50) UNIQUE NOT NULL,
      subject_label VARCHAR(150) NOT NULL
    );
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS public.professor_subjects (
      id SERIAL PRIMARY KEY,
      professor_id INTEGER NOT NULL REFERENCES public.professors(professor_id) ON DELETE CASCADE,
      subject_id INTEGER NOT NULL REFERENCES public.subjects(subject_id) ON DELETE CASCADE,
      UNIQUE (professor_id, subject_id)
    );
  `);

  // Seed default professor-to-subject mappings only when professor_subjects is currently empty
  const mappingCountRes = await pool.query(`SELECT COUNT(*)::int AS cnt FROM public.professor_subjects;`);
  if (mappingCountRes.rows[0].cnt === 0) {
    await pool.query(`
      INSERT INTO public.professor_subjects (professor_id, subject_id)
      SELECT p.professor_id, s.subject_id
      FROM (
        VALUES
          ('stephen', 'pentateuch'),
          ('stephen', 'synoptic'),
          ('stephen', 'historical_books'),
          ('stephen', 'loc'),
          ('rajshekar', 'acts_letters'),
          ('rajshekar', 'poetic'),
          ('rajshekar', 'general_epistles'),
          ('sampath', 'evangelism'),
          ('sampath', 'homiletics'),
          ('sampath', 'major_prophets')
      ) AS v(lecturer_key, subject_key)
      JOIN public.professors p ON LOWER(TRIM(p.lecturer_key)) = v.lecturer_key
      JOIN public.subjects s ON LOWER(TRIM(s.subject_key)) = v.subject_key
      ON CONFLICT (professor_id, subject_id) DO NOTHING;
    `);
  }

  // 4. Student Morning Devotion practical tracking table
  await pool.query(`
    CREATE TABLE IF NOT EXISTS public.student_devotions (
      id SERIAL PRIMARY KEY,
      student_id INTEGER UNIQUE NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
      preaching BOOLEAN DEFAULT FALSE,
      hosting BOOLEAN DEFAULT FALSE,
      singing BOOLEAN DEFAULT FALSE,
      attendance_score INTEGER DEFAULT 0,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );
  `);

  // 5. Post-graduation campus accommodation & stay schedule table
  await pool.query(`
    CREATE TABLE IF NOT EXISTS student_stays (
      id SERIAL PRIMARY KEY,
      student_id INTEGER UNIQUE NOT NULL REFERENCES students(id) ON DELETE CASCADE,
      stay_start_date_time TIMESTAMP,
      stay_end_date_time TIMESTAMP,
      family_parents TEXT DEFAULT '',
      sons_count INTEGER DEFAULT 0,
      daughters_count INTEGER DEFAULT 0,
      brothers_count INTEGER DEFAULT 0,
      sisters_count INTEGER DEFAULT 0,
      stay_notes TEXT DEFAULT '',
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );
  `);

  // 6. Examination scores & live exam submissions table
  await pool.query(`
    CREATE TABLE IF NOT EXISTS examination_scores (
      id SERIAL PRIMARY KEY,
      student_id INTEGER REFERENCES students(id) ON DELETE CASCADE,
      student_email VARCHAR(255),
      student_name VARCHAR(200),
      batch VARCHAR(50),
      course VARCHAR(100),
      scores JSONB DEFAULT '{}'::jsonb,
      total_marks NUMERIC(6, 2) DEFAULT 0,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );
  `);

  // 7. Flash announcements banner table
  await pool.query(`
    CREATE TABLE IF NOT EXISTS announcements (
      id SERIAL PRIMARY KEY,
      message TEXT NOT NULL,
      is_active BOOLEAN DEFAULT TRUE,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );
  `);
};

module.exports = {
  pool,
  initDatabase,
  UPLOADS_DIR,
  STUDENTS_UPLOAD_DIR,
};