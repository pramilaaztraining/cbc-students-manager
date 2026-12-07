/**
 * @file src/screens/ExaminationScoreScreen/ExamAnswerSheetPdf.js
 * @description Generates clean A4 Portrait Academic Score Reports using the
 * unified first-design layout (`Student Name | [BTC Batch or Course] | Email / ID | Grand Total`
 * metadata table + Year & Semester `# | Subject | Credits | Marks | % | Status` tables)
 * for both individual students and the full Master Score Sheet roster, with a
 * centered diagonal "CHRIST BIBLE COLLEGE (CBC)" watermark on every page and
 * zero inline CSS attributes.
 * Batch details are displayed ONLY when the course is BTC.
 */

import { formatCourseWithOptionalBatch, isBtcCourse } from './ExaminationHelpers';

const WATERMARK_LABEL = 'CHRIST BIBLE COLLEGE (CBC)';

const escapeHtml = (val) =>
  String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const openPrintWindow = (htmlContent) => {
  const printWindow = window.open('', '_blank', 'width=980,height=840');
  if (!printWindow) {
    alert('Please allow pop-ups in your browser to download/print the PDF.');
    return;
  }
  printWindow.document.open();
  printWindow.document.write(htmlContent);
  printWindow.document.close();
};

const CBC_WATERMARK_CSS = `
  .cbc-watermark {
    position: fixed;
    top: 50%;
    left: 50%;
    transform: translate(-50%, -50%) rotate(-35deg);
    font-size: 38px;
    font-weight: 800;
    letter-spacing: 3px;
    color: rgba(30, 58, 138, 0.11);
    white-space: nowrap;
    pointer-events: none;
    user-select: none;
    z-index: 9999;
    text-transform: uppercase;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }
`;

const SHARED_REPORT_STYLES = `
  @page { size: A4 portrait; margin: 13mm 12mm; }
  * { box-sizing: border-box; }
  body {
    font-family: 'Segoe UI', 'Nirmala UI', Arial, sans-serif;
    color: #0f172a;
    margin: 0;
    font-size: 9.8pt;
    line-height: 1.4;
    background: #ffffff;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }
  ${CBC_WATERMARK_CSS}
  .student-report-page {
    page-break-after: always;
  }
  .student-report-page:last-child {
    page-break-after: auto;
  }
  .header-banner {
    background: #1e3a8a;
    color: #ffffff;
    padding: 16px 20px;
    border-radius: 8px;
    margin-bottom: 12px;
  }
  .header-banner h1 { margin: 0 0 3px 0; font-size: 15pt; }
  .header-banner p { margin: 0; font-size: 9.5pt; color: #dbeafe; }
  .meta-table { width: 100%; border-collapse: collapse; margin-bottom: 14px; }
  .meta-table td { padding: 7px 10px; border: 1px solid #cbd5e1; }
  .meta-label { font-weight: 700; background: #f1f5f9; color: #475569; width: 18%; }
  .sem-section { margin-bottom: 14px; page-break-inside: avoid; }
  .sem-section-header {
    display: flex;
    align-items: center;
    gap: 8px;
    background: #eff6ff;
    border: 1px solid #bfdbfe;
    border-bottom: none;
    padding: 7px 10px;
    border-radius: 6px 6px 0 0;
  }
  .sem-badge {
    background: #1d4ed8;
    color: #ffffff;
    font-size: 8pt;
    font-weight: 800;
    padding: 2px 7px;
    border-radius: 4px;
  }
  .sem-title { font-weight: 800; color: #0f172a; font-size: 10pt; }
  .sem-subtotal { margin-left: auto; font-size: 8.8pt; font-weight: 700; color: #1e40af; }
  .report-table { width: 100%; border-collapse: collapse; }
  .report-table th {
    background: #1e293b;
    color: #ffffff;
    padding: 6px 9px;
    border: 1px solid #1e293b;
    font-size: 8.6pt;
    text-align: left;
  }
  .report-table td { padding: 6px 9px; border: 1px solid #cbd5e1; }
  .report-table tbody tr:nth-child(even) { background: rgba(248, 250, 252, 0.85); }
  .col-idx { width: 38px; text-align: center; }
  .col-credits { width: 68px; text-align: center; }
  .col-marks { width: 92px; text-align: center; }
  .col-pct { width: 72px; text-align: center; }
  .col-status-cell { width: 115px; text-align: center; }
  .cell-center { text-align: center; }
  .cell-marks { text-align: center; font-weight: 700; }
  .status-pending { color: #64748b; }
  .status-pass { color: #166534; font-weight: 700; }
  .status-review { color: #b45309; font-weight: 700; }
  .footer-note { margin-top: 14px; font-size: 8.5pt; color: #64748b; text-align: right; }
  @media print { body { -webkit-print-color-adjust: exact; print-color-adjust: exact; } }
`;

const renderSingleStudentReportBody = ({
  studentName = 'Student',
  email = '',
  batch = '',
  courseName = '',
  semesterFilterLabel = 'All Semesters & Years',
  groupedReport = [],
  earnedTotal = 0,
  maxTotal = 0,
  rosterIndexLabel = '',
}) => {
  const overallPct =
    maxTotal > 0 ? Math.round((Number(earnedTotal) / Number(maxTotal)) * 100) : 0;
  const showBatch = isBtcCourse(courseName);

  const sectionsHtml = groupedReport
    .map((grp) => {
      let semEarned = 0;
      let semMax = 0;

      const rows = grp.items
        .map((item, idx) => {
          if (item.score !== null) {
            semEarned += Number(item.score) || 0;
            semMax += Number(item.totalMarks) || 0;
          }
          const isPass = item.percentage !== null && item.percentage >= 40;
          const statusClass =
            item.score === null
              ? 'status-pending'
              : isPass
                ? 'status-pass'
                : 'status-review';

          return `
          <tr>
            <td class="cell-center">${idx + 1}</td>
            <td><strong>${escapeHtml(item.subjectName)}</strong></td>
            <td class="cell-center">${escapeHtml(item.credits || '—')}</td>
            <td class="cell-marks">${item.score !== null ? `${item.score} / ${item.totalMarks}` : '—'
            }</td>
            <td class="cell-center">${item.percentage !== null ? `${item.percentage}%` : '—'
            }</td>
            <td class="cell-center ${statusClass}">${escapeHtml(item.status)}</td>
          </tr>
        `;
        })
        .join('');

      const semPct = semMax > 0 ? Math.round((semEarned / semMax) * 100) : null;

      return `
        <div class="sem-section">
          <div class="sem-section-header">
            <span class="sem-badge">${escapeHtml(grp.semCode)}</span>
            <span class="sem-title">${escapeHtml(grp.semLabel)}</span>
            <span class="sem-subtotal">
              ${semMax > 0
          ? `Semester Total: ${semEarned} / ${semMax} (${semPct}%)`
          : 'Semester Status: Pending'
        }
            </span>
          </div>
          <table class="report-table">
            <thead>
              <tr>
                <th class="col-idx">#</th>
                <th>Subject</th>
                <th class="col-credits">Credits</th>
                <th class="col-marks">Marks</th>
                <th class="col-pct">%</th>
                <th class="col-status-cell">Status</th>
              </tr>
            </thead>
            <tbody>${rows}</tbody>
          </table>
        </div>
      `;
    })
    .join('');

  return `
    <div class="student-report-page">
      <div class="header-banner">
        <h1>Christ Bible College — Student Academic Score Report</h1>
        <p>${escapeHtml(courseName)} • ${escapeHtml(semesterFilterLabel)}${rosterIndexLabel ? ` • ${escapeHtml(rosterIndexLabel)}` : ''
    }</p>
      </div>
      <table class="meta-table">
        <tr>
          <td class="meta-label">Student Name</td>
          <td><strong>${escapeHtml(studentName)}</strong></td>
          <td class="meta-label">${showBatch ? 'Batch' : 'Course'}</td>
          <td>${escapeHtml(showBatch ? batch || '—' : courseName || '—')}</td>
        </tr>
        <tr>
          <td class="meta-label">Email / ID</td>
          <td>${escapeHtml(email || '—')}</td>
          <td class="meta-label">Grand Total</td>
          <td><strong>${maxTotal > 0 ? `${earnedTotal} / ${maxTotal} (${overallPct}%)` : 'Pending'
    }</strong></td>
        </tr>
      </table>
      ${sectionsHtml}
      <div class="footer-note">Generated on ${new Date().toLocaleString()} • Christ Bible College Examination System</div>
    </div>
  `;
};

/**
 * 1. Individual Student Evaluated Answer Sheet PDF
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
  const showBatch = isBtcCourse(course);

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
        <td colspan="5" class="empty-answers">
          Detailed question-by-question answers were not recorded for this earlier submission.
        </td>
      </tr>
    `;

  const courseOrBatchLabel = showBatch ? 'Course / Batch' : 'Course';
  const courseOrBatchValue = formatCourseWithOptionalBatch(course, batch);

  const htmlContent = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(studentName)} - ${escapeHtml(subject)} Answer Sheet</title>
  <style>
    @page { size: A4 portrait; margin: 14mm 12mm; }
    * { box-sizing: border-box; }
    body {
      font-family: 'Segoe UI', 'Nirmala UI', 'Gautami', Arial, sans-serif;
      color: #0f172a;
      margin: 0;
      padding: 0;
      font-size: 10.5pt;
      line-height: 1.45;
      background: #ffffff;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    ${CBC_WATERMARK_CSS}
    .header-banner {
      background: #1e3a8a;
      color: #ffffff;
      padding: 16px 20px;
      border-radius: 8px;
      margin-bottom: 14px;
    }
    .header-banner h1 { margin: 0 0 4px 0; font-size: 16pt; }
    .header-banner p { margin: 0; font-size: 9.5pt; color: #dbeafe; }
    .meta-table, .score-summary, .answers-table {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 14px;
    }
    .meta-table td, .score-summary td, .answers-table td {
      padding: 8px 10px;
      border: 1px solid #cbd5e1;
    }
    .meta-label { font-weight: 700; color: #475569; width: 16%; background: #f1f5f9; }
    .meta-value { width: 34%; }
    .score-summary td { text-align: center; }
    .stat-title { font-size: 8.5pt; text-transform: uppercase; color: #64748b; font-weight: 700; display: block; }
    .stat-num { font-size: 14pt; font-weight: 800; color: #1e3a8a; display: block; margin-top: 2px; }
    .stat-num--pass { color: #166534; }
    .stat-num--fail { color: #991b1b; }
    .answers-table th {
      background: #1e293b;
      color: #ffffff;
      text-align: left;
      padding: 8px 10px;
      border: 1px solid #1e293b;
      font-size: 9pt;
    }
    .row-pass { background: rgba(240, 253, 244, 0.88); }
    .row-fail { background: rgba(254, 242, 242, 0.88); }
    .col-num { width: 44px; font-weight: 700; color: #1e3a8a; text-align: center; }
    .col-q { width: 40%; }
    .col-ans { width: 22%; }
    .col-key { width: 22%; font-weight: 600; color: #166534; }
    .col-status { width: 95px; text-align: center; }
    .empty-answers { text-align: center; padding: 20px; color: #64748b; }
    .badge { display: inline-block; padding: 3px 8px; border-radius: 12px; font-size: 8.5pt; font-weight: 700; }
    .badge-pass { background: #dcfce7; color: #166534; border: 1px solid #86efac; }
    .badge-fail { background: #fee2e2; color: #991b1b; border: 1px solid #fca5a5; }
    .footer-note { margin-top: 16px; font-size: 8.5pt; color: #64748b; text-align: right; }
    @media print { body { -webkit-print-color-adjust: exact; print-color-adjust: exact; } }
  </style>
</head>
<body>
  <div class="cbc-watermark" aria-hidden="true">${WATERMARK_LABEL}</div>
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
      <td class="meta-label">${escapeHtml(courseOrBatchLabel)}</td>
      <td class="meta-value">${escapeHtml(courseOrBatchValue)}</td>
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
      <td><span class="stat-title">Total Score</span><span class="stat-num">${numScore} / ${numTotal}</span></td>
      <td><span class="stat-title">Percentage</span><span class="stat-num">${pct}%</span></td>
      <td><span class="stat-title">Correct Answers</span><span class="stat-num stat-num--pass">${correctCount}</span></td>
      <td><span class="stat-title">Incorrect Answers</span><span class="stat-num stat-num--fail">${incorrectCount}</span></td>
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
    <tbody>${rowsHtml}</tbody>
  </table>
  <div class="footer-note">Generated on ${new Date().toLocaleString()} • Christ Bible College Examination System</div>
  <script>window.onload = function () { setTimeout(function () { window.print(); }, 250); };</script>
</body>
</html>`;

  openPrintWindow(htmlContent);
};

/**
 * 2. Individual Student Complete Score Report PDF (First Design)
 */
export const exportStudentScoreReportPdf = ({
  studentName = 'Student',
  email = '',
  batch = '',
  courseName = '',
  semesterFilterLabel = 'All Semesters & Years',
  groupedReport = [],
  earnedTotal = 0,
  maxTotal = 0,
}) => {
  const pageBody = renderSingleStudentReportBody({
    studentName,
    email,
    batch: isBtcCourse(courseName) ? batch : '',
    courseName,
    semesterFilterLabel,
    groupedReport,
    earnedTotal,
    maxTotal,
  });

  const htmlContent = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(studentName)} - Student Score Report</title>
  <style>${SHARED_REPORT_STYLES}</style>
</head>
<body>
  <div class="cbc-watermark" aria-hidden="true">${WATERMARK_LABEL}</div>
  ${pageBody}
  <script>window.onload = function () { setTimeout(function () { window.print(); }, 250); };</script>
</body>
</html>`;

  openPrintWindow(htmlContent);
};

/**
 * 3. Master Score Sheet Roster PDF (Uses the same clean First Design per student)
 */
export const exportMasterScoreSheetPdf = ({
  courseName = 'Academic Program',
  semesterFilterLabel = 'All Semesters & Years',
  subjects = [],
  records = [],
}) => {
  const showBatch = isBtcCourse(courseName);

  const allPagesHtml = records
    .map((rec, rIdx) => {
      let earnedTotal = 0;
      let maxTotal = 0;

      const semMap = new Map();
      subjects.forEach((sub, sIdx) => {
        const semCode = sub._semCode || 'SEM';
        const semLabel = sub._semLabel || sub.semester_label || 'General';
        const key = `${semCode}__${semLabel}`;
        if (!semMap.has(key)) {
          semMap.set(key, {
            semCode,
            semLabel,
            items: [],
          });
        }

        const scoreEntry = rec.subjectScores?.[sIdx];
        if (!scoreEntry || !scoreEntry.attempted || scoreEntry.scoreText === '—') {
          semMap.get(key).items.push({
            subjectName: sub.subject_name,
            credits: sub.credit_hours || sub.credits || '',
            score: null,
            totalMarks: null,
            percentage: null,
            status: 'Not Attempted',
          });
        } else {
          const parts = String(scoreEntry.scoreText).split('/');
          const sVal = Number(parts[0]) || 0;
          const tVal = Number(parts[1]) || 0;
          const pct = tVal > 0 ? Math.round((sVal / tVal) * 100) : 0;
          earnedTotal += sVal;
          maxTotal += tVal;

          semMap.get(key).items.push({
            subjectName: sub.subject_name,
            credits: sub.credit_hours || sub.credits || '',
            score: sVal,
            totalMarks: tVal,
            percentage: pct,
            status: pct >= 40 ? 'PASS' : 'NEEDS REVIEW',
          });
        }
      });

      return renderSingleStudentReportBody({
        studentName: rec.studentName,
        email: rec.email === '—' ? '' : rec.email,
        batch: showBatch && rec.batch !== '—' ? rec.batch : '',
        courseName,
        semesterFilterLabel,
        groupedReport: Array.from(semMap.values()),
        earnedTotal,
        maxTotal,
        rosterIndexLabel: `Student ${rIdx + 1} of ${records.length}`,
      });
    })
    .join('');

  const htmlContent = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(courseName)} - Master Score Reports</title>
  <style>${SHARED_REPORT_STYLES}</style>
</head>
<body>
  <div class="cbc-watermark" aria-hidden="true">${WATERMARK_LABEL}</div>
  ${allPagesHtml}
  <script>window.onload = function () { setTimeout(function () { window.print(); }, 250); };</script>
</body>
</html>`;

  openPrintWindow(htmlContent);
};