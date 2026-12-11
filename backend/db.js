/**
 * ============================================================================
 * @file backend/db.js
 * @description PostgreSQL connection pool with fast connection/query timeouts,
 * upload directory resolution, idempotent schema creation (including `roles`
 * with `can_browse_all`, `app_users`, `user_profiles`, `admission_statuses`,
 * `students` with educational qualifications & referral source columns,
 * `student_status_history`, and normalized curriculum tables), and safe
 * non-blocking initialization.
 * ============================================================================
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

// Configure PostgreSQL connection pool with explicit connection & query timeouts
// (30000 ms query_timeout accommodates large JSONB evaluation payloads with 30–35 MB proofs)
const isProductionDb = Boolean(
  process.env.DATABASE_URL &&
  !process.env.DATABASE_URL.includes('localhost') &&
  !process.env.DATABASE_URL.includes('127.0.0.1')
);

const poolConfig = process.env.DATABASE_URL
  ? {
    connectionString: process.env.DATABASE_URL,
    ssl: isProductionDb ? { rejectUnauthorized: false } : false,
  }
  : {
    host: process.env.PGHOST || 'localhost',
    port: Number(process.env.PGPORT || 5432),
    user: process.env.PGUSER || 'postgres',
    password: process.env.PGPASSWORD || 'postgres',
    database: process.env.PGDATABASE || 'cbc_db',
  };

const pool = new Pool({
  ...poolConfig,
  max: Number(process.env.PGPOOL_MAX || 15),
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 5000,
  query_timeout: Number(process.env.PG_QUERY_TIMEOUT_MS || 30000),
});

pool.on('error', (err) => {
  console.error('Unexpected PostgreSQL idle client error:', err.message);
});

/**
 * Initializes all required tables (`roles`, `app_users`, `user_profiles`,
 * `admission_statuses`, `students`, `student_status_history`,
 * `student_devotions`, `student_stays`, `examination_scores`,
 * `announcements`, fee tables, and normalized curriculum tables), seeds
 * default roles, admission lifecycle statuses, and curriculum mappings,
 * and applies column migrations idempotently.
 *
 * @returns {Promise<void>}
 */
const initDatabase = async () => {
  // 0. RBAC roles table (required by backend/auth.js JOIN roles and directory access flags)
  await pool.query(`
    CREATE TABLE IF NOT EXISTS roles (
      id SERIAL PRIMARY KEY,
      name VARCHAR(30) NOT NULL UNIQUE,
      can_browse_all BOOLEAN NOT NULL DEFAULT FALSE
    );
  `);

  // Ensure `can_browse_all` exists on pre-existing `roles` tables
  await pool.query(`
    ALTER TABLE roles
    ADD COLUMN IF NOT EXISTS can_browse_all BOOLEAN NOT NULL DEFAULT FALSE;
  `);

  // Seed default roles with explicit directory-wide browse permissions
  await pool.query(`
    INSERT INTO roles (name, can_browse_all)
    VALUES
      ('admin', TRUE),
      ('moderator', TRUE),
      ('faculty', TRUE),
      ('student', FALSE),
      ('anonymous', FALSE)
    ON CONFLICT (name) DO UPDATE SET
      can_browse_all = EXCLUDED.can_browse_all;
  `);

  // 1. Application users table (Admin, Moderator, Faculty, Student, and Anonymous/Guest accounts)
  await pool.query(`
    CREATE TABLE IF NOT EXISTS app_users (
      id SERIAL PRIMARY KEY,
      full_name VARCHAR(150),
      email VARCHAR(255) UNIQUE,
      password_hash TEXT,
      role VARCHAR(30) NOT NULL DEFAULT 'student',
      role_id INTEGER REFERENCES roles(id),
      is_anonymous BOOLEAN NOT NULL DEFAULT FALSE,
      anonymous_id VARCHAR(120) UNIQUE,
      is_active BOOLEAN NOT NULL DEFAULT TRUE,
      otp_code VARCHAR(20),
      otp_expires_at TIMESTAMP,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );
  `);

  // Ensure RBAC columns exist on pre-existing `app_users` tables and backfill `role_id`
  await pool.query(`ALTER TABLE app_users ADD COLUMN IF NOT EXISTS role VARCHAR(30) DEFAULT 'student';`);
  await pool.query(`ALTER TABLE app_users ADD COLUMN IF NOT EXISTS role_id INTEGER REFERENCES roles(id);`);
  await pool.query(`ALTER TABLE app_users ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE;`);
  await pool.query(`
    UPDATE app_users u
    SET role_id = r.id
    FROM roles r
    WHERE u.role_id IS NULL
      AND LOWER(COALESCE(u.role, CASE WHEN u.is_anonymous THEN 'anonymous' ELSE 'student' END)) = r.name;
  `);

  // Extended user profile table (used by GET /api/profile)
  await pool.query(`
    CREATE TABLE IF NOT EXISTS user_profiles (
      user_id INTEGER PRIMARY KEY REFERENCES app_users(id) ON DELETE CASCADE,
      avatar_url TEXT,
      bio TEXT DEFAULT '',
      phone VARCHAR(30) DEFAULT ''
    );
  `);

  // 1B. Admission lifecycle statuses lookup table
  await pool.query(`
    CREATE TABLE IF NOT EXISTS public.admission_statuses (
      id SERIAL PRIMARY KEY,
      code VARCHAR(40) UNIQUE NOT NULL,
      label_en VARCHAR(100) NOT NULL,
      label_te VARCHAR(120) NOT NULL,
      description TEXT DEFAULT '',
      badge_variant VARCHAR(30) NOT NULL DEFAULT 'neutral',
      step_order INT NOT NULL DEFAULT 1,
      can_access_portal BOOLEAN NOT NULL DEFAULT TRUE,
      can_take_exam BOOLEAN NOT NULL DEFAULT FALSE,
      is_read_only BOOLEAN NOT NULL DEFAULT FALSE,
      is_terminal BOOLEAN NOT NULL DEFAULT FALSE,
      is_active BOOLEAN NOT NULL DEFAULT TRUE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  await pool.query(`
    INSERT INTO public.admission_statuses (
      code, label_en, label_te, description, badge_variant,
      step_order, can_access_portal, can_take_exam, is_read_only, is_terminal
    )
    VALUES
      ('DRAFT', 'Saved Draft', 'డ్రాఫ్ట్', 'Application saved partially by applicant', 'neutral', 1, TRUE, FALSE, FALSE, FALSE),
      ('PENDING_ADMISSION', 'Pending Admission', 'అడ్మిషన్ పెండింగ్', 'Submitted and awaiting admin document verification', 'warning', 2, TRUE, FALSE, FALSE, FALSE),
      ('DOCS_REQUIRED', 'Corrections Needed', 'సవరణ అవసరం', 'Admin requested re-upload or correction of documents', 'danger', 3, TRUE, FALSE, FALSE, FALSE),
      ('ADMITTED_FEE_PENDING', 'Admitted (Fee Pending)', 'ఫీజు పెండింగ్', 'Approved for paid course; awaiting 1st fee installment or waiver', 'info', 4, TRUE, FALSE, FALSE, FALSE),
      ('ACTIVE_ENROLLED', 'Active / Enrolled', 'చురుకైన విద్యార్థి', 'Roll number active; attending classes, devotions, and evaluations', 'primary', 5, TRUE, FALSE, FALSE, FALSE),
      ('EXAM_ELIGIBLE', 'Exam Eligible', 'పరీక్షకు అర్హులు', 'Attendance, notes, and fee dues cleared for semester exams', 'success', 6, TRUE, TRUE, FALSE, FALSE),
      ('EXAM_COMPLETED', 'Exams Completed', 'పరీక్షలు పూర్తయ్యాయి', 'Semester exams submitted and scores locked', 'info', 7, TRUE, FALSE, FALSE, FALSE),
      ('GRADUATION_CLEARED', 'Ready for Graduation', 'పట్టాకు సిద్ధం', 'All semesters passed and cleared for convocation', 'purple', 8, TRUE, FALSE, FALSE, FALSE),
      ('PASSED_OUT', 'Passed Out / Alumni', 'ఉత్తీర్ణులయ్యారు', 'Graduated from college; portal switched to read-only alumni mode', 'teal', 9, TRUE, FALSE, TRUE, TRUE),
      ('ON_HOLD', 'On Hold / Discontinued', 'నిలిపివేయబడింది', 'Enrollment paused or discontinued by administration', 'muted', 10, FALSE, FALSE, TRUE, TRUE)
    ON CONFLICT (code) DO UPDATE SET
      label_en = EXCLUDED.label_en,
      label_te = EXCLUDED.label_te,
      description = EXCLUDED.description,
      badge_variant = EXCLUDED.badge_variant,
      step_order = EXCLUDED.step_order,
      can_access_portal = EXCLUDED.can_access_portal,
      can_take_exam = EXCLUDED.can_take_exam,
      is_read_only = EXCLUDED.is_read_only,
      is_terminal = EXCLUDED.is_terminal;
  `);

  // 2. Core student profiles table (roll_no scoped uniquely per batch via composite index below)
  await pool.query(`
    CREATE TABLE IF NOT EXISTS students (
      id SERIAL PRIMARY KEY,
      roll_no VARCHAR(50),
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
      qualifications JSONB DEFAULT '[]'::jsonb,
      how_did_you_know_cbc VARCHAR(255),
      office_application_received VARCHAR(150),
      office_application_fee_received VARCHAR(150),
      office_photograph_received VARCHAR(150),
      office_reviewed_by VARCHAR(150),
      office_decision VARCHAR(30) DEFAULT 'Pending',
      office_decision_date DATE,
      office_remarks TEXT,
      admission_status_id INTEGER REFERENCES public.admission_statuses(id) ON UPDATE CASCADE ON DELETE RESTRICT,
      status_remarks TEXT DEFAULT '',
      interest JSONB DEFAULT '[]'::jsonb,
      evaluations JSONB DEFAULT '[]'::jsonb,
      photo_url TEXT,
      aadhar_card_url TEXT,
      education_doc_url TEXT,
      is_batch_admitted BOOLEAN DEFAULT FALSE,
      admitted_at TIMESTAMP,
      graduated_at TIMESTAMP,
      created_by_user_id INTEGER REFERENCES app_users(id) ON DELETE SET NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );
  `);

  // Ensure newer columns exist on pre-existing databases
  await pool.query(`ALTER TABLE students ADD COLUMN IF NOT EXISTS roll_no VARCHAR(50);`);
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
  await pool.query(`ALTER TABLE students ADD COLUMN IF NOT EXISTS qualifications JSONB DEFAULT '[]'::jsonb;`);
  await pool.query(`ALTER TABLE students ADD COLUMN IF NOT EXISTS how_did_you_know_cbc VARCHAR(255);`);

  // Admin-only "FOR OFFICE USE ONLY" & lifecycle status columns
  await pool.query(`ALTER TABLE students ADD COLUMN IF NOT EXISTS office_application_received VARCHAR(150);`);
  await pool.query(`ALTER TABLE students ADD COLUMN IF NOT EXISTS office_application_fee_received VARCHAR(150);`);
  await pool.query(`ALTER TABLE students ADD COLUMN IF NOT EXISTS office_photograph_received VARCHAR(150);`);
  await pool.query(`ALTER TABLE students ADD COLUMN IF NOT EXISTS office_reviewed_by VARCHAR(150);`);
  await pool.query(`ALTER TABLE students ADD COLUMN IF NOT EXISTS office_decision VARCHAR(30) DEFAULT 'Pending';`);
  await pool.query(`ALTER TABLE students ADD COLUMN IF NOT EXISTS office_decision_date DATE;`);
  await pool.query(`ALTER TABLE students ADD COLUMN IF NOT EXISTS office_remarks TEXT;`);
  await pool.query(`
    ALTER TABLE students
    ADD COLUMN IF NOT EXISTS admission_status_id INTEGER
      REFERENCES public.admission_statuses(id) ON UPDATE CASCADE ON DELETE RESTRICT;
  `);
  await pool.query(`ALTER TABLE students ADD COLUMN IF NOT EXISTS status_remarks TEXT DEFAULT '';`);

  await pool.query(`ALTER TABLE students ADD COLUMN IF NOT EXISTS interest JSONB DEFAULT '[]'::jsonb;`);
  await pool.query(`ALTER TABLE students ADD COLUMN IF NOT EXISTS evaluations JSONB DEFAULT '[]'::jsonb;`);
  await pool.query(`ALTER TABLE students ADD COLUMN IF NOT EXISTS photo_url TEXT;`);
  await pool.query(`ALTER TABLE students ADD COLUMN IF NOT EXISTS aadhar_card_url TEXT;`);
  await pool.query(`ALTER TABLE students ADD COLUMN IF NOT EXISTS education_doc_url TEXT;`);
  await pool.query(`ALTER TABLE students ADD COLUMN IF NOT EXISTS is_batch_admitted BOOLEAN DEFAULT FALSE;`);
  await pool.query(`ALTER TABLE students ADD COLUMN IF NOT EXISTS admitted_at TIMESTAMP;`);
  await pool.query(`ALTER TABLE students ADD COLUMN IF NOT EXISTS graduated_at TIMESTAMP;`);
  await pool.query(`
    ALTER TABLE students
    ADD COLUMN IF NOT EXISTS created_by_user_id INTEGER REFERENCES app_users(id) ON DELETE SET NULL;
  `);

  // Backfill `admission_status_id` on any student rows where it is currently NULL
  await pool.query(`
    UPDATE students s
    SET admission_status_id = st.id
    FROM public.admission_statuses st
    WHERE s.admission_status_id IS NULL
      AND st.code = CASE
        WHEN COALESCE(s.is_batch_admitted, FALSE) = TRUE THEN 'ACTIVE_ENROLLED'
        WHEN LOWER(COALESCE(s.office_decision, '')) = 'rejected' THEN 'ON_HOLD'
        WHEN LOWER(COALESCE(s.office_decision, '')) = 'approved' THEN 'ACTIVE_ENROLLED'
        ELSE 'PENDING_ADMISSION'
      END;
  `);

  await pool.query(`
    CREATE INDEX IF NOT EXISTS idx_students_admission_status_id
    ON public.students(admission_status_id);
  `);

  // Audit history table for student admission status transitions
  await pool.query(`
    CREATE TABLE IF NOT EXISTS public.student_status_history (
      id SERIAL PRIMARY KEY,
      student_id INT NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
      from_status_id INT REFERENCES public.admission_statuses(id),
      to_status_id INT NOT NULL REFERENCES public.admission_statuses(id),
      changed_by VARCHAR(160) DEFAULT 'System',
      remarks TEXT DEFAULT '',
      changed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  // Enforce per-batch roll_no uniqueness safely without blocking startup on duplicate legacy rows
  try {
    await pool.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS idx_students_batch_roll_no_unique
      ON public.students (UPPER(TRIM(batch)), UPPER(TRIM(roll_no)))
      WHERE roll_no IS NOT NULL AND TRIM(roll_no) <> ''
        AND batch IS NOT NULL AND TRIM(batch) <> '';
    `);
  } catch (idxErr) {
    console.warn('Non-blocking unique index warning on students:', idxErr.message);
  }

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
    ON CONFLICT (course, semester_number, subject_name) DO UPDATE SET
      chapters_count = EXCLUDED.chapters_count,
      assignments_count = EXCLUDED.assignments_count;
  `);

  // 9. Normalized Curriculum Hierarchy Tables (Courses -> Sections -> Subjects)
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

  // Ensure `track_key` exists if an older table was present without destructive `DROP TABLE`
  await pool.query(`
    ALTER TABLE public.courses
    ADD COLUMN IF NOT EXISTS track_key VARCHAR(30);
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

  await pool.query(`
    INSERT INTO public.course_subjects
      (track_key, section_key, subject_key, subject_name, semester, credit_hours, aliases, display_order, is_active)
    VALUES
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
      ('dth_bth', 'y1_s1', 'dth_y1_s1_1', 'O.T Survey', 'First Year • First Semester', 3, ARRAY['o.t survey', 'ot survey'], 1, TRUE),
      ('dth_bth', 'y1_s1', 'dth_y1_s1_2', 'Basic Spirituality', 'First Year • First Semester', 2, ARRAY['basic spirituality'], 2, TRUE),
      ('dth_bth', 'y1_s1', 'dth_y1_s1_3', 'Church History – I', 'First Year • First Semester', 3, ARRAY['church history - i', 'church history i'], 3, TRUE),
      ('dth_bth', 'y1_s1', 'dth_y1_s1_4', 'Systematic Theology – I', 'First Year • First Semester', 3, ARRAY['systematic theology - i', 'systematic theology i'], 4, TRUE),
      ('dth_bth', 'y1_s1', 'dth_y1_s1_5', 'Outreach Program', 'First Year • First Semester', 2, ARRAY['outreach program'], 5, TRUE),
      ('dth_bth', 'y1_s2', 'dth_y1_s2_1', 'N.T Survey', 'First Year • Second Semester', 3, ARRAY['n.t survey', 'nt survey'], 6, TRUE),
      ('dth_bth', 'y1_s2', 'dth_y1_s2_2', 'Major Religions in India', 'First Year • Second Semester', 3, ARRAY['major religions in india'], 7, TRUE),
      ('dth_bth', 'y1_s2', 'dth_y1_s2_3', 'Church History – II (Indian)', 'First Year • Second Semester', 3, ARRAY['church history - ii (indian)', 'church history ii'], 8, TRUE),
      ('dth_bth', 'y1_s2', 'dth_y1_s2_4', 'Systematic Theology – II', 'First Year • Second Semester', 3, ARRAY['systematic theology - ii', 'systematic theology ii'], 9, TRUE),
      ('dth_bth', 'y1_s2', 'dth_y1_s2_5', 'Introduction to Mission', 'First Year • Second Semester', 2, ARRAY['introduction to mission'], 10, TRUE),
      ('dth_bth', 'y2_s1', 'dth_y2_s1_1', 'Life of Christ', 'Second Year • First Semester', 2, ARRAY['life of christ'], 11, TRUE),
      ('dth_bth', 'y2_s1', 'dth_y2_s1_2', 'Pastoral Care & Counseling', 'Second Year • First Semester', 3, ARRAY['pastoral care & counseling'], 12, TRUE),
      ('dth_bth', 'y2_s1', 'dth_y2_s1_3', 'Research Methodology', 'Second Year • First Semester', 3, ARRAY['research methodology'], 13, TRUE),
      ('dth_bth', 'y2_s1', 'dth_y2_s1_4', 'Christian Ethics', 'Second Year • First Semester', 3, ARRAY['christian ethics'], 14, TRUE),
      ('dth_bth', 'y2_s1', 'dth_y2_s1_5', 'Personal Evangelism', 'Second Year • First Semester', 2, ARRAY['personal evangelism'], 15, TRUE),
      ('dth_bth', 'y2_s2', 'dth_y2_s2_1', 'Praise & Worship', 'Second Year • Second Semester', 2, ARRAY['praise & worship'], 16, TRUE),
      ('dth_bth', 'y2_s2', 'dth_y2_s2_2', 'Christian Education', 'Second Year • Second Semester', 3, ARRAY['christian education'], 17, TRUE),
      ('dth_bth', 'y2_s2', 'dth_y2_s2_3', 'Hermeneutics & Homiletics', 'Second Year • Second Semester', 3, ARRAY['hermeneutics & homiletics'], 18, TRUE),
      ('dth_bth', 'y2_s2', 'dth_y2_s2_4', 'Church Administration & Leadership', 'Second Year • Second Semester', 3, ARRAY['church administration & leadership'], 19, TRUE),
      ('dth_bth', 'y2_s2', 'dth_y2_s2_5', 'Apologetics', 'Second Year • Second Semester', 2, ARRAY['apologetics'], 20, TRUE),
      ('mdiv_mth', 'y1_s1', 'mdiv_y1_s1_1', 'Advan. O.T Survey', 'First Year • First Semester', NULL, ARRAY['advan. o.t survey', 'advanced ot survey'], 1, TRUE),
      ('mdiv_mth', 'y1_s1', 'mdiv_y1_s1_2', 'Christian Leadership', 'First Year • First Semester', NULL, ARRAY['christian leadership'], 2, TRUE),
      ('mdiv_mth', 'y1_s1', 'mdiv_y1_s1_3', 'Indian Christian Theology', 'First Year • First Semester', NULL, ARRAY['indian christian theology'], 3, TRUE),
      ('mdiv_mth', 'y1_s1', 'mdiv_y1_s1_4', 'Personal Discipleship', 'First Year • First Semester', NULL, ARRAY['personal discipleship'], 4, TRUE),
      ('mdiv_mth', 'y1_s1', 'mdiv_y1_s1_5', 'Church Planting & Missions', 'First Year • First Semester', NULL, ARRAY['church planting & missions'], 5, TRUE),
      ('mdiv_mth', 'y1_s2', 'mdiv_y1_s2_1', 'Hermeneutics & Homiletics', 'First Year • Second Semester', NULL, ARRAY['hermeneutics & homiletics'], 6, TRUE),
      ('mdiv_mth', 'y1_s2', 'mdiv_y1_s2_2', 'Advanced N.T', 'First Year • Second Semester', NULL, ARRAY['advanced n.t', 'advanced nt'], 7, TRUE),
      ('mdiv_mth', 'y1_s2', 'mdiv_y1_s2_3', 'History of Israel & India', 'First Year • Second Semester', NULL, ARRAY['history of israel & india'], 8, TRUE),
      ('mdiv_mth', 'y1_s2', 'mdiv_y1_s2_4', 'Systematic Theology', 'First Year • Second Semester', NULL, ARRAY['systematic theology'], 9, TRUE),
      ('mdiv_mth', 'y1_s2', 'mdiv_y1_s2_5', 'Pastoral Theology', 'First Year • Second Semester', NULL, ARRAY['pastoral theology'], 10, TRUE),
      ('mdiv_mth', 'y2_s1', 'mdiv_y2_s1_1', 'Adv. Christian Education', 'Second Year • First Semester', NULL, ARRAY['adv. christian education', 'advanced christian education'], 11, TRUE),
      ('mdiv_mth', 'y2_s1', 'mdiv_y2_s1_2', 'World Religions', 'Second Year • First Semester', NULL, ARRAY['world religions'], 12, TRUE),
      ('mdiv_mth', 'y2_s1', 'mdiv_y2_s1_3', 'Christian Apologetics', 'Second Year • First Semester', NULL, ARRAY['christian apologetics'], 13, TRUE),
      ('mdiv_mth', 'y2_s1', 'mdiv_y2_s1_4', 'Research Methodology', 'Second Year • First Semester', NULL, ARRAY['research methodology'], 14, TRUE),
      ('mdiv_mth', 'y2_s1', 'mdiv_y2_s1_5', 'Christian Counseling', 'Second Year • First Semester', NULL, ARRAY['christian counseling'], 15, TRUE),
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