/**
 * ============================================================================
 * @file backend/db.js
 * @description PostgreSQL connection pool with fast connection/query timeouts,
 * upload directory resolution, idempotent schema creation (including `roles`
 * with `can_browse_all`, `app_users`, `user_profiles`, `password_reset_otps`
 * for serverless-safe password reset OTP persistence, `admission_statuses`,
 * `students` with educational qualifications & referral source columns,
 * `student_status_history`, and single-source-of-truth normalized curriculum
 * tables `courses`, `course_sections`, and `course_subjects`), automatic
 * duplicate cleanup for BTC/course subjects, and safe non-blocking initialization.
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

const SEED_SUBJECTS = [
  // BTC — Old Testament
  ['btc', 'OLD_TESTAMENT', 'PENTATEUCH', 'Pentateuch', 'Core', null, ['pentateuch'], 1],
  ['btc', 'OLD_TESTAMENT', 'HISTORICAL BOOKS', 'Historical Books', 'Core', null, ['historical_books', 'historical books'], 2],
  ['btc', 'OLD_TESTAMENT', 'MAJOR PROPHETS', 'Major Prophets', 'Core', null, ['major_prophets', 'major prophets'], 3],
  ['btc', 'OLD_TESTAMENT', 'MINOR PROPHETS', 'Minor Prophets', 'Core', null, ['minor_prophets', 'minor prophets'], 4],
  ['btc', 'OLD_TESTAMENT', 'POETIC BOOKS', 'Poetic Books', 'Core', null, ['poetic', 'poetic books'], 5],

  // BTC — New Testament
  ['btc', 'NEW_TESTAMENT', 'Synoptic Gospels & John', 'Synoptic Gospels & John', 'Core', null, ['synoptic', 'synoptic gospels', 'synoptic gospels & john'], 6],
  ['btc', 'NEW_TESTAMENT', 'ACTS & 13 LETTERS OF PAUL', 'Acts & 13 Letters of Paul', 'Core', null, ['acts_letters', 'acts & letters', 'acts & 13 letters of paul'], 7],
  ['btc', 'NEW_TESTAMENT', '8 GENERAL LETTERS & REVELATION', '8 General Letters & Revelation', 'Core', null, ['general_epistles', 'general epistles', 'revelation', '8 general letters & revelation'], 8],
  ['btc', 'NEW_TESTAMENT', 'APOLOGETICS', 'Apologetics', 'Core', null, ['apologetics'], 9],
  ['btc', 'NEW_TESTAMENT', 'HOMILETICS', 'Homiletics', 'Core', null, ['homiletics'], 10],

  // BTC — Life of Christ
  ['btc', 'LIFE_OF_CHRIST', 'LIFE OF CHRIST FROM HISTORY', 'Life of Christ from History', 'Core', null, ['loc', 'life of christ', 'life of christ from history'], 11],
  ['btc', 'LIFE_OF_CHRIST', 'MISSIONS & DIGITAL EVANGELISM', 'Missions & Digital Evangelism', 'Core', null, ['evangelism', 'missions', 'missions & digital evangelism'], 12],

  // D.Th & B.Th — Year 1 & Year 2 (20 Subjects)
  ['dth_bth', 'y1_s1', 'dth_y1_s1_1', 'O.T Survey', 'First Year • First Semester', 3, ['o.t survey', 'ot survey'], 1],
  ['dth_bth', 'y1_s1', 'dth_y1_s1_2', 'Basic Spirituality', 'First Year • First Semester', 2, ['basic spirituality'], 2],
  ['dth_bth', 'y1_s1', 'dth_y1_s1_3', 'Church History – I', 'First Year • First Semester', 3, ['church history - i', 'church history i'], 3],
  ['dth_bth', 'y1_s1', 'dth_y1_s1_4', 'Systematic Theology – I', 'First Year • First Semester', 3, ['systematic theology - i', 'systematic theology i'], 4],
  ['dth_bth', 'y1_s1', 'dth_y1_s1_5', 'Outreach Program', 'First Year • First Semester', 2, ['outreach program'], 5],
  ['dth_bth', 'y1_s2', 'dth_y1_s2_1', 'N.T Survey', 'First Year • Second Semester', 3, ['n.t survey', 'nt survey'], 6],
  ['dth_bth', 'y1_s2', 'dth_y1_s2_2', 'Major Religions in India', 'First Year • Second Semester', 3, ['major religions in india'], 7],
  ['dth_bth', 'y1_s2', 'dth_y1_s2_3', 'Church History – II (Indian)', 'First Year • Second Semester', 3, ['church history - ii (indian)', 'church history ii'], 8],
  ['dth_bth', 'y1_s2', 'dth_y1_s2_4', 'Systematic Theology – II', 'First Year • Second Semester', 3, ['systematic theology - ii', 'systematic theology ii'], 9],
  ['dth_bth', 'y1_s2', 'dth_y1_s2_5', 'Introduction to Mission', 'First Year • Second Semester', 2, ['introduction to mission'], 10],
  ['dth_bth', 'y2_s1', 'dth_y2_s1_1', 'Life of Christ', 'Second Year • First Semester', 2, ['life of christ'], 11],
  ['dth_bth', 'y2_s1', 'dth_y2_s1_2', 'Pastoral Care & Counseling', 'Second Year • First Semester', 3, ['pastoral care & counseling'], 12],
  ['dth_bth', 'y2_s1', 'dth_y2_s1_3', 'Research Methodology', 'Second Year • First Semester', 3, ['research methodology'], 13],
  ['dth_bth', 'y2_s1', 'dth_y2_s1_4', 'Christian Ethics', 'Second Year • First Semester', 3, ['christian ethics'], 14],
  ['dth_bth', 'y2_s1', 'dth_y2_s1_5', 'Personal Evangelism', 'Second Year • First Semester', 2, ['personal evangelism'], 15],
  ['dth_bth', 'y2_s2', 'dth_y2_s2_1', 'Praise & Worship', 'Second Year • Second Semester', 2, ['praise & worship'], 16],
  ['dth_bth', 'y2_s2', 'dth_y2_s2_2', 'Christian Education', 'Second Year • Second Semester', 3, ['christian education'], 17],
  ['dth_bth', 'y2_s2', 'dth_y2_s2_3', 'Hermeneutics & Homiletics', 'Second Year • Second Semester', 3, ['hermeneutics & homiletics'], 18],
  ['dth_bth', 'y2_s2', 'dth_y2_s2_4', 'Church Administration & Leadership', 'Second Year • Second Semester', 3, ['church administration & leadership'], 19],
  ['dth_bth', 'y2_s2', 'dth_y2_s2_5', 'Apologetics', 'Second Year • Second Semester', 2, ['apologetics'], 20],

  // M.DIV & M.Th — Year 1 & Year 2 (20 Subjects)
  ['mdiv_mth', 'y1_s1', 'mdiv_y1_s1_1', 'Advan. O.T Survey', 'First Year • First Semester', null, ['advan. o.t survey', 'advanced ot survey'], 1],
  ['mdiv_mth', 'y1_s1', 'mdiv_y1_s1_2', 'Christian Leadership', 'First Year • First Semester', null, ['christian leadership'], 2],
  ['mdiv_mth', 'y1_s1', 'mdiv_y1_s1_3', 'Indian Christian Theology', 'First Year • First Semester', null, ['indian christian theology'], 3],
  ['mdiv_mth', 'y1_s1', 'mdiv_y1_s1_4', 'Personal Discipleship', 'First Year • First Semester', null, ['personal discipleship'], 4],
  ['mdiv_mth', 'y1_s1', 'mdiv_y1_s1_5', 'Church Planting & Missions', 'First Year • First Semester', null, ['church planting & missions'], 5],
  ['mdiv_mth', 'y1_s2', 'mdiv_y1_s2_1', 'Hermeneutics & Homiletics', 'First Year • Second Semester', null, ['hermeneutics & homiletics'], 6],
  ['mdiv_mth', 'y1_s2', 'mdiv_y1_s2_2', 'Advanced N.T', 'First Year • Second Semester', null, ['advanced n.t', 'advanced nt'], 7],
  ['mdiv_mth', 'y1_s2', 'mdiv_y1_s2_3', 'History of Israel & India', 'First Year • Second Semester', null, ['history of israel & india'], 8],
  ['mdiv_mth', 'y1_s2', 'mdiv_y1_s2_4', 'Systematic Theology', 'First Year • Second Semester', null, ['systematic theology'], 9],
  ['mdiv_mth', 'y1_s2', 'mdiv_y1_s2_5', 'Pastoral Theology', 'First Year • Second Semester', null, ['pastoral theology'], 10],
  ['mdiv_mth', 'y2_s1', 'mdiv_y2_s1_1', 'Adv. Christian Education', 'Second Year • First Semester', null, ['adv. christian education', 'advanced christian education'], 11],
  ['mdiv_mth', 'y2_s1', 'mdiv_y2_s1_2', 'World Religions', 'Second Year • First Semester', null, ['world religions'], 12],
  ['mdiv_mth', 'y2_s1', 'mdiv_y2_s1_3', 'Christian Apologetics', 'Second Year • First Semester', null, ['christian apologetics'], 13],
  ['mdiv_mth', 'y2_s1', 'mdiv_y2_s1_4', 'Research Methodology', 'Second Year • First Semester', null, ['research methodology'], 14],
  ['mdiv_mth', 'y2_s1', 'mdiv_y2_s1_5', 'Christian Counseling', 'Second Year • First Semester', null, ['christian counseling'], 15],
  ['mdiv_mth', 'y2_s2', 'mdiv_y2_s2_1', 'Modern Church History', 'Second Year • Second Semester', null, ['modern church history'], 16],
  ['mdiv_mth', 'y2_s2', 'mdiv_y2_s2_2', 'Children & Youth Ministry', 'Second Year • Second Semester', null, ['children & youth ministry'], 17],
  ['mdiv_mth', 'y2_s2', 'mdiv_y2_s2_3', 'Biblical Theology', 'Second Year • Second Semester', null, ['biblical theology'], 18],
  ['mdiv_mth', 'y2_s2', 'mdiv_y2_s2_4', 'Practical Preaching', 'Second Year • Second Semester', null, ['practical preaching'], 19],
  ['mdiv_mth', 'y2_s2', 'mdiv_y2_s2_5', 'Thesis Writing', 'Second Year • Second Semester', null, ['thesis writing'], 20],
];

/**
 * Initializes all required tables (`roles`, `app_users`, `user_profiles`,
 * `password_reset_otps`, `admission_statuses`, `students`,
 * `student_status_history`, `student_devotions`, `student_stays`,
 * `examination_scores`, `announcements`, fee tables, and normalized master
 * curriculum tables), deduplicates master subjects by `(track_key, subject_name)`,
 * seeds default roles, admission lifecycle statuses, and curriculum mappings,
 * and applies column migrations idempotently inside a single transaction.
 *
 * @returns {Promise<void>}
 */
const initDatabase = async () => {
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    // 0. RBAC roles table (required by backend/auth.js JOIN roles and directory access flags)
    await client.query(`
      CREATE TABLE IF NOT EXISTS roles (
        id SERIAL PRIMARY KEY,
        name VARCHAR(30) NOT NULL UNIQUE,
        can_browse_all BOOLEAN NOT NULL DEFAULT FALSE
      );
    `);

    // Ensure `can_browse_all` exists on pre-existing `roles` tables
    await client.query(`
      ALTER TABLE roles
      ADD COLUMN IF NOT EXISTS can_browse_all BOOLEAN NOT NULL DEFAULT FALSE;
    `);

    // Seed default roles with explicit directory-wide browse permissions
    await client.query(`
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
    await client.query(`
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
    await client.query(`ALTER TABLE app_users ADD COLUMN IF NOT EXISTS role VARCHAR(30) DEFAULT 'student';`);
    await client.query(`ALTER TABLE app_users ADD COLUMN IF NOT EXISTS role_id INTEGER REFERENCES roles(id);`);
    await client.query(`ALTER TABLE app_users ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE;`);
    await client.query(`
      UPDATE app_users u
      SET role_id = r.id
      FROM roles r
      WHERE u.role_id IS NULL
        AND LOWER(COALESCE(u.role, CASE WHEN u.is_anonymous THEN 'anonymous' ELSE 'student' END)) = r.name;
    `);

    // Extended user profile table (used by GET /api/profile)
    await client.query(`
      CREATE TABLE IF NOT EXISTS user_profiles (
        user_id INTEGER PRIMARY KEY REFERENCES app_users(id) ON DELETE CASCADE,
        avatar_url TEXT,
        bio TEXT DEFAULT '',
        phone VARCHAR(30) DEFAULT ''
      );
    `);

    // Password reset OTP table (persists reset codes across server restarts & Vercel serverless cold starts)
    await client.query(`
      CREATE TABLE IF NOT EXISTS password_reset_otps (
        email TEXT PRIMARY KEY,
        otp TEXT NOT NULL,
        user_id INTEGER,
        role TEXT,
        expires_at BIGINT NOT NULL,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);

    // 1B. Admission lifecycle statuses lookup table
    await client.query(`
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

    await client.query(`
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
    await client.query(`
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
    await client.query(`ALTER TABLE students ADD COLUMN IF NOT EXISTS roll_no VARCHAR(50);`);
    await client.query(`ALTER TABLE students ADD COLUMN IF NOT EXISTS title_prefix VARCHAR(20);`);
    await client.query(`ALTER TABLE students ADD COLUMN IF NOT EXISTS date_of_birth DATE;`);
    await client.query(`ALTER TABLE students ADD COLUMN IF NOT EXISTS age INTEGER;`);
    await client.query(`ALTER TABLE students ADD COLUMN IF NOT EXISTS mother_tongue VARCHAR(100);`);
    await client.query(`ALTER TABLE students ADD COLUMN IF NOT EXISTS other_languages TEXT;`);
    await client.query(`ALTER TABLE students ADD COLUMN IF NOT EXISTS gender VARCHAR(20);`);
    await client.query(`ALTER TABLE students ADD COLUMN IF NOT EXISTS permanent_address TEXT;`);
    await client.query(`ALTER TABLE students ADD COLUMN IF NOT EXISTS town VARCHAR(120);`);
    await client.query(`ALTER TABLE students ADD COLUMN IF NOT EXISTS city VARCHAR(120);`);
    await client.query(`ALTER TABLE students ADD COLUMN IF NOT EXISTS state VARCHAR(120);`);
    await client.query(`ALTER TABLE students ADD COLUMN IF NOT EXISTS country VARCHAR(100) DEFAULT 'India';`);
    await client.query(`ALTER TABLE students ADD COLUMN IF NOT EXISTS pin_code VARCHAR(20);`);
    await client.query(`ALTER TABLE students ADD COLUMN IF NOT EXISTS nationality VARCHAR(100) DEFAULT 'Indian';`);
    await client.query(`ALTER TABLE students ADD COLUMN IF NOT EXISTS father_name VARCHAR(150);`);
    await client.query(`ALTER TABLE students ADD COLUMN IF NOT EXISTS mother_name VARCHAR(150);`);
    await client.query(`ALTER TABLE students ADD COLUMN IF NOT EXISTS marital_status VARCHAR(30);`);
    await client.query(`ALTER TABLE students ADD COLUMN IF NOT EXISTS spouse_name VARCHAR(150);`);
    await client.query(`ALTER TABLE students ADD COLUMN IF NOT EXISTS spouse_occupation VARCHAR(150);`);
    await client.query(`ALTER TABLE students ADD COLUMN IF NOT EXISTS children_count INTEGER DEFAULT 0;`);
    await client.query(`ALTER TABLE students ADD COLUMN IF NOT EXISTS occupation VARCHAR(150);`);
    await client.query(`ALTER TABLE students ADD COLUMN IF NOT EXISTS qualifications JSONB DEFAULT '[]'::jsonb;`);
    await client.query(`ALTER TABLE students ADD COLUMN IF NOT EXISTS how_did_you_know_cbc VARCHAR(255);`);

    // Admin-only "FOR OFFICE USE ONLY" & lifecycle status columns
    await client.query(`ALTER TABLE students ADD COLUMN IF NOT EXISTS office_application_received VARCHAR(150);`);
    await client.query(`ALTER TABLE students ADD COLUMN IF NOT EXISTS office_application_fee_received VARCHAR(150);`);
    await client.query(`ALTER TABLE students ADD COLUMN IF NOT EXISTS office_photograph_received VARCHAR(150);`);
    await client.query(`ALTER TABLE students ADD COLUMN IF NOT EXISTS office_reviewed_by VARCHAR(150);`);
    await client.query(`ALTER TABLE students ADD COLUMN IF NOT EXISTS office_decision VARCHAR(30) DEFAULT 'Pending';`);
    await client.query(`ALTER TABLE students ADD COLUMN IF NOT EXISTS office_decision_date DATE;`);
    await client.query(`ALTER TABLE students ADD COLUMN IF NOT EXISTS office_remarks TEXT;`);
    await client.query(`
      ALTER TABLE students
      ADD COLUMN IF NOT EXISTS admission_status_id INTEGER
        REFERENCES public.admission_statuses(id) ON UPDATE CASCADE ON DELETE RESTRICT;
    `);
    await client.query(`ALTER TABLE students ADD COLUMN IF NOT EXISTS status_remarks TEXT DEFAULT '';`);

    await client.query(`ALTER TABLE students ADD COLUMN IF NOT EXISTS interest JSONB DEFAULT '[]'::jsonb;`);
    await client.query(`ALTER TABLE students ADD COLUMN IF NOT EXISTS evaluations JSONB DEFAULT '[]'::jsonb;`);
    await client.query(`ALTER TABLE students ADD COLUMN IF NOT EXISTS photo_url TEXT;`);
    await client.query(`ALTER TABLE students ADD COLUMN IF NOT EXISTS aadhar_card_url TEXT;`);
    await client.query(`ALTER TABLE students ADD COLUMN IF NOT EXISTS education_doc_url TEXT;`);
    await client.query(`ALTER TABLE students ADD COLUMN IF NOT EXISTS is_batch_admitted BOOLEAN DEFAULT FALSE;`);
    await client.query(`ALTER TABLE students ADD COLUMN IF NOT EXISTS admitted_at TIMESTAMP;`);
    await client.query(`ALTER TABLE students ADD COLUMN IF NOT EXISTS graduated_at TIMESTAMP;`);
    await client.query(`
      ALTER TABLE students
      ADD COLUMN IF NOT EXISTS created_by_user_id INTEGER REFERENCES app_users(id) ON DELETE SET NULL;
    `);

    // Backfill `admission_status_id` on any student rows where it is currently NULL
    await client.query(`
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

    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_students_admission_status_id
      ON public.students(admission_status_id);
    `);

    // Audit history table for student admission status transitions
    await client.query(`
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
      await client.query('SAVEPOINT sp_roll_no_idx');
      await client.query(`
        CREATE UNIQUE INDEX IF NOT EXISTS idx_students_batch_roll_no_unique
        ON public.students (UPPER(TRIM(batch)), UPPER(TRIM(roll_no)))
        WHERE roll_no IS NOT NULL AND TRIM(roll_no) <> ''
          AND batch IS NOT NULL AND TRIM(batch) <> '';
      `);
      await client.query('RELEASE SAVEPOINT sp_roll_no_idx');
    } catch (idxErr) {
      await client.query('ROLLBACK TO SAVEPOINT sp_roll_no_idx');
      console.warn('Non-blocking unique index warning on students:', idxErr.message);
    }

    // 3. Student Morning Devotion practical tracking table
    await client.query(`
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
    await client.query(`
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
    await client.query(`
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
    await client.query(`
      CREATE TABLE IF NOT EXISTS announcements (
        id SERIAL PRIMARY KEY,
        message TEXT NOT NULL,
        is_active BOOLEAN DEFAULT TRUE,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // 7. Semester Fees & Installments tables
    await client.query(`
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

    await client.query(`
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

    await client.query(`
      ALTER TABLE student_fee_installments
      ADD COLUMN IF NOT EXISTS fee_category VARCHAR(40) NOT NULL DEFAULT 'Course Fee';
    `);

    await client.query(`
      ALTER TABLE student_fee_installments
      ADD COLUMN IF NOT EXISTS status VARCHAR(20) NOT NULL DEFAULT 'Paid';
    `);

    // 8. Master Normalized Curriculum Hierarchy Tables (Single Source of Truth: Courses -> Sections -> Subjects)
    await client.query(`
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

    await client.query(`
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

    await client.query(`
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
    await client.query(`
      ALTER TABLE public.courses
      ADD COLUMN IF NOT EXISTS track_key VARCHAR(30);
    `);

    await client.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS idx_courses_track_key_unique
      ON public.courses (track_key);
    `);

    // Clean up any duplicate subject names within the same track
    await client.query(`
      DELETE FROM public.course_subjects a
      USING public.course_subjects b
      WHERE a.id > b.id
        AND LOWER(TRIM(a.track_key)) = LOWER(TRIM(b.track_key))
        AND LOWER(TRIM(a.subject_name)) = LOWER(TRIM(b.subject_name));
    `);

    // Enforce case-insensitive uniqueness of (track_key, subject_name) in `public.course_subjects`
    await client.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS idx_course_subjects_track_name_unique
      ON public.course_subjects (LOWER(TRIM(track_key)), LOWER(TRIM(subject_name)));
    `);

    await client.query(`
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

    await client.query(`
      INSERT INTO public.course_sections (track_key, section_key, badge_code, label, telugu_label, display_order)
      VALUES
        ('btc', 'OLD_TESTAMENT', 'OT', 'Old Testament', 'పాత నిబంధన', 1),
        ('btc', 'NEW_TESTAMENT', 'NT', 'New Testament', 'కొత్త నిబంధన', 2),
        ('btc', 'LIFE_OF_CHRIST', 'LOC', 'Life of Christ', 'క్రీస్తు జీవిత చరిత్ర', 3),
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

    // Upsert subjects matching `(LOWER(TRIM(track_key)), LOWER(TRIM(subject_name)))`
    for (const [trackKey, sectionKey, subjectKey, subjectName, semester, creditHours, aliases, displayOrder] of SEED_SUBJECTS) {
      await client.query(
        `
          INSERT INTO public.course_subjects
            (track_key, section_key, subject_key, subject_name, semester, credit_hours, aliases, display_order, is_active)
          VALUES ($1, $2, $3, $4, $5, $6, $7, $8, TRUE)
          ON CONFLICT (LOWER(TRIM(track_key)), LOWER(TRIM(subject_name))) DO UPDATE SET
            section_key = EXCLUDED.section_key,
            subject_key = EXCLUDED.subject_key,
            subject_name = EXCLUDED.subject_name,
            semester = EXCLUDED.semester,
            credit_hours = EXCLUDED.credit_hours,
            aliases = EXCLUDED.aliases,
            display_order = EXCLUDED.display_order,
            is_active = TRUE;
        `,
        [trackKey, sectionKey, subjectKey, subjectName, semester, creditHours, aliases, displayOrder]
      );
    }

    // Remove orphaned legacy 'core' BTC section if no subjects still reference it
    await client.query(`
      DELETE FROM public.course_sections
      WHERE track_key = 'btc'
        AND section_key = 'core'
        AND NOT EXISTS (
          SELECT 1 FROM public.course_subjects
          WHERE track_key = 'btc' AND section_key = 'core'
        );
    `);

    await client.query('COMMIT');
  } catch (err) {
    try {
      await client.query('ROLLBACK');
    } catch {
      // Ignore rollback error if transaction already aborted
    }
    throw err;
  } finally {
    client.release();
  }
};

module.exports = {
  pool,
  initDatabase,
  UPLOADS_DIR,
  STUDENTS_UPLOAD_DIR,
};