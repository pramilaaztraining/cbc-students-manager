/**
 * @file backend/chatbot.js
 * @description Backend route handler and rule-based + PostgreSQL knowledge engine
 * for the CBC Management Portal Assistant (`POST /api/chatbot`).
 */

const { pool } = require('./db');
const { verifyJwt } = require('./auth');

const getOptionalUser = (req) => {
  try {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;
    if (!token || typeof verifyJwt !== 'function') return null;
    return verifyJwt(token);
  } catch {
    return null;
  }
};

const buildBotReply = async (message, user) => {
  const q = String(message || '').trim().toLowerCase();
  const role = (user?.role || (user?.is_anonymous ? 'anonymous' : 'public')).toLowerCase();

  if (!q) {
    return {
      reply: 'Please type a question about courses, batches, admissions, exams, or your student status.',
      suggestions: ['Available Courses', 'Open Batches', 'Required Documents', 'My Status'],
    };
  }

  if (/^(hi|hello|hey|namaste|greetings|help|menu)\b/.test(q)) {
    return {
      reply:
        'Hello! Welcome to the CBC Management Assistant. I can help you with:\n' +
        '• Courses & Batches (Batches 1–7 are closed; Batch 8+ are open)\n' +
        '• Registration & Required Documents\n' +
        '• Examination Portal & Scores\n' +
        '• Academic Evaluations, Morning Devotion & Campus Accommodation',
      suggestions: [
        'What courses are offered?',
        'Which batches are open?',
        'Documents needed to register',
        'Check my admission status',
      ],
    };
  }

  if (/(course|btc|d\.th|b\.th|m\.min|m\.div|m\.th|program|syllabus|study)/.test(q)) {
    return {
      reply:
        'CBC offers structured theological training programs including:\n' +
        '• **BTC** (Certificate in Bible Training Course)\n' +
        '• **D.Th** (Diploma in Theology)\n' +
        '• **B.Th** (Bachelor of Theology)\n' +
        '• **M.Min / M.Div** (Master of Ministry / Divinity)\n' +
        '• **M.Th** (Master of Theology)\n\n' +
        'Core subjects cover Pentateuch, Synoptic Gospels, Historical Books, Life of Christ, Acts & Letters, Poetic Books, General Epistles & Revelation, Evangelism, Homiletics, and Major Prophets.',
      suggestions: ['Which batches are open?', 'How do I register?', 'Tell me about exams'],
    };
  }

  if (/(batch|closed|open|admission|admit|enroll)/.test(q)) {
    if (role === 'student' && user?.email) {
      const stuRes = await pool.query(
        `SELECT id, first_name, last_name, batch, course, is_batch_admitted
         FROM students
         WHERE LOWER(TRIM(email)) = LOWER(TRIM($1))
         ORDER BY id DESC LIMIT 1`,
        [user.email]
      );

      if (stuRes.rows.length > 0) {
        const s = stuRes.rows[0];
        const statusText = s.is_batch_admitted
          ? `✅ **Admitted** to **${s.batch}** (${s.course || 'Course N/A'}). You have full access to Academic Evaluations and Campus Accommodation.`
          : `⏳ **Pending Admin Batch Admission** (Selected Batch: ${s.batch || 'Not set'}). Once an Admin approves your batch admission, Academic Evaluations and Campus Accommodation will unlock.`;

        return {
          reply: `**Your Admission Status (${s.first_name} ${s.last_name || ''}):**\n${statusText}\n\nNote: Batches 1 through 7 are closed; Batch 8 and onward are open for new registrations.`,
          suggestions: ['Check my exam scores', 'Check my evaluations', 'Campus Accommodation rules'],
        };
      }
    }

    return {
      reply:
        '• **Closed Batches:** Batches 1 to 7 are closed and cannot be selected for new registrations.\n' +
        '• **Open Batches:** Batch 8 and later batches are open.\n' +
        '• **Approval Process:** After submitting your profile in **1. Student Details Creation**, an Admin reviews your document and admits you into your batch to unlock Academic Evaluations and Campus Accommodation.',
      suggestions: ['Documents needed to register', 'Available Courses', 'How to login'],
    };
  }

  if (/(register|registration|document|aadhar|aadhaar|photo|upload|profile|mandatory)/.test(q)) {
    return {
      reply:
        'To create your profile under **CBC Manager → 1. Student Details Creation**, these fields are mandatory:\n' +
        '1. **Title** & **First Name**\n' +
        '2. **Valid Phone Number** (minimum 7 digits)\n' +
        '3. **Course** & **Open Batch** (Batch 8 or later)\n' +
        '4. **District**\n' +
        '5. **Passport Photo** (JPG, PNG, or WebP)\n' +
        '6. **Supporting Document** (any **1** document — ID proof or Education certificate in PDF/DOC/Image format)',
      suggestions: ['Which batches are open?', 'How do I log in?'],
    };
  }

  if (/(my status|my score|my exam|evaluation|marks|devotion|progress|summary|stats|how many students)/.test(q)) {
    if (['admin', 'faculty'].includes(role)) {
      const countsRes = await pool.query(`
        SELECT
          COUNT(*)::int AS total_students,
          COUNT(*) FILTER (WHERE is_batch_admitted = TRUE)::int AS admitted_students
        FROM students;
      `);
      const examCountRes = await pool.query(`SELECT COUNT(*)::int AS total_submissions FROM exam_submissions;`);
      const { total_students, admitted_students } = countsRes.rows[0];
      const { total_submissions } = examCountRes.rows[0];

      return {
        reply:
          `📊 **Live Portal Summary (${role.toUpperCase()}):**\n` +
          `• **Total Registered Students:** ${total_students}\n` +
          `• **Batch-Admitted Students:** ${admitted_students}\n` +
          `• **Pending Batch Admission:** ${total_students - admitted_students}\n` +
          `• **Total Exam Submissions:** ${total_submissions}\n\n` +
          'You can filter and evaluate all students in **2. Academic Evaluations** or enable daily exams in **3. Examination Score**.',
        suggestions: ['How to enable an exam?', 'Campus Accommodation rules'],
      };
    }

    if (role === 'student' && user?.email) {
      const stuRes = await pool.query(
        `SELECT id, first_name, last_name, batch, course, is_batch_admitted, evaluations
         FROM students
         WHERE LOWER(TRIM(email)) = LOWER(TRIM($1))
         ORDER BY id DESC LIMIT 1`,
        [user.email]
      );

      if (stuRes.rows.length === 0) {
        return {
          reply: 'No student profile was found under your email yet. Please complete **1. Student Details Creation** first.',
          suggestions: ['Documents needed to register', 'Open Batches'],
        };
      }

      const stu = stuRes.rows[0];
      const evals = Array.isArray(stu.evaluations) ? stu.evaluations : [];
      const examsWritten = evals.filter((e) => e.exam).length;
      const notesSubmitted = evals.filter((e) => e.notes).length;

      const subRes = await pool.query(
        `SELECT subject, score, total_marks, TO_CHAR(exam_date, 'YYYY-MM-DD') AS exam_date
         FROM exam_submissions
         WHERE student_id = $1::int
            OR ($2 <> '' AND LOWER(TRIM(email)) = LOWER(TRIM($2)))
         ORDER BY submitted_at DESC`,
        [stu.id, String(user.email || '').trim()]
      );

      const examLines =
        subRes.rows.length > 0
          ? subRes.rows.map((r) => `  - ${r.subject}: **${r.score}/${r.total_marks}** (${r.exam_date})`).join('\n')
          : '  - No online exam submissions recorded yet.';

      return {
        reply:
          `🎓 **Academic Snapshot for ${stu.first_name} ${stu.last_name || ''} (#${stu.id}):**\n` +
          `• **Batch & Course:** ${stu.batch || 'N/A'} • ${stu.course || 'N/A'} (${stu.is_batch_admitted ? 'Admitted' : 'Pending Admission'})\n` +
          `• **Evaluations Progress:** ${examsWritten} Exams Written, ${notesSubmitted} Notes Submitted\n` +
          `• **Online Exam Scores:**\n${examLines}`,
        suggestions: ['Campus Accommodation rules', 'How do exams work?'],
      };
    }

    return {
      reply: 'Please click **CBC MANAGER** in the top navigation bar and sign in with your Student, Faculty, or Admin account to view personalized records and scores.',
      suggestions: ['Available Courses', 'Open Batches', 'Documents needed to register'],
    };
  }

  if (/(exam|test|question|schedule|submit|score)/.test(q)) {
    return {
      reply:
        '📝 **Examination Portal (3. Examination Score):**\n' +
        '• Admin or Faculty enable specific subjects for a batch on the exam date.\n' +
        '• Students can take an enabled subject exam **once**, and all questions must be answered before submitting.\n' +
        '• Scores are auto-graded immediately and stored in PostgreSQL.',
      suggestions: ['Check my admission status', 'Available Courses'],
    };
  }

  if (/(stay|accommodation|hostel|campus|family|departure|arrival|calendar)/.test(q)) {
    return {
      reply:
        '🏠 **Campus Accommodation (4. Campus Stay):**\n' +
        '• Available to **Admin**, **Faculty**, and **Batch-Admitted Students**.\n' +
        '• Record your Arrival & Departure Date/Time (Departure must be at least **2 hours** after Arrival) along with accompanying family member counts (Parents, Sons, Daughters, Brothers, Sisters).',
      suggestions: ['Check my admission status', 'Available Courses'],
    };
  }

  if (/(login|sign in|otp|password|guest|anonymous)/.test(q)) {
    return {
      reply:
        '🔐 **Signing into CBC Manager:**\n' +
        '1. Click **CBC MANAGER** in the top navigation bar.\n' +
        '2. Sign in using **Email + Password**, **Email OTP Verification**, or start a **Guest Session** to submit a new student registration.\n' +
        '3. Guests can upgrade to a full registered account anytime.',
      suggestions: ['Documents needed to register', 'Open Batches'],
    };
  }

  return {
    reply:
      'I can answer questions about **Courses**, **Open Batches (Batch 8+)**, **Registration Documents**, **Online Exams**, **Academic Evaluations**, and **Campus Accommodation**. Try one of the quick topics below!',
    suggestions: [
      'Available Courses',
      'Which batches are open?',
      'Documents needed to register',
      'Check my admission status',
    ],
  };
};

const handleChatbotRoutes = async (req, res, url, parseBody) => {
  if (url.pathname === '/api/chatbot' && req.method === 'POST') {
    const body = await parseBody(req);
    const user = getOptionalUser(req);
    const result = await buildBotReply(body.message, user);

    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(result));
    return true;
  }

  return false;
};

module.exports = {
  handleChatbotRoutes,
};