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

// Initialize all required tables and schema migrations idempotently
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

  // 2. Core student profiles table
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
  await pool.query(`ALTER TABLE students ADD COLUMN IF NOT EXISTS interest JSONB DEFAULT '[]'::jsonb;`);
  await pool.query(`ALTER TABLE students ADD COLUMN IF NOT EXISTS evaluations JSONB DEFAULT '[]'::jsonb;`);
  await pool.query(`ALTER TABLE students ADD COLUMN IF NOT EXISTS photo_url TEXT;`);
  await pool.query(`ALTER TABLE students ADD COLUMN IF NOT EXISTS aadhar_card_url TEXT;`);
  await pool.query(`ALTER TABLE students ADD COLUMN IF NOT EXISTS education_doc_url TEXT;`);
  await pool.query(`ALTER TABLE students ADD COLUMN IF NOT EXISTS is_batch_admitted BOOLEAN DEFAULT FALSE;`);
  await pool.query(`ALTER TABLE students ADD COLUMN IF NOT EXISTS admitted_at TIMESTAMP;`);
  await pool.query(`ALTER TABLE students ADD COLUMN IF NOT EXISTS created_by_user_id INTEGER;`);

  // 3. Post-graduation campus accommodation & stay schedule table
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

  // 4. Examination scores & live exam submissions table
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

  // 5. Flash announcements banner table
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