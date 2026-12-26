/**
 * ============================================================================
 * @file backend/studentDetails.js
 * @description Student profile CRUD, validation, duplicate detection, file
 * uploads, educational qualifications & referral source persistence, role-based
 * access isolation, normalized `admission_statuses` lookup & lifecycle
 * transitions, `is_read_only` enforcement, Office Use review controls,
 * BTC / non-BTC inline admission/rejection workflows, and admin soft-delete.
 *
 * Updates:
 * - Removed `DRAFT` status support; all new applications require mandatory
 *   fields and start in `PENDING_ADMISSION` (supports `anonymous` callers).
 * - Added `GET /api/students/check-exists` with PII redaction for non-owners.
 * - Added `POST /api/students` (JSON & multipart FormData) with duplicate
 *   detection (`409 Conflict`), child table syncing, and status history.
 * - Registered `PUT /api/students/:id`, preserving `existing.email` when blank
 *   and keeping validation relaxed for legacy partial edits.
 * - Registered `DELETE /api/students/:id` for admin-only soft deletion with
 *   transactional audit actor tracking.
 * - Single Family Table: Reads/writes via `public.student_family_members`.
 * - Per-field upload size & MIME limits: 1 MB (`photo`), 4 MB (`aadhar_card`,
 *   `education_document`).
 * - Normalized `pin_code` by stripping whitespace/non-digits in both
 *   `normalizeExtendedFields` and `validateStudentMandatoryFields` so valid
 *   5- or 6-digit PIN codes (such as `500087`) are accepted reliably.
 * ============================================================================
 */

const fs = require('fs');
const path = require('path');
const multer = require('multer');
const { pool, STUDENTS_UPLOAD_DIR, setAuditActor } = require('./db');
const { authorizeRoles } = require('./auth');

const isServerlessReadOnly = Boolean(
  process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME
);

const FIELD_LIMITS_BYTES = {
  photo: 1 * 1024 * 1024,              // 1 MB
  aadhar_card: 4 * 1024 * 1024,        // 4 MB
  education_document: 4 * 1024 * 1024, // 4 MB
};

const parsePositiveStudentId = (rawId) => {
  if (!rawId || !/^\d+$/.test(String(rawId).trim())) return null;
  const parsed = Number(rawId);
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null;
};

const hasBrowseAllAccess = (authorized) => {
  if (!authorized) return false;
  if (typeof authorized.canBrowseAll === 'boolean') return authorized.canBrowseAll;
  if (typeof authorized.can_browse_all === 'boolean') return authorized.can_browse_all;
  const role = String(authorized.role || '').trim().toLowerCase();
  return Boolean(role && role !== 'student' && role !== 'anonymous');
};

const canManageOfficeUse = (authorized) => {
  if (!authorized) return false;
  return (
    String(authorized.role || '').trim().toLowerCase() === 'admin' ||
    hasBrowseAllAccess(authorized)
  );
};

const isAdmittedStatusRow = (statusRow) => {
  if (!statusRow) return false;
  if (typeof statusRow.is_admitted_state === 'boolean') return statusRow.is_admitted_state;
  if (Boolean(statusRow.can_take_exam)) return true;
  if (Boolean(statusRow.is_terminal)) {
    return !Boolean(statusRow.is_read_only) || Number(statusRow.step_order) >= 5;
  }
  return Number(statusRow.step_order) >= 4 && statusRow.badge_variant !== 'danger';
};

const requiresExtendedDetails = (courseValue) => {
  const normalized = String(courseValue || '').trim().toUpperCase();
  return Boolean(normalized && normalized !== 'BTC');
};

const normalizePinCode = (rawPin) => {
  if (Array.isArray(rawPin)) {
    const firstNonEmpty = rawPin.find((v) => String(v || '').trim() !== '');
    return String(firstNonEmpty || '').replace(/\D/g, '');
  }
  return String(rawPin ?? '').replace(/\D/g, '');
};

const sanitizeRollToken = (raw, fallback = 'COURSE') => {
  const cleaned = String(raw || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return cleaned || fallback;
};

const extractBatchNumber = (batchLabel) => {
  const raw = String(batchLabel || '').trim();
  if (!raw || /^(pending|to be assigned|unassigned|all)$/i.test(raw)) {
    return 'PENDING';
  }
  const match = raw.match(/\d+/);
  if (!match) return sanitizeRollToken(raw, 'PENDING');
  return match[0].padStart(2, '0');
};

const buildStudentRollNo = ({
  studentId,
  courseCode,
  batchLabel,
  year = new Date().getFullYear(),
}) => {
  const id = Number(studentId);
  if (!Number.isSafeInteger(id) || id <= 0) return null;

  if (!requiresExtendedDetails(courseCode)) {
    const batchNumber = extractBatchNumber(batchLabel);
    return `BTC_${batchNumber}_${id}`;
  }

  const courseToken = sanitizeRollToken(courseCode, 'COURSE');
  const yearToken = /^\d{4}$/.test(String(year || '').trim())
    ? String(year).trim()
    : String(new Date().getFullYear());
  return `CBC_${courseToken}_${yearToken}_${id}`;
};

const calculateCompletedAge = (dobString) => {
  if (!dobString) return null;
  const parts = String(dobString).trim().split('-');
  if (parts.length !== 3) return null;
  const year = Number(parts[0]);
  const month = Number(parts[1]) - 1;
  const day = Number(parts[2]);
  const dob = new Date(Date.UTC(year, month, day));
  if (Number.isNaN(dob.getTime())) return null;

  const now = new Date();
  let age = now.getUTCFullYear() - dob.getUTCFullYear();
  const mDiff = now.getUTCMonth() - dob.getUTCMonth();
  if (mDiff < 0 || (mDiff === 0 && now.getUTCDate() < dob.getUTCDate())) {
    age -= 1;
  }
  return age;
};

let satelliteTableCache = null;
let satelliteCacheExpiresAt = 0;

const getSatelliteTables = async (dbClient = pool) => {
  const now = Date.now();
  if (satelliteTableCache && now < satelliteCacheExpiresAt) return satelliteTableCache;
  try {
    const res = await dbClient.query(
      `SELECT table_name
       FROM information_schema.tables
       WHERE table_schema = 'public'
         AND table_name = ANY($1::text[])`,
      [[
        'courses',
        'batches',
        'student_family_members',
        'student_office_reviews',
        'student_addresses',
        'student_interests',
        'student_qualifications',
        'admission_statuses',
      ]]
    );
    const present = new Set(res.rows.map((r) => r.table_name));
    satelliteTableCache = {
      courses: present.has('courses'),
      batches: present.has('batches'),
      student_family_members: present.has('student_family_members'),
      student_office_reviews: present.has('student_office_reviews'),
      student_addresses: present.has('student_addresses'),
      student_interests: present.has('student_interests'),
      student_qualifications: present.has('student_qualifications'),
      admission_statuses: present.has('admission_statuses'),
    };
    satelliteCacheExpiresAt = now + 60_000;
    return satelliteTableCache;
  } catch {
    return {
      courses: true,
      batches: true,
      student_family_members: true,
      student_office_reviews: true,
      student_addresses: true,
      student_interests: true,
      student_qualifications: true,
      admission_statuses: true,
    };
  }
};

const buildStudentProjection = (tables) => {
  const selectCols = [
    's.id',
    's.roll_no',
    's.title_prefix',
    's.first_name',
    's.last_name',
    tables.student_addresses ? 'addr.district' : 'NULL::varchar AS district',
    's.phone',
    's.email',
    's.course_id',
    tables.courses
      ? "COALESCE(c.track_key, c.course_name, '') AS course"
      : "''::text AS course",
    's.batch_id',
    tables.batches
      ? "COALESCE(b.batch_name, b.batch_code, '') AS batch"
      : "''::text AS batch",
    "TO_CHAR(s.date_of_birth, 'YYYY-MM-DD') AS date_of_birth",
    `CASE
      WHEN s.date_of_birth IS NOT NULL
        THEN DATE_PART('year', AGE(CURRENT_DATE, s.date_of_birth))::INT
      ELSE NULL
    END AS age`,
    's.mother_tongue',
    's.other_languages',
    's.gender',
    tables.student_addresses ? 'addr.address_line AS permanent_address' : 'NULL::text AS permanent_address',
    tables.student_addresses ? 'addr.town' : 'NULL::varchar AS town',
    tables.student_addresses ? 'addr.city' : 'NULL::varchar AS city',
    tables.student_addresses ? 'addr.state' : 'NULL::varchar AS state',
    tables.student_addresses ? "COALESCE(addr.country, 'India') AS country" : "'India'::text AS country",
    tables.student_addresses ? 'addr.pin_code' : 'NULL::varchar AS pin_code',
    's.nationality',
    tables.student_family_members ? 'fm_summary.marital_status' : 'NULL::varchar AS marital_status',
    tables.student_family_members ? 'COALESCE(fm_summary.children_count, 0) AS children_count' : '0 AS children_count',
    tables.student_family_members ? 'fm_father.full_name AS father_name' : 'NULL::varchar AS father_name',
    tables.student_family_members ? 'fm_mother.full_name AS mother_name' : 'NULL::varchar AS mother_name',
    tables.student_family_members ? 'fm_spouse.full_name AS spouse_name' : 'NULL::varchar AS spouse_name',
    tables.student_family_members ? 'fm_spouse.occupation AS spouse_occupation' : 'NULL::varchar AS spouse_occupation',
    's.occupation',
    tables.student_qualifications
      ? "COALESCE(qual.qualification_data, '[]'::jsonb) AS qualifications"
      : "'[]'::jsonb AS qualifications",
    's.how_did_you_know_cbc',
    tables.student_office_reviews ? 'r.application_received AS office_application_received' : 'NULL::varchar AS office_application_received',
    tables.student_office_reviews ? 'r.application_fee_received AS office_application_fee_received' : 'NULL::varchar AS office_application_fee_received',
    tables.student_office_reviews ? 'r.photograph_received AS office_photograph_received' : 'NULL::varchar AS office_photograph_received',
    tables.student_office_reviews ? 'r.reviewed_by AS office_reviewed_by' : 'NULL::varchar AS office_reviewed_by',
    tables.student_office_reviews ? "COALESCE(r.decision, 'Pending') AS office_decision" : "'Pending'::varchar AS office_decision",
    tables.student_office_reviews ? "TO_CHAR(r.decision_date, 'YYYY-MM-DD') AS office_decision_date" : 'NULL::text AS office_decision_date',
    tables.student_office_reviews ? 'r.remarks AS office_remarks' : 'NULL::text AS office_remarks',
    's.admission_status_id',
    's.status_remarks',
    tables.student_interests
      ? "COALESCE(intr.interest_data, '[]'::jsonb) AS interest"
      : "'[]'::jsonb AS interest",
    's.photo_url',
    's.aadhar_card_url',
    's.education_doc_url',
    's.is_batch_admitted',
    's.admitted_at',
    's.graduated_at',
    's.created_by_user_id',
    's.created_at',
    's.updated_at',
    's.updated_by_user_id',
    's.deleted_at',
    's.deleted_by_user_id',
  ];

  const joins = ['FROM public.students s'];
  if (tables.courses) joins.push('LEFT JOIN public.courses c ON c.id = s.course_id');
  if (tables.batches) joins.push('LEFT JOIN public.batches b ON b.id = s.batch_id');
  if (tables.student_family_members) {
    joins.push(`
      LEFT JOIN LATERAL (
        SELECT marital_status, children_count
        FROM public.student_family_members
        WHERE student_id = s.id AND relationship = 'marital_summary' AND deleted_at IS NULL
        ORDER BY id DESC
        LIMIT 1
      ) fm_summary ON TRUE
      LEFT JOIN LATERAL (
        SELECT full_name
        FROM public.student_family_members
        WHERE student_id = s.id AND relationship = 'father' AND deleted_at IS NULL
        ORDER BY id DESC
        LIMIT 1
      ) fm_father ON TRUE
      LEFT JOIN LATERAL (
        SELECT full_name
        FROM public.student_family_members
        WHERE student_id = s.id AND relationship = 'mother' AND deleted_at IS NULL
        ORDER BY id DESC
        LIMIT 1
      ) fm_mother ON TRUE
      LEFT JOIN LATERAL (
        SELECT full_name, occupation
        FROM public.student_family_members
        WHERE student_id = s.id AND relationship = 'spouse' AND deleted_at IS NULL
        ORDER BY id DESC
        LIMIT 1
      ) fm_spouse ON TRUE
    `);
  }
  if (tables.student_office_reviews) {
    joins.push(
      'LEFT JOIN public.student_office_reviews r ON r.student_id = s.id AND r.deleted_at IS NULL'
    );
  }
  if (tables.student_addresses) {
    joins.push(
      "LEFT JOIN public.student_addresses addr ON addr.student_id = s.id AND addr.address_type = 'permanent'"
    );
  }
  if (tables.student_interests) {
    joins.push(`
      LEFT JOIN LATERAL (
        SELECT interest_data
        FROM public.student_interests
        WHERE student_id = s.id
        ORDER BY id DESC
        LIMIT 1
      ) intr ON TRUE
    `);
  }
  if (tables.student_qualifications) {
    joins.push(`
      LEFT JOIN LATERAL (
        SELECT qualification_data
        FROM public.student_qualifications
        WHERE student_id = s.id
        ORDER BY id DESC
        LIMIT 1
      ) qual ON TRUE
    `);
  }

  return { selectColumns: selectCols.join(',\n  '), fromJoins: joins.join('\n  ') };
};

const STUDENT_SELECT_COLUMNS = buildStudentProjection({
  courses: true,
  batches: true,
  student_family_members: true,
  student_office_reviews: true,
  student_addresses: true,
  student_interests: true,
  student_qualifications: true,
}).selectColumns;

const STUDENT_FROM_JOINS = buildStudentProjection({
  courses: true,
  batches: true,
  student_family_members: true,
  student_office_reviews: true,
  student_addresses: true,
  student_interests: true,
  student_qualifications: true,
}).fromJoins;

const resolveCourseRef = async (dbClient, courseValue, courseIdValue = null) => {
  if (
    courseIdValue !== null &&
    courseIdValue !== undefined &&
    /^\d+$/.test(String(courseIdValue).trim())
  ) {
    const byId = await dbClient.query(
      `SELECT id, COALESCE(track_key, course_name, '') AS code
       FROM public.courses
       WHERE id = $1
       LIMIT 1`,
      [Number(courseIdValue)]
    );
    if (byId.rows[0]) {
      return { id: byId.rows[0].id, code: String(byId.rows[0].code || '').trim() };
    }
  }

  const normalized = String(courseValue || '').trim();
  if (!normalized) return { id: null, code: '' };

  const byKey = await dbClient.query(
    `SELECT id, COALESCE(track_key, course_name, '') AS code
     FROM public.courses
     WHERE UPPER(TRIM(COALESCE(track_key, ''))) = UPPER($1)
        OR LOWER(TRIM(COALESCE(course_name, ''))) = LOWER($1)
        OR LOWER(TRIM(COALESCE(title, ''))) = LOWER($1)
        OR EXISTS (
          SELECT 1
          FROM unnest(COALESCE(course_aliases, '{}'::text[])) AS alias
          WHERE LOWER(TRIM(alias)) = LOWER($1)
        )
     LIMIT 1`,
    [normalized]
  );

  if (byKey.rows[0]) {
    return { id: byKey.rows[0].id, code: String(byKey.rows[0].code || '').trim() };
  }
  return { id: null, code: normalized };
};

const resolveBatchRef = async (dbClient, batchValue, batchIdValue = null) => {
  if (
    batchIdValue !== null &&
    batchIdValue !== undefined &&
    /^\d+$/.test(String(batchIdValue).trim())
  ) {
    try {
      const byId = await dbClient.query(
        `SELECT id, COALESCE(batch_name, batch_code, '') AS label,
                COALESCE(is_closed, FALSE) AS is_closed,
                COALESCE(is_active, TRUE) AS is_active,
                LOWER(COALESCE(status, '')) AS status
         FROM public.batches
         WHERE id = $1
         LIMIT 1`,
        [Number(batchIdValue)]
      );
      if (byId.rows[0]) {
        const r = byId.rows[0];
        return {
          id: r.id,
          label: String(r.label || '').trim(),
          isClosed: Boolean(r.is_closed) || r.is_active === false || r.status === 'closed',
        };
      }
    } catch (err) {
      console.warn('Unable to resolve batch by id from public.batches:', err.message);
    }
  }

  const normalized = String(batchValue || '').trim();
  if (!normalized) return { id: null, label: '', isClosed: false };

  const digits = normalized.replace(/\D/g, '');
  const upper = normalized.toUpperCase().replace(/\s+/g, '-');

  try {
    const res = await dbClient.query(
      `SELECT id, COALESCE(batch_name, batch_code, '') AS label,
              COALESCE(is_closed, FALSE) AS is_closed,
              COALESCE(is_active, TRUE) AS is_active,
              LOWER(COALESCE(status, '')) AS status
       FROM public.batches
       WHERE LOWER(TRIM(COALESCE(batch_name, ''))) = LOWER($1)
          OR UPPER(TRIM(COALESCE(batch_code, ''))) = $2
          OR ($3 <> '' AND COALESCE(NULLIF(regexp_replace(COALESCE(batch_code, ''), '\\D', '', 'g'), '')::INT, -1) = $3::INT)
       LIMIT 1`,
      [normalized, upper, digits]
    );
    if (res.rows[0]) {
      const r = res.rows[0];
      return {
        id: r.id,
        label: String(r.label || '').trim(),
        isClosed: Boolean(r.is_closed) || r.is_active === false || r.status === 'closed',
      };
    }
  } catch (err) {
    console.warn('Unable to verify batch status from public.batches:', err.message);
  }
  return { id: null, label: normalized, isClosed: false };
};

const normalizeStoredMediaUrl = (rawUrl) => {
  const value = String(rawUrl || '').trim();
  if (!value) return null;
  if (
    value.startsWith('http://') ||
    value.startsWith('https://') ||
    value.startsWith('data:') ||
    value.startsWith('blob:') ||
    value.startsWith('/')
  ) {
    return value;
  }
  return `/uploads/students/${path.basename(value)}`;
};

const enrichStudentsWithStatus = async (rows) => {
  if (!Array.isArray(rows) || rows.length === 0) return [];
  const tables = await getSatelliteTables(pool);
  const byId = new Map();
  let defaultStatus = null;

  if (tables.admission_statuses) {
    const statusRes = await pool.query(`
      SELECT
        id, code, label_en, label_te, badge_variant, step_order,
        can_access_portal, can_take_exam, is_read_only, is_terminal
      FROM public.admission_statuses
    `);
    statusRes.rows.forEach((st) => {
      byId.set(Number(st.id), st);
      if (st.code === 'PENDING_ADMISSION') defaultStatus = st;
    });
  }

  return rows.map((row) => {
    const st = byId.get(Number(row.admission_status_id)) || defaultStatus || null;
    return {
      ...row,
      photo_url: normalizeStoredMediaUrl(row.photo_url),
      aadhar_card_url: normalizeStoredMediaUrl(row.aadhar_card_url),
      education_doc_url: normalizeStoredMediaUrl(row.education_doc_url),
      admission_status_id: st ? st.id : row.admission_status_id || null,
      admission_status_code: st ? st.code : 'PENDING_ADMISSION',
      admission_status_en: st ? st.label_en : 'Pending Admission',
      admission_status_te: st ? st.label_te : 'అడ్మిషన్ పెండింగ్',
      admission_status_variant: st ? st.badge_variant : 'warning',
      admission_status_step: st ? st.step_order : 2,
      can_access_portal: st ? Boolean(st.can_access_portal) : true,
      can_take_exam: st ? Boolean(st.can_take_exam) : false,
      is_read_only: st ? Boolean(st.is_read_only) : false,
      is_terminal: st ? Boolean(st.is_terminal) : false,
      is_admitted_state: isAdmittedStatusRow(st),
    };
  });
};

const checkStudentLifecycleStatus = async (studentId) => {
  const res = await pool.query(
    `SELECT st.id, st.code, st.label_en, st.label_te, st.step_order, st.badge_variant,
            COALESCE(st.is_read_only, FALSE) AS is_read_only,
            COALESCE(st.can_access_portal, TRUE) AS can_access_portal,
            COALESCE(st.can_take_exam, FALSE) AS can_take_exam,
            COALESCE(st.is_terminal, FALSE) AS is_terminal
     FROM public.students s
     LEFT JOIN public.admission_statuses st ON st.id = s.admission_status_id
     WHERE s.id = $1 AND s.deleted_at IS NULL
     LIMIT 1`,
    [studentId]
  );
  return res.rows[0] || null;
};

const resolveAdmissionStatusRow = async ({ statusId = null, statusCode = null } = {}) => {
  if (statusId !== null && statusId !== undefined && /^\d+$/.test(String(statusId).trim())) {
    const res = await pool.query(
      "SELECT * FROM public.admission_statuses WHERE id = $1 AND UPPER(code) <> 'DRAFT' LIMIT 1",
      [Number(statusId)]
    );
    if (res.rows[0]) return res.rows[0];
  }
  const normalizedCode = String(statusCode || 'PENDING_ADMISSION').trim().toUpperCase();
  const safeCode = normalizedCode === 'DRAFT' ? 'PENDING_ADMISSION' : normalizedCode;
  const res = await pool.query(
    'SELECT * FROM public.admission_statuses WHERE code = $1 LIMIT 1',
    [safeCode]
  );
  return res.rows[0] || null;
};

const executeWithRollNoRetry = async (writeFn, maxRetries = 5, dbClient = null) => {
  for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
    if (dbClient) await dbClient.query('SAVEPOINT sp_roll_no_write');
    try {
      const result = await writeFn(attempt);
      if (dbClient) await dbClient.query('RELEASE SAVEPOINT sp_roll_no_write');
      return result;
    } catch (err) {
      if (dbClient) await dbClient.query('ROLLBACK TO SAVEPOINT sp_roll_no_write').catch(() => {});
      const isRollConflict =
        err?.code === '23505' &&
        (String(err.constraint || '').includes('roll_no') ||
          String(err.detail || '').toLowerCase().includes('roll_no'));
      if (!isRollConflict || attempt === maxRetries) throw err;
    }
  }
};

const appendStatusHistorySafely = async (
  client,
  { studentId, fromStatusId, toStatusId, changedBy, remarks }
) => {
  await client.query('SAVEPOINT sp_status_history');
  try {
    await client.query(
      `INSERT INTO public.student_status_history (
         student_id, from_status_id, to_status_id, changed_by, remarks
       )
       VALUES ($1, $2, $3, $4, $5);`,
      [studentId, fromStatusId || null, toStatusId, changedBy, remarks || '']
    );
    await client.query('RELEASE SAVEPOINT sp_status_history');
  } catch (histErr) {
    await client.query('ROLLBACK TO SAVEPOINT sp_status_history');
    console.warn('Non-blocking status history log warning:', histErr.message);
  }
};

const syncStudentNormalizedChildren = async (
  dbClient,
  studentId,
  {
    address = null,
    interestJson = null,
    qualificationsJson = null,
    familyProfile = null,
    officeReview = null,
    actorUserId = null,
  } = {}
) => {
  if (address) {
    await dbClient.query('SAVEPOINT sp_sync_address');
    try {
      await dbClient.query(
        `INSERT INTO public.student_addresses (
           student_id, address_type, address_line, town, city, district, state, country, pin_code
         )
         VALUES ($1, 'permanent', $2, $3, $4, $5, $6, $7, $8)
         ON CONFLICT (student_id, address_type) DO UPDATE SET
           address_line = EXCLUDED.address_line,
           town         = EXCLUDED.town,
           city         = EXCLUDED.city,
           district     = EXCLUDED.district,
           state        = EXCLUDED.state,
           country      = EXCLUDED.country,
           pin_code     = EXCLUDED.pin_code;`,
        [
          studentId,
          address.permanent_address || null,
          address.town || null,
          address.city || null,
          address.district || null,
          address.state || null,
          address.country || 'India',
          address.pin_code || null,
        ]
      );
      await dbClient.query('RELEASE SAVEPOINT sp_sync_address');
    } catch (err) {
      await dbClient.query('ROLLBACK TO SAVEPOINT sp_sync_address').catch(() => {});
      throw err;
    }
  }

  if (interestJson !== null && interestJson !== undefined) {
    await dbClient.query('SAVEPOINT sp_sync_interests');
    try {
      const existing = await dbClient.query(
        `SELECT id FROM public.student_interests WHERE student_id = $1 ORDER BY id DESC LIMIT 1`,
        [studentId]
      );
      if (existing.rows[0]) {
        await dbClient.query(
          `UPDATE public.student_interests SET interest_data = $1::jsonb WHERE id = $2`,
          [interestJson, existing.rows[0].id]
        );
      } else {
        await dbClient.query(
          `INSERT INTO public.student_interests (student_id, interest_data) VALUES ($1, $2::jsonb)`,
          [studentId, interestJson]
        );
      }
      await dbClient.query('RELEASE SAVEPOINT sp_sync_interests');
    } catch (err) {
      await dbClient.query('ROLLBACK TO SAVEPOINT sp_sync_interests').catch(() => {});
      throw err;
    }
  }

  if (qualificationsJson !== null && qualificationsJson !== undefined) {
    await dbClient.query('SAVEPOINT sp_sync_qualifications');
    try {
      const existing = await dbClient.query(
        `SELECT id FROM public.student_qualifications WHERE student_id = $1 ORDER BY id DESC LIMIT 1`,
        [studentId]
      );
      if (existing.rows[0]) {
        await dbClient.query(
          `UPDATE public.student_qualifications SET qualification_data = $1::jsonb WHERE id = $2`,
          [qualificationsJson, existing.rows[0].id]
        );
      } else {
        await dbClient.query(
          `INSERT INTO public.student_qualifications (student_id, qualification_data) VALUES ($1, $2::jsonb)`,
          [studentId, qualificationsJson]
        );
      }
      await dbClient.query('RELEASE SAVEPOINT sp_sync_qualifications');
    } catch (err) {
      await dbClient.query('ROLLBACK TO SAVEPOINT sp_sync_qualifications').catch(() => {});
      throw err;
    }
  }

  if (familyProfile) {
    await dbClient.query('SAVEPOINT sp_sync_family_members');
    try {
      const childrenCount = Number.isFinite(Number(familyProfile.children_count))
        ? Math.max(0, Number(familyProfile.children_count))
        : 0;
      const maritalStatus = familyProfile.marital_status || null;

      const entries = [
        {
          relationship: 'marital_summary',
          full_name: '',
          occupation: '',
          marital_status: maritalStatus,
          children_count: childrenCount,
        },
        {
          relationship: 'father',
          full_name: String(familyProfile.father_name || '').trim(),
          occupation: '',
          marital_status: null,
          children_count: 0,
        },
        {
          relationship: 'mother',
          full_name: String(familyProfile.mother_name || '').trim(),
          occupation: '',
          marital_status: null,
          children_count: 0,
        },
        {
          relationship: 'spouse',
          full_name: String(familyProfile.spouse_name || '').trim(),
          occupation: String(familyProfile.spouse_occupation || '').trim(),
          marital_status: null,
          children_count: 0,
        },
      ];

      for (const entry of entries) {
        const existingRow = await dbClient.query(
          `SELECT id
           FROM public.student_family_members
           WHERE student_id = $1 AND relationship = $2 AND deleted_at IS NULL
           ORDER BY id ASC
           LIMIT 1`,
          [studentId, entry.relationship]
        );

        if (existingRow.rows[0]) {
          await dbClient.query(
            `UPDATE public.student_family_members
             SET full_name          = $1,
                 occupation         = $2,
                 marital_status     = COALESCE($3, marital_status),
                 children_count     = $4,
                 updated_at         = NOW(),
                 updated_by_user_id = $5
             WHERE id = $6`,
            [
              entry.full_name,
              entry.occupation,
              entry.marital_status,
              entry.children_count,
              actorUserId || null,
              existingRow.rows[0].id,
            ]
          );
        } else if (entry.relationship === 'marital_summary' || entry.full_name || entry.occupation) {
          await dbClient.query(
            `INSERT INTO public.student_family_members (
               student_id, relationship, full_name, occupation,
               marital_status, children_count, updated_by_user_id
             )
             VALUES ($1, $2, $3, $4, $5, $6, $7)`,
            [
              studentId,
              entry.relationship,
              entry.full_name,
              entry.occupation,
              entry.marital_status,
              entry.children_count,
              actorUserId || null,
            ]
          );
        }
      }
      await dbClient.query('RELEASE SAVEPOINT sp_sync_family_members');
    } catch (err) {
      await dbClient.query('ROLLBACK TO SAVEPOINT sp_sync_family_members').catch(() => {});
      throw err;
    }
  }

  if (officeReview) {
    await dbClient.query('SAVEPOINT sp_sync_office_review');
    try {
      await dbClient.query(
        `INSERT INTO public.student_office_reviews (
           student_id, application_received, application_fee_received,
           photograph_received, reviewed_by, decision, decision_date, remarks,
           updated_by_user_id
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
         ON CONFLICT (student_id) DO UPDATE SET
           application_received     = EXCLUDED.application_received,
           application_fee_received = EXCLUDED.application_fee_received,
           photograph_received      = EXCLUDED.photograph_received,
           reviewed_by              = EXCLUDED.reviewed_by,
           decision                 = EXCLUDED.decision,
           decision_date            = EXCLUDED.decision_date,
           remarks                  = EXCLUDED.remarks,
           updated_by_user_id       = EXCLUDED.updated_by_user_id;`,
        [
          studentId,
          officeReview.office_application_received || null,
          officeReview.office_application_fee_received || null,
          officeReview.office_photograph_received || null,
          officeReview.office_reviewed_by || null,
          officeReview.office_decision || 'Pending',
          officeReview.office_decision_date || null,
          officeReview.office_remarks || null,
          actorUserId || null,
        ]
      );
      await dbClient.query('RELEASE SAVEPOINT sp_sync_office_review');
    } catch (err) {
      await dbClient.query('ROLLBACK TO SAVEPOINT sp_sync_office_review').catch(() => {});
      throw err;
    }
  }
};

const fetchStudentByIdNormalized = async (dbClient, studentId) => {
  const tables = await getSatelliteTables(dbClient);
  const { selectColumns, fromJoins } = buildStudentProjection(tables);
  const res = await dbClient.query(
    `SELECT ${selectColumns}
     ${fromJoins}
     WHERE s.id = $1 AND s.deleted_at IS NULL
     LIMIT 1`,
    [studentId]
  );
  return res.rows;
};

const storage = isServerlessReadOnly
  ? multer.memoryStorage()
  : multer.diskStorage({
      destination: (_req, _file, cb) => {
        fs.mkdirSync(STUDENTS_UPLOAD_DIR, { recursive: true });
        cb(null, STUDENTS_UPLOAD_DIR);
      },
      filename: (_req, file, cb) => {
        const ext = path.extname(file.originalname).toLowerCase();
        const base = path
          .basename(file.originalname, ext)
          .replace(/[^a-zA-Z0-9_-]/g, '_')
          .slice(0, 40);
        cb(null, `${Date.now()}-${base}${ext}`);
      },
    });

const allowedMimeTypes = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
]);

const multerUpload = multer({
  storage,
  limits: {
    fileSize: Math.max(...Object.values(FIELD_LIMITS_BYTES)),
  },
  fileFilter: (_req, file, cb) => {
    const isPhoto = file.fieldname === 'photo';
    const photoMimes = new Set(['image/jpeg', 'image/png', 'image/webp']);
    const allowed = isPhoto ? photoMimes : allowedMimeTypes;

    if (allowed.has(file.mimetype)) cb(null, true);
    else cb(new Error(`Unsupported file type for ${file.fieldname}.`));
  },
}).fields([
  { name: 'photo', maxCount: 1 },
  { name: 'aadhar_card', maxCount: 1 },
  { name: 'education_document', maxCount: 1 },
]);

const runMulter = (req, res) =>
  new Promise((resolve, reject) => {
    multerUpload(req, res, (err) => {
      if (err) reject(err);
      else resolve();
    });
  });

const enforcePerFieldUploadLimits = (files = {}) => {
  for (const [fieldName, maxBytes] of Object.entries(FIELD_LIMITS_BYTES)) {
    const fileObj = files[fieldName]?.[0];
    if (!fileObj) continue;

    const actualSize =
      typeof fileObj.size === 'number'
        ? fileObj.size
        : Buffer.byteLength(fileObj.buffer || '');

    if (actualSize > maxBytes) {
      const err = new Error(
        `${fieldName} exceeds the ${(maxBytes / (1024 * 1024)).toFixed(0)} MB maximum size limit.`
      );
      err.code = 'LIMIT_FILE_SIZE';
      err.statusCode = 413;
      err.field = fieldName;
      throw err;
    }
  }
};

const resolveUploadedFileUrl = (fileObj) => {
  if (!fileObj) return null;
  if (fileObj.buffer) {
    const mime = fileObj.mimetype || 'application/octet-stream';
    return `data:${mime};base64,${fileObj.buffer.toString('base64')}`;
  }
  if (fileObj.filename) return `/uploads/students/${path.basename(String(fileObj.filename))}`;
  return null;
};

const formatInterestForDb = (interest) => {
  if (!interest) return JSON.stringify([]);
  if (Array.isArray(interest)) return JSON.stringify(interest);
  if (typeof interest === 'string') {
    try {
      const parsed = JSON.parse(interest);
      if (Array.isArray(parsed)) return JSON.stringify(parsed);
    } catch {
      const parts = interest
        .split(',')
        .map((i) => i.trim())
        .filter(Boolean);
      return JSON.stringify(parts);
    }
  }
  return JSON.stringify([]);
};

const formatQualificationsForDb = (qualifications) => {
  if (!qualifications) return JSON.stringify([]);
  if (Array.isArray(qualifications)) return JSON.stringify(qualifications);
  if (typeof qualifications === 'string' && qualifications.trim()) {
    try {
      const parsed = JSON.parse(qualifications);
      if (Array.isArray(parsed)) return JSON.stringify(parsed);
    } catch {
      return JSON.stringify([]);
    }
  }
  return JSON.stringify([]);
};

const normalizeExtendedFields = (data) => {
  const isExtended = requiresExtendedDetails(data.course);
  const qualificationsJson = formatQualificationsForDb(data.qualifications);
  const howDidYouKnowCbc = String(data.how_did_you_know_cbc || '').trim() || null;
  const cleanPinCode = normalizePinCode(data.pin_code) || null;

  if (!isExtended) {
    return {
      date_of_birth: null,
      age: null,
      mother_tongue: null,
      other_languages: null,
      gender: null,
      permanent_address: String(data.permanent_address || '').trim() || null,
      town: String(data.town || '').trim() || null,
      city: String(data.city || '').trim() || null,
      state: String(data.state || '').trim() || null,
      country: String(data.country || '').trim() || null,
      pin_code: cleanPinCode,
      nationality: null,
      father_name: '',
      mother_name: '',
      marital_status: null,
      spouse_name: '',
      spouse_occupation: '',
      children_count: 0,
      occupation: null,
      qualifications: qualificationsJson,
      how_did_you_know_cbc: howDidYouKnowCbc,
    };
  }

  const dobRaw = String(data.date_of_birth || '').trim();
  const derivedAge = calculateCompletedAge(dobRaw);
  const fallbackAge =
    data.age !== undefined && data.age !== null && String(data.age).trim() !== ''
      ? Number(data.age)
      : null;

  const finalAge = derivedAge !== null ? derivedAge : fallbackAge;
  const maritalStatus = String(data.marital_status || '').trim();
  const parsedChildren =
    data.children_count !== undefined &&
    data.children_count !== null &&
    String(data.children_count).trim() !== ''
      ? Math.max(0, Number(data.children_count) || 0)
      : 0;

  return {
    date_of_birth: dobRaw || null,
    age: Number.isFinite(finalAge) ? finalAge : null,
    mother_tongue: String(data.mother_tongue || '').trim() || null,
    other_languages: String(data.other_languages || '').trim() || null,
    gender: String(data.gender || '').trim() || null,
    permanent_address: String(data.permanent_address || '').trim() || null,
    town: String(data.town || '').trim() || null,
    city: String(data.city || '').trim() || null,
    state: String(data.state || '').trim() || null,
    country: String(data.country || '').trim() || 'India',
    pin_code: cleanPinCode,
    nationality: String(data.nationality || '').trim() || null,
    father_name: String(data.father_name || '').trim(),
    mother_name: String(data.mother_name || '').trim(),
    marital_status: maritalStatus || null,
    spouse_name: String(data.spouse_name || '').trim(),
    spouse_occupation: String(data.spouse_occupation || '').trim(),
    children_count: parsedChildren,
    occupation: String(data.occupation || '').trim() || null,
    qualifications: qualificationsJson,
    how_did_you_know_cbc: howDidYouKnowCbc,
  };
};

const normalizeOfficeUseFields = (data, canEditOffice, existingRecord = null) => {
  if (!canEditOffice) {
    return {
      office_application_received: existingRecord?.office_application_received || null,
      office_application_fee_received: existingRecord?.office_application_fee_received || null,
      office_photograph_received: existingRecord?.office_photograph_received || null,
      office_reviewed_by: existingRecord?.office_reviewed_by || null,
      office_decision: existingRecord?.office_decision || 'Pending',
      office_decision_date: existingRecord?.office_decision_date || null,
      office_remarks: existingRecord?.office_remarks || null,
    };
  }

  const allowedDecisions = new Set(['Pending', 'Approved', 'Rejected']);
  const rawDecision = String(data.office_decision || 'Pending').trim();
  const normalizedDecision = allowedDecisions.has(rawDecision) ? rawDecision : 'Pending';
  const rawDecisionDate = String(data.office_decision_date || '').trim();

  return {
    office_application_received: String(data.office_application_received || '').trim() || null,
    office_application_fee_received:
      String(data.office_application_fee_received || '').trim() || null,
    office_photograph_received: String(data.office_photograph_received || '').trim() || null,
    office_reviewed_by: String(data.office_reviewed_by || '').trim() || null,
    office_decision: normalizedDecision,
    office_decision_date: rawDecisionDate || null,
    office_remarks: String(data.office_remarks || '').trim() || null,
  };
};

const validateStudentMandatoryFields = (
  data,
  files,
  existingRecord = null,
  batchIsClosed = false
) => {
  const titlePrefix = String(data.title_prefix ?? existingRecord?.title_prefix ?? '').trim();
  const firstName = String(data.first_name ?? existingRecord?.first_name ?? '').trim();
  const normalizedPhone = String(data.phone ?? existingRecord?.phone ?? '').replace(/\D/g, '');
  const course = String(data.course ?? existingRecord?.course ?? '').trim();
  const batch = String(data.batch ?? existingRecord?.batch ?? '').trim();
  const district = String(data.district ?? existingRecord?.district ?? '').trim();

  if (!titlePrefix) return 'Title is mandatory.';
  if (!firstName || firstName.length < 2) return 'First Name is mandatory.';
  if (normalizedPhone.length < 7) return 'A valid Phone Number (minimum 7 digits) is mandatory.';
  if (!course) return 'Course is mandatory.';
  if (!requiresExtendedDetails(course) && !batch) return 'Batch is mandatory.';
  if (batch && batchIsClosed && !existingRecord?.id) {
    return `${batch} is closed/blocked. Please select an open batch.`;
  }
  if (!district) return 'District is mandatory.';

  if (requiresExtendedDetails(course)) {
    const dobRaw = String(data.date_of_birth || '').trim();
    if (!dobRaw) return `Date of Birth is mandatory for ${course}.`;
    const derivedAge = calculateCompletedAge(dobRaw);
    const ageVal = derivedAge !== null ? derivedAge : Number(data.age);
    if (!Number.isFinite(ageVal) || ageVal < 18 || ageVal > 100) {
      return 'Applicant age must be between 18 and 100 years based on Date of Birth.';
    }
    if (!String(data.mother_tongue || '').trim()) return 'Mother Tongue is mandatory.';
    if (!String(data.gender || '').trim()) return 'Gender is mandatory.';
    if (!String(data.permanent_address || '').trim()) return 'Permanent Address is mandatory.';
    if (!String(data.town || '').trim()) return 'Town is mandatory.';
    if (!String(data.city || '').trim()) return 'City is mandatory.';
    if (!String(data.state || '').trim()) return 'State is mandatory.';
    if (!String(data.country || '').trim()) return 'Country is mandatory.';
    const cleanPinCode = normalizePinCode(data.pin_code);
    if (!/^\d{5,6}$/.test(cleanPinCode)) {
      return 'A valid 5 or 6-digit Pin Code is mandatory.';
    }
    if (!String(data.nationality || '').trim()) return 'Nationality is mandatory.';
    if (!String(data.marital_status || '').trim()) return 'Marital Status is mandatory.';
    if (!String(data.occupation || '').trim()) return 'Your Occupation is mandatory.';
  }

  const hasPhoto = Boolean(
    files.photo?.[0] || data.photo_url || data.photoUrl || existingRecord?.photo_url
  );
  if (!hasPhoto) return 'Passport Photo is mandatory.';

  const hasSupportingDoc = Boolean(
    files.aadhar_card?.[0] ||
      data.aadhar_card_url ||
      files.education_document?.[0] ||
      data.education_doc_url ||
      existingRecord?.aadhar_card_url ||
      existingRecord?.education_doc_url
  );
  if (!hasSupportingDoc) {
    return 'Supporting Document (either ID proof or Education Document) is mandatory.';
  }

  return null;
};

const findOwnStudentRecords = async (authorized) => {
  const userId = Number(authorized.userId) || 0;
  let authEmail = String(authorized.email || '').trim().toLowerCase();

  if (userId > 0 && !authEmail) {
    const uRes = await pool.query(`SELECT email FROM app_users WHERE id = $1 LIMIT 1`, [userId]);
    if (uRes.rows[0]?.email) {
      authEmail = String(uRes.rows[0].email).trim().toLowerCase();
    }
  }

  if (userId <= 0 && !authEmail) return [];

  const tables = await getSatelliteTables(pool);
  const { selectColumns, fromJoins } = buildStudentProjection(tables);

  const result = await pool.query(
    `SELECT ${selectColumns}
     ${fromJoins}
     WHERE s.deleted_at IS NULL
       AND (
         ($1 > 0 AND s.created_by_user_id = $1)
         OR ($2 <> '' AND LOWER(TRIM(COALESCE(s.email, ''))) = $2)
       )
     ORDER BY s.id DESC`,
    [userId, authEmail]
  );

  if (result.rows.length > 0 && userId > 0 && !result.rows[0].created_by_user_id) {
    await pool.query(
      `UPDATE public.students
       SET created_by_user_id = $1,
           updated_by_user_id = $1
       WHERE id = $2 AND created_by_user_id IS NULL`,
      [userId, result.rows[0].id]
    );
    result.rows[0].created_by_user_id = userId;
  }

  return enrichStudentsWithStatus(result.rows);
};

const handleStudentRoutes = async (req, res, url, parseBody) => {
  const parseStudentPayload = async () => {
    const contentType = (req.headers['content-type'] || '').toLowerCase();
    if (contentType.includes('multipart/form-data')) {
      await runMulter(req, res);
      const files = req.files || {};
      enforcePerFieldUploadLimits(files);
      return { data: req.body || {}, files };
    }
    const jsonData = await parseBody(req);
    return { data: jsonData, files: {} };
  };

  if (url.pathname === '/api/admission-statuses' && req.method === 'GET') {
    const statusRes = await pool.query(`
      SELECT
        id, code, label_en, label_te, description, badge_variant, step_order,
        can_access_portal, can_take_exam, is_read_only, is_terminal
      FROM public.admission_statuses
      WHERE is_active = TRUE AND UPPER(code) <> 'DRAFT'
      ORDER BY step_order ASC, id ASC;
    `);
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(
      JSON.stringify(
        statusRes.rows.map((st) => ({
          ...st,
          is_admitted_state: isAdmittedStatusRow(st),
        }))
      )
    );
    return true;
  }

  if (url.pathname === '/api/students' && req.method === 'GET') {
    const authorized = authorizeRoles(
      req,
      res,
      'admin',
      'moderator',
      'faculty',
      'student',
      'anonymous'
    );
    if (!authorized) return true;

    const browseAll = hasBrowseAllAccess(authorized);
    if (!browseAll) {
      const ownRows = await findOwnStudentRecords(authorized);
      res.writeHead(200, { 'Content-Type': 'application/json', 'X-Student-Scope': 'own' });
      res.end(JSON.stringify(ownRows));
      return true;
    }

    const tables = await getSatelliteTables(pool);
    const { selectColumns, fromJoins } = buildStudentProjection(tables);
    const result = await pool.query(`
      SELECT ${selectColumns}
      ${fromJoins}
      WHERE s.deleted_at IS NULL
      ORDER BY s.id ASC;
    `);
    const enriched = await enrichStudentsWithStatus(result.rows);
    res.writeHead(200, { 'Content-Type': 'application/json', 'X-Student-Scope': 'all' });
    res.end(JSON.stringify(enriched));
    return true;
  }

  if (url.pathname === '/api/students/me' && req.method === 'GET') {
    const authorized = authorizeRoles(
      req,
      res,
      'admin',
      'moderator',
      'faculty',
      'student',
      'anonymous'
    );
    if (!authorized) return true;

    const rows = await findOwnStudentRecords(authorized);
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ student: rows[0] || null, students: rows }));
    return true;
  }

  if (url.pathname === '/api/students/check-exists' && req.method === 'GET') {
    const authorized = authorizeRoles(
      req,
      res,
      'admin',
      'moderator',
      'faculty',
      'student',
      'anonymous'
    );
    if (!authorized) return true;

    const titlePrefix = String(url.searchParams.get('title_prefix') || '').trim();
    const firstName = String(url.searchParams.get('first_name') || '').trim();
    const lastName = String(url.searchParams.get('last_name') || '').trim();
    const normalizedPhone = String(url.searchParams.get('phone') || '').replace(/\D/g, '');

    if (!firstName || normalizedPhone.length < 7) {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ exists: false, student: null }));
      return true;
    }

    const tables = await getSatelliteTables(pool);
    const { selectColumns, fromJoins } = buildStudentProjection(tables);

    const matchRes = await pool.query(
      `SELECT ${selectColumns}
       ${fromJoins}
       WHERE s.deleted_at IS NULL
         AND LOWER(TRIM(COALESCE(s.first_name, ''))) = LOWER($1)
         AND ($2 = '' OR LOWER(TRIM(COALESCE(s.last_name, ''))) = LOWER($2))
         AND ($3 = '' OR LOWER(TRIM(COALESCE(s.title_prefix, ''))) = LOWER($3))
         AND regexp_replace(COALESCE(s.phone, ''), '\\D', '', 'g') = $4
       ORDER BY s.id DESC
       LIMIT 1`,
      [firstName, lastName, titlePrefix, normalizedPhone]
    );

    if (matchRes.rows.length === 0) {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ exists: false, student: null }));
      return true;
    }

    const [enriched] = await enrichStudentsWithStatus(matchRes.rows);
    const isStaff = hasBrowseAllAccess(authorized);
    const actorUserId = Number(authorized.userId) || 0;
    const authEmail = String(authorized.email || '').trim().toLowerCase();
    const ownsRecord =
      (actorUserId && Number(enriched.created_by_user_id) === actorUserId) ||
      (authEmail && String(enriched.email || '').trim().toLowerCase() === authEmail);

    const safeStudent =
      isStaff || ownsRecord
        ? enriched
        : {
            id: enriched.id,
            title_prefix: enriched.title_prefix,
            first_name: enriched.first_name,
            last_name: enriched.last_name,
            course: enriched.course,
            batch: enriched.batch,
          };

    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ exists: true, student: safeStudent }));
    return true;
  }

  if (url.pathname === '/api/students' && req.method === 'POST') {
    const authorized = authorizeRoles(
      req,
      res,
      'admin',
      'moderator',
      'faculty',
      'student',
      'anonymous'
    );
    if (!authorized) return true;

    const { data, files } = await parseStudentPayload();
    const actorUserId = Number(authorized.userId) || null;
    const canEditOffice = canManageOfficeUse(authorized);

    const courseRef = await resolveCourseRef(pool, data.course, data.course_id ?? null);
    const courseCode = courseRef.code || String(data.course || '').trim();
    const isExtended = requiresExtendedDetails(courseCode);

    const rawBatchInput = String(data.batch || '').trim();
    const batchRef = isExtended
      ? { id: null, label: '', isClosed: false }
      : await resolveBatchRef(pool, rawBatchInput, data.batch_id ?? null);

    const validationError = validateStudentMandatoryFields(
      { ...data, course: courseCode, batch: batchRef.label || rawBatchInput },
      files,
      null,
      batchRef.isClosed
    );
    if (validationError) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: validationError }));
      return true;
    }

    const titlePrefix = String(data.title_prefix || '').trim();
    const firstName = String(data.first_name || '').trim();
    const lastName = String(data.last_name || '').trim();
    const normalizedPhone = String(data.phone || '').replace(/\D/g, '');

    if (firstName && normalizedPhone.length >= 7) {
      const dupRows = await pool.query(
        `SELECT s.id
         FROM public.students s
         WHERE s.deleted_at IS NULL
           AND LOWER(TRIM(COALESCE(s.first_name, ''))) = LOWER($1)
           AND ($2 = '' OR LOWER(TRIM(COALESCE(s.last_name, ''))) = LOWER($2))
           AND ($3 = '' OR LOWER(TRIM(COALESCE(s.title_prefix, ''))) = LOWER($3))
           AND regexp_replace(COALESCE(s.phone, ''), '\\D', '', 'g') = $4
         ORDER BY s.id DESC
         LIMIT 1`,
        [firstName, lastName, titlePrefix, normalizedPhone]
      );

      if (dupRows.rows[0]) {
        const existingFull = await fetchStudentByIdNormalized(pool, dupRows.rows[0].id);
        const [enrichedExisting] = await enrichStudentsWithStatus(existingFull);
        res.writeHead(409, { 'Content-Type': 'application/json' });
        res.end(
          JSON.stringify({
            error: 'A student profile with this name and phone number already exists.',
            existingStudent: enrichedExisting || null,
          })
        );
        return true;
      }
    }

    const ext = normalizeExtendedFields({ ...data, course: courseCode });
    const office = canEditOffice
      ? normalizeOfficeUseFields(data, true, null)
      : {
          office_application_received: null,
          office_application_fee_received: null,
          office_photograph_received: null,
          office_reviewed_by: null,
          office_decision: 'Pending',
          office_decision_date: null,
          office_remarks: null,
        };

    const photoUrl =
      resolveUploadedFileUrl(files.photo?.[0]) ||
      data.photo_url ||
      data.photoUrl ||
      null;
    const aadharUrl =
      resolveUploadedFileUrl(files.aadhar_card?.[0]) ||
      data.aadhar_card_url ||
      null;
    const eduDocUrl =
      resolveUploadedFileUrl(files.education_document?.[0]) ||
      data.education_doc_url ||
      null;

    const interestJson = formatInterestForDb(data.interest);
    const cleanEmail =
      data.email !== undefined && String(data.email || '').trim() !== ''
        ? String(data.email).trim()
        : null;

    // Always start new submissions (including anonymous/guest) in PENDING_ADMISSION
    const statusRow = await resolveAdmissionStatusRow({ statusCode: 'PENDING_ADMISSION' });

    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await setAuditActor(client, actorUserId);

      const createdStudent = await executeWithRollNoRetry(
        async () => {
          const insRes = await client.query(
            `INSERT INTO public.students (
               title_prefix, first_name, last_name, phone, email,
               course_id, batch_id, roll_no,
               date_of_birth, mother_tongue, other_languages, gender,
               nationality, occupation, how_did_you_know_cbc,
               photo_url, aadhar_card_url, education_doc_url,
               is_batch_admitted, admission_status_id, status_remarks,
               created_by_user_id, updated_by_user_id
             )
             VALUES (
               $1, $2, $3, $4, $5,
               $6, $7, NULL,
               $8, $9, $10, $11,
               $12, $13, $14,
               $15, $16, $17,
               $18, $19, $20,
               $21, $21
             )
             RETURNING id, admission_status_id, created_at;`,
            [
              titlePrefix || null,
              firstName,
              lastName || null,
              String(data.phone || '').trim(),
              cleanEmail,
              courseRef.id ?? null,
              isExtended ? null : batchRef.id ?? null,
              ext.date_of_birth,
              ext.mother_tongue,
              ext.other_languages,
              ext.gender,
              ext.nationality,
              ext.occupation,
              ext.how_did_you_know_cbc,
              photoUrl,
              aadharUrl,
              eduDocUrl,
              false,
              statusRow?.id ?? null,
              String(data.status_remarks || ''),
              actorUserId,
            ]
          );

          const createdRow = insRes.rows[0];
          const explicitRollNo =
            data.roll_no !== undefined && String(data.roll_no).trim()
              ? String(data.roll_no).trim()
              : null;
          const computedRollNo =
            explicitRollNo ||
            buildStudentRollNo({
              studentId: createdRow.id,
              courseCode,
              batchLabel: batchRef.label || rawBatchInput,
              year: createdRow.created_at
                ? new Date(createdRow.created_at).getFullYear()
                : new Date().getFullYear(),
            });

          if (computedRollNo) {
            await client.query(
              `UPDATE public.students
               SET roll_no = $1, updated_by_user_id = $2
               WHERE id = $3`,
              [computedRollNo, actorUserId, createdRow.id]
            );
          }

          return createdRow;
        },
        5,
        client
      );

      await syncStudentNormalizedChildren(client, createdStudent.id, {
        address: {
          permanent_address: ext.permanent_address,
          town: ext.town,
          city: ext.city,
          district: String(data.district || '').trim() || null,
          state: ext.state,
          country: ext.country,
          pin_code: ext.pin_code,
        },
        interestJson,
        qualificationsJson: ext.qualifications,
        familyProfile: isExtended
          ? {
              marital_status: ext.marital_status,
              children_count: ext.children_count,
              father_name: ext.father_name || '',
              mother_name: ext.mother_name || '',
              spouse_name: ext.spouse_name || '',
              spouse_occupation: ext.spouse_occupation || '',
            }
          : null,
        officeReview: canEditOffice ? office : null,
        actorUserId,
      });

      if (statusRow?.id) {
        await appendStatusHistorySafely(client, {
          studentId: createdStudent.id,
          fromStatusId: null,
          toStatusId: statusRow.id,
          changedBy: authorized.email || authorized.role || 'Applicant',
          remarks: 'Submitted application (Pending Admission)',
        });
      }

      await client.query('COMMIT');

      const refreshed = await fetchStudentByIdNormalized(client, createdStudent.id);
      const [enriched] = await enrichStudentsWithStatus(refreshed);

      res.writeHead(201, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(enriched || createdStudent));
      return true;
    } catch (err) {
      await client.query('ROLLBACK').catch(() => {});
      throw err;
    } finally {
      client.release();
    }
  }

  const putMatch = url.pathname.match(/^\/api\/students\/(\d+)$/);
  if (putMatch && req.method === 'PUT') {
    const authorized = authorizeRoles(
      req,
      res,
      'admin',
      'moderator',
      'faculty',
      'student',
      'anonymous'
    );
    if (!authorized) return true;

    const studentId = parsePositiveStudentId(putMatch[1]);
    if (!studentId) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Invalid student ID.' }));
      return true;
    }

    const { data, files } = await parseStudentPayload();
    const actorUserId = Number(authorized.userId) || null;
    const isStaff = hasBrowseAllAccess(authorized);
    const canEditOffice = canManageOfficeUse(authorized);

    const existingRows = await fetchStudentByIdNormalized(pool, studentId);
    const existing = existingRows[0];
    if (!existing) {
      res.writeHead(404, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Student record not found.' }));
      return true;
    }

    const authEmail = String(authorized.email || '').trim().toLowerCase();
    const ownsRecord =
      (actorUserId && Number(existing.created_by_user_id) === actorUserId) ||
      (authEmail && String(existing.email || '').trim().toLowerCase() === authEmail);

    if (!isStaff && !ownsRecord) {
      res.writeHead(403, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'You can only update your own student record.' }));
      return true;
    }

    const lifecycle = await checkStudentLifecycleStatus(studentId);
    if (!isStaff && lifecycle?.is_read_only) {
      res.writeHead(423, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          error: `Profile is locked in read-only mode (${lifecycle.label_en || 'Read Only'}).`,
        })
      );
      return true;
    }

    const mergedForValidation = {
      ...existing,
      ...data,
      qualifications: data.qualifications ?? existing.qualifications,
    };

    const nextFirstName = String(
      mergedForValidation.first_name ?? existing.first_name ?? ''
    ).trim();
    if (!nextFirstName || nextFirstName.length < 2) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'First Name is mandatory.' }));
      return true;
    }

    const courseRef = await resolveCourseRef(
      pool,
      data.course ?? existing.course,
      data.course_id ?? existing.course_id
    );
    const isExtended = requiresExtendedDetails(courseRef.code || data.course || existing.course);

    const rawBatchInput =
      data.batch !== undefined ? String(data.batch || '').trim() : String(existing.batch || '').trim();
    const batchRef = isExtended
      ? { id: null, label: '', isClosed: false }
      : await resolveBatchRef(pool, rawBatchInput, data.batch_id ?? null);

    if (!isExtended && batchRef.isClosed && batchRef.id !== existing.batch_id) {
      res.writeHead(409, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: `${batchRef.label || rawBatchInput} is closed/blocked.` }));
      return true;
    }

    const ext = normalizeExtendedFields(mergedForValidation);
    const office = normalizeOfficeUseFields(data, canEditOffice, existing);

    const photoUrl =
      resolveUploadedFileUrl(files.photo?.[0]) ||
      data.photo_url ||
      data.photoUrl ||
      existing.photo_url ||
      null;
    const aadharUrl =
      resolveUploadedFileUrl(files.aadhar_card?.[0]) ||
      data.aadhar_card_url ||
      existing.aadhar_card_url ||
      null;
    const eduDocUrl =
      resolveUploadedFileUrl(files.education_document?.[0]) ||
      data.education_doc_url ||
      existing.education_doc_url ||
      null;

    const interestJson = data.interest !== undefined ? formatInterestForDb(data.interest) : null;

    const nextEmail =
      data.email !== undefined && String(data.email || '').trim() !== ''
        ? String(data.email).trim()
        : existing.email || null;

    let nextStatusRow = null;
    if (isStaff && (data.admission_status_id || data.admission_status_code || data.status_code)) {
      nextStatusRow = await resolveAdmissionStatusRow({
        statusId: data.admission_status_id,
        statusCode: data.admission_status_code || data.status_code,
      });
    }

    const nextBatchAdmitted = isExtended
      ? false
      : isStaff && data.is_batch_admitted !== undefined
        ? Boolean(data.is_batch_admitted === true || String(data.is_batch_admitted) === 'true')
        : Boolean(existing.is_batch_admitted);

    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await setAuditActor(client, actorUserId);

      const updatedStudent = await executeWithRollNoRetry(
        async () => {
          const nextRollNo =
            data.roll_no !== undefined && String(data.roll_no).trim()
              ? String(data.roll_no).trim()
              : existing.roll_no || null;

          const resUpdate = await client.query(
            `UPDATE public.students
             SET title_prefix         = $1,
                 first_name           = $2,
                 last_name            = $3,
                 phone                = $4,
                 email                = $5,
                 course_id            = $6,
                 batch_id             = $7,
                 roll_no              = $8,
                 date_of_birth        = $9,
                 mother_tongue        = $10,
                 other_languages      = $11,
                 gender               = $12,
                 nationality          = $13,
                 occupation           = $14,
                 how_did_you_know_cbc = $15,
                 photo_url            = $16,
                 aadhar_card_url      = $17,
                 education_doc_url    = $18,
                 is_batch_admitted    = $19,
                 admission_status_id  = COALESCE($20, admission_status_id),
                 status_remarks       = COALESCE($21, status_remarks),
                 updated_at           = NOW(),
                 updated_by_user_id   = $22
             WHERE id = $23 AND deleted_at IS NULL
             RETURNING id, admission_status_id;`,
            [
              String(data.title_prefix ?? existing.title_prefix ?? '').trim() || null,
              nextFirstName,
              String(data.last_name ?? existing.last_name ?? '').trim() || null,
              String(data.phone ?? existing.phone ?? '').trim(),
              nextEmail,
              courseRef.id ?? existing.course_id ?? null,
              isExtended ? null : batchRef.id ?? existing.batch_id ?? null,
              nextRollNo,
              ext.date_of_birth,
              ext.mother_tongue,
              ext.other_languages,
              ext.gender,
              ext.nationality,
              ext.occupation,
              ext.how_did_you_know_cbc,
              photoUrl,
              aadharUrl,
              eduDocUrl,
              nextBatchAdmitted,
              nextStatusRow?.id ?? null,
              data.status_remarks !== undefined ? String(data.status_remarks || '') : null,
              actorUserId,
              studentId,
            ]
          );
          return resUpdate.rows[0];
        },
        5,
        client
      );

      await syncStudentNormalizedChildren(client, studentId, {
        address: {
          permanent_address: ext.permanent_address,
          town: ext.town,
          city: ext.city,
          district: String(data.district ?? existing.district ?? '').trim() || null,
          state: ext.state,
          country: ext.country,
          pin_code: ext.pin_code,
        },
        interestJson,
        qualificationsJson: ext.qualifications,
        familyProfile: isExtended
          ? {
              marital_status: ext.marital_status,
              children_count: ext.children_count,
              father_name: ext.father_name || existing.father_name || '',
              mother_name: ext.mother_name || existing.mother_name || '',
              spouse_name: ext.spouse_name || existing.spouse_name || '',
              spouse_occupation: ext.spouse_occupation || existing.spouse_occupation || '',
            }
          : null,
        officeReview: canEditOffice ? office : null,
        actorUserId,
      });

      if (nextStatusRow && Number(nextStatusRow.id) !== Number(existing.admission_status_id)) {
        await appendStatusHistorySafely(client, {
          studentId,
          fromStatusId: existing.admission_status_id,
          toStatusId: nextStatusRow.id,
          changedBy: authorized.email || authorized.role || 'Staff',
          remarks: String(data.status_remarks || office.office_remarks || ''),
        });
      }

      await client.query('COMMIT');

      const refreshed = await fetchStudentByIdNormalized(client, studentId);
      const [enriched] = await enrichStudentsWithStatus(refreshed);

      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(enriched || updatedStudent));
      return true;
    } catch (err) {
      await client.query('ROLLBACK').catch(() => {});
      throw err;
    } finally {
      client.release();
    }
  }

  // =========================================================================
  // DELETE /api/students/:id
  // Soft-deletes a student record inside a PostgreSQL transaction with audit
  // actor context so deleted rows remain excluded from active directory queries.
  // =========================================================================
  const deleteMatch = url.pathname.match(/^\/api\/students\/(\d+)$/);
  if (deleteMatch && req.method === 'DELETE') {
    // Enforce admin-only access for destructive student deletion.
    const authorized = authorizeRoles(req, res, 'admin');
    if (!authorized) return true;

    // Validate that the URL path parameter is a positive integer ID.
    const studentId = parsePositiveStudentId(deleteMatch[1]);
    if (!studentId) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Invalid student ID.' }));
      return true;
    }

    const actorUserId = Number(authorized.userId) || null;
    const client = await pool.connect();

    try {
      await client.query('BEGIN');

      // Record the acting admin user ID for database audit triggers.
      await setAuditActor(client, actorUserId);

      // Perform a soft delete so historical references stay intact.
      const delRes = await client.query(
        `UPDATE public.students
         SET deleted_at = NOW(),
             deleted_by_user_id = $1,
             updated_at = NOW(),
             updated_by_user_id = $1
         WHERE id = $2
           AND deleted_at IS NULL
         RETURNING id;`,
        [actorUserId, studentId]
      );

      // Return 404 if no active student matched the requested ID.
      if (delRes.rows.length === 0) {
        await client.query('ROLLBACK');
        res.writeHead(404, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Student record not found.' }));
        return true;
      }

      await client.query('COMMIT');

      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          success: true,
          deleted: true,
          id: delRes.rows[0].id,
        })
      );
      return true;
    } catch (err) {
      // Roll back safely if any statement or audit trigger fails.
      await client.query('ROLLBACK').catch(() => {});
      throw err;
    } finally {
      // Always release the pooled PostgreSQL client back to the pool.
      client.release();
    }
  }

  return false;
};

module.exports = {
  handleStudentRoutes,
  STUDENT_SELECT_COLUMNS,
  STUDENT_FROM_JOINS,
};