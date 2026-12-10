/**
 * ============================================================================
 * @file backend/prayerRequests.js
 * @description Handles prayer request table creation, optional SMTP email
 *              notification, and `POST / GET /api/prayer-requests`.
 * ============================================================================
 */

const { pool } = require('./db');

const PRAYER_NOTIFICATION_EMAIL = String(
  process.env.PRAYER_REQUEST_EMAIL || process.env.SMTP_TO || 'cbc4abc@gmail.com'
).trim();

const ensurePrayerRequestsTable = async () => {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS public.prayer_requests (
      id SERIAL PRIMARY KEY,
      requester_name VARCHAR(160) NOT NULL DEFAULT 'Believer',
      contact_info VARCHAR(200) DEFAULT '',
      category VARCHAR(80) NOT NULL DEFAULT 'general',
      prayer_request TEXT NOT NULL,
      is_anonymous BOOLEAN NOT NULL DEFAULT FALSE,
      status VARCHAR(40) NOT NULL DEFAULT 'received',
      recipient_email VARCHAR(200) DEFAULT '',
      submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);
  await pool.query(`
    CREATE INDEX IF NOT EXISTS idx_prayer_requests_submitted_at
    ON public.prayer_requests (submitted_at DESC, id DESC);
  `);
};

const trySendPrayerEmail = async (prayerRecord) => {
  if (!process.env.SMTP_HOST || !PRAYER_NOTIFICATION_EMAIL) {
    return false;
  }
  try {
    const nodemailer = require('nodemailer');
    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT || 587),
      secure: String(process.env.SMTP_SECURE || '').toLowerCase() === 'true',
      auth:
        process.env.SMTP_USER && process.env.SMTP_PASS
          ? {
              user: process.env.SMTP_USER,
              pass: process.env.SMTP_PASS,
            }
          : undefined,
    });

    await transporter.sendMail({
      from: process.env.SMTP_FROM || process.env.SMTP_USER || PRAYER_NOTIFICATION_EMAIL,
      to: PRAYER_NOTIFICATION_EMAIL,
      subject: `[CBC Prayer Request] ${prayerRecord.category} — ${prayerRecord.requester_name}`,
      text: [
        `Name: ${prayerRecord.requester_name}`,
        `Anonymous: ${prayerRecord.is_anonymous ? 'Yes' : 'No'}`,
        `Contact: ${prayerRecord.contact_info || 'Not provided'}`,
        `Category: ${prayerRecord.category}`,
        `Submitted At: ${prayerRecord.submitted_at}`,
        '',
        'Prayer Request:',
        prayerRecord.prayer_request,
      ].join('\n'),
    });
    return true;
  } catch (mailErr) {
    console.warn('Prayer request email notification skipped/failed:', mailErr.message);
    return false;
  }
};

const handlePrayerRequestRoutes = async (req, res, url, parseBody) => {
  if (url.pathname !== '/api/prayer-requests') {
    return false;
  }

  if (req.method === 'POST') {
    const body = await parseBody(req);
    const prayerText = String(
      body.prayer_request || body.prayerText || body.message || ''
    ).trim();

    if (!prayerText) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Prayer request text is required.' }));
      return true;
    }

    const isAnonymous = Boolean(body.is_anonymous);
    const requesterName = isAnonymous
      ? 'Anonymous'
      : String(body.name || body.requester_name || 'Believer').trim() || 'Believer';
    const contactInfo = isAnonymous
      ? ''
      : String(body.contact || body.contact_info || '').trim();
    const category = String(body.category || 'general').trim() || 'general';

    const insertRes = await pool.query(
      `
        INSERT INTO public.prayer_requests (
          requester_name,
          contact_info,
          category,
          prayer_request,
          is_anonymous,
          status,
          recipient_email
        )
        VALUES ($1, $2, $3, $4, $5, 'received', $6)
        RETURNING *;
      `,
      [
        requesterName.slice(0, 160),
        contactInfo.slice(0, 200),
        category.slice(0, 80),
        prayerText,
        isAnonymous,
        PRAYER_NOTIFICATION_EMAIL,
      ]
    );

    const saved = insertRes.rows[0];
    const emailed = await trySendPrayerEmail(saved);

    res.writeHead(201, { 'Content-Type': 'application/json' });
    res.end(
      JSON.stringify({
        ok: true,
        emailed,
        recipientEmail: PRAYER_NOTIFICATION_EMAIL,
        prayerRequest: saved,
      })
    );
    return true;
  }

  if (req.method === 'GET') {
    const rowsRes = await pool.query(`
      SELECT
        id,
        requester_name,
        contact_info,
        category,
        prayer_request,
        is_anonymous,
        status,
        recipient_email,
        submitted_at
      FROM public.prayer_requests
      ORDER BY submitted_at DESC, id DESC
      LIMIT 100;
    `);
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(rowsRes.rows));
    return true;
  }

  res.writeHead(405, { 'Content-Type': 'application/json' });
  res.end(
    JSON.stringify({ error: `Method ${req.method} not allowed on /api/prayer-requests` })
  );
  return true;
};

module.exports = {
  ensurePrayerRequestsTable,
  handlePrayerRequestRoutes,
};