/**
 * ============================================================================
 * @file backend/feePayments.js
 * @description Database-driven course fee schedules, semester plans, and
 *              installment APIs. BTC has NO payment schedules; only Non-BTC
 *              courses have database-backed schedules.
 * ============================================================================
 */

const express = require('express');
const { pool } = require('./db');
const { authorizeRoles } = require('./auth');

const SCHEDULE_CACHE_TTL_MS = 60 * 1000;
let scheduleCache = { expiresAt: 0, rows: null };

function invalidateScheduleCache() {
  scheduleCache = { expiresAt: 0, rows: null };
}

function isBtcIdentifier(value) {
  const compact = String(value || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
  return (
    compact === 'BTC' ||
    compact.includes('BIBLETRAINING') ||
    compact.startsWith('BTC')
  );
}

function isFreeScheduleRow(row) {
  if (!row) return false;
  return (
    Boolean(row.is_free) ||
    isBtcIdentifier(row.course_code || row.course_name || row.track_key)
  );
}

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

async function getActiveAcademicYear(client = pool, fallback = '2026-27') {
  try {
    const { rows } = await client.query(
      `SELECT label
       FROM public.academic_years
       WHERE COALESCE(is_active, FALSE) = TRUE
       ORDER BY start_date DESC NULLS LAST, id DESC
       LIMIT 1`
    );
    return rows[0]?.label || fallback;
  } catch {
    return fallback;
  }
}

async function loadCourseFeeSchedules(client = pool, { forceRefresh = false } = {}) {
  const now = Date.now();
  if (!forceRefresh && scheduleCache.rows && scheduleCache.expiresAt > now) {
    return scheduleCache.rows;
  }

  const { rows } = await client.query(`
    SELECT
      cfs.id AS schedule_id,
      c.id AS course_id,
      c.course_name,
      c.title,
      c.subtitle,
      cfs.course_code,
      COALESCE(c.track_key, cfs.track_key) AS track_key,
      COALESCE(cfs.is_free, FALSE) AS is_free,
      COALESCE(cfs.currency, 'INR') AS currency,
      COALESCE(cfs.application_fee, 0)::numeric AS application_fee,
      COALESCE(cfs.monthly_tuition_fee, 0)::numeric AS monthly_tuition_fee,
      COALESCE(cfs.duration_months, 0)::int AS duration_months,
      COALESCE(cfs.graduation_fee, 0)::numeric AS graduation_fee,
      COALESCE(cfs.total_course_fee, 0)::numeric AS total_course_fee,
      COALESCE(cfs.semester_count, 4)::int AS semester_count,
      COALESCE(cfs.installments_per_sem, 1)::int AS installments_per_sem,
      cfs.effective_from,
      COALESCE(cfs.is_active, TRUE) AS is_active,
      cfs.updated_at
    FROM public.course_fee_schedules cfs
    JOIN public.courses c
      ON (
        cfs.course_id = c.id
        OR (
          cfs.course_id IS NULL
          AND LOWER(TRIM(COALESCE(cfs.track_key, ''))) = LOWER(TRIM(COALESCE(c.track_key, '')))
        )
      )
    WHERE COALESCE(cfs.is_active, TRUE) = TRUE
      AND COALESCE(c.is_active, TRUE) = TRUE
      AND (cfs.effective_from IS NULL OR cfs.effective_from <= CURRENT_DATE)
    ORDER BY c.display_order ASC, cfs.effective_from DESC NULLS LAST, cfs.id ASC
  `);

  const byCourseId = new Map();
  for (const row of rows) {
    if (!byCourseId.has(row.course_id)) {
      byCourseId.set(row.course_id, row);
    }
  }

  const deduped = Array.from(byCourseId.values());
  scheduleCache = { expiresAt: now + SCHEDULE_CACHE_TTL_MS, rows: deduped };
  return deduped;
}

function matchSchedule(schedules, identifier) {
  if (!identifier) return null;
  const needle = String(identifier).trim().toLowerCase();
  const compactNeedle = needle.replace(/[^a-z0-9]/g, '');

  return (
    schedules.find((s) => {
      const candidates = [s.course_name, s.course_code, s.track_key]
        .filter(Boolean)
        .map((v) => String(v).trim().toLowerCase());
      if (candidates.includes(needle)) return true;
      return candidates.some(
        (v) => v.replace(/[^a-z0-9]/g, '') === compactNeedle
      );
    }) || null
  );
}

function formatScheduleRow(row) {
  const totalFee = Number(row.total_course_fee) || 0;
  const semCount = Math.max(1, Number(row.semester_count) || 4);
  return {
    id: row.schedule_id,
    schedule_id: row.schedule_id,
    course_id: row.course_id,
    course_code: row.course_code,
    course_name: row.course_name,
    track_key: row.track_key,
    course: row.course_name,
    title: row.title,
    currency: row.currency,
    is_free: false,
    is_free_course: false,
    fee_exempt: false,
    application_fee: Number(row.application_fee) || 0,
    monthly_tuition_fee: Number(row.monthly_tuition_fee) || 0,
    duration_months: Number(row.duration_months) || 0,
    graduation_fee: Number(row.graduation_fee) || 0,
    total_course_fee: totalFee,
    semester_count: semCount,
    installments_per_sem: Number(row.installments_per_sem) || 1,
    semester_splits: splitTotalAcrossSemesters(totalFee, semCount),
    effective_from: row.effective_from,
  };
}

async function recalculateSemesterFee(client, semesterFeeId) {
  const feeRes = await client.query(
    `SELECT * FROM public.student_semester_fees
     WHERE id = $1 AND deleted_at IS NULL`,
    [semesterFeeId]
  );
  if (feeRes.rows.length === 0) return null;

  const fee = feeRes.rows[0];
  const instRes = await client.query(
    `SELECT COALESCE(SUM(amount), 0) AS total_paid, COUNT(*)::int AS paid_count
     FROM public.student_fee_installments
     WHERE semester_fee_id = $1
       AND deleted_at IS NULL
       AND LOWER(COALESCE(status, 'Paid')) IN ('paid', 'success', 'completed')`,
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
  if (totalFee === 0 && amountPaid === 0) status = 'Exempt';
  else if (pendingFee === 0) status = 'Paid';
  else if (amountPaid > 0) status = 'Partial';

  const updated = await client.query(
    `UPDATE public.student_semester_fees
     SET amount_paid = $1,
         pending_fee = $2,
         installments_paid = $3,
         installments_pending = $4,
         status = $5,
         updated_at = CURRENT_TIMESTAMP
     WHERE id = $6 AND deleted_at IS NULL
     RETURNING *`,
    [amountPaid, pendingFee, installmentsPaid, installmentsPending, status, semesterFeeId]
  );

  return updated.rows[0];
}

async function getCourseSchedules(req, res, url) {
  const authorized = authorizeRoles(req, res, 'admin', 'faculty', 'student', 'anonymous');
  if (!authorized) return;

  try {
    const { course } = extractQueryParams(req, url);
    if (course && isBtcIdentifier(course)) {
      return writeResponse(res, 200, {
        success: true,
        schedules: [],
        is_free_course: true,
        fee_exempt: true,
      });
    }

    const allSchedules = await loadCourseFeeSchedules(pool);
    const nonBtcSchedules = allSchedules.filter((row) => !isFreeScheduleRow(row));
    const formatted = nonBtcSchedules.map(formatScheduleRow);

    const schedules = course
      ? formatted.filter((s) => Boolean(matchSchedule([s], course)))
      : formatted;

    return writeResponse(res, 200, {
      success: true,
      schedules,
      is_free_course: false,
      fee_exempt: false,
    });
  } catch (err) {
    console.error('getCourseSchedules error:', err);
    return writeResponse(res, 500, { success: false, message: 'Failed to load course schedules.' });
  }
}

async function getSemesterFees(req, res, url) {
  const authorized = authorizeRoles(req, res, 'admin', 'faculty', 'student', 'anonymous');
  if (!authorized) return;

  try {
    const { batch, semester, studentId, course } = extractQueryParams(req, url);
    const schedules = await loadCourseFeeSchedules(pool);
    const nonBtcFormatted = schedules
      .filter((row) => !isFreeScheduleRow(row))
      .map(formatScheduleRow);
    const filteredSchedules = course
      ? nonBtcFormatted.filter((s) => Boolean(matchSchedule([s], course)))
      : nonBtcFormatted;

    if (course && !studentId) {
      const sched = matchSchedule(schedules, course);
      if (isFreeScheduleRow(sched) || isBtcIdentifier(course)) {
        return writeResponse(res, 200, {
          success: true,
          records: [],
          schedule: null,
          schedules: [],
          is_free_course: true,
          fee_exempt: true,
          message: 'BTC has no payment schedule or fees.',
        });
      }
    }

    let studentCourseInfo = null;
    if (studentId) {
      const stuId = Number(studentId);
      if (!Number.isInteger(stuId) || stuId < 1) {
        return writeResponse(res, 400, { success: false, message: 'Invalid studentId filter.' });
      }
      const stuRes = await pool.query(
        `SELECT s.id, s.email, s.created_by_user_id, s.course_id,
                c.course_name, c.track_key
         FROM public.students s
         LEFT JOIN public.courses c ON c.id = s.course_id
         WHERE s.id = $1 AND s.deleted_at IS NULL`,
        [stuId]
      );
      studentCourseInfo = stuRes.rows[0] || null;
      const sched =
        schedules.find((x) => x.course_id === studentCourseInfo?.course_id) ||
        matchSchedule(
          schedules,
          studentCourseInfo?.course_name || studentCourseInfo?.track_key || course
        );

      if (
        isFreeScheduleRow(sched) ||
        isBtcIdentifier(studentCourseInfo?.course_name || studentCourseInfo?.track_key || course)
      ) {
        return writeResponse(res, 200, {
          success: true,
          records: [],
          schedule: null,
          schedules: filteredSchedules,
          is_free_course: true,
          fee_exempt: true,
          message: 'BTC has no payment schedule or fees.',
        });
      }
    }

    const conditions = ['s.deleted_at IS NULL', 'f.deleted_at IS NULL'];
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
      conditions.push(`COALESCE(b.batch_name, b.batch_code) = $${params.length}`);
    }
    if (course) {
      params.push(course);
      conditions.push(`COALESCE(c.course_name, c.track_key) = $${params.length}`);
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
      params.push(Number(studentId));
      conditions.push(`f.student_id = $${params.length}`);
    }

    const whereClause = `WHERE ${conditions.join(' AND ')}`;

    const feesQuery = await pool.query(
      `SELECT
         f.*,
         s.roll_no,
         TRIM(CONCAT_WS(' ', s.title_prefix, s.first_name, s.last_name)) AS student_name,
         COALESCE(c.course_name, c.track_key) AS course,
         COALESCE(b.batch_name, b.batch_code) AS batch,
         s.phone
       FROM public.student_semester_fees f
       JOIN public.students s ON s.id = f.student_id
       LEFT JOIN public.courses c ON c.id = s.course_id
       LEFT JOIN public.batches b ON b.id = s.batch_id
       ${whereClause}
       ORDER BY s.first_name ASC, f.semester_number ASC`,
      params
    );

    const feeIds = feesQuery.rows.map((r) => Number(r.id)).filter((id) => Number.isInteger(id));
    const installmentsByFeeId = {};

    if (feeIds.length > 0) {
      const instQuery = await pool.query(
        `SELECT * FROM public.student_fee_installments
         WHERE semester_fee_id = ANY($1::int[])
           AND deleted_at IS NULL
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

    const matchedSchedule =
      schedules.find((x) => x.course_id === studentCourseInfo?.course_id) ||
      matchSchedule(schedules, course) ||
      null;
    const activeSchedule = isFreeScheduleRow(matchedSchedule) ? null : matchedSchedule;

    return writeResponse(res, 200, {
      success: true,
      records,
      schedule: activeSchedule,
      schedules: filteredSchedules,
      is_free_course: false,
      fee_exempt: false,
    });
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
      !(feeTotal >= 0) ||
      !Number.isInteger(instTotal) ||
      instTotal < 1
    ) {
      return writeResponse(res, 400, {
        success: false,
        message: 'Student, semester (1-12), valid total fee, and total installments (>= 1) are required.',
      });
    }

    const stuRes = await client.query(
      `SELECT s.course_id, c.course_name, c.track_key
       FROM public.students s
       LEFT JOIN public.courses c ON c.id = s.course_id
       WHERE s.id = $1 AND s.deleted_at IS NULL`,
      [stuId]
    );
    const schedules = await loadCourseFeeSchedules(client);
    const sched =
      schedules.find((x) => x.course_id === stuRes.rows[0]?.course_id) ||
      matchSchedule(schedules, stuRes.rows[0]?.course_name || stuRes.rows[0]?.track_key);

    if (
      isFreeScheduleRow(sched) ||
      isBtcIdentifier(stuRes.rows[0]?.course_name || stuRes.rows[0]?.track_key)
    ) {
      return writeResponse(res, 200, {
        success: true,
        skipped: true,
        is_free_course: true,
        fee_exempt: true,
        message: 'BTC has no payment schedule; semester fee plan skipped.',
      });
    }

    const resolvedYear = academic_year || (await getActiveAcademicYear(client));

    await client.query('BEGIN');
    const upsertRes = await client.query(
      `INSERT INTO public.student_semester_fees
        (student_id, semester_number, academic_year, total_fee, total_installments, pending_fee, installments_pending, updated_by_user_id)
       VALUES ($1, $2, $3, $4, $5, $4, $5, $6)
       ON CONFLICT (student_id, semester_number)
       DO UPDATE SET
         academic_year = EXCLUDED.academic_year,
         total_fee = EXCLUDED.total_fee,
         total_installments = EXCLUDED.total_installments,
         deleted_at = NULL,
         deleted_by_user_id = NULL,
         updated_by_user_id = EXCLUDED.updated_by_user_id,
         updated_at = CURRENT_TIMESTAMP
       RETURNING id`,
      [stuId, semNo, resolvedYear, feeTotal, instTotal, authorized.userId || null]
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
      academic_year,
      total_course_fee,
      per_semester_fee,
      semester_fees,
      installments_per_sem,
    } = body;

    const stuId = Number(student_id);
    if (!Number.isInteger(stuId) || stuId < 1) {
      return writeResponse(res, 400, { success: false, message: 'Valid student_id is required.' });
    }

    const stRes = await client.query(
      `SELECT s.id, s.course_id, COALESCE(c.course_name, c.track_key, '') AS course
       FROM public.students s
       LEFT JOIN public.courses c ON c.id = s.course_id
       WHERE s.id = $1 AND s.deleted_at IS NULL`,
      [stuId]
    );
    if (stRes.rows.length === 0) {
      return writeResponse(res, 404, { success: false, message: 'Student not found.' });
    }

    const schedules = await loadCourseFeeSchedules(client);
    const sched =
      schedules.find((x) => x.course_id === stRes.rows[0].course_id) ||
      matchSchedule(schedules, stRes.rows[0].course);

    if (isFreeScheduleRow(sched) || isBtcIdentifier(stRes.rows[0].course)) {
      return writeResponse(res, 200, {
        success: true,
        skipped: true,
        is_free_course: true,
        fee_exempt: true,
        message: 'BTC has no payment schedule; no semester fee schedule needed.',
      });
    }

    if (!sched) {
      return writeResponse(res, 400, {
        success: false,
        message: 'No active course_fee_schedules row found for this student course.',
      });
    }

    const resolvedYear = academic_year || (await getActiveAcademicYear(client));
    const semCount = Math.max(1, Number(sched.semester_count) || 4);
    const instCount =
      Number(installments_per_sem) >= 1
        ? Number(installments_per_sem)
        : Math.max(1, Number(sched.installments_per_sem) || 1);

    let splits;
    if (Array.isArray(semester_fees) && semester_fees.length > 0) {
      splits = semester_fees.map((item, idx) => ({
        semester_number: Number(item.semester_number) || idx + 1,
        amount: Math.max(0, Number(item.amount) || 0),
      }));
    } else if (Number(total_course_fee) > 0) {
      splits = splitTotalAcrossSemesters(Number(total_course_fee), semCount);
    } else if (Number(per_semester_fee) > 0) {
      splits = Array.from({ length: semCount }, (_, idx) => ({
        semester_number: idx + 1,
        amount: Number(per_semester_fee),
      }));
    } else {
      splits = splitTotalAcrossSemesters(Number(sched.total_course_fee) || 0, semCount);
    }

    await client.query('BEGIN');
    for (const item of splits) {
      const ins = await client.query(
        `INSERT INTO public.student_semester_fees
          (student_id, semester_number, academic_year, total_fee, total_installments, pending_fee, installments_pending, updated_by_user_id)
         VALUES ($1, $2, $3, $4, $5, $4, $5, $6)
         ON CONFLICT (student_id, semester_number)
         DO UPDATE SET
           academic_year = EXCLUDED.academic_year,
           total_fee = EXCLUDED.total_fee,
           total_installments = EXCLUDED.total_installments,
           deleted_at = NULL,
           deleted_by_user_id = NULL,
           updated_by_user_id = EXCLUDED.updated_by_user_id,
           updated_at = CURRENT_TIMESTAMP
         RETURNING id`,
        [stuId, item.semester_number, resolvedYear, item.amount, instCount, authorized.userId || null]
      );
      await recalculateSemesterFee(client, ins.rows[0].id);
    }
    await client.query('COMMIT');

    return writeResponse(res, 200, { success: true, message: 'Semester fee plan saved.' });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('seedFourSemesterPlan error:', err);
    return writeResponse(res, 500, { success: false, message: 'Failed to save semester plan.' });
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
    const normalizedCategory =
      String(fee_category || 'Course Fee').trim() || 'Course Fee';

    await client.query('BEGIN');

    const feeRes = await client.query(
      `SELECT f.*, s.course_id, COALESCE(c.course_name, c.track_key, '') AS course_name
       FROM public.student_semester_fees f
       LEFT JOIN public.students s ON s.id = f.student_id
       LEFT JOIN public.courses c ON c.id = s.course_id
       WHERE f.id = $1 AND f.deleted_at IS NULL FOR UPDATE OF f`,
      [feeId]
    );
    if (feeRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return writeResponse(res, 404, { success: false, message: 'Semester fee record not found.' });
    }

    const fee = feeRes.rows[0];
    const schedules = await loadCourseFeeSchedules(client);
    const sched =
      schedules.find((x) => x.course_id === fee.course_id) ||
      matchSchedule(schedules, fee.course_name);

    if (isFreeScheduleRow(sched) || isBtcIdentifier(fee.course_name)) {
      await client.query('ROLLBACK');
      return writeResponse(res, 200, {
        success: true,
        skipped: true,
        is_free_course: true,
        fee_exempt: true,
        message: 'BTC has no payment schedule; installment recording is not required.',
      });
    }

    const isPaidLike = ['paid', 'success', 'completed'].includes(
      String(effectiveStatus).trim().toLowerCase()
    );
    if (
      normalizedCategory.toLowerCase() !== 'other' &&
      isPaidLike &&
      payAmount > Number(fee.pending_fee)
    ) {
      await client.query('ROLLBACK');
      return writeResponse(res, 400, {
        success: false,
        message: `Payment amount (Rs. ${payAmount}) exceeds pending fee (Rs. ${fee.pending_fee}).`,
      });
    }

    const countRes = await client.query(
      `SELECT COALESCE(MAX(installment_no), 0)::int AS max_no
       FROM public.student_fee_installments
       WHERE semester_fee_id = $1 AND deleted_at IS NULL`,
      [fee.id]
    );
    const nextInstallmentNo = Number(countRes.rows[0].max_no) + 1;

    await client.query(
      `INSERT INTO public.student_fee_installments
        (semester_fee_id, student_id, semester_number, installment_no, amount, payment_mode, transaction_ref, payment_date, remarks, recorded_by, fee_category, status, updated_by_user_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)`,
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
        normalizedCategory,
        effectiveStatus,
        authorized.userId || null,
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

function createFeePaymentsRouter(parseBody) {
  const router = express.Router();
  router.get('/schedules', (req, res) => getCourseSchedules(req, res));
  router.get('/', (req, res) => getSemesterFees(req, res));
  router.post('/plan', (req, res) => upsertSemesterFeePlan(req, res, null, parseBody));
  router.post('/seed-4-semesters', (req, res) =>
    seedFourSemesterPlan(req, res, null, parseBody)
  );
  router.post('/installment', (req, res) =>
    recordInstallmentPayment(req, res, null, parseBody)
  );
  return router;
}

module.exports = {
  invalidateScheduleCache,
  loadCourseFeeSchedules,
  getCourseSchedules,
  getSemesterFees,
  upsertSemesterFeePlan,
  seedFourSemesterPlan,
  recordInstallmentPayment,
  createFeePaymentsRouter,
};