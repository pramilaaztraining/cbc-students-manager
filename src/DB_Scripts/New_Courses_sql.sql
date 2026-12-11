-- ============================================================================
-- VERIFY & SEED BTC MASTER DATA (`courses`, `course_sections`, `course_subjects`)
-- ============================================================================

-- 1. Ensure 'btc' exists in public.courses
INSERT INTO public.courses (
  track_key,
  course_name,
  title,
  subtitle,
  course_aliases,
  display_order,
  is_active
)
SELECT
  'btc',
  'BTC',
  'BTC (Bible Training Course)',
  '12 Core Foundation Subjects (Old Testament, New Testament, Life of Christ)',
  ARRAY['btc', 'bible training course'],
  1,
  TRUE
WHERE NOT EXISTS (
  SELECT 1
  FROM public.courses
  WHERE LOWER(TRIM(track_key)) = 'btc'
     OR UPPER(TRIM(course_name)) = 'BTC'
);

-- 2. Ensure the 3 BTC category sections exist in public.course_sections
INSERT INTO public.course_sections (
  track_key,
  section_key,
  badge_code,
  label,
  telugu_label,
  display_order
)
SELECT *
FROM (
  VALUES
    ('btc', 'OLD_TESTAMENT',  'OT',  'Old Testament',  'పాత నిబంధన',          1),
    ('btc', 'NEW_TESTAMENT',  'NT',  'New Testament',  'కొత్త నిబంధన',        2),
    ('btc', 'LIFE_OF_CHRIST', 'LOC', 'Life of Christ', 'క్రీస్తు జీవిత చరిత్ర', 3)
) AS s(track_key, section_key, badge_code, label, telugu_label, display_order)
WHERE NOT EXISTS (
  SELECT 1
  FROM public.course_sections cs
  WHERE LOWER(TRIM(cs.track_key)) = 'btc'
    AND UPPER(TRIM(cs.section_key)) = s.section_key
);

-- 3. Insert all 12 BTC subjects (using 'Core' for NOT NULL semester column)
INSERT INTO public.course_subjects (
  track_key,
  section_key,
  subject_key,
  subject_name,
  semester,
  aliases,
  display_order,
  is_active
)
SELECT *
FROM (
  VALUES
    -- OLD_TESTAMENT (5 subjects)
    ('btc', 'OLD_TESTAMENT',  'PENTATEUCH',                     'Pentateuch',                     'Core', ARRAY['PENTATEUCH', 'PENTATECH'], 1, TRUE),
    ('btc', 'OLD_TESTAMENT',  'HISTORICAL BOOKS',               'Historical Books',               'Core', ARRAY['HISTORICAL BOOKS', 'HISTORICAL_BOOKS'], 2, TRUE),
    ('btc', 'OLD_TESTAMENT',  'MAJOR PROPHETS',                 'Major Prophets',                 'Core', ARRAY['MAJOR PROPHETS', 'MAJOR_PROPHETS'], 3, TRUE),
    ('btc', 'OLD_TESTAMENT',  'MINOR PROPHETS',                 'Minor Prophets',                 'Core', ARRAY['MINOR PROPHETS', 'MINOR_PROPHETS'], 4, TRUE),
    ('btc', 'OLD_TESTAMENT',  'POETIC BOOKS',                   'Poetic Books',                   'Core', ARRAY['POETIC BOOKS', 'POETICAL BOOKS', 'POETIC'], 5, TRUE),

    -- NEW_TESTAMENT (5 subjects, including HOMILETICS)
    ('btc', 'NEW_TESTAMENT',  'Synoptic Gospels & John',        'Synoptic Gospels & John',        'Core', ARRAY['Synoptic Gospels & John', 'SYNOPTIC'], 6, TRUE),
    ('btc', 'NEW_TESTAMENT',  'ACTS & 13 LETTERS OF PAUL',      'Acts & 13 Letters of Paul',      'Core', ARRAY['ACTS AND 13 LETTERS OF PAUL', 'ACTS & LETTERS', 'ACTS AND LETTERS', 'ACTS_LETTERS'], 7, TRUE),
    ('btc', 'NEW_TESTAMENT',  '8 GENERAL LETTERS & REVELATION', '8 General Letters & Revelation', 'Core', ARRAY['8 GENERAL LETTERS AND REVELATION', 'GENERAL EPISTLES & REVELATION', 'GENERAL LETTERS & REVELATION', 'GENERAL_EPISTLES'], 8, TRUE),
    ('btc', 'NEW_TESTAMENT',  'APOLOGETICS',                    'Apologetics',                    'Core', ARRAY['APOLOGETICS', 'APOLOGETIC'], 9, TRUE),
    ('btc', 'NEW_TESTAMENT',  'HOMILETICS',                     'Homiletics',                     'Core', ARRAY['HOMILETICS', 'HOMELETICS'], 10, TRUE),

    -- LIFE_OF_CHRIST (2 subjects)
    ('btc', 'LIFE_OF_CHRIST', 'LIFE OF CHRIST FROM HISTORY',    'Life of Christ from History',    'Core', ARRAY['LIFE OF CHRIST', 'LIFFE OF CHRIST', 'LOC'], 11, TRUE),
    ('btc', 'LIFE_OF_CHRIST', 'MISSIONS & DIGITAL EVANGELISM',  'Missions & Digital Evangelism',  'Core', ARRAY['MISSIONS AND DIGITAL EVANGELISM', 'EVANGELISM MINISTRY AND MISSION', 'EVANGELISM, MINISTRY AND MISSION', 'EVANGELISM'], 12, TRUE)
) AS v(track_key, section_key, subject_key, subject_name, semester, aliases, display_order, is_active)
WHERE NOT EXISTS (
  SELECT 1
  FROM public.course_subjects cs
  WHERE LOWER(TRIM(cs.track_key)) = 'btc'
    AND (
      LOWER(TRIM(cs.subject_key)) = LOWER(TRIM(v.subject_key))
      OR LOWER(TRIM(cs.subject_name)) = LOWER(TRIM(v.subject_name))
    )
);

-- 4. Verify the 12 BTC rows
SELECT id, track_key, section_key, subject_key, subject_name, semester, display_order, is_active
FROM public.course_subjects
WHERE LOWER(TRIM(track_key)) = 'btc'
ORDER BY display_order ASC;