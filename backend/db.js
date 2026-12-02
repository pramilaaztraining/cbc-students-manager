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


  // Inside initDb() in backend/db.js
await pool.query(`
  CREATE TABLE IF NOT EXISTS student_semester_fees (
    id SERIAL PRIMARY KEY,
    student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    semester_number INTEGER NOT NULL CHECK (semester_number >= 1 AND semester_number <= 12),
    academic_year VARCHAR(20),
    total_fee NUMERIC(10, 2) NOT NULL DEFAULT 0,
    total_installments INTEGER NOT NULL DEFAULT 1 CHECK (total_installments >= 1),
    amount_paid NUMERIC(10, 2) NOT NULL DEFAULT 0,
    pending_fee NUMERIC(10, 2) NOT NULL DEFAULT 0,
    installments_paid INTEGER NOT NULL DEFAULT 0,
    installments_pending INTEGER NOT NULL DEFAULT 1,
    status VARCHAR(20) NOT NULL DEFAULT 'Pending',
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (student_id, semester_number)
  );
`);

await pool.query(`
  CREATE TABLE IF NOT EXISTS student_fee_installments (
    id SERIAL PRIMARY KEY,
    semester_fee_id INTEGER NOT NULL REFERENCES student_semester_fees(id) ON DELETE CASCADE,
    student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    semester_number INTEGER NOT NULL,
    installment_no INTEGER NOT NULL,
    amount NUMERIC(10, 2) NOT NULL CHECK (amount > 0),
    payment_mode VARCHAR(30) NOT NULL DEFAULT 'UPI / PhonePe',
    transaction_ref VARCHAR(100),
    payment_date DATE NOT NULL DEFAULT CURRENT_DATE,
    remarks TEXT,
    recorded_by VARCHAR(120),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  );
`);

// Add inside initDatabase() in backend/db.js:
await pool.query(`
  ALTER TABLE student_fee_installments
  ADD COLUMN IF NOT EXISTS fee_category VARCHAR(40) NOT NULL DEFAULT 'Course Fee';
`);

await pool.query(`
  ALTER TABLE student_fee_installments
  ADD COLUMN IF NOT EXISTS status VARCHAR(20) NOT NULL DEFAULT 'Paid';
`);

await pool.query(`
  CREATE TABLE IF NOT EXISTS course_semester_subjects (
    id SERIAL PRIMARY KEY,
    course VARCHAR(80) NOT NULL,
    semester_number INTEGER NOT NULL CHECK (semester_number BETWEEN 1 AND 4),
    subject_name VARCHAR(160) NOT NULL,
    chapters_count INTEGER NOT NULL DEFAULT 8,
    assignments_count INTEGER NOT NULL DEFAULT 2,
    question_count INTEGER NOT NULL DEFAULT 15,
    duration_mins INTEGER NOT NULL DEFAULT 30,
    due_date DATE DEFAULT '2027-02-14',
    UNIQUE (course, semester_number, subject_name)
  );
`);

// Seed sample 4-semester curriculum across CBC courses if empty
const subjCountRes = await pool.query(`SELECT COUNT(*)::int AS cnt FROM course_semester_subjects;`);
if (subjCountRes.rows[0].cnt === 0) {
  await pool.query(`
    INSERT INTO course_semester_subjects (course, semester_number, subject_name, chapters_count, assignments_count)
    VALUES
      ('BTC', 1, 'Pentateuch (Genesis - Deuteronomy)', 8, 2),
      ('BTC', 1, 'Synoptic Gospels', 8, 2),
      ('BTC', 1, 'Basic Christian Doctrines', 6, 2),
      ('BTC', 2, 'Historical Books', 8, 2),
      ('BTC', 2, 'Acts & Early Church History', 8, 2),
      ('BTC', 2, 'Personal Evangelism', 6, 2),
      ('BTC', 3, 'Poetic & Wisdom Literature', 8, 2),
      ('BTC', 3, 'General Epistles', 8, 2),
      ('BTC', 3, 'Homiletics & Preaching', 6, 2),
      ('BTC', 4, 'Major & Minor Prophets', 8, 2),
      ('BTC', 4, 'Pastoral Ministry & Leadership', 8, 2),
      ('BTC', 4, 'Biblical Hermeneutics', 6, 2),

      ('D.Th', 1, 'Old Testament Survey I', 8, 2),
      ('D.Th', 1, 'New Testament Survey I', 8, 2),
      ('D.Th', 1, 'Systematic Theology I', 8, 2),
      ('D.Th', 2, 'Old Testament Survey II', 8, 2),
      ('D.Th', 2, 'New Testament Survey II', 8, 2),
      ('D.Th', 2, 'Church History I', 8, 2),
      ('D.Th', 3, 'Biblical Hermeneutics', 8, 2),
      ('D.Th', 3, 'Homiletics & Expository Preaching', 8, 2),
      ('D.Th', 3, 'Christian Ethics', 8, 2),
      ('D.Th', 4, 'Pastoral Care & Counseling', 8, 2),
      ('D.Th', 4, 'Missiology & Evangelism', 8, 2),
      ('D.Th', 4, 'Eschatology & Apologetics', 8, 2),

      ('B.Th', 1, 'Introduction to Biblical Studies', 8, 2),
      ('B.Th', 1, 'Pentateuch & Historical Books', 8, 2),
      ('B.Th', 1, 'New Testament Greek I', 8, 2),
      ('B.Th', 2, 'Prophetic Literature', 8, 2),
      ('B.Th', 2, 'Pauline Epistles', 8, 2),
      ('B.Th', 2, 'Systematic Theology II', 8, 2),
      ('B.Th', 3, 'Biblical Hebrew Foundations', 8, 2),
      ('B.Th', 3, 'Church Administration & Leadership', 8, 2),
      ('B.Th', 3, 'Comparative Religions', 8, 2),
      ('B.Th', 4, 'Advanced Homiletics', 8, 2),
      ('B.Th', 4, 'Contemporary Theology', 8, 2),
      ('B.Th', 4, 'Capstone Ministry Practicum', 8, 2),

      ('M.Min / M.Div', 1, 'Advanced Old Testament Exegesis', 8, 2),
      ('M.Min / M.Div', 1, 'Advanced New Testament Exegesis', 8, 2),
      ('M.Min / M.Div', 1, 'Biblical Theology & Hermeneutics', 8, 2),
      ('M.Min / M.Div', 2, 'Historical & Systematic Theology', 8, 2),
      ('M.Min / M.Div', 2, 'Transformational Church Leadership', 8, 2),
      ('M.Min / M.Div', 2, 'Cross-Cultural Missions', 8, 2),
      ('M.Min / M.Div', 3, 'Pastoral Counseling & Family Ministry', 8, 2),
      ('M.Min / M.Div', 3, 'Expository Preaching Lab', 8, 2),
      ('M.Min / M.Div', 3, 'Christian Apologetics', 8, 2),
      ('M.Min / M.Div', 4, 'Ministry Research Methodology', 8, 2),
      ('M.Min / M.Div', 4, 'Church Planting Strategy', 8, 2),
      ('M.Min / M.Div', 4, 'Master Thesis / Field Project', 8, 2),

      ('M.Th', 1, 'Seminar in Old Testament Theology', 8, 2),
      ('M.Th', 1, 'Seminar in New Testament Theology', 8, 2),
      ('M.Th', 1, 'Research Methods in Theology', 8, 2),
      ('M.Th', 2, 'Advanced Systematic Theology', 8, 2),
      ('M.Th', 2, 'History of Christian Thought', 8, 2),
      ('M.Th', 2, 'Biblical Languages Exegesis', 8, 2),
      ('M.Th', 3, 'Contextual & Indian Christian Theology', 8, 2),
      ('M.Th', 3, 'Theological Education & Pedagogy', 8, 2),
      ('M.Th', 3, 'Dissertation Proposal Seminar', 8, 2),
      ('M.Th', 4, 'M.Th Thesis Research I', 8, 2),
      ('M.Th', 4, 'M.Th Thesis Research II', 8, 2),
      ('M.Th', 4, 'Thesis Defense & Colloquium', 8, 2)
    ON CONFLICT DO NOTHING;
  `);
}
};

module.exports = {
  pool,
  initDatabase,
  UPLOADS_DIR,
  STUDENTS_UPLOAD_DIR,
};