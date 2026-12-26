/**
 * ============================================================================
 * @file backend/db.js
 * @description PostgreSQL connection pool, upload directory resolution, and
 * idempotent database schema & index initialization for the CBC portal.
 *
 * Normalized Schema & Audit Updates:
 *  - Consolidated family and marital details into a single normalized table
 *    (`public.student_family_members`) and dropped the redundant
 *    `public.student_family_profile` table after backfilling any legacy rows.
 *  - Added lightweight audit & soft-delete columns (`updated_at`,
 *    `updated_by_user_id`, `deleted_at`, `deleted_by_user_id`) and exported
 *    `setAuditActor` for transaction-scoped `audit_logs` attribution.
 *  - Aligned `student_semester_fees` and `student_fee_installments` with
 *    `updated_by_user_id`, `deleted_at`, `deleted_by_user_id`, and partial
 *    indexes to match `backend/feePayments.js`.
 *  - Fixed PostgreSQL `UPDATE ... FROM` `LEFT JOIN` scoping bug (`42P01`) on
 *    `students.admission_status_id` backfill by using a correlated subquery.
 *  - Optional Email Fix: Explicitly runs `ALTER TABLE public.students ALTER
 *    COLUMN email DROP NOT NULL` inside `initDatabase()` so legacy databases
 *    allow blank/`NULL` emails without throwing PostgreSQL error `23502`.
 *  - Course Eligibility & No-Draft Lifecycle: Ensures `public.courses` has
 *    `eligibility_requirement`, `min_ministry_years`, and
 *    `supporting_doc_label`, and deactivates any `DRAFT` admission status.
 * ============================================================================
 */

const fs = require('fs');
const path = require('path');
const { Pool } = require('pg');

const isServerlessReadOnly = Boolean(
  process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME
);

const UPLOADS_DIR = isServerlessReadOnly
  ? path.join('/tmp', 'uploads')
  : path.join(__dirname, '..', 'uploads');

const STUDENTS_UPLOAD_DIR = path.join(UPLOADS_DIR, 'students');

try {
  fs.mkdirSync(STUDENTS_UPLOAD_DIR, { recursive: true });
} catch (err) {
  console.warn('Skipping uploads directory creation on read-only filesystem:', err.message);
}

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

const setAuditActor = async (client, userId) => {
  const numericId = Number(userId);
  const actorValue =
    Number.isSafeInteger(numericId) && numericId > 0 ? String(numericId) : '';
  await client.query(`SELECT set_config('app.current_user_id', $1, true)`, [
    actorValue,
  ]);
};

const ensureNormalizedStudentIndexes = async (client) => {
  await client.query(`
    DROP INDEX IF EXISTS public.idx_students_batch_roll_no_unique;
    DROP INDEX IF EXISTS public.uq_students_course_batch_roll;
    DROP INDEX IF EXISTS public.idx_students_batch;
  `);

  await client.query(`
    CREATE INDEX IF NOT EXISTS idx_students_admission_status_id
      ON public.students (admission_status_id);

    CREATE INDEX IF NOT EXISTS idx_students_course_id
      ON public.students (course_id)
      WHERE course_id IS NOT NULL;

    CREATE INDEX IF NOT EXISTS idx_students_batch_id
      ON public.students (batch_id)
      WHERE batch_id IS NOT NULL;

    CREATE INDEX IF NOT EXISTS idx_students_created_by_user_id
      ON public.students (created_by_user_id);

    CREATE INDEX IF NOT EXISTS idx_students_deleted_at
      ON public.students (deleted_at)
      WHERE deleted_at IS NOT NULL;
  `);
};

const initDatabase = async () => {
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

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

    await client.query(`
      CREATE TABLE IF NOT EXISTS user_profiles (
        user_id INTEGER PRIMARY KEY REFERENCES app_users(id) ON DELETE CASCADE,
        avatar_url TEXT,
        bio TEXT DEFAULT '',
        phone VARCHAR(30) DEFAULT ''
      );
    `);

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

    await client.query(`
      CREATE TABLE IF NOT EXISTS login_otps (
        email TEXT PRIMARY KEY,
        otp TEXT NOT NULL,
        user_payload JSONB NOT NULL,
        attempts INTEGER NOT NULL DEFAULT 0,
        expires_at BIGINT NOT NULL,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);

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
        step_order, can_access_portal, can_take_exam, is_read_only, is_terminal, is_active
      )
      VALUES
        ('PENDING_ADMISSION', 'Pending Admission', 'అడ్మిషన్ పెండింగ్', 'Submitted and awaiting admin document verification', 'warning', 1, TRUE, FALSE, FALSE, FALSE, TRUE),
        ('DOCS_REQUIRED', 'Corrections Needed', 'సవరణ అవసరం', 'Admin requested re-upload or correction of documents', 'danger', 2, TRUE, FALSE, FALSE, FALSE, TRUE),
        ('ADMITTED_FEE_PENDING', 'Admitted (Fee Pending)', 'ఫీజు పెండింగ్', 'Approved for paid course; awaiting 1st fee installment or waiver', 'info', 3, TRUE, FALSE, FALSE, FALSE, TRUE),
        ('ACTIVE_ENROLLED', 'Active / Enrolled', 'చురుకైన విద్యార్థి', 'Roll number active; attending classes, devotions, and evaluations', 'primary', 4, TRUE, FALSE, FALSE, FALSE, TRUE),
        ('EXAM_ELIGIBLE', 'Exam Eligible', 'పరీక్షకు అర్హులు', 'Attendance, notes, and fee dues cleared for semester exams', 'success', 5, TRUE, TRUE, FALSE, FALSE, TRUE),
        ('EXAM_COMPLETED', 'Exams Completed', 'పరీక్షలు పూర్తయ్యాయి', 'Semester exams submitted and scores locked', 'info', 6, TRUE, FALSE, FALSE, FALSE, TRUE),
        ('GRADUATION_CLEARED', 'Ready for Graduation', 'పట్టాకు సిద్ధం', 'All semesters passed and cleared for convocation', 'purple', 7, TRUE, FALSE, FALSE, FALSE, TRUE),
        ('PASSED_OUT', 'Passed Out / Alumni', 'ఉత్తీర్ణులయ్యారు', 'Graduated from college; portal switched to read-only alumni mode', 'teal', 8, TRUE, FALSE, TRUE, TRUE, TRUE),
        ('ON_HOLD', 'On Hold / Discontinued', 'నిలిపివేయబడింది', 'Enrollment paused or discontinued by administration', 'muted', 9, FALSE, FALSE, TRUE, TRUE, TRUE)
      ON CONFLICT (code) DO UPDATE SET
        label_en = EXCLUDED.label_en,
        label_te = EXCLUDED.label_te,
        description = EXCLUDED.description,
        badge_variant = EXCLUDED.badge_variant,
        step_order = EXCLUDED.step_order,
        can_access_portal = EXCLUDED.can_access_portal,
        can_take_exam = EXCLUDED.can_take_exam,
        is_read_only = EXCLUDED.is_read_only,
        is_terminal = EXCLUDED.is_terminal,
        is_active = EXCLUDED.is_active;
    `);

    await client.query(`
      UPDATE public.admission_statuses
      SET is_active = FALSE
      WHERE UPPER(code) = 'DRAFT';
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS students (
        id SERIAL PRIMARY KEY,
        first_name VARCHAR(255) NOT NULL,
        last_name VARCHAR(255),
        phone VARCHAR(50),
        email VARCHAR(100),
        photo_url TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        title_prefix VARCHAR(50),
        aadhar_card_url TEXT,
        education_doc_url TEXT,
        created_by_user_id INTEGER REFERENCES app_users(id) ON DELETE SET NULL,
        is_batch_admitted BOOLEAN DEFAULT FALSE,
        admitted_at TIMESTAMP,
        date_of_birth DATE,
        mother_tongue VARCHAR(100),
        other_languages TEXT,
        gender VARCHAR(20),
        nationality VARCHAR(100) DEFAULT 'Indian',
        occupation VARCHAR(150),
        how_did_you_know_cbc TEXT,
        roll_no VARCHAR(50),
        admission_status_id INTEGER REFERENCES public.admission_statuses(id) ON UPDATE CASCADE ON DELETE RESTRICT,
        status_remarks TEXT DEFAULT '',
        graduated_at TIMESTAMP,
        course_id INTEGER,
        batch_id INTEGER,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_by_user_id INTEGER REFERENCES app_users(id) ON DELETE SET NULL,
        deleted_at TIMESTAMPTZ,
        deleted_by_user_id INTEGER REFERENCES app_users(id) ON DELETE SET NULL
      );
    `);

    const studentColumns = [
      'title_prefix VARCHAR(50)',
      'aadhar_card_url TEXT',
      'education_doc_url TEXT',
      'created_by_user_id INTEGER REFERENCES app_users(id) ON DELETE SET NULL',
      'is_batch_admitted BOOLEAN DEFAULT FALSE',
      'admitted_at TIMESTAMP',
      'date_of_birth DATE',
      'mother_tongue VARCHAR(100)',
      'other_languages TEXT',
      'gender VARCHAR(20)',
      "nationality VARCHAR(100) DEFAULT 'Indian'",
      'occupation VARCHAR(150)',
      'how_did_you_know_cbc TEXT',
      'roll_no VARCHAR(50)',
      'admission_status_id INTEGER REFERENCES public.admission_statuses(id) ON UPDATE CASCADE ON DELETE RESTRICT',
      "status_remarks TEXT DEFAULT ''",
      'graduated_at TIMESTAMP',
      'course_id INTEGER',
      'batch_id INTEGER',
      'updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()',
      'updated_by_user_id INTEGER REFERENCES app_users(id) ON DELETE SET NULL',
      'deleted_at TIMESTAMPTZ',
      'deleted_by_user_id INTEGER REFERENCES app_users(id) ON DELETE SET NULL',
    ];
    for (const colDef of studentColumns) {
      await client.query(`ALTER TABLE students ADD COLUMN IF NOT EXISTS ${colDef};`);
    }

    // Optional Email Fix: drop any legacy NOT NULL constraint on students.email
    await client.query(`
      ALTER TABLE public.students
      ALTER COLUMN email DROP NOT NULL;
    `);

    // Single normalized family & marital table (replaces student_family_profile)
    await client.query(`
      CREATE TABLE IF NOT EXISTS public.student_family_members (
        id SERIAL PRIMARY KEY,
        student_id INTEGER NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
        relationship VARCHAR(30) NOT NULL,
        full_name VARCHAR(150) NOT NULL DEFAULT '',
        occupation VARCHAR(150) NOT NULL DEFAULT '',
        marital_status VARCHAR(30),
        children_count INTEGER NOT NULL DEFAULT 0,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_by_user_id INTEGER REFERENCES app_users(id) ON DELETE SET NULL,
        deleted_at TIMESTAMPTZ,
        deleted_by_user_id INTEGER REFERENCES app_users(id) ON DELETE SET NULL
      );
    `);

    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_student_family_members_student_id
        ON public.student_family_members (student_id);
      CREATE INDEX IF NOT EXISTS idx_student_family_members_deleted_at
        ON public.student_family_members (deleted_at)
        WHERE deleted_at IS NOT NULL;
    `);

    // Backfill legacy student_family_profile rows if present, then drop redundant table
    await client.query(`
      DO $$
      BEGIN
        IF to_regclass('public.student_family_profile') IS NOT NULL THEN
          INSERT INTO public.student_family_members (
            student_id,
            relationship,
            full_name,
            occupation,
            marital_status,
            children_count,
            updated_at,
            updated_by_user_id,
            deleted_at,
            deleted_by_user_id
          )
          SELECT
            fp.student_id,
            'marital_summary',
            '',
            '',
            fp.marital_status,
            COALESCE(fp.children_count, 0),
            COALESCE(fp.updated_at, NOW()),
            fp.updated_by_user_id,
            fp.deleted_at,
            fp.deleted_by_user_id
          FROM public.student_family_profile fp
          WHERE NOT EXISTS (
            SELECT 1
            FROM public.student_family_members fm
            WHERE fm.student_id = fp.student_id
              AND fm.relationship = 'marital_summary'
              AND fm.deleted_at IS NULL
          );

          DROP TABLE public.student_family_profile CASCADE;
        END IF;
      END
      $$;
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS public.student_office_reviews (
        student_id INTEGER PRIMARY KEY REFERENCES public.students(id) ON DELETE CASCADE,
        application_received VARCHAR(150),
        application_fee_received VARCHAR(150),
        photograph_received VARCHAR(150),
        reviewed_by VARCHAR(150),
        decision VARCHAR(30) NOT NULL DEFAULT 'Pending',
        decision_date DATE,
        remarks TEXT,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_by_user_id INTEGER REFERENCES app_users(id) ON DELETE SET NULL,
        deleted_at TIMESTAMPTZ,
        deleted_by_user_id INTEGER REFERENCES app_users(id) ON DELETE SET NULL
      );
    `);

    await client.query(`
      UPDATE students s
      SET admission_status_id = st.id
      FROM public.admission_statuses st
      WHERE s.admission_status_id IS NULL
        AND st.code = CASE
          WHEN COALESCE(s.is_batch_admitted, FALSE) = TRUE THEN 'ACTIVE_ENROLLED'
          WHEN LOWER(COALESCE((
            SELECT r.decision
            FROM public.student_office_reviews r
            WHERE r.student_id = s.id
          ), '')) = 'rejected' THEN 'ON_HOLD'
          WHEN LOWER(COALESCE((
            SELECT r.decision
            FROM public.student_office_reviews r
            WHERE r.student_id = s.id
          ), '')) = 'approved' THEN 'ACTIVE_ENROLLED'
          ELSE 'PENDING_ADMISSION'
        END;
    `);

    await ensureNormalizedStudentIndexes(client);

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

    await client.query(`
      CREATE TABLE IF NOT EXISTS public.student_evaluation_proofs (
        id SERIAL PRIMARY KEY,
        student_id INTEGER NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
        subject_id INTEGER,
        subject_key VARCHAR(160) NOT NULL,
        storage_key TEXT NOT NULL,
        file_url TEXT NOT NULL,
        file_name TEXT NOT NULL,
        mime_type VARCHAR(100) NOT NULL DEFAULT 'application/pdf',
        size_bytes BIGINT NOT NULL DEFAULT 0,
        uploaded_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        CONSTRAINT uq_eval_proofs_student_subject_file UNIQUE (student_id, subject_key, file_name)
      );
    `);

    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_eval_proofs_student_id
      ON public.student_evaluation_proofs(student_id);
    `);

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

    await client.query(`
      CREATE TABLE IF NOT EXISTS examination_scores (
        id SERIAL PRIMARY KEY,
        student_id INTEGER REFERENCES students(id) ON DELETE CASCADE,
        student_email VARCHAR(255),
        student_name VARCHAR(200),
        batch_id INTEGER,
        course_id INTEGER,
        scores JSONB DEFAULT '{}'::jsonb,
        total_marks NUMERIC(6, 2) DEFAULT 0,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS announcements (
        id SERIAL PRIMARY KEY,
        message TEXT NOT NULL,
        is_active BOOLEAN DEFAULT TRUE,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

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

    // Audit & soft-delete alignment for student_semester_fees (matches feePayments.js)
    await client.query(`
      ALTER TABLE student_semester_fees
        ADD COLUMN IF NOT EXISTS updated_by_user_id INTEGER REFERENCES app_users(id) ON DELETE SET NULL,
        ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ,
        ADD COLUMN IF NOT EXISTS deleted_by_user_id INTEGER REFERENCES app_users(id) ON DELETE SET NULL;
    `);

    // Audit & soft-delete alignment for student_fee_installments (matches feePayments.js)
    await client.query(`
      ALTER TABLE student_fee_installments
        ADD COLUMN IF NOT EXISTS updated_by_user_id INTEGER REFERENCES app_users(id) ON DELETE SET NULL,
        ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ,
        ADD COLUMN IF NOT EXISTS deleted_by_user_id INTEGER REFERENCES app_users(id) ON DELETE SET NULL;
    `);

    // Partial indexes to keep active-row fee queries fast after soft-delete support
    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_student_semester_fees_deleted_at
        ON public.student_semester_fees (deleted_at)
        WHERE deleted_at IS NOT NULL;

      CREATE INDEX IF NOT EXISTS idx_student_fee_installments_deleted_at
        ON public.student_fee_installments (deleted_at)
        WHERE deleted_at IS NOT NULL;
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS public.courses (
        id SERIAL PRIMARY KEY,
        track_key VARCHAR(30) NOT NULL UNIQUE,
        course_name VARCHAR(120) NOT NULL UNIQUE,
        title VARCHAR(150) NOT NULL,
        subtitle VARCHAR(200),
        course_aliases TEXT[] NOT NULL DEFAULT '{}',
        eligibility_requirement TEXT,
        min_ministry_years INT NOT NULL DEFAULT 0,
        supporting_doc_label VARCHAR(150),
        display_order INT NOT NULL DEFAULT 0,
        is_active BOOLEAN NOT NULL DEFAULT TRUE,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);

    await client.query(`
      ALTER TABLE public.courses
        ADD COLUMN IF NOT EXISTS track_key VARCHAR(30),
        ADD COLUMN IF NOT EXISTS course_aliases TEXT[] NOT NULL DEFAULT '{}',
        ADD COLUMN IF NOT EXISTS eligibility_requirement TEXT,
        ADD COLUMN IF NOT EXISTS min_ministry_years INT NOT NULL DEFAULT 0,
        ADD COLUMN IF NOT EXISTS supporting_doc_label VARCHAR(150);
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
      CREATE UNIQUE INDEX IF NOT EXISTS idx_courses_track_key_unique
      ON public.courses (track_key);
    `);

    await client.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS idx_course_subjects_track_name_unique
      ON public.course_subjects (LOWER(TRIM(track_key)), LOWER(TRIM(subject_name)));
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
  setAuditActor,
  ensureNormalizedStudentIndexes,
  UPLOADS_DIR,
  STUDENTS_UPLOAD_DIR,
};