/**
 * ============================================================================
 * @file backend/db.js
 * @description PostgreSQL connection pool, upload directory resolution, and
 * idempotent database schema & seed initialization for the CBC portal.
 *
 * Highlights:
 *  - Creates and migrates `roles` (`can_browse_all`), `app_users`,
 *    `user_profiles`, `password_reset_otps`, `admission_statuses`, `students`,
 *    `student_status_history`, `student_devotions`, `student_stays`,
 *    `examination_scores`, `announcements`, fee tables, and normalized
 *    curriculum tables (`courses`, `course_sections`, `course_subjects`).
 *  - Uses explicit individual track keys (`btc`, `dth`, `bth`, `mdiv_mmin`, `mth`)
 *    and removes legacy `mdiv_mth` / `dth_bth` track entries.
 *  - Handles conflicts on BOTH `(track_key, subject_key)` and
 *    `(LOWER(TRIM(track_key)), LOWER(TRIM(subject_name)))` safely so existing
 *    subject keys such as `(dth, dth_y1_s1_1)` never throw `23505` / `409`
 *    during database initialization while preserving admin/faculty edits.
 * ============================================================================
 */

const fs = require('fs');
const path = require('path');
const { Pool } = require('pg');

// Detect Vercel or AWS Lambda read-only serverless runtimes (/var/task)
const isServerlessReadOnly = Boolean(
  process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME
);

// Upload directory paths (local disk vs. serverless /tmp fallback)
const UPLOADS_DIR = isServerlessReadOnly
  ? path.join('/tmp', 'uploads')
  : path.join(__dirname, '..', 'uploads');

const STUDENTS_UPLOAD_DIR = path.join(UPLOADS_DIR, 'students');

// Create upload folders safely without crashing on read-only filesystems
try {
  fs.mkdirSync(STUDENTS_UPLOAD_DIR, { recursive: true });
} catch (err) {
  console.warn('Skipping uploads directory creation on read-only filesystem:', err.message);
}

// Configure PostgreSQL connection pool with explicit connection & query timeouts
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
      database: process.env.PGDATABASE || 'cbc_normalised_db',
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

const SEM_1_1 = 'First Year — First Semester';
const SEM_1_2 = 'First Year — Second Semester';
const SEM_2_1 = 'Second Year — First Semester';
const SEM_2_2 = 'Second Year — Second Semester';

const THEOLOGY_20_SUBJECTS_TEMPLATE = [
  ['y1_s1', '1', 'Advan. O.T Survey', SEM_1_1, null, ['advan. o.t survey', 'advanced ot survey'], 1],
  ['y1_s1', '2', 'Christian Leadership', SEM_1_1, null, ['christian leadership'], 2],
  ['y1_s1', '3', 'Indian Christian Theology', SEM_1_1, null, ['indian christian theology'], 3],
  ['y1_s1', '4', 'Personal Discipleship', SEM_1_1, null, ['personal discipleship'], 4],
  ['y1_s1', '5', 'Church Planting & Missions', SEM_1_1, null, ['church planting & missions'], 5],
  ['y1_s2', '6', 'Hermeneutics & Homiletics', SEM_1_2, null, ['hermeneutics & homiletics'], 6],
  ['y1_s2', '7', 'Advanced N.T', SEM_1_2, null, ['advanced n.t', 'advanced nt'], 7],
  ['y1_s2', '8', 'History of Israel & India', SEM_1_2, null, ['history of israel & india'], 8],
  ['y1_s2', '9', 'Systematic Theology', SEM_1_2, null, ['systematic theology'], 9],
  ['y1_s2', '10', 'Pastoral Theology', SEM_1_2, null, ['pastoral theology'], 10],
  ['y2_s1', '11', 'Adv. Christian Education', SEM_2_1, null, ['adv. christian education', 'advanced christian education'], 11],
  ['y2_s1', '12', 'World Religions', SEM_2_1, null, ['world religions'], 12],
  ['y2_s1', '13', 'Christian Apologetics', SEM_2_1, null, ['christian apologetics'], 13],
  ['y2_s1', '14', 'Research Methodology', SEM_2_1, null, ['research methodology'], 14],
  ['y2_s1', '15', 'Christian Counseling', SEM_2_1, null, ['christian counseling'], 15],
  ['y2_s2', '16', 'Modern Church History', SEM_2_2, null, ['modern church history'], 16],
  ['y2_s2', '17', 'Children & Youth Ministry', SEM_2_2, null, ['children & youth ministry'], 17],
  ['y2_s2', '18', 'Biblical Theology', SEM_2_2, null, ['biblical theology'], 18],
  ['y2_s2', '19', 'Practical Preaching', SEM_2_2, null, ['practical preaching'], 19],
  ['y2_s2', '20', 'Thesis Writing', SEM_2_2, null, ['thesis writing'], 20],
];

const buildTrackSubjects = (trackKey, prefix) =>
  THEOLOGY_20_SUBJECTS_TEMPLATE.map(
    ([sectionKey, suffix, subjectName, semester, creditHours, aliases, displayOrder]) => [
      trackKey,
      sectionKey,
      `${prefix}_${sectionKey}_${suffix}`,
      subjectName,
      semester,
      creditHours,
      aliases,
      displayOrder,
    ]
  );

// Master seed subjects across btc, dth, bth, mdiv_mmin, and mth tracks
const SEED_SUBJECTS = [
  // BTC — Old Testament
  ['btc', 'OLD_TESTAMENT', 'btc_ot_1', 'Pentateuch', 'Core', null, ['pentateuch'], 1],
  ['btc', 'OLD_TESTAMENT', 'btc_ot_2', 'Historical Books', 'Core', null, ['historical_books', 'historical books'], 2],
  ['btc', 'OLD_TESTAMENT', 'btc_ot_3', 'Major Prophets', 'Core', null, ['major_prophets', 'major prophets'], 3],
  ['btc', 'OLD_TESTAMENT', 'btc_ot_4', 'Minor Prophets', 'Core', null, ['minor_prophets', 'minor prophets'], 4],
  ['btc', 'OLD_TESTAMENT', 'btc_ot_5', 'Poetic Books', 'Core', null, ['poetic', 'poetic books'], 5],

  // BTC — New Testament
  ['btc', 'NEW_TESTAMENT', 'btc_nt_6', 'Synoptic Gospels & John', 'Core', null, ['synoptic', 'synoptic gospels', 'synoptic gospels & john'], 6],
  ['btc', 'NEW_TESTAMENT', 'btc_nt_7', 'Acts & 13 Letters of Paul', 'Core', null, ['acts_letters', 'acts & letters', 'acts & 13 letters of paul'], 7],
  ['btc', 'NEW_TESTAMENT', 'btc_nt_8', '8 General Letters & Revelation', 'Core', null, ['general_epistles', 'general epistles', 'revelation', '8 general letters & revelation'], 8],
  ['btc', 'NEW_TESTAMENT', 'btc_nt_9', 'Apologetics', 'Core', null, ['apologetics'], 9],
  ['btc', 'NEW_TESTAMENT', 'btc_nt_10', 'Homiletics', 'Core', null, ['homiletics'], 10],

  // BTC — Life of Christ
  ['btc', 'LIFE_OF_CHRIST', 'btc_loc_11', 'Life of Christ from History', 'Core', null, ['loc', 'life of christ', 'life of christ from history'], 11],
  ['btc', 'LIFE_OF_CHRIST', 'btc_loc_12', 'Missions & Digital Evangelism', 'Core', null, ['evangelism', 'missions', 'missions & digital evangelism'], 12],

  // D.Th (`dth`)
  ...buildTrackSubjects('dth', 'dth'),

  // B.Th (`bth`)
  ...buildTrackSubjects('bth', 'bth'),

  // M.Min / M.Div (`mdiv_mmin`)
  ...buildTrackSubjects('mdiv_mmin', 'mdiv_mmin'),

  // M.Th (`mth`)
  ...buildTrackSubjects('mth', 'mth'),
];

const SEMESTER_TRACKS = ['dth', 'bth', 'mdiv_mmin', 'mth'];

/**
 * Inserts a seed subject row safely without failing when either
 * `(track_key, subject_key)` or `(LOWER(TRIM(track_key)), LOWER(TRIM(subject_name)))`
 * already exists. Existing rows and admin/faculty edits are preserved.
 *
 * @param {object} client - Active PostgreSQL transaction client.
 * @param {Array} subjectTuple - `[trackKey, sectionKey, subjectKey, subjectName, semester, creditHours, aliases, displayOrder]`.
 */
const upsertSeedSubjectSafely = async (
  client,
  [trackKey, sectionKey, subjectKey, subjectName, semester, creditHours, aliases, displayOrder]
) => {
  await client.query('SAVEPOINT sp_seed_subject');
  try {
    await client.query(
      `
        INSERT INTO public.course_subjects
          (track_key, section_key, subject_key, subject_name, semester, credit_hours, aliases, display_order, is_active)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, TRUE)
        ON CONFLICT (track_key, subject_key) DO NOTHING;
      `,
      [trackKey, sectionKey, subjectKey, subjectName, semester, creditHours, aliases, displayOrder]
    );
    await client.query('RELEASE SAVEPOINT sp_seed_subject');
  } catch (err) {
    await client.query('ROLLBACK TO SAVEPOINT sp_seed_subject');
    if (err?.code === '23505') {
      // Another row in the same track already uses this `subject_name`
      return;
    }
    throw err;
  }
};

/**
 * Initializes all database tables, indexes, and reference seed data idempotently
 * inside a single PostgreSQL transaction.
 *
 * @returns {Promise<void>}
 */
const initDatabase = async () => {
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    // 0. RBAC roles table with directory-wide browse flags
    await client.query(`
      CREATE TABLE IF NOT EXISTS roles (
        id SERIAL PRIMARY KEY,
        name VARCHAR(30) NOT NULL UNIQUE,
        can_browse_all BOOLEAN NOT NULL DEFAULT FALSE
      );
    `);

    await client.query(`
      ALTER TABLE roles
      ADD COLUMN IF NOT EXISTS can_browse_all BOOLEAN NOT NULL DEFAULT FALSE;
    `);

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

    // 1. Application users table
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

    // Extended user profile table
    await client.query(`
      CREATE TABLE IF NOT EXISTS user_profiles (
        user_id INTEGER PRIMARY KEY REFERENCES app_users(id) ON DELETE CASCADE,
        avatar_url TEXT,
        bio TEXT DEFAULT '',
        phone VARCHAR(30) DEFAULT ''
      );
    `);

    // Password reset OTP table
    await client.query(`
      CREATE TABLE IF NOT EXISTS password_reset_otps (
        email TEXT PRIMARY KEY,
        otp TEXT NOT NULL,
        user_id INTEGER,
        role TEXT,
        attempts INTEGER NOT NULL DEFAULT 0,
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

    // 2. Core student profiles table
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

    // Idempotent column migrations for pre-existing `students` tables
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

    // Backfill `admission_status_id` for existing rows without a status reference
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

    // Status transition audit history table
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

    // Unique index on (batch, roll_no) wrapped in a savepoint for legacy data safety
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

    // 3. Morning devotion tracking table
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

    // 4. Campus stay table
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

    // 5. Examination scores table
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

    // 6. Announcements table
    await client.query(`
      CREATE TABLE IF NOT EXISTS announcements (
        id SERIAL PRIMARY KEY,
        message TEXT NOT NULL,
        is_active BOOLEAN DEFAULT TRUE,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // 7. Semester fees and installments tables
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

    // 8. Master curriculum hierarchy tables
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

    await client.query(`
      ALTER TABLE public.courses
      ADD COLUMN IF NOT EXISTS track_key VARCHAR(30);
    `);

    await client.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS idx_courses_track_key_unique
      ON public.courses (track_key);
    `);

    // Remove discontinued `mdiv_mth` and `dth_bth` curriculum rows so only
    // `btc`, `dth`, `bth`, `mdiv_mmin`, and `mth` remain.
    await client.query(`
      DELETE FROM public.course_subjects
      WHERE LOWER(TRIM(track_key)) IN ('mdiv_mth', 'dth_bth');
    `);

    await client.query(`
      DELETE FROM public.course_sections
      WHERE LOWER(TRIM(track_key)) IN ('mdiv_mth', 'dth_bth');
    `);

    await client.query(`
      DELETE FROM public.courses
      WHERE LOWER(TRIM(track_key)) IN ('mdiv_mth', 'dth_bth');
    `);

    // Deduplicate subjects within each track before creating the unique index
    await client.query(`
      DELETE FROM public.course_subjects a
      USING public.course_subjects b
      WHERE a.id > b.id
        AND LOWER(TRIM(a.track_key)) = LOWER(TRIM(b.track_key))
        AND LOWER(TRIM(a.subject_name)) = LOWER(TRIM(b.subject_name));
    `);

    await client.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS idx_course_subjects_track_name_unique
      ON public.course_subjects (LOWER(TRIM(track_key)), LOWER(TRIM(subject_name)));
    `);

    // Seed courses for `btc`, `dth`, `bth`, `mdiv_mmin`, and `mth`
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
          'dth',
          'D.Th',
          'D.Th Subjects',
          'First Year & Second Year (First & Second Semester) — 20 Subjects',
          ARRAY['d.th', 'dth', 'diploma in theology'],
          2,
          TRUE
        ),
        (
          'bth',
          'B.Th',
          'B.Th Subjects',
          'First Year & Second Year (First & Second Semester) — 20 Subjects',
          ARRAY['b.th', 'bth', 'bachelor of theology'],
          3,
          TRUE
        ),
        (
          'mdiv_mmin',
          'M.Min / M.Div',
          'M.Min / M.Div Subjects',
          'First Year & Second Year (First & Second Semester) — 20 Subjects',
          ARRAY['m.div', 'mdiv', 'm.min', 'm.min / m.div', 'm.div / m.min', 'mdiv_mmin', 'mmin_mdiv'],
          4,
          TRUE
        ),
        (
          'mth',
          'M.Th',
          'M.Th Subjects',
          'First Year & Second Year (First & Second Semester) — 20 Subjects',
          ARRAY['m.th', 'mth', 'master of theology'],
          5,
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

    // Seed BTC sections
    await client.query(`
      INSERT INTO public.course_sections (track_key, section_key, badge_code, label, telugu_label, display_order)
      VALUES
        ('btc', 'OLD_TESTAMENT', 'OT', 'Old Testament', 'పాత నిబంధన', 1),
        ('btc', 'NEW_TESTAMENT', 'NT', 'New Testament', 'కొత్త నిబంధన', 2),
        ('btc', 'LIFE_OF_CHRIST', 'LOC', 'Life of Christ', 'క్రీస్తు జీవిత చరిత్ర', 3)
      ON CONFLICT (track_key, section_key) DO UPDATE SET
        badge_code = EXCLUDED.badge_code,
        label = EXCLUDED.label,
        telugu_label = EXCLUDED.telugu_label,
        display_order = EXCLUDED.display_order;
    `);

    // Seed semester sections for `dth`, `bth`, `mdiv_mmin`, and `mth`
    for (const trackKey of SEMESTER_TRACKS) {
      await client.query(
        `
          INSERT INTO public.course_sections (track_key, section_key, badge_code, label, telugu_label, display_order)
          VALUES
            ($1, 'y1_s1', 'Y1-S1', 'First Year — First Semester', 'మొదటి సంవత్సరం • మొదటి సెమిస్టర్', 1),
            ($1, 'y1_s2', 'Y1-S2', 'First Year — Second Semester', 'మొదటి సంవత్సరం • రెండవ సెమిస్టర్', 2),
            ($1, 'y2_s1', 'Y2-S1', 'Second Year — First Semester', 'రెండవ సంవత్సరం • మొదటి సెమిస్టర్', 3),
            ($1, 'y2_s2', 'Y2-S2', 'Second Year — Second Semester', 'రెండవ సంవత్సరం • రెండవ సెమిస్టర్', 4)
          ON CONFLICT (track_key, section_key) DO UPDATE SET
            badge_code = EXCLUDED.badge_code,
            label = EXCLUDED.label,
            telugu_label = EXCLUDED.telugu_label,
            display_order = EXCLUDED.display_order;
        `,
        [trackKey]
      );
    }

    // Insert missing seed subjects safely against both unique constraints
    for (const subjectTuple of SEED_SUBJECTS) {
      await upsertSeedSubjectSafely(client, subjectTuple);
    }

    // Remove unused legacy `core` BTC section if no subjects reference it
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
      // Ignore rollback failure if transaction is already aborted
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