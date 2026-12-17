/**
 * ============================================================================
 * @file src/screens/ExaminationScoreScreen/ExamAnswerSheetPdf.js
 * @description Generates A4 Portrait Academic Score Reports and Evaluated
 *              Answer Sheets linked to `/ExamReportPrint.css` (zero inline CSS
 *              styles) with a centered diagonal "CHRIST BIBLE COLLEGE (CBC)"
 *              watermark on every page. Batch details are included only when
 *              the course is BTC.
 * ============================================================================
 */

import {
  formatCourseWithOptionalBatch,
  isBtcCourse,
  isUnassignedBatchValue,
} from './ExaminationHelpers';

const WATERMARK_LABEL = 'CHRIST BIBLE COLLEGE (CBC)';

const escapeHtml = (val) =>
  String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const getExamPrintStylesheetUrl = () => {
  const origin =
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : '';
  return `${origin}/ExamReportPrint.css`;
};

/**
 * Opens a print window and triggers `window.print()`. Returns `{ ok: boolean, message?: string }`
 * instead of blocking with `alert()`.
 */
const openPrintWindow = (htmlContent, documentTitle, onPopupBlocked) => {
  const popupBlockedMsg =
    'Please allow pop-ups in your browser to download/print the PDF.';
  const printWindow =
    typeof window !== 'undefined'
      ? window.open('', '_blank', 'width=980,height=840')
      : null;

  if (!printWindow) {
    if (typeof onPopupBlocked === 'function') {
      onPopupBlocked(popupBlockedMsg);
    }
    return { ok: false, message: popupBlockedMsg };
  }

  let triggered = false;
  let fallbackTimer = null;

  const triggerPrint = () => {
    if (triggered) return;
    triggered = true;
    if (fallbackTimer) {
      clearTimeout(fallbackTimer);
      fallbackTimer = null;
    }
    try {
      if (printWindow.closed) return;
      if (documentTitle) {
        printWindow.document.title = documentTitle;
      }
      printWindow.focus();
      printWindow.print();
    } catch {
      // Ignore errors if the user closes the print window early
    }
  };

  try {
    printWindow.document.open();
    printWindow.document.write(htmlContent);
    printWindow.document.close();
    if (documentTitle) {
      printWindow.document.title = documentTitle;
    }
    printWindow.onload = triggerPrint;
    fallbackTimer = setTimeout(triggerPrint, 600);
  } catch {
    if (fallbackTimer) clearTimeout(fallbackTimer);
    return { ok: false, message: 'Unable to render printable report window.' };
  }

  return { ok: true };
};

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
  const cleanBatch =
    showBatch && !isUnassignedBatchValue(batch) ? String(batch).trim() : '';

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
              <td class="cell-marks">${
                item.score !== null ? `${item.score} / ${item.totalMarks}` : '—'
              }</td>
              <td class="cell-center">${
                item.percentage !== null ? `${item.percentage}%` : '—'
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
              ${
                semMax > 0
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
        <p>${escapeHtml(courseName)} • ${escapeHtml(semesterFilterLabel)}${
          rosterIndexLabel ? ` • ${escapeHtml(rosterIndexLabel)}` : ''
        }</p>
      </div>
      <table class="meta-table">
        <tr>
          <td class="meta-label">Student Name</td>
          <td><strong>${escapeHtml(studentName)}</strong></td>
          <td class="meta-label">${showBatch ? 'Batch' : 'Course'}</td>
          <td>${escapeHtml(showBatch ? cleanBatch || '—' : courseName || '—')}</td>
        </tr>
        <tr>
          <td class="meta-label">Email / ID</td>
          <td>${escapeHtml(email || '—')}</td>
          <td class="meta-label">Grand Total</td>
          <td><strong>${
            maxTotal > 0 ? `${earnedTotal} / ${maxTotal} (${overallPct}%)` : 'Pending'
          }</strong></td>
        </tr>
      </table>
      ${sectionsHtml}
      <div class="footer-note">Generated on ${escapeHtml(
        new Date().toLocaleString()
      )} • Christ Bible College Examination System</div>
    </div>
  `;
};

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
  onError,
}) => {
  const safeBreakdown = Array.isArray(breakdown) ? breakdown : [];
  const numScore = Number(score) || 0;
  const numTotal = Number(totalMarks) || 0;
  const pct = numTotal > 0 ? Math.round((numScore / numTotal) * 100) : 0;
  const passed = pct >= 40;
  const showBatch = isBtcCourse(course);
  const stylesheetHref = getExamPrintStylesheetUrl();
  const documentTitle = `${studentName} - ${subject} Answer Sheet`;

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
  <title>${escapeHtml(documentTitle)}</title>
  <link rel="stylesheet" href="${escapeHtml(stylesheetHref)}" />
</head>
<body class="cbc-print-exam">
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
      <td class="meta-value">${escapeHtml(
        examDate || new Date().toISOString().slice(0, 10)
      )}</td>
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
  <div class="footer-note">Generated on ${escapeHtml(
    new Date().toLocaleString()
  )} • Christ Bible College Examination System</div>
</body>
</html>`;

  return openPrintWindow(htmlContent, documentTitle, onError);
};

export const exportStudentScoreReportPdf = ({
  studentName = 'Student',
  email = '',
  batch = '',
  courseName = '',
  semesterFilterLabel = 'All Semesters & Years',
  groupedReport = [],
  earnedTotal = 0,
  maxTotal = 0,
  onError,
}) => {
  const stylesheetHref = getExamPrintStylesheetUrl();
  const documentTitle = `${studentName} - Student Score Report`;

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
  <title>${escapeHtml(documentTitle)}</title>
  <link rel="stylesheet" href="${escapeHtml(stylesheetHref)}" />
</head>
<body class="cbc-print-exam">
  <div class="cbc-watermark" aria-hidden="true">${WATERMARK_LABEL}</div>
  ${pageBody}
</body>
</html>`;

  return openPrintWindow(htmlContent, documentTitle, onError);
};

export const exportMasterScoreSheetPdf = ({
  courseName = 'Academic Program',
  semesterFilterLabel = 'All Semesters & Years',
  subjects = [],
  records = [],
  onError,
}) => {
  const showBatch = isBtcCourse(courseName);
  const stylesheetHref = getExamPrintStylesheetUrl();
  const documentTitle = `${courseName} - Master Score Reports`;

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
        batch:
          showBatch && rec.batch !== '—' && !isUnassignedBatchValue(rec.batch)
            ? rec.batch
            : '',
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
  <title>${escapeHtml(documentTitle)}</title>
  <link rel="stylesheet" href="${escapeHtml(stylesheetHref)}" />
</head>
<body class="cbc-print-exam">
  <div class="cbc-watermark" aria-hidden="true">${WATERMARK_LABEL}</div>
  ${allPagesHtml}
</body>
</html>`;

  return openPrintWindow(htmlContent, documentTitle, onError);
};