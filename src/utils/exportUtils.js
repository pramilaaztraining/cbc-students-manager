/**
 * ============================================================================
 * @file src/utils/exportUtils.js
 * @description PDF and Excel/CSV export helpers with a centered diagonal
 *              "CHRIST BIBLE COLLEGE (CBC)" watermark on printed PDFs,
 *              UTF-8 BOM encoding for Excel exports, Roll Number identity,
 *              BTC-only batch display (supporting `batch`, `batch_name`, and
 *              `batch_code`), spreadsheet formula neutralization, and zero
 *              inline CSS.
 *
 * Updates in this revision:
 *  - Escaped `row.first_name` in `exportToPDF` with `escapeHtml` to prevent
 *    broken HTML on special characters.
 *  - Widened `.col-course` from `75px` to `105px` so labels like
 *    `M.Min / M.Div` fit cleanly on one line.
 * ============================================================================
 */

import { getDisplayBatch } from './courseBatchUtils';
import { getStudentRollNumber } from './studentIdentityUtils';

const WATERMARK_LABEL = 'CHRIST BIBLE COLLEGE (CBC)';

const escapeHtml = (value) =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

/**
 * Neutralizes leading formula trigger characters (`=`, `+`, `-`, `@`, `\t`, `\r`)
 * before quoting a cell for spreadsheet/CSV export.
 *
 * @param {*} value
 * @returns {string}
 */
const sanitizeCsvCell = (value) => {
  const raw = String(value ?? '');
  const safeValue = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safeValue.replace(/"/g, '""')}"`;
};

export const exportToPDF = (sortedRows) => {
  const printWindow = window.open('', '_blank');
  if (!printWindow) {
    alert('Please allow pop-ups in your browser to download the PDF.');
    return;
  }

  const now = new Date();
  const formattedDate = now.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
  const formattedTime = now.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
  const generationTimestamp = `${formattedDate}, ${formattedTime}`;

  const htmlContent = `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8" />
        <title>Registered Students Directory</title>
        <style>
          @page {
            size: A4 portrait;
            margin: 12mm 15mm 16mm 15mm;
          }
          body {
            font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif;
            color: #1e293b;
            margin: 0;
            padding: 10px;
            background-color: #ffffff;
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
          }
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
          .report-header {
            display: table;
            width: 100%;
            border-bottom: 3px solid #334155;
            padding-bottom: 12px;
            margin-bottom: 20px;
          }
          .report-title-cell {
            display: table-cell;
            vertical-align: bottom;
            text-align: left;
          }
          .report-title-cell p {
            margin: 0 0 4px 0;
            color: #64748b;
            font-size: 11px;
            text-transform: uppercase;
            letter-spacing: 0.5px;
            font-weight: 600;
          }
          .report-title-cell h2 {
            margin: 0;
            font-size: 20px;
            color: #0f172a;
            font-weight: 700;
            letter-spacing: -0.5px;
          }
          .report-meta-cell {
            display: table-cell;
            vertical-align: bottom;
            text-align: right;
            font-size: 11px;
            color: #64748b;
            line-height: 1.4;
          }
          .summary-card {
            background: rgba(248, 250, 252, 0.9);
            border: 1px solid #e2e8f0;
            border-radius: 6px;
            padding: 10px 14px;
            margin-bottom: 20px;
            font-size: 12px;
            font-weight: 600;
            color: #334155;
          }
          table {
            width: 100%;
            border-collapse: collapse;
            margin-top: 5px;
            font-size: 11px;
          }
          thead {
            display: table-header-group;
          }
          tr {
            break-inside: avoid;
            page-break-inside: avoid;
          }
          th {
            background: #334155;
            color: #ffffff;
            font-weight: 600;
            text-transform: uppercase;
            font-size: 10px;
            letter-spacing: 0.5px;
            padding: 10px;
            text-align: left;
            border: 1px solid #334155;
          }
          .col-roll {
            width: 115px;
          }
          .col-title {
            width: 55px;
          }
          .col-course {
            width: 105px;
          }
          .col-batch {
            width: 80px;
          }
          td {
            border: 1px solid #cbd5e1;
            padding: 8px 10px;
            vertical-align: middle;
            color: #334155;
          }
          tr:nth-child(even) td {
            background-color: rgba(248, 250, 252, 0.85);
          }
          .footer {
            margin-top: 24px;
            border-top: 1px solid #e2e8f0;
            padding-top: 10px;
            font-size: 10px;
            color: #94a3b8;
            text-align: left;
          }
        </style>
      </head>
      <body>
        <div class="cbc-watermark" aria-hidden="true">${WATERMARK_LABEL}</div>
        <div class="report-header">
          <div class="report-title-cell">
            <p>Christ Bible College (CBC) Bangalore</p>
            <h2>Registered Students Directory</h2>
          </div>
          <div class="report-meta-cell">
            <div><strong>Report Generated:</strong></div>
            <div>${escapeHtml(generationTimestamp)}</div>
          </div>
        </div>

        <div class="summary-card">
          Total Enrolled Students: ${sortedRows.length}
        </div>

        <table>
          <thead>
            <tr>
              <th class="col-roll">Roll No</th>
              <th class="col-title">Title</th>
              <th>First Name</th>
              <th>Last Name</th>
              <th>District</th>
              <th class="col-course">Course</th>
              <th class="col-batch">Batch (BTC)</th>
            </tr>
          </thead>
          <tbody>
            ${sortedRows
              .map((row) => {
                const rollNo = getStudentRollNumber(row, '—');
                const rawBatch = row.batch || row.batch_name || row.batch_code || '';
                const batchDisplay = getDisplayBatch(
                  row.course,
                  rawBatch,
                  '—',
                  row.batch_status
                );
                return `
              <tr>
                <td><b>${escapeHtml(rollNo)}</b></td>
                <td>${escapeHtml(row.title_prefix || '—')}</td>
                <td><b>${escapeHtml(row.first_name || '')}</b></td>
                <td>${escapeHtml(row.last_name || 'N/A')}</td>
                <td>${escapeHtml(row.district || '—')}</td>
                <td>${escapeHtml(row.course || '—')}</td>
                <td>${escapeHtml(batchDisplay)}</td>
              </tr>
            `;
              })
              .join('')}
          </tbody>
        </table>

        <div class="footer">
          CBC Academic Records &amp; Campus Stay Management
        </div>
      </body>
    </html>
  `;

  printWindow.document.open();
  printWindow.document.write(htmlContent);
  printWindow.document.close();
  printWindow.focus();
  setTimeout(() => {
    printWindow.print();
  }, 400);
};

export const exportToExcel = (sortedRows) => {
  const headers = [
    'Roll No',
    'Title',
    'First Name',
    'Last Name',
    'District',
    'Course',
    'Batch (BTC)',
  ];
  const csvRows = [headers.join(',')];

  sortedRows.forEach((row) => {
    const rollNo = getStudentRollNumber(row, '');
    const rawBatch = row.batch || row.batch_name || row.batch_code || '';
    const batchDisplay = getDisplayBatch(
      row.course,
      rawBatch,
      '',
      row.batch_status
    );

    const values = [
      sanitizeCsvCell(rollNo),
      sanitizeCsvCell(row.title_prefix || ''),
      sanitizeCsvCell(row.first_name || ''),
      sanitizeCsvCell(row.last_name || ''),
      sanitizeCsvCell(row.district || ''),
      sanitizeCsvCell(row.course || ''),
      sanitizeCsvCell(batchDisplay),
    ];
    csvRows.push(values.join(','));
  });

  // Prefix UTF-8 BOM and use CRLF line endings so bilingual English & Telugu text renders cleanly in Excel
  const blob = new Blob(['\uFEFF' + csvRows.join('\r\n')], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', 'registered_students_directory.csv');
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 5000);
};