/**
 * @file ExamAnswerSheetPdf.js
 * @description Generates a clean, printable bilingual (Telugu + English) PDF Answer Sheet
 * for an individual student's exam submission so staff or students can inspect or save as PDF.
 */

const escapeHtml = (val) =>
  String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

/**
 * Opens a formatted, print-ready Answer Sheet window that triggers Save as PDF / Print.
 *
 * @param {Object} params
 * @param {string} params.studentName
 * @param {string} [params.email]
 * @param {string} [params.batch]
 * @param {string} [params.course]
 * @param {string} params.subject
 * @param {string} [params.examDate]
 * @param {number|string} params.score
 * @param {number|string} params.totalMarks
 * @param {Array} params.breakdown - Array of per-question evaluation objects
 */
export const exportStudentAnswerSheetPdf = ({
  studentName = 'Student',
  email = '',
  batch = '',
  course = '',
  subject = '',
  examDate = '',
  score = 0,
  totalMarks = 0,
  breakdown = [],
}) => {
  const safeBreakdown = Array.isArray(breakdown) ? breakdown : [];
  const numScore = Number(score) || 0;
  const numTotal = Number(totalMarks) || 0;
  const pct = numTotal > 0 ? Math.round((numScore / numTotal) * 100) : 0;
  const passed = pct >= 40;

  const correctCount = safeBreakdown.filter((b) => b.isCorrect).length;
  const incorrectCount = safeBreakdown.length - correctCount;

  const rowsHtml = safeBreakdown.length
    ? safeBreakdown
        .map((item, idx) => {
          const qNum = item.questionNumber || idx + 1;
          const qLines = String(item.questionText || '').split('\n');
          const formattedQuestion = qLines.map((line) => escapeHtml(line)).join('<br/>');

          const studentAns = item.selectedOption
            ? `${escapeHtml(item.selectedOption)}. ${escapeHtml(item.selectedText || '')}`
            : '<em>Not Answered</em>';

          const dbCorrectAns = item.correctOption
            ? `${escapeHtml(item.correctOption)}. ${escapeHtml(item.correctText || '')}`
            : '—';

          const badgeClass = item.isCorrect ? 'badge-pass' : 'badge-fail';
          const badgeText = item.isCorrect ? '✓ Correct' : '✕ Incorrect';
          const rowClass = item.isCorrect ? 'row-pass' : 'row-fail';

          return `
            <tr class="${rowClass}">
              <td class="col-num">Q${qNum}</td>
              <td class="col-q">${formattedQuestion}</td>
              <td class="col-ans">${studentAns}</td>
              <td class="col-key">${dbCorrectAns}</td>
              <td class="col-status"><span class="badge ${badgeClass}">${badgeText}</span></td>
            </tr>
          `;
        })
        .join('')
    : `
      <tr>
        <td colspan="5" style="text-align:center; padding: 20px; color: #64748b;">
          Detailed question-by-question answers were not recorded for this earlier submission.
          Re-taking the exam after resetting will record the full answer sheet.
        </td>
      </tr>
    `;

  const htmlContent = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(studentName)} - ${escapeHtml(subject)} Answer Sheet</title>
  <style>
    @page {
      size: A4 portrait;
      margin: 14mm 12mm;
    }
    * {
      box-sizing: border-box;
    }
    body {
      font-family: 'Segoe UI', 'Nirmala UI', 'Gautami', Arial, sans-serif;
      color: #0f172a;
      margin: 0;
      padding: 0;
      font-size: 10.5pt;
      line-height: 1.45;
      background: #ffffff;
    }
    .header-banner {
      background: #1e3a8a;
      color: #ffffff;
      padding: 16px 20px;
      border-radius: 8px;
      margin-bottom: 14px;
    }
    .header-banner h1 {
      margin: 0 0 4px 0;
      font-size: 16pt;
      letter-spacing: 0.3px;
    }
    .header-banner p {
      margin: 0;
      font-size: 9.5pt;
      color: #dbeafe;
    }
    .meta-table {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 14px;
      background: #f8fafc;
      border: 1px solid #cbd5e1;
    }
    .meta-table td {
      padding: 8px 12px;
      border: 1px solid #cbd5e1;
      font-size: 9.8pt;
    }
    .meta-label {
      font-weight: 700;
      color: #475569;
      width: 16%;
      background: #f1f5f9;
    }
    .meta-value {
      color: #0f172a;
      width: 34%;
    }
    .score-summary {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 16px;
    }
    .score-summary td {
      border: 1px solid #cbd5e1;
      padding: 10px 14px;
      text-align: center;
      background: #ffffff;
    }
    .stat-title {
      font-size: 8.5pt;
      text-transform: uppercase;
      color: #64748b;
      font-weight: 700;
      display: block;
    }
    .stat-num {
      font-size: 14pt;
      font-weight: 800;
      color: #1e3a8a;
      display: block;
      margin-top: 2px;
    }
    .answers-table {
      width: 100%;
      border-collapse: collapse;
      font-size: 9.5pt;
    }
    .answers-table th {
      background: #1e293b;
      color: #ffffff;
      text-align: left;
      padding: 8px 10px;
      border: 1px solid #1e293b;
      font-size: 9pt;
    }
    .answers-table td {
      padding: 8px 10px;
      border: 1px solid #cbd5e1;
      vertical-align: top;
    }
    .answers-table tr {
      page-break-inside: avoid;
    }
    .row-pass {
      background: #f0fdf4;
    }
    .row-fail {
      background: #fef2f2;
    }
    .col-num {
      width: 44px;
      font-weight: 700;
      color: #1e3a8a;
      text-align: center;
    }
    .col-q {
      width: 40%;
    }
    .col-ans {
      width: 22%;
    }
    .col-key {
      width: 22%;
      font-weight: 600;
      color: #166534;
    }
    .col-status {
      width: 95px;
      text-align: center;
    }
    .badge {
      display: inline-block;
      padding: 3px 8px;
      border-radius: 12px;
      font-size: 8.5pt;
      font-weight: 700;
    }
    .badge-pass {
      background: #dcfce7;
      color: #166534;
      border: 1px solid #86efac;
    }
    .badge-fail {
      background: #fee2e2;
      color: #991b1b;
      border: 1px solid #fca5a5;
    }
    .footer-note {
      margin-top: 16px;
      font-size: 8.5pt;
      color: #64748b;
      text-align: right;
    }
    @media print {
      body { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    }
  </style>
</head>
<body>
  <div class="header-banner">
    <h1>CBC Student Examination — Evaluated Answer Sheet</h1>
    <p>Official Submitted Response &amp; Database Answer Key Verification Report</p>
  </div>

  <table class="meta-table">
    <tr>
      <td class="meta-label">Student Name</td>
      <td class="meta-value"><strong>${escapeHtml(studentName)}</strong></td>
      <td class="meta-label">Subject</td>
      <td class="meta-value"><strong>${escapeHtml(subject)}</strong></td>
    </tr>
    <tr>
      <td class="meta-label">Email</td>
      <td class="meta-value">${escapeHtml(email || '—')}</td>
      <td class="meta-label">Course / Batch</td>
      <td class="meta-value">${escapeHtml([course, batch].filter(Boolean).join(' • ') || '—')}</td>
    </tr>
    <tr>
      <td class="meta-label">Exam Date</td>
      <td class="meta-value">${escapeHtml(examDate || new Date().toISOString().slice(0, 10))}</td>
      <td class="meta-label">Result Status</td>
      <td class="meta-value"><strong>${passed ? 'PASS' : 'NEEDS REVIEW'} (${pct}%)</strong></td>
    </tr>
  </table>

  <table class="score-summary">
    <tr>
      <td>
        <span class="stat-title">Total Score</span>
        <span class="stat-num">${numScore} / ${numTotal}</span>
      </td>
      <td>
        <span class="stat-title">Percentage</span>
        <span class="stat-num">${pct}%</span>
      </td>
      <td>
        <span class="stat-title">Correct Answers</span>
        <span class="stat-num" style="color:#166534;">${correctCount}</span>
      </td>
      <td>
        <span class="stat-title">Incorrect Answers</span>
        <span class="stat-num" style="color:#991b1b;">${incorrectCount}</span>
      </td>
    </tr>
  </table>

  <table class="answers-table">
    <thead>
      <tr>
        <th>Q#</th>
        <th>Question</th>
        <th>Student's Answer</th>
        <th>Correct Answer (DB)</th>
        <th>Status</th>
      </tr>
    </thead>
    <tbody>
      ${rowsHtml}
    </tbody>
  </table>

  <div class="footer-note">
    Generated on ${new Date().toLocaleString()} • Calvary Bible College Examination System
  </div>

  <script>
    window.onload = function () {
      setTimeout(function () {
        window.print();
      }, 250);
    };
  </script>
</body>
</html>
  `;

  const printWindow = window.open('', '_blank', 'width=960,height=800');
  if (!printWindow) {
    alert('Please allow pop-ups in your browser to download/print the Student Answer Sheet PDF.');
    return;
  }
  printWindow.document.open();
  printWindow.document.write(htmlContent);
  printWindow.document.close();
};