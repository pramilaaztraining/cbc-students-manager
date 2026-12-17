/**
 * ============================================================================
 * @file backend/feePayments.js
 * @description 4-Semester Course Fee, Installment History & Master Curriculum APIs.
 *              - Works cleanly with native Node `http` (`url` + `parseBody`) as
 *                well as Express-style `req.query` / `req.body` callers.
 *              - Keeps `M.Min / M.Div` grouped together (`mdiv`) and `M.Th`
 *                on its own separate track (`mth`).
 * ============================================================================
 */

const { pool } = require('./db');
const { authorizeRoles } = require('./auth');

const APPLICATION_ADMISSION_FEE = 1000;
const MONTHLY_TUITION_FEE = 500;
const COURSE_MONTHS = 20;
const UNIFORM_GRAD_CERT_MEMO_FEE = 5000;
const UNIFORM_TOTAL_COURSE_FEE =
  APPLICATION_ADMISSION_FEE + MONTHLY_TUITION_FEE * COURSE_MONTHS + UNIFORM_GRAD_CERT_MEMO_FEE;

const GRADUATION_CERT_MEMO_FEE = {
  'BTC': 0,
  'D.Th': UNIFORM_GRAD_CERT_MEMO_FEE,
  'B.Th': UNIFORM_GRAD_CERT_MEMO_FEE,
  'M.Min / M.Div': UNIFORM_GRAD_CERT_MEMO_FEE,
  'M.Min': UNIFORM_GRAD_CERT_MEMO_FEE,
  'M.Div': UNIFORM_GRAD_CERT_MEMO_FEE,
  'M.Th': UNIFORM_GRAD_CERT_MEMO_FEE,
};

const DEFAULT_4_SEM_FEES = {
  'BTC': { totalCourseFee: 0, installmentsPerSem: 1 },
  'D.Th': { totalCourseFee: UNIFORM_TOTAL_COURSE_FEE, installmentsPerSem: 5 },
  'B.Th': { totalCourseFee: UNIFORM_TOTAL_COURSE_FEE, installmentsPerSem: 5 },
  'M.Min / M.Div': { totalCourseFee: UNIFORM_TOTAL_COURSE_FEE, installmentsPerSem: 5 },
  'M.Div': { totalCourseFee: UNIFORM_TOTAL_COURSE_FEE, installmentsPerSem: 5 },
  'M.Min': { totalCourseFee: UNIFORM_TOTAL_COURSE_FEE, installmentsPerSem: 5 },
  'M.Th': { totalCourseFee: UNIFORM_TOTAL_COURSE_FEE, installmentsPerSem: 5 },
};

function extractQueryParams(req, url) {
  if (req && req.query && typeof req.query === 'object') {
    return req.query;
  }
  const obj = {};
  if (url && url.searchParams) {
    for (const [k, v] of url.searchParams.entries()) {
      obj[k] = v;
    }
  }
  return obj;
}

async function extractJsonBody(req, parseBody) {
  if (req && req.body && typeof req.body === 'object') {
    return req.body;
  }
  if (typeof parseBody === 'function') {
    return parseBody(req);
  }
  return {};
}

function writeResponse(res, statusCode, payload) {
  if (typeof res.status === 'function' && typeof res.json === 'function') {
    return res.status(statusCode).json(payload);
  }
  if (!res.headersSent) {
    res.writeHead(statusCode, { 'Content-Type': 'application/json' });
  }
  res.end(JSON.stringify(payload));
}

function getCourseFeePreset(course) {
  const raw = String(course || '').trim();
  if (DEFAULT_4_SEM_FEES[raw]) return DEFAULT_4_SEM_FEES[raw];

  const compact = raw.toUpperCase().replace(/\s+/g, '');
  if (compact === 'BTC') {
    return { totalCourseFee: 0, installmentsPerSem: 1 };
  }
  return { totalCourseFee: UNIFORM_TOTAL_COURSE_FEE, installmentsPerSem: 5 };
}

function splitTotalAcrossSemesters(totalCourseFee, semesterCount = 4) {
  const total = Math.max(0, Math.round(Number(totalCourseFee) || 0));
  const count = Math.max(1, Number(semesterCount) || 4);
  const base = Math.floor(total / count);
  const remainder = total % count;

  return Array.from({ length: count }, (_, idx) => ({
    semester_number: idx + 1,
    amount: base + (idx < remainder ? 1 : 0),
  }));
}

async function recalculateSemesterFee(client, semesterFeeId) {
  const feeRes = await client.query(`SELECT * FROM student_semester_fees WHERE id = $1`, [
    semesterFeeId,
  ]);
  if (feeRes.rows.length === 0) return null;

  const fee = feeRes.rows[0];
  const instRes = await client.query(
    `SELECT COALESCE(SUM(amount), 0) AS total_paid, COUNT(*)::int AS paid_count
     FROM student_fee_installments
     WHERE semester_fee_id = $1 AND COALESCE(status, 'Paid') = 'Paid'`,
    [semesterFeeId]
  );

  const totalFee = Number(fee.total_fee) || 0;
  const totalInstallments = Number(fee.total_installments) || 1;
  const amountPaid = Number(instRes.rows[0].total_paid) || 0;
  const installmentsPaid = Number(instRes.rows[0].paid_count) || 0;

  const pendingFee = Math.max(0, Number((totalFee - amountPaid).toFixed(2)));
  const installmentsPending =
    pendingFee === 0 ? 0 : Math.max(0, totalInstallments - installmentsPaid);

  let status = 'Pending';
  if (totalFee > 0 && pendingFee === 0) status = 'Paid';
  else if (amountPaid > 0) status = 'Partial';

  const updated = await client.query(
    `UPDATE student_semester_fees
     SET amount_paid = $1,
         pending_fee = $2,
         installments_paid = $3,
         installments_pending = $4,
         status = $5,
         updated_at = CURRENT_TIMESTAMP
     WHERE id = $6
     RETURNING *`,
    [amountPaid, pendingFee, installmentsPaid, installmentsPending, status, semesterFeeId]
  );

  return updated.rows[0];
}

async function getSemesterFees(req, res, url) {
  const authorized = authorizeRoles(req, res, 'admin', 'faculty', 'student', 'anonymous');
  if (!authorized) return;

  try {
    const { batch, semester, studentId, course } = extractQueryParams(req, url);
    const conditions = [];
    const params = [];

    if (authorized.role === 'student') {
      params.push(authorized.userId || 0);
      params.push(authorized.email || '');
      conditions.push(
        `(s.created_by_user_id = $${params.length - 1} OR ($${params.length} <> '' AND LOWER(TRIM(s.email)) = LOWER(TRIM($${params.length}))))`
      );
    } else if (authorized.role === 'anonymous') {
      params.push(authorized.userId || 0);
      conditions.push(`s.created_by_user_id = $${params.length}`);
    }

    if (batch) {
      params.push(batch);
      conditions.push(`s.batch = $${params.length}`);
    }
    if (course) {
      params.push(course);
      conditions.push(`s.course = $${params.length}`);
    }
    if (semester) {
      const semNum = Number(semester);
      if (!Number.isInteger(semNum) || semNum < 1) {
        return writeResponse(res, 400, { success: false, message: 'Invalid semester filter.' });
      }
      params.push(semNum);
      conditions.push(`f.semester_number = $${params.length}`);
    }
    if (studentId) {
      const stuId = Number(studentId);
      if (!Number.isInteger(stuId) || stuId < 1) {
        return writeResponse(res, 400, { success: false, message: 'Invalid studentId filter.' });
      }
      params.push(stuId);
      conditions.push(`f.student_id = $${params.length}`);
    }

    const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

    const feesQuery = await pool.query(
      `SELECT
         f.*,
         s.roll_no,
         TRIM(CONCAT_WS(' ', s.title_prefix, s.first_name, s.last_name)) AS student_name,
         s.course,
         s.batch,
         s.phone
       FROM student_semester_fees f
       JOIN students s ON s.id = f.student_id
       ${whereClause}
       ORDER BY s.first_name ASC, f.semester_number ASC`,
      params
    );

    const feeIds = feesQuery.rows.map((r) => Number(r.id)).filter((id) => Number.isInteger(id));
    const installmentsByFeeId = {};

    if (feeIds.length > 0) {
      const instQuery = await pool.query(
        `SELECT * FROM student_fee_installments
         WHERE semester_fee_id = ANY($1::int[])
         ORDER BY semester_number ASC, installment_no ASC, id ASC`,
        [feeIds]
      );

      for (const row of instQuery.rows) {
        if (!installmentsByFeeId[row.semester_fee_id]) {
          installmentsByFeeId[row.semester_fee_id] = [];
        }
        installmentsByFeeId[row.semester_fee_id].push(row);
      }
    }

    const records = feesQuery.rows.map((row) => ({
      ...row,
      installments: installmentsByFeeId[row.id] || [],
    }));

    return writeResponse(res, 200, { success: true, records });
  } catch (err) {
    console.error('getSemesterFees error:', err);
    return writeResponse(res, 500, { success: false, message: 'Failed to load semester fees.' });
  }
}

async function upsertSemesterFeePlan(req, res, _url, parseBody) {
  const authorized = authorizeRoles(req, res, 'admin', 'faculty');
  if (!authorized) return;

  const client = await pool.connect();
  try {
    const body = await extractJsonBody(req, parseBody);
    const { student_id, semester_number, academic_year, total_fee, total_installments } = body;
    const stuId = Number(student_id);
    const semNo = Number(semester_number);
    const feeTotal = Number(total_fee);
    const instTotal = Number(total_installments);

    if (
      !Number.isInteger(stuId) ||
      stuId < 1 ||
      !Number.isInteger(semNo) ||
      semNo < 1 ||
      semNo > 12 ||
      !(feeTotal > 0) ||
      !Number.isInteger(instTotal) ||
      instTotal < 1
    ) {
      return writeResponse(res, 400, {
        success: false,
        message: 'Student, semester (1-12), valid total fee, and total installments (>= 1) are required.',
      });
    }

    await client.query('BEGIN');
    const upsertRes = await client.query(
      `INSERT INTO student_semester_fees
        (student_id, semester_number, academic_year, total_fee, total_installments, pending_fee, installments_pending)
       VALUES ($1, $2, $3, $4, $5, $4, $5)
       ON CONFLICT (student_id, semester_number)
       DO UPDATE SET
         academic_year = EXCLUDED.academic_year,
         total_fee = EXCLUDED.total_fee,
         total_installments = EXCLUDED.total_installments,
         updated_at = CURRENT_TIMESTAMP
       RETURNING id`,
      [stuId, semNo, academic_year || '2026-27', feeTotal, instTotal]
    );

    const updatedRecord = await recalculateSemesterFee(client, upsertRes.rows[0].id);
    await client.query('COMMIT');
    return writeResponse(res, 200, { success: true, record: updatedRecord });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('upsertSemesterFeePlan error:', err);
    return writeResponse(res, 500, { success: false, message: 'Failed to save semester fee plan.' });
  } finally {
    client.release();
  }
}

async function seedFourSemesterPlan(req, res, _url, parseBody) {
  const authorized = authorizeRoles(req, res, 'admin', 'faculty');
  if (!authorized) return;

  const client = await pool.connect();
  try {
    const body = await extractJsonBody(req, parseBody);
    const {
      student_id,
      academic_year = '2026-27',
      total_course_fee,
      per_semester_fee,
      semester_fees,
      installments_per_sem,
    } = body;

    const stuId = Number(student_id);
    if (!Number.isInteger(stuId) || stuId < 1) {
      return writeResponse(res, 400, { success: false, message: 'Valid student_id is required.' });
    }

    const stRes = await client.query(`SELECT id, course FROM students WHERE id = $1`, [stuId]);
    if (stRes.rows.length === 0) {
      return writeResponse(res, 404, { success: false, message: 'Student not found.' });
    }

    const courseKey = stRes.rows[0].course || 'D.Th';
    const preset = getCourseFeePreset(courseKey);

    if (preset.totalCourseFee === 0 && !(Number(total_course_fee) > 0)) {
      return writeResponse(res, 400, {
        success: false,
        message: `${courseKey} is a tuition-free course and does not require a semester fee schedule.`,
      });
    }

    const instCount =
      Number(installments_per_sem) >= 1 ? Number(installments_per_sem) : preset.installmentsPerSem;

    let splits;
    if (Array.isArray(semester_fees) && semester_fees.length === 4) {
      splits = semester_fees.map((item, idx) => ({
        semester_number: Number(item.semester_number) || idx + 1,
        amount: Math.max(0, Number(item.amount) || 0),
      }));
    } else if (Number(total_course_fee) > 0) {
      splits = splitTotalAcrossSemesters(Number(total_course_fee), 4);
    } else if (Number(per_semester_fee) > 0) {
      splits = [1, 2, 3, 4].map((sem) => ({
        semester_number: sem,
        amount: Number(per_semester_fee),
      }));
    } else {
      splits = splitTotalAcrossSemesters(preset.totalCourseFee, 4);
    }

    await client.query('BEGIN');
    for (const item of splits) {
      const ins = await client.query(
        `INSERT INTO student_semester_fees
          (student_id, semester_number, academic_year, total_fee, total_installments, pending_fee, installments_pending)
         VALUES ($1, $2, $3, $4, $5, $4, $5)
         ON CONFLICT (student_id, semester_number)
         DO UPDATE SET
           academic_year = EXCLUDED.academic_year,
           total_fee = EXCLUDED.total_fee,
           total_installments = EXCLUDED.total_installments
         RETURNING id`,
        [stuId, item.semester_number, academic_year, item.amount, instCount]
      );
      await recalculateSemesterFee(client, ins.rows[0].id);
    }
    await client.query('COMMIT');

    return writeResponse(res, 200, { success: true, message: '4-Semester fee plan saved.' });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('seedFourSemesterPlan error:', err);
    return writeResponse(res, 500, { success: false, message: 'Failed to save 4-semester plan.' });
  } finally {
    client.release();
  }
}

async function recordInstallmentPayment(req, res, _url, parseBody) {
  const authorized = authorizeRoles(req, res, 'admin', 'faculty', 'student');
  if (!authorized) return;

  const client = await pool.connect();
  try {
    const body = await extractJsonBody(req, parseBody);
    const {
      semester_fee_id,
      amount,
      payment_mode,
      transaction_ref,
      payment_date,
      remarks,
      recorded_by,
      fee_category = 'Course Fee',
      status = 'Paid',
    } = body;

    const feeId = Number(semester_fee_id);
    const payAmount = Number(amount);

    if (!Number.isInteger(feeId) || feeId < 1 || !(payAmount > 0)) {
      return writeResponse(res, 400, {
        success: false,
        message: 'Semester fee record and valid payment amount (> 0) are required.',
      });
    }

    const effectiveStatus = authorized.role === 'student' ? 'Pending' : status;

    await client.query('BEGIN');

    const feeRes = await client.query(
      `SELECT * FROM student_semester_fees WHERE id = $1 FOR UPDATE`,
      [feeId]
    );
    if (feeRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return writeResponse(res, 404, { success: false, message: 'Semester fee record not found.' });
    }

    const fee = feeRes.rows[0];

    if (payAmount > Number(fee.pending_fee)) {
      await client.query('ROLLBACK');
      return writeResponse(res, 400, {
        success: false,
        message: `Payment amount (Rs. ${payAmount}) exceeds pending fee (Rs. ${fee.pending_fee}).`,
      });
    }

    const countRes = await client.query(
      `SELECT COALESCE(MAX(installment_no), 0)::int AS max_no
       FROM student_fee_installments
       WHERE semester_fee_id = $1`,
      [fee.id]
    );
    const nextInstallmentNo = Number(countRes.rows[0].max_no) + 1;

    await client.query(
      `INSERT INTO student_fee_installments
        (semester_fee_id, student_id, semester_number, installment_no, amount, payment_mode, transaction_ref, payment_date, remarks, recorded_by, fee_category, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
      [
        fee.id,
        fee.student_id,
        fee.semester_number,
        nextInstallmentNo,
        payAmount,
        payment_mode || 'UPI / PhonePe',
        transaction_ref || '',
        payment_date || new Date().toISOString().slice(0, 10),
        remarks || '',
        recorded_by || authorized.email || 'Admin',
        fee_category,
        effectiveStatus,
      ]
    );

    const updatedRecord = await recalculateSemesterFee(client, fee.id);
    await client.query('COMMIT');
    return writeResponse(res, 200, {
      success: true,
      status: effectiveStatus,
      record: updatedRecord,
    });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('recordInstallmentPayment error:', err);
    return writeResponse(res, 500, { success: false, message: 'Failed to record installment payment.' });
  } finally {
    client.release();
  }
}

function resolveCourseTrackKey(courseName) {
  const compact = String(courseName || '')
    .trim()
    .toUpperCase()
    .replace(/\s+/g, '');
  if (!compact) return null;
  if (compact === 'BTC') return 'btc';
  if (['D.TH', 'DTH', 'D.TH&B.TH', 'D.TH/B.TH'].includes(compact)) return 'dth';
  if (['B.TH', 'BTH'].includes(compact)) return 'bth';
  if (compact === 'M.TH' || compact === 'MTH') return 'mth';
  if (['M.MIN', 'M.DIV', 'M.MIN/M.DIV', 'M.DIV/M.MIN', 'M.MIN&M.DIV'].includes(compact)) {
    return 'mdiv';
  }
  return compact.toLowerCase();
}

function deriveSemesterNumber(sectionKey, semesterLabel) {
  const sec = String(sectionKey || '').trim().toLowerCase();
  if (sec === 'y1_s1') return 1;
  if (sec === 'y1_s2') return 2;
  if (sec === 'y2_s1') return 3;
  if (sec === 'y2_s2') return 4;

  const semMatch = String(semesterLabel || '').match(/(\d+)/);
  return semMatch ? Math.min(4, Math.max(1, Number(semMatch[1]))) : 1;
}

async function getCourseCurriculum(req, res, url) {
  try {
    const { course } = extractQueryParams(req, url);
    const params = [];
    let where = 'WHERE COALESCE(cs.is_active, TRUE) = TRUE';

    if (course) {
      const trackKey = resolveCourseTrackKey(course);
      params.push(trackKey);
      where += ' AND LOWER(TRIM(cs.track_key)) = $1';
    }

    const result = await pool.query(
      `SELECT
         cs.id,
         COALESCE($2::text, c.course_name, cs.track_key) AS course,
         cs.track_key,
         cs.section_key,
         cs.subject_key,
         cs.subject_name,
         cs.semester,
         cs.credit_hours,
         cs.display_order
       FROM public.course_subjects cs
       LEFT JOIN public.courses c ON c.track_key = cs.track_key
       ${where}
       ORDER BY cs.track_key ASC, cs.display_order ASC, cs.id ASC`,
      course ? [params[0], String(course).trim()] : [null]
    );

    const subjects = result.rows.map((row) => ({
      ...row,
      semester_number: deriveSemesterNumber(row.section_key, row.semester),
      chapters_count: 8,
      assignments_count: 2,
      question_count: 15,
      duration_mins: 30,
      due_date: '2027-02-14',
    }));

    return writeResponse(res, 200, { success: true, subjects });
  } catch (err) {
    console.error('getCourseCurriculum error:', err);
    return writeResponse(res, 500, { success: false, message: 'Failed to load curriculum.' });
  }
}

module.exports = {
  APPLICATION_ADMISSION_FEE,
  MONTHLY_TUITION_FEE,
  GRADUATION_CERT_MEMO_FEE,
  getSemesterFees,
  upsertSemesterFeePlan,
  seedFourSemesterPlan,
  recordInstallmentPayment,
  getCourseCurriculum,
};