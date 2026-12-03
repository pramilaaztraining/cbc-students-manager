BEGIN;

CREATE TABLE IF NOT EXISTS course_subjects (
  id SERIAL PRIMARY KEY,
  course_code VARCHAR(30) NOT NULL,          -- e.g., 'BTC', 'DTH_BTH', 'MDIV_MTH'
  subject_key VARCHAR(100) NOT NULL UNIQUE,  -- canonical uppercase key
  subject_name VARCHAR(150) NOT NULL,        -- display label
  aliases TEXT[] NOT NULL DEFAULT '{}',      -- alternate / legacy / typo labels
  semester VARCHAR(60) NOT NULL,             -- e.g., 'Semester 1', 'Semester 2'
  category_key VARCHAR(60),                  -- optional grouping key (e.g., 'OLD_TESTAMENT', 'NEW_TESTAMENT')
  display_order INT NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_course_subjects_course_code
  ON course_subjects (course_code);

CREATE INDEX IF NOT EXISTS idx_course_subjects_aliases_gin
  ON course_subjects USING GIN (aliases);

-- Reset BTC rows before seeding the 12 canonical BTC subjects
DELETE FROM course_subjects
WHERE UPPER(course_code) = 'BTC';

INSERT INTO course_subjects (
  course_code,
  subject_key,
  subject_name,
  aliases,
  semester,
  category_key,
  display_order
)
VALUES
  (
    'BTC',
    'SYNOPTIC GOSPEL',
    'SYNOPTIC GOSPEL',
    ARRAY['SYNOPTIC GOSPELS', 'SYNOPTIC'],
    'Semester 1',
    'NEW_TESTAMENT',
    1
  ),
  (
    'BTC',
    'LIFE OF CHRIST FROM HISTORY',
    'Life of Christ from History',
    ARRAY['LIFE OF CHRIST', 'LIFFE OF CHRIST', 'LOC'],
    'Semester 1',
    'LIFE_OF_CHRIST',
    2
  ),
  (
    'BTC',
    'ACTS & 13 LETTERS OF PAUL',
    'Acts & 13 letters of Paul',
    ARRAY['ACTS AND 13 LETTERS OF PAUL', 'ACTS & LETTERS', 'ACTS AND LETTERS', 'ACTS_LETTERS'],
    'Semester 1',
    'NEW_TESTAMENT',
    3
  ),
  (
    'BTC',
    '8 GENERAL LETTERS & REVELATION',
    '8 General Letters & Revelation',
    ARRAY[
      '8 GENERAL LETTERS AND REVELATION',
      'GENERAL EPISTLES & REVELATION',
      'GENERAL EPISTLES AND REVELATION',
      'GENERAL LETTERS & REVELATION',
      'GENERAL_EPISTLES'
    ],
    'Semester 2',
    'NEW_TESTAMENT',
    4
  ),
  (
    'BTC',
    'APOLOGETICS',
    'Apologetics',
    ARRAY['APOLOGETIC'],
    'Semester 1',
    'OLD_TESTAMENT',
    5
  ),
  (
    'BTC',
    'PENTATEUCH',
    'PENTATEUCH',
    ARRAY['PENTATECH'],
    'Semester 1',
    'OLD_TESTAMENT',
    6
  ),
  (
    'BTC',
    'HISTORICAL BOOKS',
    'HISTORICAL BOOKS',
    ARRAY['HISTORICAL_BOOKS'],
    'Semester 1',
    'OLD_TESTAMENT',
    7
  ),
  (
    'BTC',
    'POETIC BOOKS',
    'POETIC BOOKS',
    ARRAY['POETICAL BOOKS', 'POETIC'],
    'Semester 2',
    'OLD_TESTAMENT',
    8
  ),
  (
    'BTC',
    'MAJOR PROPHETS',
    'MAJOR PROPHETS',
    ARRAY['MAJOR_PROPHETS'],
    'Semester 2',
    'OLD_TESTAMENT',
    9
  ),
  (
    'BTC',
    'MINOR PROPHETS',
    'MINOR PROPHETS',
    ARRAY['MINOR_PROPHETS'],
    'Semester 2',
    'OLD_TESTAMENT',
    10
  ),
  (
    'BTC',
    'MISSIONS & DIGITAL EVANGELISM',
    'Missions & Digital Evangelism',
    ARRAY[
      'MISSIONS AND DIGITAL EVANGELISM',
      'EVANGELISM MINISTRY AND MISSION',
      'EVANGELISM MINISTRY AND MISSIOON',
      'EVANGELISM, MINISTRY AND MISSION',
      'EVANGELISM'
    ],
    'Semester 2',
    'LIFE_OF_CHRIST',
    11
  ),
  (
    'BTC',
    'HOMILETICS',
    'Homiletics',
    ARRAY['HOMELETICS'],
    'Semester 2',
    'NEW_TESTAMENT',
    12
  );

COMMIT;



---==================

DROP TABLE IF EXISTS public.course_subjects CASCADE;
DROP TABLE IF EXISTS public.course_sections CASCADE;
DROP TABLE IF EXISTS public.courses CASCADE;

SELECT id, track_key, section_key, subject_key, subject_name, semester, is_active
FROM public.course_subjects
WHERE track_key = 'btc'
ORDER BY id;

SELECT id, track_key, section_key, label, display_order
FROM public.course_sections
WHERE track_key = 'btc'
ORDER BY display_order;

-----================================================