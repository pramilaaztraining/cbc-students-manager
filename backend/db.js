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

  // 8. 4-semester courseware table (used by feePayments.js)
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

  // Seed Courses (BTC, D.Th & B.Th, M.Div & M.Th)
  await pool.query(`
    INSERT INTO public.courses (track_key, course_name, title, subtitle, course_aliases, display_order)
    VALUES
      (
        'btc',
        'BTC',
        'BTC (Bible Training Course)',
        '12 Core Foundation Subjects',
        ARRAY['btc', 'bible training course'],
        1
      ),
      (
        'dth_bth',
        'D.Th & B.Th',
        'D.Th & B.Th Curriculum',
        'Diploma in Theology & Bachelor of Theology — 20 Subjects (60 Credits)',
        ARRAY['d.th', 'dth', 'b.th', 'bth', 'd.th & b.th', 'd.th / b.th'],
        2
      ),
      (
        'mdiv_mth',
        'M.Div & M.Th',
        'M.Div & M.Th Curriculum',
        'Master of Divinity & Master of Theology — 20 Subjects',
        ARRAY['m.div', 'mdiv', 'm.th', 'mth', 'm.min', 'm.min / m.div', 'm.div & m.th', 'm.div / m.th'],
        3
      )
    ON CONFLICT (track_key) DO NOTHING;
  `);

  // Seed Course Sections
  await pool.query(`
    INSERT INTO public.course_sections (track_key, section_key, badge_code, label, telugu_label, display_order)
    VALUES
      -- BTC Sections
      ('btc', 'core', 'BTC', 'Core Bible Training Subjects', 'ప్రాథమిక బైబిల్ శిక్షణ అంశాలు', 1),

      -- D.Th & B.Th Sections
      ('dth_bth', 'biblical_studies', 'BS', 'Biblical Studies', 'బైబిల్ అధ్యయనాలు', 1),
      ('dth_bth', 'theology_doctrine', 'TD', 'Theology & Doctrine', 'దైవశాస్త్రం & సిద్ధాంతం', 2),
      ('dth_bth', 'ministry_practical', 'MP', 'Ministry & Practical', 'పరిచర్య & ఆచరణాత్మక', 3),
      ('dth_bth', 'history_context', 'HC', 'History & Context', 'చరిత్ర & సందర్భం', 4),

      -- M.Div & M.Th Sections
      ('mdiv_mth', 'advanced_biblical', 'AB', 'Advanced Biblical Studies', 'ఉన్నత బైబిల్ అధ్యయనాలు', 1),
      ('mdiv_mth', 'systematic_historical', 'SH', 'Systematic & Historical Theology', 'క్రమబద్ధ & చారిత్రక దైవశాస్త్రం', 2),
      ('mdiv_mth', 'leadership_missions', 'LM', 'Leadership, Counseling & Missions', 'నాయకత్వం, కౌన్సెలింగ్ & మిషన్లు', 3),
      ('mdiv_mth', 'research_thesis', 'RT', 'Research & Thesis', 'పరిశోధన & థీసిస్', 4)
    ON CONFLICT (track_key, section_key) DO NOTHING;
  `);

  // Seed Course Subjects (12 BTC + 20 D.Th & B.Th + 20 M.Div & M.Th = 52 Subjects)
  await pool.query(`
    INSERT INTO public.course_subjects
      (track_key, section_key, subject_key, subject_name, semester, credit_hours, aliases, display_order)
    VALUES
      -- ==================== BTC (12 Core Subjects) ====================
      ('btc', 'core', 'btc_pentateuch', 'Pentateuch', 'Semester 1', NULL, ARRAY['pentateuch'], 1),
      ('btc', 'core', 'btc_synoptic_gospels', 'Synoptic Gospels', 'Semester 1', NULL, ARRAY['synoptic', 'synoptic gospels'], 2),
      ('btc', 'core', 'btc_historical_books', 'Historical Books', 'Semester 1', NULL, ARRAY['historical_books', 'historical books'], 3),
      ('btc', 'core', 'btc_life_of_christ', 'Life of Christ', 'Semester 2', NULL, ARRAY['loc', 'life of christ'], 4),
      ('btc', 'core', 'btc_acts_letters', 'Acts & Letters', 'Semester 2', NULL, ARRAY['acts_letters', 'acts & letters'], 5),
      ('btc', 'core', 'btc_poetic_books', 'Poetic Books', 'Semester 2', NULL, ARRAY['poetic', 'poetic books'], 6),
      ('btc', 'core', 'btc_general_epistles', 'General Epistles', 'Semester 3', NULL, ARRAY['general_epistles', 'general epistles'], 7),
      ('btc', 'core', 'btc_evangelism', 'Evangelism', 'Semester 3', NULL, ARRAY['evangelism'], 8),
      ('btc', 'core', 'btc_homiletics', 'Homiletics', 'Semester 3', NULL, ARRAY['homiletics'], 9),
      ('btc', 'core', 'btc_major_prophets', 'Major Prophets', 'Semester 4', NULL, ARRAY['major_prophets', 'major prophets'], 10),
      ('btc', 'core', 'btc_minor_prophets', 'Minor Prophets', 'Semester 4', NULL, ARRAY['minor_prophets', 'minor prophets'], 11),
      ('btc', 'core', 'btc_revelation', 'Revelation', 'Semester 4', NULL, ARRAY['revelation', 'book of revelation'], 12),

      -- ==================== D.Th & B.Th (20 Subjects, 60 Credits) ====================
      ('dth_bth', 'biblical_studies', 'dth_ot_survey_1', 'Old Testament Survey I (Pentateuch & History)', 'Year 1 · Sem 1', 3, ARRAY['old testament survey i'], 1),
      ('dth_bth', 'biblical_studies', 'dth_ot_survey_2', 'Old Testament Survey II (Poetry & Prophets)', 'Year 1 · Sem 2', 3, ARRAY['old testament survey ii'], 2),
      ('dth_bth', 'biblical_studies', 'dth_nt_survey_1', 'New Testament Survey I (Gospels & Acts)', 'Year 1 · Sem 1', 3, ARRAY['new testament survey i'], 3),
      ('dth_bth', 'biblical_studies', 'dth_nt_survey_2', 'New Testament Survey II (Epistles & Revelation)', 'Year 1 · Sem 2', 3, ARRAY['new testament survey ii'], 4),
      ('dth_bth', 'biblical_studies', 'dth_hermeneutics', 'Biblical Hermeneutics & Exegesis', 'Year 2 · Sem 3', 3, ARRAY['biblical hermeneutics', 'hermeneutics'], 5),
      ('dth_bth', 'biblical_studies', 'dth_greek_1', 'New Testament Greek I', 'Year 2 · Sem 3', 3, ARRAY['new testament greek i', 'greek i'], 6),
      ('dth_bth', 'biblical_studies', 'dth_hebrew_1', 'Biblical Hebrew I', 'Year 2 · Sem 4', 3, ARRAY['biblical hebrew i', 'hebrew i'], 7),

      ('dth_bth', 'theology_doctrine', 'dth_sys_theo_1', 'Systematic Theology I (Bibliology & Theology Proper)', 'Year 1 · Sem 1', 3, ARRAY['systematic theology i'], 8),
      ('dth_bth', 'theology_doctrine', 'dth_sys_theo_2', 'Systematic Theology II (Christology & Soteriology)', 'Year 1 · Sem 2', 3, ARRAY['systematic theology ii'], 9),
      ('dth_bth', 'theology_doctrine', 'dth_sys_theo_3', 'Systematic Theology III (Pneumatology & Ecclesiology)', 'Year 2 · Sem 3', 3, ARRAY['systematic theology iii'], 10),
      ('dth_bth', 'theology_doctrine', 'dth_eschatology', 'Biblical Eschatology & Apologetics', 'Year 3 · Sem 5', 3, ARRAY['eschatology', 'apologetics'], 11),
      ('dth_bth', 'theology_doctrine', 'dth_christian_ethics', 'Christian Ethics & Moral Theology', 'Year 2 · Sem 4', 3, ARRAY['christian ethics'], 12),

      ('dth_bth', 'ministry_practical', 'dth_homiletics_1', 'Homiletics & Expository Preaching', 'Year 2 · Sem 3', 3, ARRAY['expository preaching'], 13),
      ('dth_bth', 'ministry_practical', 'dth_pastoral_care', 'Pastoral Care & Christian Counseling', 'Year 2 · Sem 4', 3, ARRAY['pastoral care', 'christian counseling'], 14),
      ('dth_bth', 'ministry_practical', 'dth_church_admin', 'Church Administration & Leadership', 'Year 3 · Sem 5', 3, ARRAY['church administration'], 15),
      ('dth_bth', 'ministry_practical', 'dth_missiology', 'Missiology & Cross-Cultural Evangelism', 'Year 3 · Sem 6', 3, ARRAY['missiology'], 16),

      ('dth_bth', 'history_context', 'dth_church_hist_1', 'Church History I (Early & Medieval Church)', 'Year 1 · Sem 2', 3, ARRAY['church history i'], 17),
      ('dth_bth', 'history_context', 'dth_church_hist_2', 'Church History II (Reformation & Modern Era)', 'Year 2 · Sem 4', 3, ARRAY['church history ii'], 18),
      ('dth_bth', 'history_context', 'dth_indian_church_hist', 'History of Christianity in India', 'Year 3 · Sem 5', 3, ARRAY['history of christianity in india'], 19),
      ('dth_bth', 'history_context', 'dth_comparative_religions', 'World & Comparative Religions', 'Year 3 · Sem 6', 3, ARRAY['comparative religions'], 20),

      -- ==================== M.Div & M.Th (20 Subjects) ====================
      ('mdiv_mth', 'advanced_biblical', 'mdiv_ot_exegesis', 'Advanced Old Testament Exegesis', 'Semester 1', 3, ARRAY['advanced old testament exegesis'], 1),
      ('mdiv_mth', 'advanced_biblical', 'mdiv_nt_exegesis', 'Advanced New Testament Exegesis', 'Semester 1', 3, ARRAY['advanced new testament exegesis'], 2),
      ('mdiv_mth', 'advanced_biblical', 'mdiv_adv_hermeneutics', 'Advanced Biblical Hermeneutics', 'Semester 1', 3, ARRAY['advanced biblical hermeneutics'], 3),
      ('mdiv_mth', 'advanced_biblical', 'mdiv_greek_exegesis', 'Greek Exegesis of Pauline Epistles', 'Semester 2', 3, ARRAY['greek exegesis'], 4),
      ('mdiv_mth', 'advanced_biblical', 'mdiv_hebrew_exegesis', 'Hebrew Exegesis of Psalms & Prophets', 'Semester 2', 3, ARRAY['hebrew exegesis'], 5),
      ('mdiv_mth', 'advanced_biblical', 'mdiv_biblical_theology', 'Biblical Theology of OT & NT', 'Semester 2', 3, ARRAY['biblical theology'], 6),

      ('mdiv_mth', 'systematic_historical', 'mdiv_adv_sys_theo_1', 'Advanced Systematic Theology I', 'Semester 1', 3, ARRAY['advanced systematic theology i'], 7),
      ('mdiv_mth', 'systematic_historical', 'mdiv_adv_sys_theo_2', 'Advanced Systematic Theology II', 'Semester 2', 3, ARRAY['advanced systematic theology ii'], 8),
      ('mdiv_mth', 'systematic_historical', 'mdiv_hist_christian_thought', 'History of Christian Thought & Dogma', 'Semester 2', 3, ARRAY['history of christian thought'], 9),
      ('mdiv_mth', 'systematic_historical', 'mdiv_indian_christian_theo', 'Contextual & Indian Christian Theology', 'Semester 3', 3, ARRAY['indian christian theology'], 10),
      ('mdiv_mth', 'systematic_historical', 'mdiv_contemporary_theo', 'Contemporary Theological Movements', 'Semester 3', 3, ARRAY['contemporary theology'], 11),

      ('mdiv_mth', 'leadership_missions', 'mdiv_transform_leadership', 'Transformational Church Leadership', 'Semester 3', 3, ARRAY['transformational church leadership'], 12),
      ('mdiv_mth', 'leadership_missions', 'mdiv_pastoral_counseling', 'Advanced Pastoral & Family Counseling', 'Semester 3', 3, ARRAY['family counseling'], 13),
      ('mdiv_mth', 'leadership_missions', 'mdiv_expository_preaching_lab', 'Advanced Expository Preaching Lab', 'Semester 3', 3, ARRAY['expository preaching lab'], 14),
      ('mdiv_mth', 'leadership_missions', 'mdiv_global_missiology', 'Global Missiology & Church Planting', 'Semester 4', 3, ARRAY['church planting'], 15),
      ('mdiv_mth', 'leadership_missions', 'mdiv_christian_apologetics', 'Philosophical & Cultural Apologetics', 'Semester 4', 3, ARRAY['christian apologetics'], 16),

      ('mdiv_mth', 'research_thesis', 'mdiv_research_methods', 'Theological Research Methodology', 'Semester 3', 3, ARRAY['research methodology'], 17),
      ('mdiv_mth', 'research_thesis', 'mdiv_theological_pedagogy', 'Theological Education & Pedagogy', 'Semester 4', 3, ARRAY['theological pedagogy'], 18),
      ('mdiv_mth', 'research_thesis', 'mdiv_thesis_seminar', 'Dissertation Proposal & Seminar', 'Semester 4', 3, ARRAY['dissertation proposal'], 19),
      ('mdiv_mth', 'research_thesis', 'mdiv_master_thesis', 'Master Thesis / Field Ministry Project', 'Semester 4', 6, ARRAY['master thesis'], 20)
    ON CONFLICT (track_key, subject_key) DO NOTHING;
  `);
};

module.exports = {
  pool,
  initDatabase,
  UPLOADS_DIR,
  STUDENTS_UPLOAD_DIR,
};