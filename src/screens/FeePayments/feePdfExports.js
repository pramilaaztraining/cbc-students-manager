/**
 * ============================================================================
 * @file src/screens/FeePayments/feePdfExports.js
 * @description Printable PDF receipt and overview report generators for
 *              FeePaymentsScreen with centered diagonal "CHRIST BIBLE COLLEGE (CBC)"
 *              watermark on every printed page and zero inline CSS attributes.
 *
 *              - Uses studentIdentityUtils to display Roll Number instead of
 *                ID and keep Student Name separate from Roll Number.
 *              - Uses courseBatchUtils so Batch fields/columns appear ONLY for
 *                BTC.
 *              - Safely guards undefined/empty selectedBatch filters and
 *                falls back to row.student?.batch when exporting overview rows.
 * ============================================================================
 */

import {
  getDisplayBatch,
  isBtcCourse,
} from '../../utils/courseBatchUtils';
import {
  getStudentBasicDetails,
} from '../../utils/studentIdentityUtils';

const WATERMARK_LABEL = 'CHRIST BIBLE COLLEGE (CBC)';

/**
 * Escapes HTML special characters before interpolating into printable templates.
 */
const escapeHtml = (value) =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

/**
 * Shared CSS for the diagonal "CHRIST BIBLE COLLEGE (CBC)" page watermark.
 */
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
  .cbc-watermark--landscape {
    font-size: 46px;
  }
  .receipt-box, .report-header, .meta-bar, table {
    position: relative;
    z-index: 1;
  }
`;

/**
 * Writes printable HTML to a popup window and reliably triggers print once.
 */
const writeAndPrintPopup = (printWin, html) => {
  let triggered = false;
  const triggerPrint = () => {
    if (triggered) return;
    triggered = true;
    try {
      printWin.focus();
      printWin.print();
    } catch {
      // Ignore if window was closed by user
    }
  };

  printWin.document.open();
  printWin.document.write(html);
  printWin.document.close();
  printWin.onload = triggerPrint;
  setTimeout(triggerPrint, 500);
};

/**
 * Opens a printable payment receipt for a single paid installment.
 */
export function openInstallmentReceiptPdf({ inst, studentObj, selectedStudentId, selectedCourse }) {
  const details = getStudentBasicDetails(studentObj || { id: selectedStudentId }, {
    fallbackCourse: selectedCourse,
    nonBtcBatchFallback: '—',
  });

  const printWin = window.open('', '_blank', 'width=820,height=680');
  if (!printWin) {
    return {
      ok: false,
      message: 'Pop-up blocked by browser. Please allow pop-ups to export PDF.',
    };
  }

  const courseRowHtml = details.isBtc
    ? `<tr><td class="label">Course &amp; Batch</td><td class="val">${escapeHtml(details.courseAndBatch)}</td></tr>`
    : `<tr><td class="label">Course</td><td class="val">${escapeHtml(details.course)}</td></tr>`;

  const html = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>CBC Fee Receipt - Sem ${escapeHtml(inst.semester_number)} Inst ${escapeHtml(inst.installment_no)}</title>
  <style>
    body {
      font-family: Arial, Helvetica, sans-serif;
      color: #0f172a;
      padding: 32px;
      margin: 0;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    ${CBC_WATERMARK_CSS}
    .receipt-box { max-width: 680px; margin: 0 auto; border: 2px solid #1e3a8a; border-radius: 10px; padding: 28px; background: rgba(255, 255, 255, 0.92); }
    .header { text-align: center; border-bottom: 1px solid #cbd5e1; padding-bottom: 16px; margin-bottom: 20px; }
    .header h1 { margin: 0 0 4px; font-size: 20px; color: #1e3a8a; }
    .header p { margin: 0; font-size: 13px; color: #475569; }
    .badge { display: inline-block; margin-top: 8px; padding: 4px 12px; border-radius: 999px; background: #dcfce7; color: #15803d; font-size: 12px; font-weight: 700; }
    table { width: 100%; border-collapse: collapse; margin-top: 10px; font-size: 14px; }
    td { padding: 10px 8px; border-bottom: 1px solid #e2e8f0; }
    td.label { font-weight: 700; color: #475569; width: 38%; }
    td.val { font-weight: 600; color: #0f172a; }
    .amount-row td { background: #eff6ff; font-size: 16px; font-weight: 800; color: #1e3a8a; }
    .footer { margin-top: 28px; display: flex; justify-content: space-between; font-size: 12px; color: #64748b; }
    @media print { body { padding: 0; } .receipt-box { border-width: 1px; } }
  </style>
</head>
<body>
  <div class="cbc-watermark" aria-hidden="true">${WATERMARK_LABEL}</div>
  <div class="receipt-box">
    <div class="header">
      <h1>CHRIST BIBLE COLLEGE (CBC)</h1>
      <p>Official Fee Payment Receipt</p>
      <span class="badge">${escapeHtml(inst.status || 'Paid')}</span>
    </div>
    <table>
      <tr><td class="label">Student Name</td><td class="val">${escapeHtml(details.fullName)}</td></tr>
      <tr><td class="label">Roll No</td><td class="val">${escapeHtml(details.rollNumber)}</td></tr>
      ${courseRowHtml}
      <tr><td class="label">Semester</td><td class="val">Semester ${escapeHtml(inst.semester_number)}</td></tr>
      <tr><td class="label">Installment</td><td class="val">Installment #${escapeHtml(inst.installment_no)} (${escapeHtml(inst.fee_category || 'Course Fee')})</td></tr>
      <tr><td class="label">Payment Date</td><td class="val">${escapeHtml(String(inst.payment_date || '').slice(0, 10))}</td></tr>
      <tr><td class="label">Payment Mode</td><td class="val">${escapeHtml(inst.payment_mode || '—')}</td></tr>
      <tr><td class="label">Transaction / UTR Ref</td><td class="val">${escapeHtml(inst.transaction_ref || 'N/A')}</td></tr>
      <tr class="amount-row"><td class="label">Amount Paid</td><td class="val">Rs. ${Number(inst.amount || 0).toLocaleString('en-IN')}/-</td></tr>
    </table>
    <div class="footer">
      <span>Generated on ${escapeHtml(new Date().toLocaleDateString('en-IN'))}</span>
      <span>Authorized Signatory — CBC Office</span>
    </div>
  </div>
</body>
</html>`;

  writeAndPrintPopup(printWin, html);
  return { ok: true };
}

/**
 * Opens a printable multi-student fee status report with Roll No and Name
 * separated and Batch included only when BTC is present.
 */
export function openFeeOverviewPdf({
  rows,
  activeSemester,
  selectedCourse,
  selectedBatch,
  overviewStatusFilter,
}) {
  if (!Array.isArray(rows) || rows.length === 0) {
    return { ok: false, message: 'No student records available to export.' };
  }

  const printWin = window.open('', '_blank', 'width=1020,height=740');
  if (!printWin) {
    return {
      ok: false,
      message: 'Pop-up blocked by browser. Please allow pop-ups to export PDF.',
    };
  }

  const showBatchColumn =
    isBtcCourse(selectedCourse) || rows.some((r) => isBtcCourse(r.course));

  const scopeLabel = activeSemester === 0 ? 'All 4 Semesters' : `Semester ${activeSemester}`;
  const courseLabel = selectedCourse === 'ALL' ? 'All Fee-Applicable Courses' : selectedCourse;
  const batchMetaPart =
    showBatchColumn && selectedBatch && selectedBatch !== 'ALL'
      ? ` | Batch: ${escapeHtml(selectedBatch)}`
      : '';
  const filterLabel =
    overviewStatusFilter === 'all'
      ? 'All Statuses'
      : overviewStatusFilter === 'pending'
        ? 'Pending Only'
        : overviewStatusFilter === 'paid'
          ? 'Fully Paid Only'
          : 'Plan Not Set';

  const grandTotals = rows.reduce(
    (acc, r) => {
      acc.total += Number(r.total) || 0;
      acc.paid += Number(r.paid) || 0;
      acc.balance += Number(r.balance) || 0;
      return acc;
    },
    { total: 0, paid: 0, balance: 0 }
  );

  const rowsHtml = rows
    .map((row, idx) => {
      const details = getStudentBasicDetails(row.student || row, {
        fallbackName: row.fullName,
        fallbackRoll: row.rollNumber || row.id,
        fallbackCourse: row.course,
      });

      const statusText =
        row.paymentState === 'paid'
          ? 'Fully Paid'
          : row.paymentState === 'pending'
            ? 'Pending'
            : 'Plan Not Set';
      const batchCellHtml = showBatchColumn
        ? `<td>${escapeHtml(getDisplayBatch(details.course, row.batch || row.student?.batch))}</td>`
        : '';

      return `<tr>
        <td>${idx + 1}</td>
        <td>${escapeHtml(details.rollNumber)}</td>
        <td>${escapeHtml(details.fullName)}</td>
        <td>${escapeHtml(details.course)}</td>
        ${batchCellHtml}
        <td>${escapeHtml(details.phone)}</td>
        <td class="num">Rs. ${(Number(row.total) || 0).toLocaleString('en-IN')}</td>
        <td class="num">Rs. ${(Number(row.paid) || 0).toLocaleString('en-IN')}</td>
        <td class="num">Rs. ${(Number(row.balance) || 0).toLocaleString('en-IN')}</td>
        <td>${statusText}</td>
      </tr>`;
    })
    .join('');

  const html = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>CBC Student Fee Status Report - ${escapeHtml(scopeLabel)}</title>
  <style>
    body {
      font-family: Arial, Helvetica, sans-serif;
      color: #0f172a;
      padding: 24px;
      margin: 0;
      font-size: 12px;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    ${CBC_WATERMARK_CSS}
    .report-header { display: flex; justify-content: space-between; align-items: flex-end; border-bottom: 2px solid #1e3a8a; padding-bottom: 12px; margin-bottom: 16px; }
    .report-header h1 { margin: 0 0 4px; font-size: 18px; color: #1e3a8a; }
    .report-header p { margin: 0; color: #475569; font-size: 12px; }
    .meta-bar { display: flex; flex-wrap: wrap; gap: 16px; background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 6px; padding: 10px 14px; margin-bottom: 16px; font-weight: 600; }
    table { width: 100%; border-collapse: collapse; }
    th { background: #1e3a8a; color: #ffffff; text-align: left; padding: 8px 10px; font-size: 11px; text-transform: uppercase; }
    td { padding: 7px 10px; border-bottom: 1px solid #e2e8f0; }
    tr:nth-child(even) td { background: rgba(248, 250, 252, 0.85); }
    th.num, td.num { text-align: right; font-variant-numeric: tabular-nums; }
    tfoot td { background: #eff6ff !important; font-weight: 800; border-top: 2px solid #1e3a8a; color: #1e3a8a; }
    @media print { body { padding: 0; } @page { size: landscape; margin: 12mm; } }
  </style>
</head>
<body>
  <div class="cbc-watermark cbc-watermark--landscape" aria-hidden="true">${WATERMARK_LABEL}</div>
  <div class="report-header">
    <div>
      <h1>CHRIST BIBLE COLLEGE (CBC) — STUDENT FEE STATUS REPORT</h1>
      <p>Scope: ${escapeHtml(scopeLabel)} | Course: ${escapeHtml(courseLabel)}${batchMetaPart} | Filter: ${escapeHtml(filterLabel)}</p>
    </div>
    <p>Printed: ${escapeHtml(new Date().toLocaleDateString('en-IN'))}</p>
  </div>
  <div class="meta-bar">
    <span>Students Listed: ${rows.length}</span>
    <span>Total Fees: Rs. ${grandTotals.total.toLocaleString('en-IN')}/-</span>
    <span>Total Paid: Rs. ${grandTotals.paid.toLocaleString('en-IN')}/-</span>
    <span>Total Pending: Rs. ${grandTotals.balance.toLocaleString('en-IN')}/-</span>
  </div>
  <table>
    <thead>
      <tr>
        <th>#</th>
        <th>Roll No</th>
        <th>Student Name</th>
        <th>Course</th>
        ${showBatchColumn ? '<th>Batch</th>' : ''}
        <th>Phone</th>
        <th class="num">Total Fee</th>
        <th class="num">Paid</th>
        <th class="num">Pending</th>
        <th>Status</th>
      </tr>
    </thead>
    <tbody>${rowsHtml}</tbody>
    <tfoot>
      <tr>
        <td colspan="${showBatchColumn ? 6 : 5}">GRAND TOTAL (${rows.length} Students)</td>
        <td class="num">Rs. ${grandTotals.total.toLocaleString('en-IN')}</td>
        <td class="num">Rs. ${grandTotals.paid.toLocaleString('en-IN')}</td>
        <td class="num">Rs. ${grandTotals.balance.toLocaleString('en-IN')}</td>
        <td>—</td>
      </tr>
    </tfoot>
  </table>
</body>
</html>`;

  writeAndPrintPopup(printWin, html);
  return { ok: true };
}