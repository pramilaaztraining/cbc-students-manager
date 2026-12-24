/**
 * ============================================================================
 * @file backend/batches.js
 * @description Batch Management API backed by PostgreSQL `public.batches`.
 * ============================================================================
 */

const { pool } = require('./db');
const { authorizeRoles } = require('./auth');

const sendJson = (res, statusCode, payload) => {
  if (!res.headersSent) {
    res.writeHead(statusCode, { 'Content-Type': 'application/json' });
  }
  res.end(JSON.stringify(payload));
};

let batchesInitPromise = null;

const ensureBatchesSchemaAndSeed = async () => {
  if (batchesInitPromise) {
    return batchesInitPromise;
  }

  batchesInitPromise = (async () => {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      await client.query(`
        CREATE TABLE IF NOT EXISTS public.batches (
          id SERIAL PRIMARY KEY,
          course_id INTEGER REFERENCES public.courses(id) ON DELETE SET NULL,
          batch_code VARCHAR(40) NOT NULL UNIQUE,
          batch_name VARCHAR(100) NOT NULL,
          course_code VARCHAR(40),
          status VARCHAR(20) NOT NULL DEFAULT 'open',
          start_date DATE,
          notes TEXT,
          is_active BOOLEAN NOT NULL DEFAULT TRUE,
          is_closed BOOLEAN NOT NULL DEFAULT FALSE,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
      `);

      await client.query(`
        ALTER TABLE public.batches
          ADD COLUMN IF NOT EXISTS course_id INTEGER REFERENCES public.courses(id) ON DELETE SET NULL,
          ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE,
          ADD COLUMN IF NOT EXISTS is_closed BOOLEAN NOT NULL DEFAULT FALSE;
      `);

      // Seed Batch 1–20 only if missing so admin overrides are preserved
      await client.query(`
        INSERT INTO public.batches (
          batch_code, batch_name, status, is_active, is_closed, created_at, updated_at
        )
        SELECT
          'BATCH-' || n,
          'Batch ' || n,
          CASE WHEN n <= 7 THEN 'closed' ELSE 'open' END,
          TRUE,
          (n <= 7),
          NOW(),
          NOW()
        FROM generate_series(1, 20) AS n
        ON CONFLICT (batch_code) DO NOTHING;
      `);

      // Backfill course_id and course_code for BTC batches when courses table is present
      await client.query(`
        DO $$
        BEGIN
          IF to_regclass('public.courses') IS NOT NULL THEN
            UPDATE public.batches b
            SET course_id = c.id
            FROM public.courses c
            WHERE b.course_id IS NULL
              AND LOWER(TRIM(COALESCE(c.track_key, ''))) = 'btc';

            UPDATE public.batches b
            SET course_code = c.course_name
            FROM public.courses c
            WHERE b.course_id = c.id
              AND (b.course_code IS NULL OR TRIM(b.course_code) = '');
          END IF;
        END $$;
      `);

      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK').catch(() => {});
      batchesInitPromise = null;
      throw err;
    } finally {
      client.release();
    }
  })();

  return batchesInitPromise;
};

const handleBatchRoutes = async (req, res, url, parseBody) => {
  const pathname = url.pathname;
  if (
    pathname !== '/api/batches' &&
    !pathname.startsWith('/api/admin/batches')
  ) {
    return false;
  }

  try {
    await ensureBatchesSchemaAndSeed();

    if (pathname === '/api/batches' && req.method === 'GET') {
      const result = await pool.query(`
        SELECT
          id,
          course_id,
          batch_code,
          batch_name,
          course_code,
          status,
          start_date,
          is_active,
          is_closed
        FROM public.batches
        WHERE is_active = TRUE
        ORDER BY
          COALESCE(NULLIF(regexp_replace(batch_code, '\\D', '', 'g'), '')::INT, id) ASC,
          id ASC;
      `);
      sendJson(res, 200, { success: true, batches: result.rows });
      return true;
    }

    if (pathname === '/api/admin/batches' && req.method === 'GET') {
      const adminUser = authorizeRoles(req, res, 'admin');
      if (!adminUser) return true;

      const result = await pool.query(`
        SELECT
          id,
          course_id,
          batch_code,
          batch_name,
          course_code,
          status,
          start_date,
          notes,
          is_active,
          is_closed,
          created_at,
          updated_at
        FROM public.batches
        ORDER BY
          COALESCE(NULLIF(regexp_replace(batch_code, '\\D', '', 'g'), '')::INT, id) ASC,
          id ASC;
      `);
      sendJson(res, 200, { success: true, batches: result.rows });
      return true;
    }

    if (pathname === '/api/admin/batches/next' && req.method === 'POST') {
      const adminUser = authorizeRoles(req, res, 'admin');
      if (!adminUser) return true;

      let insertedBatch = null;
      for (let attempt = 0; attempt < 5; attempt += 1) {
        const client = await pool.connect();
        try {
          await client.query('BEGIN');
          // Transaction-scoped advisory lock prevents concurrent batch-number collisions
          await client.query(`SELECT pg_advisory_xact_lock(842109);`);

          const maxRes = await client.query(`
            SELECT COALESCE(
              MAX(NULLIF(regexp_replace(batch_code, '\\D', '', 'g'), '')::INT),
              20
            ) AS max_no
            FROM public.batches;
          `);

          const nextNo = Math.max(21, (Number(maxRes.rows[0]?.max_no) || 20) + 1);
          const batchCode = `BATCH-${nextNo}`;
          const batchName = `Batch ${nextNo}`;

          const insertRes = await client.query(
            `INSERT INTO public.batches (
               course_id, course_code, batch_code, batch_name, status, is_active, is_closed, created_at, updated_at
             )
             SELECT
               c.id, c.course_name, $1, $2, 'open', TRUE, FALSE, NOW(), NOW()
             FROM public.courses c
             WHERE LOWER(TRIM(c.track_key)) = 'btc'
             LIMIT 1
             RETURNING id, course_id, course_code, batch_code, batch_name, status, start_date, is_active, is_closed, created_at, updated_at;`,
            [batchCode, batchName]
          );

          await client.query('COMMIT');
          insertedBatch = insertRes.rows[0];
          break;
        } catch (err) {
          await client.query('ROLLBACK').catch(() => {});
          if (err?.code === '23505' && attempt < 4) {
            continue;
          }
          throw err;
        } finally {
          client.release();
        }
      }

      sendJson(res, 201, { success: true, batch: insertedBatch });
      return true;
    }

    const idMatch = pathname.match(/^\/api\/admin\/batches\/(\d+)$/);
    if (idMatch && (req.method === 'PATCH' || req.method === 'PUT')) {
      const adminUser = authorizeRoles(req, res, 'admin');
      if (!adminUser) return true;

      const batchId = Number(idMatch[1]);
      if (!Number.isSafeInteger(batchId) || batchId <= 0) {
        sendJson(res, 400, { error: 'Invalid batch ID.' });
        return true;
      }

      let body;
      try {
        body = await parseBody(req);
      } catch {
        sendJson(res, 400, { error: 'Invalid JSON request body.' });
        return true;
      }

      const hasActive = typeof body?.is_active === 'boolean';
      const hasClosed = typeof body?.is_closed === 'boolean';

      if (!hasActive && !hasClosed) {
        sendJson(res, 400, {
          error: 'Provide at least one boolean field: is_active or is_closed.',
        });
        return true;
      }

      const currentRes = await pool.query(
        `SELECT is_active, is_closed FROM public.batches WHERE id = $1 LIMIT 1`,
        [batchId]
      );
      if (currentRes.rows.length === 0) {
        sendJson(res, 404, { error: 'Batch not found.' });
        return true;
      }

      const effectiveActive = hasActive
        ? body.is_active
        : Boolean(currentRes.rows[0].is_active);
      const effectiveClosed = hasClosed
        ? body.is_closed
        : Boolean(currentRes.rows[0].is_closed);
      const nextStatus = effectiveClosed
        ? 'closed'
        : !effectiveActive
          ? 'inactive'
          : 'open';

      const updateRes = await pool.query(
        `UPDATE public.batches
         SET is_active  = $1::boolean,
             is_closed  = $2::boolean,
             status     = $3::text,
             updated_at = NOW()
         WHERE id = $4
         RETURNING id, course_id, course_code, batch_code, batch_name, status, start_date, is_active, is_closed, created_at, updated_at;`,
        [effectiveActive, effectiveClosed, nextStatus, batchId]
      );

      sendJson(res, 200, { success: true, batch: updateRes.rows[0] });
      return true;
    }

    return false;
  } catch (err) {
    console.error('Batch route error:', err);
    sendJson(res, 500, { error: err.message || 'Batch API error.' });
    return true;
  }
};

module.exports = {
  ensureBatchesSchemaAndSeed,
  handleBatchRoutes,
};