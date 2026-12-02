/**
 * ============================================================================
 * @file StudentDirectoryPdfExport.js
 * @description Dedicated PDF Export utility for Section 1: Registered Student
 *              Directory and Individual Student Application Profiles.
 * ============================================================================
 */

import { resolveMediaUrl } from './StudentFormConstants';

const escapeHtml = (value) => {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
};

/**
 * Sanitizes a segment so it is safe for filenames on Windows, macOS, and Linux.
 */
const sanitizeFileSegment = (value) => {
  return String(value ?? '')
    .trim()
    .replace(/[/\\?%*:|"<>]/g, '-')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
};

/**
 * Returns today's date formatted as YYYY-MM-DD in local time.
 */
const getTodayDateSegment = () => {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
};

/**
 * Builds a descriptive filename containing active Batch, Course, and Date.
 * Example: Student_Directory_Batch-8_All-Courses_2026-12-02
 */
const buildDirectoryPdfFilename = ({ batchFilter = 'ALL', courseFilter = 'ALL' }) => {
  const batchPart =
    batchFilter && batchFilter !== 'ALL'
      ? sanitizeFileSegment(batchFilter)
      : 'All-Batches';

  const coursePart =
    courseFilter && courseFilter !== 'ALL'
      ? sanitizeFileSegment(courseFilter)
      : 'All-Courses';

  const datePart = getTodayDateSegment();

  return `Student_Directory_${batchPart}_${coursePart}_${datePart}`;
};

/**
 * Opens a clean, styled print-to-PDF window so users can save directly as PDF
 * with headers, footers, page numbers, and crisp table borders.
 */
const openPdfPrintWindow = (htmlContent, documentTitle) => {
  const printWindow = window.open('', '_blank', 'width=1100,height=800');
  if (!printWindow) {
    alert('Please allow pop-ups in your browser to download the PDF.');
    return;
  }

  printWindow.document.open();
  printWindow.document.write(htmlContent);
  printWindow.document.close();
  printWindow.document.title = documentTitle;

  printWindow.onload = () => {
    printWindow.document.title = documentTitle;
    setTimeout(() => {
      printWindow.focus();
      printWindow.print();
    }, 250);
  };
};

/**
 * Exports the currently filtered Registered Student Directory table as a PDF.
 */
export function downloadStudentDirectoryPdf({
  rows = [],
  filters = {},
  isAdmin = false,
}) {
  const { searchTerm = '', batchFilter = 'ALL', courseFilter = 'ALL' } = filters;
  const pdfFilename = buildDirectoryPdfFilename({ batchFilter, courseFilter });

  const generatedOn = new Date().toLocaleString('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });

  const activeFilters = [
    batchFilter !== 'ALL' ? `Batch: ${batchFilter}` : 'Batch: All Batches',
    courseFilter !== 'ALL' ? `Course: ${courseFilter}` : 'Course: All Courses',
    searchTerm.trim() ? `Search: "${searchTerm.trim()}"` : null,
  ]
    .filter(Boolean)
    .join('  |  ');

  const tableRowsHtml =
    rows.length === 0
      ? `<tr><td colspan="${isAdmin ? 10 : 9}" class="empty">No student records match the current filters.</td></tr>`
      : rows
          .map((row, idx) => {
            const fullName = [row.title_prefix, row.first_name, row.last_name]
              .filter(Boolean)
              .join(' ')
              .trim();
            const location = [row.district, row.city, row.state]
              .filter(Boolean)
              .join(', ');
            const admissionStatus = row.is_batch_admitted
              ? `Admitted (${row.batch || ''})`
              : 'Pending Admission';
            const decision = row.office_decision || 'Pending';

            return `
              <tr>
                <td>${idx + 1}</td>
                <td>${escapeHtml(row.id)}</td>
                <td>
                  <strong>${escapeHtml(fullName || '—')}</strong>
                  ${
                    row.gender || row.age
                      ? `<div class="sub">${escapeHtml(
                          [row.gender, row.age ? `${row.age} yrs` : '']
                            .filter(Boolean)
                            .join(' • ')
                        )}</div>`
                      : ''
                  }
                </td>
                <td>${escapeHtml(row.phone || '—')}</td>
                <td>${escapeHtml(row.email || '—')}</td>
                <td>${escapeHtml(`${row.course || '—'} (${row.batch || '—'})`)}</td>
                <td>
                  <span class="badge ${row.is_batch_admitted ? 'badge-green' : 'badge-gray'}">
                    ${escapeHtml(admissionStatus)}
                  </span>
                </td>
                ${
                  isAdmin
                    ? `<td>
                        <span class="badge badge-${decision.toLowerCase()}">
                          ${escapeHtml(decision)}
                        </span>
                      </td>`
                    : ''
                }
                <td>${escapeHtml(location || '—')}</td>
                <td>${escapeHtml(row.country || 'India')}</td>
              </tr>
            `;
          })
          .join('');

  const html = `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8" />
        <title>${escapeHtml(pdfFilename)}</title>
        <style>
          @page {
            size: A4 landscape;
            margin: 12mm;
          }
          body {
            font-family: 'Segoe UI', Arial, sans-serif;
            color: #0f172a;
            margin: 0;
            padding: 0;
            font-size: 11px;
          }
          .header {
            display: flex;
            justify-content: space-between;
            align-items: flex-end;
            border-bottom: 2px solid #1e3a8a;
            padding-bottom: 8px;
            margin-bottom: 12px;
          }
          .header h1 {
            margin: 0;
            font-size: 18px;
            color: #1e3a8a;
          }
          .header p {
            margin: 3px 0 0;
            font-size: 11px;
            color: #475569;
          }
          .meta {
            text-align: right;
            font-size: 10.5px;
            color: #475569;
          }
          table {
            width: 100%;
            border-collapse: collapse;
          }
          th {
            background: #1e3a8a;
            color: #ffffff;
            font-weight: 700;
            text-align: left;
            padding: 7px 6px;
            font-size: 10.5px;
            border: 1px solid #1e3a8a;
          }
          td {
            padding: 6px;
            border: 1px solid #cbd5e1;
            vertical-align: top;
            word-break: break-word;
          }
          tr:nth-child(even) td {
            background: #f8fafc;
          }
          .sub {
            font-size: 9.5px;
            color: #64748b;
            margin-top: 2px;
          }
          .badge {
            display: inline-block;
            padding: 2px 7px;
            border-radius: 999px;
            font-size: 9.5px;
            font-weight: 700;
            white-space: nowrap;
          }
          .badge-green, .badge-approved {
            background: #dcfce7;
            color: #166534;
          }
          .badge-gray {
            background: #f1f5f9;
            color: #475569;
          }
          .badge-pending {
            background: #fef9c3;
            color: #854d0e;
          }
          .badge-rejected {
            background: #fee2e2;
            color: #991b1b;
          }
          .empty {
            text-align: center;
            padding: 18px;
            color: #64748b;
          }
        </style>
      </head>
      <body>
        <div class="header">
          <div>
            <h1>Registered Student Directory (${rows.length})</h1>
            <p>${escapeHtml(activeFilters)}</p>
          </div>
          <div class="meta">
            <div><strong>Generated:</strong> ${escapeHtml(generatedOn)}</div>
            <div><strong>Total Records:</strong> ${rows.length}</div>
          </div>
        </div>

        <table>
          <thead>
            <tr>
              <th>#</th>
              <th>ID</th>
              <th>Full Name</th>
              <th>Phone</th>
              <th>Email</th>
              <th>Course / Batch</th>
              <th>Admission Status</th>
              ${isAdmin ? '<th>Office Review</th>' : ''}
              <th>District / City / State</th>
              <th>Country</th>
            </tr>
          </thead>
          <tbody>
            ${tableRowsHtml}
          </tbody>
        </table>
      </body>
    </html>
  `;

  openPdfPrintWindow(html, pdfFilename);
}

/**
 * Exports an individual student's complete application record as a printable A4 PDF.
 */
export function downloadSingleStudentPdf(row, isAdmin = false) {
  if (!row) return;

  const fullName = [row.title_prefix, row.first_name, row.last_name]
    .filter(Boolean)
    .join(' ')
    .trim();
  const safeName = sanitizeFileSegment(fullName || 'Student');
  const safeBatch = sanitizeFileSegment(row.batch || 'No-Batch');
  const safeCourse = sanitizeFileSegment(row.course || 'No-Course');
  const datePart = getTodayDateSegment();
  const singlePdfFilename = `Student_Profile_${row.id}_${safeName}_${safeBatch}_${safeCourse}_${datePart}`;

  const photoUrl = resolveMediaUrl(row.photo_url);
  const interests = Array.isArray(row.interest)
    ? row.interest.join(', ')
    : row.interest || '—';

  const html = `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8" />
        <title>${escapeHtml(singlePdfFilename)}</title>
        <style>
          @page {
            size: A4 portrait;
            margin: 14mm;
          }
          body {
            font-family: 'Segoe UI', Arial, sans-serif;
            color: #0f172a;
            font-size: 12px;
            margin: 0;
          }
          .top {
            display: flex;
            justify-content: space-between;
            align-items: center;
            border-bottom: 2px solid #1e3a8a;
            padding-bottom: 10px;
            margin-bottom: 14px;
          }
          .top h1 {
            margin: 0 0 4px;
            font-size: 19px;
            color: #1e3a8a;
          }
          .photo {
            width: 74px;
            height: 74px;
            border-radius: 8px;
            object-fit: cover;
            border: 1px solid #94a3b8;
          }
          h2 {
            font-size: 13px;
            text-transform: uppercase;
            background: #eff6ff;
            color: #1e3a8a;
            padding: 6px 10px;
            margin: 14px 0 8px;
            border-left: 4px solid #1e3a8a;
          }
          table {
            width: 100%;
            border-collapse: collapse;
          }
          td {
            padding: 6px 8px;
            border: 1px solid #cbd5e1;
            width: 25%;
          }
          td.lbl {
            font-weight: 700;
            background: #f8fafc;
            color: #334155;
          }
          .office-box {
            border: 2px solid #0f172a;
            margin-top: 16px;
            padding: 8px;
          }
          .office-box h2 {
            background: #0f172a;
            color: #ffffff;
            border-left: none;
            margin-top: 0;
          }
        </style>
      </head>
      <body>
        <div class="top">
          <div>
            <h1>Student Registration Profile</h1>
            <div><strong>ID:</strong> ${escapeHtml(row.id)} &nbsp;|&nbsp; <strong>Course:</strong> ${escapeHtml(
    row.course || '—'
  )} &nbsp;|&nbsp; <strong>Batch:</strong> ${escapeHtml(row.batch || '—')}</div>
          </div>
          ${photoUrl ? `<img src="${escapeHtml(photoUrl)}" class="photo" alt="Photo" />` : ''}
        </div>

        <h2>Personal & Identity Details</h2>
        <table>
          <tr>
            <td class="lbl">Full Name</td>
            <td>${escapeHtml(fullName || '—')}</td>
            <td class="lbl">Gender / Age</td>
            <td>${escapeHtml([row.gender, row.age ? `${row.age} yrs` : ''].filter(Boolean).join(' / ') || '—')}</td>
          </tr>
          <tr>
            <td class="lbl">Date of Birth</td>
            <td>${escapeHtml(row.date_of_birth || '—')}</td>
            <td class="lbl">Nationality</td>
            <td>${escapeHtml(row.nationality || '—')}</td>
          </tr>
          <tr>
            <td class="lbl">Mother Tongue</td>
            <td>${escapeHtml(row.mother_tongue || '—')}</td>
            <td class="lbl">Other Languages</td>
            <td>${escapeHtml(row.other_languages || '—')}</td>
          </tr>
          <tr>
            <td class="lbl">Occupation</td>
            <td>${escapeHtml(row.occupation || '—')}</td>
            <td class="lbl">Areas of Interest</td>
            <td>${escapeHtml(interests)}</td>
          </tr>
        </table>

        <h2>Contact & Residential Address</h2>
        <table>
          <tr>
            <td class="lbl">Phone</td>
            <td>${escapeHtml(row.phone || '—')}</td>
            <td class="lbl">Email</td>
            <td>${escapeHtml(row.email || '—')}</td>
          </tr>
          <tr>
            <td class="lbl">Permanent Address</td>
            <td colspan="3">${escapeHtml(row.permanent_address || '—')}</td>
          </tr>
          <tr>
            <td class="lbl">Town / City</td>
            <td>${escapeHtml([row.town, row.city].filter(Boolean).join(', ') || '—')}</td>
            <td class="lbl">District</td>
            <td>${escapeHtml(row.district || '—')}</td>
          </tr>
          <tr>
            <td class="lbl">State / Country</td>
            <td>${escapeHtml([row.state, row.country].filter(Boolean).join(', ') || '—')}</td>
            <td class="lbl">Pin Code</td>
            <td>${escapeHtml(row.pin_code || '—')}</td>
          </tr>
        </table>

        <h2>Family & Marital Details</h2>
        <table>
          <tr>
            <td class="lbl">Father's Name</td>
            <td>${escapeHtml(row.father_name || '—')}</td>
            <td class="lbl">Mother's Name</td>
            <td>${escapeHtml(row.mother_name || '—')}</td>
          </tr>
          <tr>
            <td class="lbl">Marital Status</td>
            <td>${escapeHtml(row.marital_status || '—')}</td>
            <td class="lbl">Children Count</td>
            <td>${escapeHtml(row.children_count ?? '0')}</td>
          </tr>
          <tr>
            <td class="lbl">Spouse Name</td>
            <td>${escapeHtml(row.spouse_name || '—')}</td>
            <td class="lbl">Spouse Occupation</td>
            <td>${escapeHtml(row.spouse_occupation || '—')}</td>
          </tr>
        </table>

        ${
          isAdmin
            ? `
          <div class="office-box">
            <h2>FOR OFFICE USE ONLY</h2>
            <table>
              <tr>
                <td class="lbl">Application Received</td>
                <td>${escapeHtml(row.office_application_received || '—')}</td>
                <td class="lbl">Application Fee Received</td>
                <td>${escapeHtml(row.office_application_fee_received || '—')}</td>
              </tr>
              <tr>
                <td class="lbl">Photograph Received</td>
                <td>${escapeHtml(row.office_photograph_received || '—')}</td>
                <td class="lbl">Reviewed By</td>
                <td>${escapeHtml(row.office_reviewed_by || '—')}</td>
              </tr>
              <tr>
                <td class="lbl">Decision</td>
                <td>${escapeHtml(row.office_decision || 'Pending')}</td>
                <td class="lbl">Decision Date</td>
                <td>${escapeHtml(row.office_decision_date || '—')}</td>
              </tr>
              <tr>
                <td class="lbl">Remarks</td>
                <td colspan="3">${escapeHtml(row.office_remarks || '—')}</td>
              </tr>
            </table>
          </div>
        `
            : ''
        }
      </body>
    </html>
  `;

  openPdfPrintWindow(html, singlePdfFilename);
}