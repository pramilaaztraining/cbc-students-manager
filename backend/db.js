/**
 * @file backend/db.js
 * @description PostgreSQL connection pool, upload directory resolution,
 * idempotent schema creation, migrations, and normalized curriculum seed data.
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
 * Initializes all required tables, seeds normalized curriculum mappings,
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

  // 2. Core student profiles table (includes roll_no, extended fields & Admin-only Office Use fields)
  await pool.query(`
    CREATE TABLE IF NOT EXISTS students (
      id SERIAL PRIMARY KEY,
      roll_no VARCHAR(50) UNIQUE,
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
  await pool.query(`ALTER TABLE students ADD COLUMN IF NOT EXISTS roll_no VARCHAR(50);`);
  await pool.query(`
    CREATE UNIQUE INDEX IF NOT EXISTS idx_students_roll_no_unique
    ON students (roll_no)
    WHERE roll_no IS NOT NULL AND roll_no <> '';
  `);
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

  // Backfill roll_no for existing rows where roll_no is NULL/empty, restarting at 01 per (course, batch)
  await pool.query(`
    WITH ranked_students AS (
      SELECT
        id,
        UPPER(TRIM(COALESCE(course, ''))) AS raw_course,
        COALESCE(
          NULLIF(REGEXP_REPLACE(COALESCE(course, ''), '[^A-Za-z0-9]', '', 'g'), ''),
          'STU'
        ) AS course_code,
        LPAD(
          COALESCE(NULLIF(SUBSTRING(COALESCE(batch, '') FROM '(\\d+)'), ''), '0'),
          2,
          '0'
        ) AS batch_no,
        EXTRACT(YEAR FROM COALESCE(admitted_at, created_at, CURRENT_TIMESTAMP))::INT AS adm_year,
        ROW_NUMBER() OVER (
          PARTITION BY
            UPPER(TRIM(COALESCE(course, ''))),
            UPPER(TRIM(COALESCE(batch, '')))
          ORDER BY id ASC
        ) AS batch_seq
      FROM students
      WHERE roll_no IS NULL OR TRIM(roll_no) = ''
    )
    UPDATE students s
    SET roll_no = CASE
      WHEN r.raw_course = 'BTC' THEN
        'BTC_' || r.batch_no || '_' || LPAD(r.batch_seq::TEXT, 2, '0')
      WHEN r.raw_course LIKE '%M.DIV%' OR r.raw_course LIKE '%MDIV%' THEN
        'CBC_MDIV_' || r.adm_year || '_' || LPAD(r.batch_seq::TEXT, 2, '0')
      ELSE
        'CBC_' || UPPER(r.course_code) || '_' || r.adm_year || '_' || LPAD(r.batch_seq::TEXT, 2, '0')
    END
    FROM ranked_students r
    WHERE s.id = r.id;
  `);

  // 3. Student Morning Devotion practical tracking table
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

  // 4. Campus Accommodation & stay schedule table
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

  // 5. Examination scores & live exam submissions table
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

  // 6. Flash announcements banner table
  await pool.query(`
    CREATE TABLE IF NOT EXISTS announcements (
      id SERIAL PRIMARY KEY,
      message TEXT NOT NULL,
      is_active BOOLEAN DEFAULT TRUE,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );
  `);

  // 7. Semester Fees & Installments tables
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

  await pool.query(`
    ALTER TABLE student_fee_installments
    ADD COLUMN IF NOT EXISTS fee_category VARCHAR(40) NOT NULL DEFAULT 'Course Fee';
  `);

  await pool.query(`
    ALTER TABLE student_fee_installments
    ADD COLUMN IF NOT EXISTS status VARCHAR(20) NOT NULL DEFAULT 'Paid';
  `);

  // 8. 4-semester courseware table (used by feePayments.js & exams)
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

  await pool.query(`DELETE FROM course_semester_subjects;`);

  await pool.query(`
    INSERT INTO course_semester_subjects (course, semester_number, subject_name, chapters_count, assignments_count)
    VALUES
      -- BTC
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

      -- D.Th
      ('D.Th', 1, 'O.T Survey', 8, 2),
      ('D.Th', 1, 'Basic Spirituality', 8, 2),
      ('D.Th', 1, 'Church History – I', 8, 2),
      ('D.Th', 1, 'Systematic Theology – I', 8, 2),
      ('D.Th', 1, 'Outreach Program', 8, 2),
      ('D.Th', 2, 'N.T Survey', 8, 2),
      ('D.Th', 2, 'Major Religions in India', 8, 2),
      ('D.Th', 2, 'Church History – II (Indian)', 8, 2),
      ('D.Th', 2, 'Systematic Theology – II', 8, 2),
      ('D.Th', 2, 'Introduction to Mission', 8, 2),
      ('D.Th', 3, 'Life of Christ', 8, 2),
      ('D.Th', 3, 'Pastoral Care & Counseling', 8, 2),
      ('D.Th', 3, 'Research Methodology', 8, 2),
      ('D.Th', 3, 'Christian Ethics', 8, 2),
      ('D.Th', 3, 'Personal Evangelism', 8, 2),
      ('D.Th', 4, 'Praise & Worship', 8, 2),
      ('D.Th', 4, 'Christian Education', 8, 2),
      ('D.Th', 4, 'Hermeneutics & Homiletics', 8, 2),
      ('D.Th', 4, 'Church Administration & Leadership', 8, 2),
      ('D.Th', 4, 'Apologetics', 8, 2),

      -- B.Th
      ('B.Th', 1, 'O.T Survey', 8, 2),
      ('B.Th', 1, 'Basic Spirituality', 8, 2),
      ('B.Th', 1, 'Church History – I', 8, 2),
      ('B.Th', 1, 'Systematic Theology – I', 8, 2),
      ('B.Th', 1, 'Outreach Program', 8, 2),
      ('B.Th', 2, 'N.T Survey', 8, 2),
      ('B.Th', 2, 'Major Religions in India', 8, 2),
      ('B.Th', 2, 'Church History – II (Indian)', 8, 2),
      ('B.Th', 2, 'Systematic Theology – II', 8, 2),
      ('B.Th', 2, 'Introduction to Mission', 8, 2),
      ('B.Th', 3, 'Life of Christ', 8, 2),
      ('B.Th', 3, 'Pastoral Care & Counseling', 8, 2),
      ('B.Th', 3, 'Research Methodology', 8, 2),
      ('B.Th', 3, 'Christian Ethics', 8, 2),
      ('B.Th', 3, 'Personal Evangelism', 8, 2),
      ('B.Th', 4, 'Praise & Worship', 8, 2),
      ('B.Th', 4, 'Christian Education', 8, 2),
      ('B.Th', 4, 'Hermeneutics & Homiletics', 8, 2),
      ('B.Th', 4, 'Church Administration & Leadership', 8, 2),
      ('B.Th', 4, 'Apologetics', 8, 2),

      -- M.Min / M.Div
      ('M.Min / M.Div', 1, 'Advan. O.T Survey', 8, 2),
      ('M.Min / M.Div', 1, 'Christian Leadership', 8, 2),
      ('M.Min / M.Div', 1, 'Indian Christian Theology', 8, 2),
      ('M.Min / M.Div', 1, 'Personal Discipleship', 8, 2),
      ('M.Min / M.Div', 1, 'Church Planting & Missions', 8, 2),
      ('M.Min / M.Div', 2, 'Hermeneutics & Homiletics', 8, 2),
      ('M.Min / M.Div', 2, 'Advanced N.T', 8, 2),
      ('M.Min / M.Div', 2, 'History of Israel & India', 8, 2),
      ('M.Min / M.Div', 2, 'Systematic Theology', 8, 2),
      ('M.Min / M.Div', 2, 'Pastoral Theology', 8, 2),
      ('M.Min / M.Div', 3, 'Adv. Christian Education', 8, 2),
      ('M.Min / M.Div', 3, 'World Religions', 8, 2),
      ('M.Min / M.Div', 3, 'Christian Apologetics', 8, 2),
      ('M.Min / M.Div', 3, 'Research Methodology', 8, 2),
      ('M.Min / M.Div', 3, 'Christian Counseling', 8, 2),
      ('M.Min / M.Div', 4, 'Modern Church History', 8, 2),
      ('M.Min / M.Div', 4, 'Children & Youth Ministry', 8, 2),
      ('M.Min / M.Div', 4, 'Biblical Theology', 8, 2),
      ('M.Min / M.Div', 4, 'Practical Preaching', 8, 2),
      ('M.Min / M.Div', 4, 'Thesis Writing', 8, 2),

      -- M.Th
      ('M.Th', 1, 'Advan. O.T Survey', 8, 2),
      ('M.Th', 1, 'Christian Leadership', 8, 2),
      ('M.Th', 1, 'Indian Christian Theology', 8, 2),
      ('M.Th', 1, 'Personal Discipleship', 8, 2),
      ('M.Th', 1, 'Church Planting & Missions', 8, 2),
      ('M.Th', 2, 'Hermeneutics & Homiletics', 8, 2),
      ('M.Th', 2, 'Advanced N.T', 8, 2),
      ('M.Th', 2, 'History of Israel & India', 8, 2),
      ('M.Th', 2, 'Systematic Theology', 8, 2),
      ('M.Th', 2, 'Pastoral Theology', 8, 2),
      ('M.Th', 3, 'Adv. Christian Education', 8, 2),
      ('M.Th', 3, 'World Religions', 8, 2),
      ('M.Th', 3, 'Christian Apologetics', 8, 2),
      ('M.Th', 3, 'Research Methodology', 8, 2),
      ('M.Th', 3, 'Christian Counseling', 8, 2),
      ('M.Th', 4, 'Modern Church History', 8, 2),
      ('M.Th', 4, 'Children & Youth Ministry', 8, 2),
      ('M.Th', 4, 'Biblical Theology', 8, 2),
      ('M.Th', 4, 'Practical Preaching', 8, 2),
      ('M.Th', 4, 'Thesis Writing', 8, 2)
    ON CONFLICT DO NOTHING;
  `);

  // 9. Self-heal legacy curriculum tables if an older schema without `track_key` exists
  const legacyCurriculumCheck = await pool.query(`
    SELECT 1
    FROM information_schema.tables
    WHERE table_schema = 'public'
      AND table_name IN ('courses', 'course_sections', 'course_subjects')
      AND NOT EXISTS (
        SELECT 1
        FROM information_schema.columns
        WHERE table_schema = 'public'
          AND table_name = information_schema.tables.table_name
          AND column_name = 'track_key'
      );
  `);

  if (legacyCurriculumCheck.rows.length > 0) {
    await pool.query(`
      DROP TABLE IF EXISTS public.course_subjects CASCADE;
      DROP TABLE IF EXISTS public.course_sections CASCADE;
      DROP TABLE IF EXISTS public.courses CASCADE;
    `);
  }

  // 10. Normalized Curriculum Hierarchy Tables (Courses -> Sections -> Subjects)
  await pool.query(`
    CREATE TABLE IF NOT EXISTS public.courses (
      id SERIAL PRIMARY KEY,
      track_key VARCHAR(30) NOT NULL UNIQUE,
      course_name VARCHAR(120) NOT NULL UNIQUE,
      title VARCHAR(150) NOT NULL,
      subtitle VARCHAR(200),
      course_aliases TEXT[] NOT NULL DEFAULT '{}',
      display_order INT NOT NULL DEFAULT 0,
      is_active BOOLEAN NOT NULL DEFAULT TRUE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS public.course_sections (
      id SERIAL PRIMARY KEY,
      track_key VARCHAR(30) NOT NULL REFERENCES public.courses(track_key) ON DELETE CASCADE,
      section_key VARCHAR(60) NOT NULL,
      badge_code VARCHAR(30) NOT NULL,
      label VARCHAR(120) NOT NULL,
      telugu_label VARCHAR(120),
      display_order INT NOT NULL DEFAULT 0,
      UNIQUE (track_key, section_key)
    );
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS public.course_subjects (
      id SERIAL PRIMARY KEY,
      track_key VARCHAR(30) NOT NULL REFERENCES public.courses(track_key) ON DELETE CASCADE,
      section_key VARCHAR(60) NOT NULL,
      subject_key VARCHAR(120) NOT NULL,
      subject_name VARCHAR(150) NOT NULL,
      semester VARCHAR(60) NOT NULL,
      credit_hours INT,
      aliases TEXT[] NOT NULL DEFAULT '{}',
      display_order INT NOT NULL DEFAULT 0,
      is_active BOOLEAN NOT NULL DEFAULT TRUE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      UNIQUE (track_key, subject_key),
      FOREIGN KEY (track_key, section_key)
        REFERENCES public.course_sections(track_key, section_key) ON DELETE CASCADE
    );
  `);

  // Keep BTC (for existing BTC students) + D.Th & B.Th + M.DIV & M.Th
  await pool.query(`
    DELETE FROM public.courses
    WHERE track_key NOT IN ('btc', 'dth_bth', 'mdiv_mth');
  `);

  await pool.query(`
    INSERT INTO public.courses (track_key, course_name, title, subtitle, course_aliases, display_order, is_active)
    VALUES
      (
        'btc',
        'BTC',
        'BTC (Bible Training Course)',
        '12 Core Foundation Subjects',
        ARRAY['btc', 'bible training course'],
        1,
        TRUE
      ),
      (
        'dth_bth',
        'D.Th & B.Th',
        'D.Th & B.Th Subjects',
        'First Year & Second Year (First & Second Semester) — 20 Subjects (53 Credits)',
        ARRAY['d.th', 'dth', 'b.th', 'bth', 'd.th & b.th', 'd.th / b.th'],
        2,
        TRUE
      ),
      (
        'mdiv_mth',
        'M.DIV & M.Th',
        'M.DIV & M.Th SUBJECTS',
        'First Year & Second Year (First & Second Semester) — 20 Subjects',
        ARRAY['m.div', 'mdiv', 'm.th', 'mth', 'm.min', 'm.min / m.div', 'm.div & m.th', 'm.div / m.th'],
        3,
        TRUE
      )
    ON CONFLICT (track_key) DO UPDATE SET
      course_name = EXCLUDED.course_name,
      title = EXCLUDED.title,
      subtitle = EXCLUDED.subtitle,
      course_aliases = EXCLUDED.course_aliases,
      display_order = EXCLUDED.display_order,
      is_active = TRUE;
  `);

  // Remove any sections other than the valid ones
  await pool.query(`
    DELETE FROM public.course_sections
    WHERE (track_key = 'btc' AND section_key <> 'core')
       OR (track_key IN ('dth_bth', 'mdiv_mth') AND section_key NOT IN ('y1_s1', 'y1_s2', 'y2_s1', 'y2_s2'));
  `);

  await pool.query(`
    INSERT INTO public.course_sections (track_key, section_key, badge_code, label, telugu_label, display_order)
    VALUES
      ('btc', 'core', 'BTC', 'Core Bible Training Subjects', 'ప్రాథమిక బైబిల్ శిక్షణ అంశాలు', 1),

      ('dth_bth', 'y1_s1', 'Y1-S1', 'First Year — First Semester', 'మొదటి సంవత్సరం • మొదటి సెమిస్టర్', 1),
      ('dth_bth', 'y1_s2', 'Y1-S2', 'First Year — Second Semester', 'మొదటి సంవత్సరం • రెండవ సెమిస్టర్', 2),
      ('dth_bth', 'y2_s1', 'Y2-S1', 'Second Year — First Semester', 'రెండవ సంవత్సరం • మొదటి సెమిస్టర్', 3),
      ('dth_bth', 'y2_s2', 'Y2-S2', 'Second Year — Second Semester', 'రెండవ సంవత్సరం • రెండవ సెమిస్టర్', 4),

      ('mdiv_mth', 'y1_s1', 'Y1-S1', 'First Year — First Semester', 'మొదటి సంవత్సరం • మొదటి సెమిస్టర్', 1),
      ('mdiv_mth', 'y1_s2', 'Y1-S2', 'First Year — Second Semester', 'మొదటి సంవత్సరం • రెండవ సెమిస్టర్', 2),
      ('mdiv_mth', 'y2_s1', 'Y2-S1', 'Second Year — First Semester', 'రెండవ సంవత్సరం • మొదటి సెమిస్టర్', 3),
      ('mdiv_mth', 'y2_s2', 'Y2-S2', 'Second Year — Second Semester', 'రెండవ సంవత్సరం • రెండవ సెమిస్టర్', 4)
    ON CONFLICT (track_key, section_key) DO UPDATE SET
      badge_code = EXCLUDED.badge_code,
      label = EXCLUDED.label,
      telugu_label = EXCLUDED.telugu_label,
      display_order = EXCLUDED.display_order;
  `);

  // Delete any subjects outside BTC (12) + D.Th & B.Th (20) + M.DIV & M.Th (20)
  await pool.query(`
    DELETE FROM public.course_subjects
    WHERE subject_key NOT IN (
      'btc_pentateuch','btc_synoptic_gospels','btc_historical_books','btc_life_of_christ',
      'btc_acts_letters','btc_poetic_books','btc_general_epistles','btc_evangelism',
      'btc_homiletics','btc_major_prophets','btc_minor_prophets','btc_revelation',
      'dth_y1_s1_1','dth_y1_s1_2','dth_y1_s1_3','dth_y1_s1_4','dth_y1_s1_5',
      'dth_y1_s2_1','dth_y1_s2_2','dth_y1_s2_3','dth_y1_s2_4','dth_y1_s2_5',
      'dth_y2_s1_1','dth_y2_s1_2','dth_y2_s1_3','dth_y2_s1_4','dth_y2_s1_5',
      'dth_y2_s2_1','dth_y2_s2_2','dth_y2_s2_3','dth_y2_s2_4','dth_y2_s2_5',
      'mdiv_y1_s1_1','mdiv_y1_s1_2','mdiv_y1_s1_3','mdiv_y1_s1_4','mdiv_y1_s1_5',
      'mdiv_y1_s2_1','mdiv_y1_s2_2','mdiv_y1_s2_3','mdiv_y1_s2_4','mdiv_y1_s2_5',
      'mdiv_y2_s1_1','mdiv_y2_s1_2','mdiv_y2_s1_3','mdiv_y2_s1_4','mdiv_y2_s1_5',
      'mdiv_y2_s2_1','mdiv_y2_s2_2','mdiv_y2_s2_3','mdiv_y2_s2_4','mdiv_y2_s2_5'
    );
  `);

  // Upsert exact subjects
  await pool.query(`
    INSERT INTO public.course_subjects
      (track_key, section_key, subject_key, subject_name, semester, credit_hours, aliases, display_order, is_active)
    VALUES
      -- ==================== BTC (12 Core Subjects) ====================
      ('btc', 'core', 'btc_pentateuch', 'Pentateuch', 'Semester 1', NULL, ARRAY['pentateuch'], 1, TRUE),
      ('btc', 'core', 'btc_synoptic_gospels', 'Synoptic Gospels', 'Semester 1', NULL, ARRAY['synoptic', 'synoptic gospels'], 2, TRUE),
      ('btc', 'core', 'btc_historical_books', 'Historical Books', 'Semester 1', NULL, ARRAY['historical_books', 'historical books'], 3, TRUE),
      ('btc', 'core', 'btc_life_of_christ', 'Life of Christ', 'Semester 2', NULL, ARRAY['loc', 'life of christ'], 4, TRUE),
      ('btc', 'core', 'btc_acts_letters', 'Acts & Letters', 'Semester 2', NULL, ARRAY['acts_letters', 'acts & letters'], 5, TRUE),
      ('btc', 'core', 'btc_poetic_books', 'Poetic Books', 'Semester 2', NULL, ARRAY['poetic', 'poetic books'], 6, TRUE),
      ('btc', 'core', 'btc_general_epistles', 'General Epistles', 'Semester 3', NULL, ARRAY['general_epistles', 'general epistles'], 7, TRUE),
      ('btc', 'core', 'btc_evangelism', 'Evangelism', 'Semester 3', NULL, ARRAY['evangelism'], 8, TRUE),
      ('btc', 'core', 'btc_homiletics', 'Homiletics', 'Semester 3', NULL, ARRAY['homiletics'], 9, TRUE),
      ('btc', 'core', 'btc_major_prophets', 'Major Prophets', 'Semester 4', NULL, ARRAY['major_prophets', 'major prophets'], 10, TRUE),
      ('btc', 'core', 'btc_minor_prophets', 'Minor Prophets', 'Semester 4', NULL, ARRAY['minor_prophets', 'minor prophets'], 11, TRUE),
      ('btc', 'core', 'btc_revelation', 'Revelation', 'Semester 4', NULL, ARRAY['revelation', 'book of revelation'], 12, TRUE),

      -- ==================== D.Th & B.Th (20 Exact Subjects) ====================
      -- First Year -> First Semester
      ('dth_bth', 'y1_s1', 'dth_y1_s1_1', 'O.T Survey', 'First Year • First Semester', 3, ARRAY['o.t survey', 'ot survey'], 1, TRUE),
      ('dth_bth', 'y1_s1', 'dth_y1_s1_2', 'Basic Spirituality', 'First Year • First Semester', 2, ARRAY['basic spirituality'], 2, TRUE),
      ('dth_bth', 'y1_s1', 'dth_y1_s1_3', 'Church History – I', 'First Year • First Semester', 3, ARRAY['church history - i', 'church history i'], 3, TRUE),
      ('dth_bth', 'y1_s1', 'dth_y1_s1_4', 'Systematic Theology – I', 'First Year • First Semester', 3, ARRAY['systematic theology - i', 'systematic theology i'], 4, TRUE),
      ('dth_bth', 'y1_s1', 'dth_y1_s1_5', 'Outreach Program', 'First Year • First Semester', 2, ARRAY['outreach program'], 5, TRUE),

      -- First Year -> Second Semester
      ('dth_bth', 'y1_s2', 'dth_y1_s2_1', 'N.T Survey', 'First Year • Second Semester', 3, ARRAY['n.t survey', 'nt survey'], 6, TRUE),
      ('dth_bth', 'y1_s2', 'dth_y1_s2_2', 'Major Religions in India', 'First Year • Second Semester', 3, ARRAY['major religions in india'], 7, TRUE),
      ('dth_bth', 'y1_s2', 'dth_y1_s2_3', 'Church History – II (Indian)', 'First Year • Second Semester', 3, ARRAY['church history - ii (indian)', 'church history ii'], 8, TRUE),
      ('dth_bth', 'y1_s2', 'dth_y1_s2_4', 'Systematic Theology – II', 'First Year • Second Semester', 3, ARRAY['systematic theology - ii', 'systematic theology ii'], 9, TRUE),
      ('dth_bth', 'y1_s2', 'dth_y1_s2_5', 'Introduction to Mission', 'First Year • Second Semester', 2, ARRAY['introduction to mission'], 10, TRUE),

      -- Second Year -> First Semester
      ('dth_bth', 'y2_s1', 'dth_y2_s1_1', 'Life of Christ', 'Second Year • First Semester', 2, ARRAY['life of christ'], 11, TRUE),
      ('dth_bth', 'y2_s1', 'dth_y2_s1_2', 'Pastoral Care & Counseling', 'Second Year • First Semester', 3, ARRAY['pastoral care & counseling'], 12, TRUE),
      ('dth_bth', 'y2_s1', 'dth_y2_s1_3', 'Research Methodology', 'Second Year • First Semester', 3, ARRAY['research methodology'], 13, TRUE),
      ('dth_bth', 'y2_s1', 'dth_y2_s1_4', 'Christian Ethics', 'Second Year • First Semester', 3, ARRAY['christian ethics'], 14, TRUE),
      ('dth_bth', 'y2_s1', 'dth_y2_s1_5', 'Personal Evangelism', 'Second Year • First Semester', 2, ARRAY['personal evangelism'], 15, TRUE),

      -- Second Year -> Second Semester
      ('dth_bth', 'y2_s2', 'dth_y2_s2_1', 'Praise & Worship', 'Second Year • Second Semester', 2, ARRAY['praise & worship'], 16, TRUE),
      ('dth_bth', 'y2_s2', 'dth_y2_s2_2', 'Christian Education', 'Second Year • Second Semester', 3, ARRAY['christian education'], 17, TRUE),
      ('dth_bth', 'y2_s2', 'dth_y2_s2_3', 'Hermeneutics & Homiletics', 'Second Year • Second Semester', 3, ARRAY['hermeneutics & homiletics'], 18, TRUE),
      ('dth_bth', 'y2_s2', 'dth_y2_s2_4', 'Church Administration & Leadership', 'Second Year • Second Semester', 3, ARRAY['church administration & leadership'], 19, TRUE),
      ('dth_bth', 'y2_s2', 'dth_y2_s2_5', 'Apologetics', 'Second Year • Second Semester', 2, ARRAY['apologetics'], 20, TRUE),

      -- ==================== M.DIV & M.Th (20 Exact Subjects) ====================
      -- First Year -> First Semester
      ('mdiv_mth', 'y1_s1', 'mdiv_y1_s1_1', 'Advan. O.T Survey', 'First Year • First Semester', NULL, ARRAY['advan. o.t survey', 'advanced ot survey'], 1, TRUE),
      ('mdiv_mth', 'y1_s1', 'mdiv_y1_s1_2', 'Christian Leadership', 'First Year • First Semester', NULL, ARRAY['christian leadership'], 2, TRUE),
      ('mdiv_mth', 'y1_s1', 'mdiv_y1_s1_3', 'Indian Christian Theology', 'First Year • First Semester', NULL, ARRAY['indian christian theology'], 3, TRUE),
      ('mdiv_mth', 'y1_s1', 'mdiv_y1_s1_4', 'Personal Discipleship', 'First Year • First Semester', NULL, ARRAY['personal discipleship'], 4, TRUE),
      ('mdiv_mth', 'y1_s1', 'mdiv_y1_s1_5', 'Church Planting & Missions', 'First Year • First Semester', NULL, ARRAY['church planting & missions'], 5, TRUE),

      -- First Year -> Second Semester
      ('mdiv_mth', 'y1_s2', 'mdiv_y1_s2_1', 'Hermeneutics & Homiletics', 'First Year • Second Semester', NULL, ARRAY['hermeneutics & homiletics'], 6, TRUE),
      ('mdiv_mth', 'y1_s2', 'mdiv_y1_s2_2', 'Advanced N.T', 'First Year • Second Semester', NULL, ARRAY['advanced n.t', 'advanced nt'], 7, TRUE),
      ('mdiv_mth', 'y1_s2', 'mdiv_y1_s2_3', 'History of Israel & India', 'First Year • Second Semester', NULL, ARRAY['history of israel & india'], 8, TRUE),
      ('mdiv_mth', 'y1_s2', 'mdiv_y1_s2_4', 'Systematic Theology', 'First Year • Second Semester', NULL, ARRAY['systematic theology'], 9, TRUE),
      ('mdiv_mth', 'y1_s2', 'mdiv_y1_s2_5', 'Pastoral Theology', 'First Year • Second Semester', NULL, ARRAY['pastoral theology'], 10, TRUE),

      -- Second Year -> First Semester
      ('mdiv_mth', 'y2_s1', 'mdiv_y2_s1_1', 'Adv. Christian Education', 'Second Year • First Semester', NULL, ARRAY['adv. christian education', 'advanced christian education'], 11, TRUE),
      ('mdiv_mth', 'y2_s1', 'mdiv_y2_s1_2', 'World Religions', 'Second Year • First Semester', NULL, ARRAY['world religions'], 12, TRUE),
      ('mdiv_mth', 'y2_s1', 'mdiv_y2_s1_3', 'Christian Apologetics', 'Second Year • First Semester', NULL, ARRAY['christian apologetics'], 13, TRUE),
      ('mdiv_mth', 'y2_s1', 'mdiv_y2_s1_4', 'Research Methodology', 'Second Year • First Semester', NULL, ARRAY['research methodology'], 14, TRUE),
      ('mdiv_mth', 'y2_s1', 'mdiv_y2_s1_5', 'Christian Counseling', 'Second Year • First Semester', NULL, ARRAY['christian counseling'], 15, TRUE),

      -- Second Year -> Second Semester
      ('mdiv_mth', 'y2_s2', 'mdiv_y2_s2_1', 'Modern Church History', 'Second Year • Second Semester', NULL, ARRAY['modern church history'], 16, TRUE),
      ('mdiv_mth', 'y2_s2', 'mdiv_y2_s2_2', 'Children & Youth Ministry', 'Second Year • Second Semester', NULL, ARRAY['children & youth ministry'], 17, TRUE),
      ('mdiv_mth', 'y2_s2', 'mdiv_y2_s2_3', 'Biblical Theology', 'Second Year • Second Semester', NULL, ARRAY['biblical theology'], 18, TRUE),
      ('mdiv_mth', 'y2_s2', 'mdiv_y2_s2_4', 'Practical Preaching', 'Second Year • Second Semester', NULL, ARRAY['practical preaching'], 19, TRUE),
      ('mdiv_mth', 'y2_s2', 'mdiv_y2_s2_5', 'Thesis Writing', 'Second Year • Second Semester', NULL, ARRAY['thesis writing'], 20, TRUE)
    ON CONFLICT (track_key, subject_key) DO UPDATE SET
      section_key = EXCLUDED.section_key,
      subject_name = EXCLUDED.subject_name,
      semester = EXCLUDED.semester,
      credit_hours = EXCLUDED.credit_hours,
      aliases = EXCLUDED.aliases,
      display_order = EXCLUDED.display_order,
      is_active = TRUE;
  `);
};

module.exports = {
  pool,
  initDatabase,
  UPLOADS_DIR,
  STUDENTS_UPLOAD_DIR,
};