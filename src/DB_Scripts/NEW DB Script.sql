-- =========================================================================
-- CHRIST BIBLE COLLEGE (CBC) BANGALORE - COMPLETE DATABASE & CASCADE SETUP
-- =========================================================================

-- Note: Run this command first if creating the database from scratch:
--CREATE DATABASE cbc_db;
---\c cbc_db;
-- -------------------------------------------------------------------------
-- 1. DROP EXISTING TABLES (If resetting in correct dependency order)
-- -------------------------------------------------------------------------
DROP TABLE IF EXISTS topical_division_items CASCADE;

DROP TABLE IF EXISTS topical_divisions CASCADE;

DROP TABLE IF EXISTS nt_books CASCADE;

DROP TABLE IF EXISTS nt_divisions CASCADE;

DROP TABLE IF EXISTS ot_books CASCADE;

DROP TABLE IF EXISTS ot_divisions CASCADE;

DROP TABLE IF EXISTS student_stays CASCADE;

DROP TABLE IF EXISTS student_evaluations CASCADE;

DROP TABLE IF EXISTS professor_subjects CASCADE;

DROP TABLE IF EXISTS subjects CASCADE;

DROP TABLE IF EXISTS professors CASCADE;

DROP TABLE IF EXISTS students CASCADE;

-- -------------------------------------------------------------------------
-- 2. CREATE TABLES WITH CASCADING DELETES
-- -------------------------------------------------------------------------

-- Core Students Table
CREATE TABLE students (
    id SERIAL PRIMARY KEY,
    first_name VARCHAR(255) NOT NULL,
    last_name VARCHAR(255) NOT NULL,
    district VARCHAR(255),
    phone VARCHAR(50),
    email VARCHAR(100) NOT NULL,
    course VARCHAR(100) NOT NULL,
    batch VARCHAR(100) NOT NULL,
    photo_url TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Professors Table
CREATE TABLE professors (
    professor_id SERIAL PRIMARY KEY,
    lecturer_key VARCHAR(50) UNIQUE NOT NULL, -- e.g., 'stephen', 'rajshekar', 'sampath'
    lecturer_name VARCHAR(100) NOT NULL -- e.g., 'Prof Stephen Suresh Babu'
);

-- Standalone Subjects Table
CREATE TABLE subjects (
    subject_id SERIAL PRIMARY KEY,
    subject_key VARCHAR(50) UNIQUE NOT NULL, -- e.g., 'synoptic', 'law', 'loc'
    subject_label VARCHAR(150) NOT NULL -- e.g., 'Synoptic Gospels'
);

-- Junction Table: Professors to Subjects (Cascades if professor or subject is deleted)
CREATE TABLE professor_subjects (
    id SERIAL PRIMARY KEY,
    professor_id INT REFERENCES professors (professor_id) ON DELETE CASCADE,
    subject_id INT REFERENCES subjects (subject_id) ON DELETE CASCADE,
    CONSTRAINT unique_prof_subject UNIQUE (professor_id, subject_id)
);

-- Student Academic Evaluations Table (Cascades if student, professor, or subject is deleted)
CREATE TABLE student_evaluations (
    id SERIAL PRIMARY KEY,
    student_id INT REFERENCES students (id) ON DELETE CASCADE,
    professor_id INT REFERENCES professors (professor_id) ON DELETE CASCADE,
    subject_id INT REFERENCES subjects (subject_id) ON DELETE CASCADE,
    exam BOOLEAN DEFAULT FALSE,
    notes BOOLEAN DEFAULT FALSE,
    classes BOOLEAN DEFAULT FALSE,
    permissions TEXT DEFAULT '0',
    video_file_name VARCHAR(255),
    CONSTRAINT unique_student_subject UNIQUE (student_id, subject_id)
);

-- store the new Practical (Student Academic Evaluations)- Morning Devotion data (preaching, hosting, singing, and attendance_score).
CREATE TABLE IF NOT EXISTS student_devotions (
    id SERIAL PRIMARY KEY,
    student_id INTEGER UNIQUE REFERENCES students (id) ON DELETE CASCADE,
    preaching BOOLEAN DEFAULT FALSE,
    hosting BOOLEAN DEFAULT FALSE,
    singing BOOLEAN DEFAULT FALSE,
    attendance_score INTEGER DEFAULT 0,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Student Stays & Accommodation Table (Cascades if student is deleted)
CREATE TABLE student_stays (
    id SERIAL PRIMARY KEY,
    student_id INT UNIQUE NOT NULL REFERENCES students (id) ON DELETE CASCADE,
    --  accommodation VARCHAR(255),
    --  post_grad_stay VARCHAR(255),
    stay_start_date_time TIMESTAMP,
    stay_end_date_time TIMESTAMP,
    family_parents VARCHAR(100),
    children_count INT DEFAULT 0,
    brothers_count INT DEFAULT 0,
    sisters_count INT DEFAULT 0,
    stay_notes TEXT
);

-- Old Testament Canon Tables
CREATE TABLE ot_divisions (
    division_id SERIAL PRIMARY KEY,
    testament VARCHAR(50) NOT NULL,
    division_name VARCHAR(100) NOT NULL,
    division_code VARCHAR(50),
    sort_order INT NOT NULL
);

CREATE TABLE ot_books (
    book_id SERIAL PRIMARY KEY,
    division_id INT REFERENCES ot_divisions (division_id) ON DELETE CASCADE,
    book_name VARCHAR(100) NOT NULL,
    chapter_count INT,
    traditional_order INT NOT NULL
);

-- New Testament Canon Tables
CREATE TABLE nt_divisions (
    division_id SERIAL PRIMARY KEY,
    testament VARCHAR(50) NOT NULL,
    division_name VARCHAR(100) NOT NULL,
    division_code VARCHAR(50) NOT NULL,
    sort_order INT NOT NULL
);

CREATE TABLE nt_books (
    book_id SERIAL PRIMARY KEY,
    division_id INT REFERENCES nt_divisions (division_id) ON DELETE CASCADE,
    book_name VARCHAR(100) NOT NULL,
    chapter_count INT,
    traditional_order INT NOT NULL
);

-- Topical / Thematic Divisions (Life of Christ & Evangelism)
CREATE TABLE topical_divisions (
    division_id SERIAL PRIMARY KEY,
    subject_name VARCHAR(100) NOT NULL,
    division_code VARCHAR(50) NOT NULL UNIQUE,
    sort_order INT NOT NULL
);

CREATE TABLE topical_division_items (
    item_id SERIAL PRIMARY KEY,
    division_id INT REFERENCES topical_divisions (division_id) ON DELETE CASCADE,
    title VARCHAR(150) NOT NULL,
    reference_details VARCHAR(100),
    display_order INT NOT NULL
);

-- -------------------------------------------------------------------------
-- 3. SEED INITIAL DATA
-- -------------------------------------------------------------------------

-- Seed Professors
INSERT INTO
    professors (lecturer_key, lecturer_name)
VALUES (
        'stephen',
        'Prof Stephen Suresh Babu'
    ),
    (
        'rajshekar',
        'Prof Rajshekar Sir'
    ),
    (
        'sampath',
        'Prof Sampath Kumar'
    ) ON CONFLICT (lecturer_key) DO NOTHING;

-- Seed Global Subjects
INSERT INTO
    subjects (subject_key, subject_label)
VALUES (
        'synoptic',
        'Synoptic Gospels'
    ),
    (
        'actsEpistles',
        'Acts & Epistles'
    ),
    ('homiletics', 'Homiletics'),
    ('law', 'Law'),
    ('history', 'History'),
    ('poetic', 'Poetic & Wisdom'),
    ('prophetic', 'Prophetic'),
    ('loc', 'Life of Christ'),
    (
        'locChronological',
        'Life of Christ - Chronological Study'
    ),
    (
        'evangelism',
        'Evangelism & Missions'
    ) ON CONFLICT (subject_key) DO NOTHING;

-- Map Professors to Subjects
INSERT INTO
    professor_subjects (professor_id, subject_id)
VALUES (
        (
            SELECT professor_id
            FROM professors
            WHERE
                lecturer_key = 'stephen'
        ),
        (
            SELECT subject_id
            FROM subjects
            WHERE
                subject_key = 'synoptic'
        )
    ),
    (
        (
            SELECT professor_id
            FROM professors
            WHERE
                lecturer_key = 'stephen'
        ),
        (
            SELECT subject_id
            FROM subjects
            WHERE
                subject_key = 'actsEpistles'
        )
    ),
    (
        (
            SELECT professor_id
            FROM professors
            WHERE
                lecturer_key = 'stephen'
        ),
        (
            SELECT subject_id
            FROM subjects
            WHERE
                subject_key = 'homiletics'
        )
    ),
    (
        (
            SELECT professor_id
            FROM professors
            WHERE
                lecturer_key = 'rajshekar'
        ),
        (
            SELECT subject_id
            FROM subjects
            WHERE
                subject_key = 'law'
        )
    ),
    (
        (
            SELECT professor_id
            FROM professors
            WHERE
                lecturer_key = 'rajshekar'
        ),
        (
            SELECT subject_id
            FROM subjects
            WHERE
                subject_key = 'history'
        )
    ),
    (
        (
            SELECT professor_id
            FROM professors
            WHERE
                lecturer_key = 'rajshekar'
        ),
        (
            SELECT subject_id
            FROM subjects
            WHERE
                subject_key = 'poetic'
        )
    ),
    (
        (
            SELECT professor_id
            FROM professors
            WHERE
                lecturer_key = 'rajshekar'
        ),
        (
            SELECT subject_id
            FROM subjects
            WHERE
                subject_key = 'prophetic'
        )
    ),
    (
        (
            SELECT professor_id
            FROM professors
            WHERE
                lecturer_key = 'sampath'
        ),
        (
            SELECT subject_id
            FROM subjects
            WHERE
                subject_key = 'loc'
        )
    ),
    (
        (
            SELECT professor_id
            FROM professors
            WHERE
                lecturer_key = 'sampath'
        ),
        (
            SELECT subject_id
            FROM subjects
            WHERE
                subject_key = 'locChronological'
        )
    ),
    (
        (
            SELECT professor_id
            FROM professors
            WHERE
                lecturer_key = 'sampath'
        ),
        (
            SELECT subject_id
            FROM subjects
            WHERE
                subject_key = 'evangelism'
        )
    ) ON CONFLICT DO NOTHING;

-- Seed Old Testament Divisions
INSERT INTO
    ot_divisions (
        division_id,
        testament,
        division_name,
        division_code,
        sort_order
    )
VALUES (
        1,
        'Old Testament',
        'The Pentateuch (The Law)',
        'pentateuch',
        1
    ),
    (
        2,
        'Old Testament',
        'Historical Books',
        'history',
        2
    ),
    (
        3,
        'Old Testament',
        'Poetry and Wisdom Literature',
        'wisdom',
        3
    ),
    (
        4,
        'Old Testament',
        'Major Prophets',
        'major_prophets',
        4
    ),
    (
        5,
        'Old Testament',
        'Minor Prophets',
        'minor_prophets',
        5
    ) ON CONFLICT DO NOTHING;

-- Seed Old Testament Books
INSERT INTO
    ot_books (
        division_id,
        book_name,
        chapter_count,
        traditional_order
    )
VALUES (1, 'Genesis', 50, 1),
    (1, 'Exodus', 40, 2),
    (1, 'Leviticus', 27, 3),
    (1, 'Numbers', 36, 4),
    (1, 'Deuteronomy', 34, 5),
    (2, 'Joshua', 24, 6),
    (2, 'Judges', 21, 7),
    (2, 'Ruth', 4, 8),
    (2, '1 Samuel', 31, 9),
    (2, '2 Samuel', 24, 10),
    (2, '1 Kings', 22, 11),
    (2, '2 Kings', 25, 12),
    (2, '1 Chronicles', 29, 13),
    (2, '2 Chronicles', 36, 14),
    (2, 'Ezra', 10, 15),
    (2, 'Nehemiah', 13, 16),
    (2, 'Esther', 10, 17),
    (3, 'Job', 42, 18),
    (3, 'Psalms', 150, 19),
    (3, 'Proverbs', 31, 20),
    (3, 'Ecclesiastes', 12, 21),
    (3, 'Song of Solomon', 8, 22),
    (4, 'Isaiah', 66, 23),
    (4, 'Jeremiah', 52, 24),
    (4, 'Lamentations', 5, 25),
    (4, 'Ezekiel', 48, 26),
    (4, 'Daniel', 12, 27),
    (5, 'Hosea', 14, 28),
    (5, 'Joel', 3, 29),
    (5, 'Amos', 9, 30),
    (5, 'Obadiah', 1, 31),
    (5, 'Jonah', 4, 32),
    (5, 'Micah', 7, 33),
    (5, 'Nahum', 3, 34),
    (5, 'Habakkuk', 3, 35),
    (5, 'Zephaniah', 3, 36),
    (5, 'Haggai', 2, 37),
    (5, 'Zechariah', 14, 38),
    (5, 'Malachi', 4, 39) ON CONFLICT DO NOTHING;

-- Seed New Testament Divisions
INSERT INTO
    nt_divisions (
        division_id,
        testament,
        division_name,
        division_code,
        sort_order
    )
VALUES (
        1,
        'New Testament',
        'Gospels',
        'gospels',
        1
    ),
    (
        2,
        'New Testament',
        'Church History',
        'acts',
        2
    ),
    (
        3,
        'New Testament',
        'Pauline Epistles',
        'pauline',
        3
    ),
    (
        4,
        'New Testament',
        'General Epistles',
        'general',
        4
    ),
    (
        5,
        'New Testament',
        'Prophetic',
        'prophetic',
        5
    ) ON CONFLICT DO NOTHING;

-- Seed New Testament Books
INSERT INTO
    nt_books (
        division_id,
        book_name,
        chapter_count,
        traditional_order
    )
VALUES (1, 'Matthew', 28, 1),
    (1, 'Mark', 16, 2),
    (1, 'Luke', 24, 3),
    (1, 'John', 21, 4),
    (2, 'Acts', 28, 5),
    (3, 'Romans', 16, 6),
    (3, '1 Corinthians', 16, 7),
    (3, '2 Corinthians', 13, 8),
    (3, 'Galatians', 6, 9),
    (3, 'Ephesians', 6, 10),
    (3, 'Philippians', 4, 11),
    (3, 'Colossians', 4, 12),
    (3, '1 Thessalonians', 5, 13),
    (3, '2 Thessalonians', 3, 14),
    (3, '1 Timothy', 6, 15),
    (3, '2 Timothy', 4, 16),
    (3, 'Titus', 3, 17),
    (3, 'Philemon', 1, 18),
    (4, 'Hebrews', 13, 19),
    (4, 'James', 5, 20),
    (4, '1 Peter', 5, 21),
    (4, '2 Peter', 3, 22),
    (4, '1 John', 5, 23),
    (4, '2 John', 1, 24),
    (4, '3 John', 1, 25),
    (4, 'Jude', 1, 26),
    (5, 'Revelation', 22, 27) ON CONFLICT DO NOTHING;

-- Seed Topical Divisions
INSERT INTO
    topical_divisions (
        division_id,
        subject_name,
        division_code,
        sort_order
    )
VALUES (1, 'Life of Christ', 'loc', 1),
    (
        2,
        'Life of Christ - Chronological',
        'locChronological',
        2
    ),
    (
        3,
        'Evangelism & Missions',
        'evangelism',
        3
    ) ON CONFLICT (division_code) DO NOTHING;

-- Seed Topical Division Items
INSERT INTO
    topical_division_items (
        division_id,
        title,
        reference_details,
        display_order
    )
VALUES (
        1,
        'The Eternal Word & Incarnation',
        'John 1; Matthew 1; Luke 1',
        1
    ),
    (
        1,
        'Ministry in Galilee',
        'Matthew 4-18; Mark 1-9',
        2
    ),
    (
        1,
        'Passion Week, Crucifixion & Resurrection',
        'Matthew 21-28; John 12-21',
        3
    ),
    (
        2,
        'Phase 1: Pre-existence, Birth & Childhood',
        'Luke 1-2; Matthew 1-2',
        1
    ),
    (
        2,
        'Phase 2: Baptism, Temptation & Early Judean Ministry',
        'John 1-4; Matthew 3-4',
        2
    ),
    (
        2,
        'Phase 3: The Great Galilean Ministry',
        'Matthew 5-13; Mark 2-6',
        3
    ),
    (
        2,
        'Phase 4: Later Judean & Perean Ministry',
        'Luke 10-19; John 7-11',
        4
    ),
    (
        2,
        'Phase 5: Passion Week, Resurrection & Ascension',
        'Matthew 21-28; Acts 1',
        5
    ),
    (
        3,
        'The Great Commission Mandate',
        'Matthew 28:18-20; Acts 1:8',
        1
    ),
    (
        3,
        'Early Jerusalem Church & Witness',
        'Acts 1-7',
        2
    ),
    (
        3,
        'Pauline Missionary Journeys',
        'Acts 13-28',
        3
    ),
    (
        3,
        'Theological Foundations for Witness',
        'Romans 10; 2 Corinthians 5',
        4
    ) ON CONFLICT DO NOTHING;

CREATE TABLE exam_scores (
    id SERIAL PRIMARY KEY,
    student_id INT REFERENCES students (id) ON DELETE CASCADE,
    professor_name VARCHAR(100) NOT NULL,
    subject_name VARCHAR(100) NOT NULL,
    exam_completed BOOLEAN DEFAULT FALSE,
    notes_submitted BOOLEAN DEFAULT FALSE,
    classes_perm INT CHECK (classes_perm BETWEEN 0 AND 20) DEFAULT 0,
    video_filename VARCHAR(255),
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Index for fast exam-wise filtering
CREATE INDEX idx_subject_exam ON exam_scores (subject_name);

CREATE TABLE Students_ExamScore (
    id SERIAL PRIMARY KEY,
    student_id INT NOT NULL,
    student_name VARCHAR(100) NOT NULL,
    subject VARCHAR(100) NOT NULL,
    exam_status VARCHAR(50) DEFAULT 'Pending',
    notes_status VARCHAR(255) DEFAULT '',
    classes_perm INT DEFAULT 0 CHECK (classes_perm BETWEEN 0 AND 20),
    video_submission BOOLEAN DEFAULT FALSE,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

-- Ensures a student only has one score record per subject
CONSTRAINT unique_student_subjects UNIQUE (student_id, subject) );

ALTER TABLE Students_ExamScore
DROP CONSTRAINT IF EXISTS unique_student_subjects;

CREATE TABLE IF NOT EXISTS student_exam_submissions (
    id SERIAL PRIMARY KEY,
    student_id INT,
    subject_id VARCHAR(100),
    score_or_status VARCHAR(50),
    submission_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 1. Add the new columns
ALTER TABLE student_stays
ADD COLUMN sons_count INTEGER DEFAULT 0,
ADD COLUMN daughters_count INTEGER DEFAULT 0;

-- 2. Migrate existing children_count data into sons_count (or handle as needed)
UPDATE student_stays SET sons_count = COALESCE(children_count, 0);

-- 3. Drop the old children_count column
ALTER TABLE student_stays DROP COLUMN children_count;

-----------------------------

-- Table to store student examination scores per subject
CREATE TABLE student_exam_scores (
    id SERIAL PRIMARY KEY,
    student_id VARCHAR(50) NOT NULL, -- Matches your student records ID
    subject_id INT NOT NULL REFERENCES public.subjects (subject_id) ON DELETE CASCADE,
    score NUMERIC(5, 2) NOT NULL DEFAULT 0.00,
    updated_at TIMESTAMP
    WITH
        TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT unique_student_subject_score UNIQUE (student_id, subject_id)
);

------------------------------------------

-- Ensure the table structure supports student_id and subject (as integer subject_id)
CREATE TABLE IF NOT EXISTS examscores (
    id SERIAL PRIMARY KEY,
    student_id INT NOT NULL REFERENCES students (id) ON DELETE CASCADE,
    subject INT NOT NULL REFERENCES subjects (subject_id) ON DELETE CASCADE,
    exam_status VARCHAR(100) DEFAULT 'Pending',
    notes_status VARCHAR(100),
    classes_perm INT DEFAULT 0,
    video_submission BOOLEAN DEFAULT false,
    updated_at TIMESTAMP
    WITH
        TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT unique_student_subjectscore UNIQUE (student_id, subject)
);

-- 1. Create Roles table
CREATE TABLE IF NOT EXISTS roles (
    id SERIAL PRIMARY KEY,
    name VARCHAR(50) UNIQUE NOT NULL -- e.g., 'admin', 'faculty', 'student'
);

-- Insert default roles
INSERT INTO
    roles (name)
VALUES ('admin'),
    ('faculty'),
    ('student') ON CONFLICT (name) DO NOTHING;

-- 2. Add role_id to users or link students/professors to login credentials
CREATE TABLE IF NOT EXISTS app_users (
    id SERIAL PRIMARY KEY,
    email VARCHAR(255) UNIQUE NOT NULL,
    role_id INTEGER REFERENCES roles (id) DEFAULT 3,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 3. Create OTP table for code validation
CREATE TABLE IF NOT EXISTS auth_otps (
    id SERIAL PRIMARY KEY,
    email VARCHAR(255) NOT NULL,
    otp_code VARCHAR(6) NOT NULL,
    expires_at TIMESTAMP NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

ALTER TABLE students ADD COLUMN IF NOT EXISTS interest VARCHAR(100);

ALTER TABLE app_users ADD COLUMN IF NOT EXISTS phone VARCHAR(30);

ALTER TABLE app_users ALTER COLUMN email DROP NOT NULL;

ALTER TABLE app_users ADD COLUMN IF NOT EXISTS name VARCHAR(150);

-- Add an authorized student/faculty phone number
INSERT INTO
    app_users (name, phone, role_id)
VALUES (
        'Pramila Devacharana',
        '+919676657444',
        3
    );
-- (role_id 3 = student, 2 = faculty, 1 = admin)

-- Ensure the email column exists
ALTER TABLE app_users ADD COLUMN IF NOT EXISTS email VARCHAR(150);

-- Example: Add or update a whitelisted user with their email address
INSERT INTO
    app_users (
        name,
        email,
        phone,
        role_id,
        is_active
    )
VALUES (
        'John Doe',
        'user@example.com',
        '+919676657444',
        3,
        TRUE
    ) ON CONFLICT (phone) DO
UPDATE
SET
    email = 'user@example.com',
    is_active = TRUE;

ALTER TABLE students ADD COLUMN title_prefix VARCHAR(50);

UPDATE students
SET
    title_prefix = 'Sis.'
WHERE
    title_prefix IS NULL
    OR title_prefix = '';

-- Drop existing tables if you want a completely fresh start (optional)
DROP TABLE IF EXISTS exam_submissions;

DROP TABLE IF EXISTS exam_questions;

-- 1. Questions Table (supports 2, 3, or 4 options)
CREATE TABLE exam_questions (
    id SERIAL PRIMARY KEY,
    subject VARCHAR(100) NOT NULL,
    question_text TEXT NOT NULL,
    option_a TEXT NOT NULL,
    option_b TEXT NOT NULL,
    option_c TEXT NULL,
    option_d TEXT NULL,
    correct_option CHAR(1) NOT NULL CHECK (
        correct_option IN ('A', 'B', 'C', 'D')
    ),
    marks INT NOT NULL DEFAULT 1,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Index for fast subject filtering
CREATE INDEX idx_exam_questions_subject ON exam_questions (subject);

-- 2. Student Exam Submissions & Scores Table
CREATE TABLE exam_submissions (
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

-- Indexes for searching by student ID, subject, or date
CREATE INDEX idx_exam_submissions_student_id ON exam_submissions (student_id);

CREATE INDEX idx_exam_submissions_subject ON exam_submissions (subject);

-- 3. Seed Data: Exact 8 Questions from your Quiz Form
INSERT INTO
    exam_questions (
        subject,
        question_text,
        option_a,
        option_b,
        option_c,
        option_d,
        correct_option,
        marks
    )
VALUES (
        'SCIENCE QUIZ',
        'Rabbits are born blind.',
        'True',
        'False',
        NULL,
        NULL,
        'A',
        1
    ),
    (
        'SCIENCE QUIZ',
        'What makes up nearly all (99%) of a Giant Panda''s Diet?',
        'Bamboo',
        'Strawberries',
        'Bananas',
        NULL,
        'A',
        1
    ),
    (
        'SCIENCE QUIZ',
        'Mice live up to 10 years',
        'True',
        'False',
        NULL,
        NULL,
        'B',
        1
    ),
    (
        'SCIENCE QUIZ',
        'What is the name of the phobia that involves an abnormal fear of spiders?',
        'Agoraphobia',
        'Arachnophobia',
        NULL,
        NULL,
        'B',
        1
    ),
    (
        'SCIENCE QUIZ',
        'What is the largest type of ''big cat'' in the world?',
        'Tiger',
        'Puma',
        NULL,
        NULL,
        'A',
        1
    ),
    (
        'SCIENCE QUIZ',
        'Crocodiles have no sweat glands so they use their mouths to release heat.',
        'True',
        'False',
        NULL,
        NULL,
        'A',
        1
    ),
    (
        'SCIENCE QUIZ',
        'Are butterflies insects?',
        'Yes',
        'No',
        NULL,
        NULL,
        'A',
        1
    ),
    (
        'SCIENCE QUIZ',
        'What are female elephants called?',
        'Nelly',
        'Cows',
        'Horses',
        NULL,
        'B',
        1
    );

CREATE TABLE IF NOT EXISTS exam_schedules (
    id SERIAL PRIMARY KEY,
    batch VARCHAR(100) NOT NULL DEFAULT 'ALL',
    subject VARCHAR(100) NOT NULL,
    exam_date DATE NOT NULL,
    is_enabled BOOLEAN NOT NULL DEFAULT TRUE,
    enabled_by VARCHAR(150),
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- If upgrading an existing exam_schedules table without batch:
ALTER TABLE exam_schedules
ADD COLUMN IF NOT EXISTS batch VARCHAR(100) NOT NULL DEFAULT 'ALL';

DROP INDEX IF EXISTS uq_exam_schedule_subject_date;

CREATE UNIQUE INDEX IF NOT EXISTS uq_exam_schedule_batch_subject_date ON exam_schedules (
    LOWER(TRIM(batch)),
    LOWER(TRIM(subject)),
    exam_date
);

ALTER TABLE students
ADD COLUMN IF NOT EXISTS aadhar_card_url TEXT,
ADD COLUMN IF NOT EXISTS education_doc_url TEXT;

-- 1. Roles table & default roles
CREATE TABLE IF NOT EXISTS roles (
    id SERIAL PRIMARY KEY,
    name VARCHAR(50) UNIQUE NOT NULL
);

INSERT INTO roles (name)
VALUES ('admin'), ('faculty'), ('student'), ('anonymous')
ON CONFLICT (name) DO NOTHING;

-- 2. Update app_users for registered & anonymous users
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

ALTER TABLE app_users ALTER COLUMN email DROP NOT NULL;
ALTER TABLE app_users ADD COLUMN IF NOT EXISTS password_hash VARCHAR(255);
ALTER TABLE app_users ADD COLUMN IF NOT EXISTS full_name VARCHAR(150);
ALTER TABLE app_users ADD COLUMN IF NOT EXISTS is_anonymous BOOLEAN DEFAULT FALSE;
ALTER TABLE app_users ADD COLUMN IF NOT EXISTS anonymous_id VARCHAR(100) UNIQUE;
ALTER TABLE app_users ADD COLUMN IF NOT EXISTS is_active BOOLEAN DEFAULT TRUE;

-- 3. User profiles table
CREATE TABLE IF NOT EXISTS user_profiles (
    user_id INTEGER PRIMARY KEY REFERENCES app_users(id) ON DELETE CASCADE,
    avatar_url TEXT,
    bio TEXT,
    phone VARCHAR(30),
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 4. Ensure students table has document & interest columns
ALTER TABLE students ADD COLUMN IF NOT EXISTS title_prefix VARCHAR(50);
ALTER TABLE students ADD COLUMN IF NOT EXISTS interest JSONB DEFAULT '[]'::jsonb;
ALTER TABLE students ADD COLUMN IF NOT EXISTS aadhar_card_url TEXT;
ALTER TABLE students ADD COLUMN IF NOT EXISTS education_doc_url TEXT;

-- 5. Ensure exam_schedules supports batch-level scheduling
ALTER TABLE exam_schedules ADD COLUMN IF NOT EXISTS batch VARCHAR(100) NOT NULL DEFAULT 'ALL';
DROP INDEX IF EXISTS uq_exam_schedule_subject_date;
CREATE UNIQUE INDEX IF NOT EXISTS uq_exam_schedule_batch_subject_date
    ON exam_schedules (LOWER(TRIM(batch)), LOWER(TRIM(subject)), exam_date);

-- 6. (Optional) Promote an existing user to admin
-- UPDATE app_users
-- SET role_id = (SELECT id FROM roles WHERE name = 'admin')
-- WHERE LOWER(TRIM(email)) = 'your-admin-email@example.com';

ALTER TABLE students ADD COLUMN IF NOT EXISTS is_batch_admitted BOOLEAN DEFAULT FALSE;
ALTER TABLE students ADD COLUMN IF NOT EXISTS admitted_at TIMESTAMP;

--==================================================================
-- See which students are currently pending admission
SELECT id, first_name, last_name, email, course, batch, is_batch_admitted, admitted_at
FROM students
WHERE COALESCE(is_batch_admitted, FALSE) = FALSE
ORDER BY id ASC;

-- Update ALL pending students to Admitted (assigning 'Batch 1' if batch is null/empty/'ALL')
UPDATE students
SET
  batch = CASE
    WHEN batch IS NULL OR TRIM(batch) = '' OR UPPER(TRIM(batch)) = 'ALL'
      THEN 'Batch 1'
    ELSE TRIM(batch)
  END,
  course = CASE
    WHEN course IS NULL OR TRIM(course) = '' OR course = 'Not Assigned'
      THEN 'B.Th'
    ELSE TRIM(course)
  END,
  is_batch_admitted = TRUE,
  admitted_at = COALESCE(admitted_at, CURRENT_TIMESTAMP)
WHERE COALESCE(is_batch_admitted, FALSE) = FALSE
RETURNING id, first_name, last_name, email, course, batch, is_batch_admitted, admitted_at;

-----==========================================================

INSERT INTO public.professor_subjects (professor_id, subject_id)
VALUES
  (1, 16), (1, 17), (1, 18), (1, 19),
  (2, 20), (2, 21), (2, 22),
  (3, 23), (3, 24), (3, 25)
ON CONFLICT DO NOTHING;


------------=====================

ALTER TABLE students
  ADD COLUMN IF NOT EXISTS qualifications JSONB DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS how_did_you_know_cbc TEXT;

  UPDATE public.students
SET course = 'BTC' -- or the appropriate updated course
WHERE course = 'C.Th';




---=============================================

INSERT INTO public.subjects (subject_key, subject_label)
VALUES
  -- D.Th & B.Th Subjects (20)
  ('dth_ot_survey', 'O.T Survey (3 CH)'),
  ('dth_basic_spirituality', 'Basic Spirituality (2 CH)'),
  ('dth_church_history_1', 'Church History - I (3 CH)'),
  ('dth_systematic_theology_1', 'Systematic Theology - I (3 CH)'),
  ('dth_outreach_program', 'Outreach Program (2 CH)'),
  ('dth_nt_survey', 'N.T Survey (3 CH)'),
  ('dth_major_religions_india', 'Major Religions in India (3 CH)'),
  ('dth_church_history_2', 'Church History - II (Indian) (3 CH)'),
  ('dth_systematic_theology_2', 'Systematic Theology - II (3 CH)'),
  ('dth_intro_to_mission', 'Introduction to Mission (2 CH)'),
  ('dth_life_of_christ', 'Life of Christ (2 CH)'),
  ('dth_pastoral_care', 'Pastoral Care & Counseling (3 CH)'),
  ('dth_research_methodology', 'Research Methodology (3 CH)'),
  ('dth_christian_ethics', 'Christian Ethics (3 CH)'),
  ('dth_personal_evangelism', 'Personal Evangelism (2 CH)'),
  ('dth_praise_worship', 'Praise & Worship (2 CH)'),
  ('dth_christian_education', 'Christian Education (3 CH)'),
  ('dth_hermeneutics_homiletics', 'Hermeneutics & Homiletics (3 CH)'),
  ('dth_church_admin', 'Church Administration & Leadership (3 CH)'),
  ('dth_apologetics', 'Apologetics (2 CH)'),

  -- M.Div / M.Min & M.Th Subjects (20)
  ('mdiv_adv_ot_survey', 'Advan. O.T Survey'),
  ('mdiv_christian_leadership', 'Christian Leadership'),
  ('mdiv_indian_christian_theology', 'Indian Christian Theology'),
  ('mdiv_personal_discipleship', 'Personal Discipleship'),
  ('mdiv_church_planting_missions', 'Church Planting & Missions'),
  ('mdiv_hermeneutics_homiletics', 'Hermeneutics & Homiletics'),
  ('mdiv_advanced_nt', 'Advanced N.T'),
  ('mdiv_history_israel_india', 'History of Israel & India'),
  ('mdiv_systematic_theology', 'Systematic Theology'),
  ('mdiv_pastoral_theology', 'Pastoral Theology'),
  ('mdiv_adv_christian_education', 'Adv. Christian Education'),
  ('mdiv_world_religions', 'World Religions'),
  ('mdiv_christian_apologetics', 'Christian Apologetics'),
  ('mdiv_research_methodology', 'Research Methodology'),
  ('mdiv_christian_counseling', 'Christian Counseling'),
  ('mdiv_modern_church_history', 'Modern Church History'),
  ('mdiv_children_youth_ministry', 'Children & Youth Ministry'),
  ('mdiv_biblical_theology', 'Biblical Theology'),
  ('mdiv_practical_preaching', 'Practical Preaching'),
  ('mdiv_thesis_writing', 'Thesis Writing')
ON CONFLICT (subject_key) DO NOTHING;


SELECT id, first_name, course, batch, roll_no
FROM public.students
WHERE roll_no = 'BTC_09_12';

-- 1. Add and commit the column + populated values first
ALTER TABLE public.students
ADD COLUMN IF NOT EXISTS roll_no VARCHAR(50);

WITH base_students AS (
  SELECT
    ctid AS row_ctid,
    id,
    CASE
      WHEN UPPER(TRIM(COALESCE(course, ''))) = 'BTC' THEN
        'BTC_' || LPAD(COALESCE(NULLIF(SUBSTRING(COALESCE(batch, '') FROM '(\d+)'), ''), '0'), 2, '0')
      WHEN UPPER(TRIM(COALESCE(course, ''))) LIKE '%M.DIV%'
        OR UPPER(TRIM(COALESCE(course, ''))) LIKE '%MDIV%' THEN
        'CBC_MDIV_' || EXTRACT(YEAR FROM COALESCE(admitted_at, created_at, CURRENT_TIMESTAMP))::INT
      ELSE
        'CBC_' || UPPER(COALESCE(NULLIF(REGEXP_REPLACE(COALESCE(course, ''), '[^A-Za-z0-9]', '', 'g'), ''), 'STU'))
        || '_' || EXTRACT(YEAR FROM COALESCE(admitted_at, created_at, CURRENT_TIMESTAMP))::INT
    END AS prefix
  FROM public.students
),
numbered_students AS (
  SELECT
    row_ctid,
    prefix || '_' || LPAD(
      ROW_NUMBER() OVER (PARTITION BY prefix ORDER BY id ASC NULLS LAST, row_ctid ASC)::TEXT,
      2,
      '0'
    ) AS generated_roll_no
  FROM base_students
)
UPDATE public.students s
SET roll_no = n.generated_roll_no
FROM numbered_students n
WHERE s.ctid = n.row_ctid;

---------------=================================================================================================
------------------------Checks Messages in pgAdmin for RAISE NOTICE lines showing every student id 
------------------------that was reassigned and its new roll_no.Guarantees zero collisions in BATCH 8, BATCH 9, 
---------------or any other batch before creating idx_students_batch_roll_no_unique.   
------------------Remember to replace idx_students_roll_no_unique with idx_students_batch_roll_no_unique 
------------------------in backend/db.js so your Node server uses the same per-batch index on startup.   
------------------------
------------------------

DO $$
DECLARE
  rec RECORD;
  v_raw_course TEXT;
  v_course_code TEXT;
  v_batch_no TEXT;
  v_adm_year INT;
  v_seq INT;
  v_candidate TEXT;
BEGIN
  -- Loop over every duplicate row (keeping the oldest id per batch + roll_no)
  FOR rec IN
    SELECT id, course, batch, roll_no, admitted_at, created_at
    FROM (
      SELECT
        id,
        course,
        batch,
        roll_no,
        admitted_at,
        created_at,
        ROW_NUMBER() OVER (
          PARTITION BY UPPER(TRIM(batch)), UPPER(TRIM(roll_no))
          ORDER BY id ASC
        ) AS rn
      FROM public.students
      WHERE roll_no IS NOT NULL AND TRIM(roll_no) <> ''
        AND batch IS NOT NULL AND TRIM(batch) <> ''
    ) sub
    WHERE rn > 1
    ORDER BY id ASC
  LOOP
    v_raw_course := UPPER(TRIM(COALESCE(rec.course, '')));
    v_course_code := COALESCE(
      NULLIF(REGEXP_REPLACE(COALESCE(rec.course, ''), '[^A-Za-z0-9]', '', 'g'), ''),
      'STU'
    );
    v_batch_no := LPAD(
      COALESCE(NULLIF(SUBSTRING(COALESCE(rec.batch, '') FROM '(\d+)'), ''), '0'),
      2,
      '0'
    );
    v_adm_year := EXTRACT(YEAR FROM COALESCE(rec.admitted_at, rec.created_at, CURRENT_TIMESTAMP))::INT;

    -- Start from the current max trailing number in this batch + 1
    SELECT COALESCE(
      MAX(NULLIF(SUBSTRING(TRIM(roll_no) FROM '(\d+)$'), '')::INT),
      0
    ) + 1
    INTO v_seq
    FROM public.students
    WHERE UPPER(TRIM(COALESCE(batch, ''))) = UPPER(TRIM(rec.batch))
      AND roll_no IS NOT NULL
      AND TRIM(roll_no) <> '';

    -- Increment until a completely unused roll_no in this batch is found
    LOOP
      IF v_raw_course = 'BTC' THEN
        v_candidate := 'BTC_' || v_batch_no || '_' || LPAD(v_seq::TEXT, 2, '0');
      ELSIF v_raw_course LIKE '%M.DIV%' OR v_raw_course LIKE '%MDIV%' THEN
        v_candidate := 'CBC_MDIV_' || v_adm_year || '_' || LPAD(v_seq::TEXT, 2, '0');
      ELSE
        v_candidate := 'CBC_' || UPPER(v_course_code) || '_' || v_adm_year || '_' || LPAD(v_seq::TEXT, 2, '0');
      END IF;

      EXIT WHEN NOT EXISTS (
        SELECT 1
        FROM public.students
        WHERE UPPER(TRIM(COALESCE(batch, ''))) = UPPER(TRIM(rec.batch))
          AND UPPER(TRIM(roll_no)) = UPPER(TRIM(v_candidate))
      );

      v_seq := v_seq + 1;
    END LOOP;

    UPDATE public.students
    SET roll_no = v_candidate
    WHERE id = rec.id;

    RAISE NOTICE 'Reassigned student id=% (batch=%) from % -> %', rec.id, rec.batch, rec.roll_no, v_candidate;
  END LOOP;
END $$;

-- Now create the per-batch unique index
CREATE UNIQUE INDEX IF NOT EXISTS idx_students_batch_roll_no_unique
ON public.students (UPPER(TRIM(batch)), UPPER(TRIM(roll_no)))
WHERE roll_no IS NOT NULL AND TRIM(roll_no) <> ''
  AND batch IS NOT NULL AND TRIM(batch) <> '';

  --------------======================================

  ALTER TABLE public.students
  ALTER COLUMN batch DROP NOT NULL;

ALTER TABLE public.students
  ALTER COLUMN batch SET DEFAULT '';