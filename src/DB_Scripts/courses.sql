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

CREATE INDEX IF NOT EXISTS idx_course_subjects_course_code ON course_subjects (course_code);

CREATE INDEX IF NOT EXISTS idx_course_subjects_aliases_gin ON course_subjects USING GIN (aliases);

-- Reset BTC rows before seeding the 12 canonical BTC subjects
DELETE FROM course_subjects WHERE  track_key= 'btc';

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
    'PENTATEUCH',
    'PENTATEUCH',
    ARRAY['PENTATECH'],
    'Semester 1',
    'OLD_TESTAMENT',
    1
  ),
   (
    'BTC',
    'HISTORICAL BOOKS',
    'HISTORICAL BOOKS',
    ARRAY['HISTORICAL_BOOKS'],
    'Semester 1',
    'OLD_TESTAMENT',
    2
  ),
  (
    'BTC',
    'MAJOR PROPHETS',
    'MAJOR PROPHETS',
    ARRAY['MAJOR_PROPHETS'],
    'Semester 1',
    'OLD_TESTAMENT',
    3
  ),
  (
    'BTC',
    'MINOR PROPHETS',
    'MINOR PROPHETS',
    ARRAY['MINOR_PROPHETS'],
    'Semester 1',
    'OLD_TESTAMENT',
    4
      ),  
  (
    'BTC',
    'POETIC BOOKS',
    'POETIC BOOKS',
    ARRAY['POETICAL BOOKS', 'POETIC'],
    'Semester 1',
    'OLD_TESTAMENT',
    5
  ),
  (
    'BTC',
    'Synoptic Gospels & John',
    'Synoptic Gospels & John',
    ARRAY['Synoptic Gospels & John', 'SYNOPTIC'],
    'Semester 2',
    'NEW_TESTAMENT',
    6
  ),
  (
    'BTC',
    'ACTS & 13 LETTERS OF PAUL',
    'Acts & 13 letters of Paul',
    ARRAY['ACTS AND 13 LETTERS OF PAUL', 'ACTS & LETTERS', 'ACTS AND LETTERS', 'ACTS_LETTERS'],
    'Semester 2',
    'NEW_TESTAMENT',
    7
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
    8
  ),
  (
    'BTC',
    'APOLOGETICS',
    'Apologetics',
    ARRAY['APOLOGETIC'],
    'Semester 2',
    'OLD_TESTAMENT',
    9
      ),
  (
    'BTC',
    'HOMILETICS',
    'Homiletics',
    ARRAY['HOMELETICS'],
    'Semester 2',
    'NEW_TESTAMENT',
    10
  ),
 (
    'BTC',
    'LIFE OF CHRIST FROM HISTORY',
    'Life of Christ from History',
    ARRAY['LIFE OF CHRIST', 'LIFFE OF CHRIST', 'LOC'],
    'Semester 3',
    'LIFE_OF_CHRIST',
    11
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
    'Semester 3',
    'LIFE_OF_CHRIST',
    12
  )  ;

COMMIT;

---==================

DROP TABLE IF EXISTS public.course_subjects CASCADE;

DROP TABLE IF EXISTS public.course_sections CASCADE;

DROP TABLE IF EXISTS public.courses CASCADE;

SELECT
    id,
    track_key,
    section_key,
    subject_key,
    subject_name,
    semester,
    is_active
FROM public.course_subjects
WHERE
    track_key = 'btc'
ORDER BY id;

SELECT
    id,
    track_key,
    section_key,
    label,
    display_order
FROM public.course_sections
WHERE
    track_key = 'btc'
ORDER BY display_order;

-----================================================

BEGIN;

-- 1. Remove any courses other than D.Th & B.Th and M.DIV & M.Th (cascades old sections & subjects)
DELETE FROM public.courses
WHERE
    track_key NOT IN('dth_bth', 'mdiv_mth');

-- 2. Upsert the two exact courses
INSERT INTO public.courses (track_key, course_name, title, subtitle, course_aliases, display_order, is_active)
VALUES
  (
    'dth_bth',
    'D.Th & B.Th',
    'D.Th & B.Th Subjects',
    'First Year & Second Year (First & Second Semester) — 20 Subjects (53 Credits)',
    ARRAY['d.th', 'dth', 'b.th', 'bth', 'd.th & b.th', 'd.th / b.th'],
    1,
    TRUE
  ),
  (
    'mdiv_mth',
    'M.DIV & M.Th',
    'M.DIV & M.Th SUBJECTS',
    'First Year & Second Year (First & Second Semester) — 20 Subjects',
    ARRAY['m.div', 'mdiv', 'm.th', 'mth', 'm.min', 'm.min / m.div', 'm.div & m.th', 'm.div / m.th'],
    2,
    TRUE
  )
ON CONFLICT (track_key) DO UPDATE SET
  course_name = EXCLUDED.course_name,
  title = EXCLUDED.title,
  subtitle = EXCLUDED.subtitle,
  course_aliases = EXCLUDED.course_aliases,
  display_order = EXCLUDED.display_order,
  is_active = TRUE;

-- 3. Remove any sections not matching the 4 Year/Semester categories
DELETE FROM public.course_sections
WHERE
    section_key NOT IN(
        'y1_s1',
        'y1_s2',
        'y2_s1',
        'y2_s2'
    );

-- 4. Upsert the 4 exact Year & Semester categories for both courses
INSERT INTO
    public.course_sections (
        track_key,
        section_key,
        badge_code,
        label,
        telugu_label,
        display_order
    )
VALUES (
        'dth_bth',
        'y1_s1',
        'Y1-S1',
        'First Year — First Semester',
        'మొదటి సంవత్సరం • మొదటి సెమిస్టర్',
        1
    ),
    (
        'dth_bth',
        'y1_s2',
        'Y1-S2',
        'First Year — Second Semester',
        'మొదటి సంవత్సరం • రెండవ సెమిస్టర్',
        2
    ),
    (
        'dth_bth',
        'y2_s1',
        'Y2-S1',
        'Second Year — First Semester',
        'రెండవ సంవత్సరం • మొదటి సెమిస్టర్',
        3
    ),
    (
        'dth_bth',
        'y2_s2',
        'Y2-S2',
        'Second Year — Second Semester',
        'రెండవ సంవత్సరం • రెండవ సెమిస్టర్',
        4
    ),
    (
        'mdiv_mth',
        'y1_s1',
        'Y1-S1',
        'First Year — First Semester',
        'మొదటి సంవత్సరం • మొదటి సెమిస్టర్',
        1
    ),
    (
        'mdiv_mth',
        'y1_s2',
        'Y1-S2',
        'First Year — Second Semester',
        'మొదటి సంవత్సరం • రెండవ సెమిస్టర్',
        2
    ),
    (
        'mdiv_mth',
        'y2_s1',
        'Y2-S1',
        'Second Year — First Semester',
        'రెండవ సంవత్సరం • మొదటి సెమిస్టర్',
        3
    ),
    (
        'mdiv_mth',
        'y2_s2',
        'Y2-S2',
        'Second Year — Second Semester',
        'రెండవ సంవత్సరం • రెండవ సెమిస్టర్',
        4
    ) ON CONFLICT (track_key, section_key) DO
UPDATE
SET
    badge_code = EXCLUDED.badge_code,
    label = EXCLUDED.label,
    telugu_label = EXCLUDED.telugu_label,
    display_order = EXCLUDED.display_order;

-- 5. Delete any subjects not in the exact 40-subject list
DELETE FROM public.course_subjects
WHERE
    subject_key NOT IN(
        'dth_y1_s1_1',
        'dth_y1_s1_2',
        'dth_y1_s1_3',
        'dth_y1_s1_4',
        'dth_y1_s1_5',
        'dth_y1_s2_1',
        'dth_y1_s2_2',
        'dth_y1_s2_3',
        'dth_y1_s2_4',
        'dth_y1_s2_5',
        'dth_y2_s1_1',
        'dth_y2_s1_2',
        'dth_y2_s1_3',
        'dth_y2_s1_4',
        'dth_y2_s1_5',
        'dth_y2_s2_1',
        'dth_y2_s2_2',
        'dth_y2_s2_3',
        'dth_y2_s2_4',
        'dth_y2_s2_5',
        'mdiv_y1_s1_1',
        'mdiv_y1_s1_2',
        'mdiv_y1_s1_3',
        'mdiv_y1_s1_4',
        'mdiv_y1_s1_5',
        'mdiv_y1_s2_1',
        'mdiv_y1_s2_2',
        'mdiv_y1_s2_3',
        'mdiv_y1_s2_4',
        'mdiv_y1_s2_5',
        'mdiv_y2_s1_1',
        'mdiv_y2_s1_2',
        'mdiv_y2_s1_3',
        'mdiv_y2_s1_4',
        'mdiv_y2_s1_5',
        'mdiv_y2_s2_1',
        'mdiv_y2_s2_2',
        'mdiv_y2_s2_3',
        'mdiv_y2_s2_4',
        'mdiv_y2_s2_5'
    );

-- 6. Upsert the exact 40 subjects from your image
INSERT INTO public.course_subjects
  (track_key, section_key, subject_key, subject_name, semester, credit_hours, aliases, display_order, is_active)
VALUES
  -- ==================== D.Th & B.Th (20 Subjects) ====================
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

-- ==================== M.DIV & M.Th (20 Subjects) ====================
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

-- 7. Also sync course_semester_subjects so exam/fee views use the exact same 40 subjects
DELETE FROM public.course_semester_subjects;

INSERT INTO
    public.course_semester_subjects (
        course,
        semester_number,
        subject_name,
        chapters_count,
        assignments_count
    )
VALUES
    -- D.Th
    ('D.Th', 1, 'O.T Survey', 8, 2),
    (
        'D.Th',
        1,
        'Basic Spirituality',
        8,
        2
    ),
    (
        'D.Th',
        1,
        'Church History – I',
        8,
        2
    ),
    (
        'D.Th',
        1,
        'Systematic Theology – I',
        8,
        2
    ),
    (
        'D.Th',
        1,
        'Outreach Program',
        8,
        2
    ),
    ('D.Th', 2, 'N.T Survey', 8, 2),
    (
        'D.Th',
        2,
        'Major Religions in India',
        8,
        2
    ),
    (
        'D.Th',
        2,
        'Church History – II (Indian)',
        8,
        2
    ),
    (
        'D.Th',
        2,
        'Systematic Theology – II',
        8,
        2
    ),
    (
        'D.Th',
        2,
        'Introduction to Mission',
        8,
        2
    ),
    (
        'D.Th',
        3,
        'Life of Christ',
        8,
        2
    ),
    (
        'D.Th',
        3,
        'Pastoral Care & Counseling',
        8,
        2
    ),
    (
        'D.Th',
        3,
        'Research Methodology',
        8,
        2
    ),
    (
        'D.Th',
        3,
        'Christian Ethics',
        8,
        2
    ),
    (
        'D.Th',
        3,
        'Personal Evangelism',
        8,
        2
    ),
    (
        'D.Th',
        4,
        'Praise & Worship',
        8,
        2
    ),
    (
        'D.Th',
        4,
        'Christian Education',
        8,
        2
    ),
    (
        'D.Th',
        4,
        'Hermeneutics & Homiletics',
        8,
        2
    ),
    (
        'D.Th',
        4,
        'Church Administration & Leadership',
        8,
        2
    ),
    (
        'D.Th',
        4,
        'Apologetics',
        8,
        2
    ),

-- B.Th
('B.Th', 1, 'O.T Survey', 8, 2),
(
    'B.Th',
    1,
    'Basic Spirituality',
    8,
    2
),
(
    'B.Th',
    1,
    'Church History – I',
    8,
    2
),
(
    'B.Th',
    1,
    'Systematic Theology – I',
    8,
    2
),
(
    'B.Th',
    1,
    'Outreach Program',
    8,
    2
),
('B.Th', 2, 'N.T Survey', 8, 2),
(
    'B.Th',
    2,
    'Major Religions in India',
    8,
    2
),
(
    'B.Th',
    2,
    'Church History – II (Indian)',
    8,
    2
),
(
    'B.Th',
    2,
    'Systematic Theology – II',
    8,
    2
),
(
    'B.Th',
    2,
    'Introduction to Mission',
    8,
    2
),
(
    'B.Th',
    3,
    'Life of Christ',
    8,
    2
),
(
    'B.Th',
    3,
    'Pastoral Care & Counseling',
    8,
    2
),
(
    'B.Th',
    3,
    'Research Methodology',
    8,
    2
),
(
    'B.Th',
    3,
    'Christian Ethics',
    8,
    2
),
(
    'B.Th',
    3,
    'Personal Evangelism',
    8,
    2
),
(
    'B.Th',
    4,
    'Praise & Worship',
    8,
    2
),
(
    'B.Th',
    4,
    'Christian Education',
    8,
    2
),
(
    'B.Th',
    4,
    'Hermeneutics & Homiletics',
    8,
    2
),
(
    'B.Th',
    4,
    'Church Administration & Leadership',
    8,
    2
),
(
    'B.Th',
    4,
    'Apologetics',
    8,
    2
),

-- M.Min / M.Div
(
    'M.Min / M.Div',
    1,
    'Advan. O.T Survey',
    8,
    2
),
(
    'M.Min / M.Div',
    1,
    'Christian Leadership',
    8,
    2
),
(
    'M.Min / M.Div',
    1,
    'Indian Christian Theology',
    8,
    2
),
(
    'M.Min / M.Div',
    1,
    'Personal Discipleship',
    8,
    2
),
(
    'M.Min / M.Div',
    1,
    'Church Planting & Missions',
    8,
    2
),
(
    'M.Min / M.Div',
    2,
    'Hermeneutics & Homiletics',
    8,
    2
),
(
    'M.Min / M.Div',
    2,
    'Advanced N.T',
    8,
    2
),
(
    'M.Min / M.Div',
    2,
    'History of Israel & India',
    8,
    2
),
(
    'M.Min / M.Div',
    2,
    'Systematic Theology',
    8,
    2
),
(
    'M.Min / M.Div',
    2,
    'Pastoral Theology',
    8,
    2
),
(
    'M.Min / M.Div',
    3,
    'Adv. Christian Education',
    8,
    2
),
(
    'M.Min / M.Div',
    3,
    'World Religions',
    8,
    2
),
(
    'M.Min / M.Div',
    3,
    'Christian Apologetics',
    8,
    2
),
(
    'M.Min / M.Div',
    3,
    'Research Methodology',
    8,
    2
),
(
    'M.Min / M.Div',
    3,
    'Christian Counseling',
    8,
    2
),
(
    'M.Min / M.Div',
    4,
    'Modern Church History',
    8,
    2
),
(
    'M.Min / M.Div',
    4,
    'Children & Youth Ministry',
    8,
    2
),
(
    'M.Min / M.Div',
    4,
    'Biblical Theology',
    8,
    2
),
(
    'M.Min / M.Div',
    4,
    'Practical Preaching',
    8,
    2
),
(
    'M.Min / M.Div',
    4,
    'Thesis Writing',
    8,
    2
),

-- M.Th
(
    'M.Th',
    1,
    'Advan. O.T Survey',
    8,
    2
),
(
    'M.Th',
    1,
    'Christian Leadership',
    8,
    2
),
(
    'M.Th',
    1,
    'Indian Christian Theology',
    8,
    2
),
(
    'M.Th',
    1,
    'Personal Discipleship',
    8,
    2
),
(
    'M.Th',
    1,
    'Church Planting & Missions',
    8,
    2
),
(
    'M.Th',
    2,
    'Hermeneutics & Homiletics',
    8,
    2
),
(
    'M.Th',
    2,
    'Advanced N.T',
    8,
    2
),
(
    'M.Th',
    2,
    'History of Israel & India',
    8,
    2
),
(
    'M.Th',
    2,
    'Systematic Theology',
    8,
    2
),
(
    'M.Th',
    2,
    'Pastoral Theology',
    8,
    2
),
(
    'M.Th',
    3,
    'Adv. Christian Education',
    8,
    2
),
(
    'M.Th',
    3,
    'World Religions',
    8,
    2
),
(
    'M.Th',
    3,
    'Christian Apologetics',
    8,
    2
),
(
    'M.Th',
    3,
    'Research Methodology',
    8,
    2
),
(
    'M.Th',
    3,
    'Christian Counseling',
    8,
    2
),
(
    'M.Th',
    4,
    'Modern Church History',
    8,
    2
),
(
    'M.Th',
    4,
    'Children & Youth Ministry',
    8,
    2
),
(
    'M.Th',
    4,
    'Biblical Theology',
    8,
    2
),
(
    'M.Th',
    4,
    'Practical Preaching',
    8,
    2
),
(
    'M.Th',
    4,
    'Thesis Writing',
    8,
    2
);

COMMIT;

SELECT c.course_name, cs.label AS category, s.subject_name, s.credit_hours
FROM public.course_subjects s
    JOIN public.course_sections cs ON s.track_key = cs.track_key
    AND s.section_key = cs.section_key
    JOIN public.courses c ON s.track_key = c.track_key
ORDER BY c.display_order, cs.display_order, s.display_order;