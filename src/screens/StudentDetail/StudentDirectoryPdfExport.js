/**
 * ============================================================================
 * @file src/screens/StudentDetail/StudentDirectoryPdfExport.js
 * @description Printable PDF export helpers for the Student Management directory
 *              (filtered student list -> Student_Directory_<BATCH>_<COURSE>
 *              [_<STATUS>]_<DATE>) and individual student admission profiles
 *              (Student_Profile_<ROLL_NO>_<FULL_NAME>_<DATE>). Includes
 *              "Student Registration Profile" heading, formatted roll numbers
 *              (BTC_<BATCH>_<SEQ> for BTC; CBC_<COURSE>_<YEAR>_<SEQ> for
 *              other courses), Generated date & time, diagonal
 *              "CHRIST BIBLE COLLEGE (CBC)" watermark, and zero inline CSS.
 * ============================================================================
 */

import {
  isBtcCourse,
  formatStudentRollNo,
  formatStudentFullName,
  resolveEffectiveOfficeDecision,
  resolveMediaUrl,
} from './StudentFormConstants';

// Watermark label applied across printed landscape directory and portrait profile pages
const WATERMARK_LABEL = 'CHRIST BIBLE COLLEGE (CBC)';

const STATUS_FILTER_LABELS = {
  ALL: 'All Statuses',
  ADMITTED: 'Admitted',
  PENDING_ADMISSION: 'Pending Admission',
  APPROVED: 'Approved',
  PENDING_REVIEW: 'Pending Review',
  REJECTED: 'Rejected',
};

// Shared diagonal watermark CSS rendered across every printed page
const CBC_WATERMARK_CSS = `
  .cbc-watermark {
    position: fixed;
    top: 50%;
    left: 50%;
    transform: translate(-50%, -50%) rotate(-35deg);
    font-size: 40px;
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
`;

// Escape dynamic student and filter strings before injecting into print HTML
const escapeHtml = (value) => {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
};

// Strip filesystem-unsafe characters so exported PDF titles work cleanly across OSes
const sanitizeFileSegment = (value) => {
  return String(value ?? '')
    .trim()
    .replace(/[/\\?%*:|"<>]/g, '-')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
};

// Format current local date as YYYY-MM-DD for report filenames
const getTodayDateSegment = () => {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
};

// Format readable Generated date and time string (e.g., "6 Dec 2026, 6:02 pm")
const getFormattedGeneratedTimestamp = () =>
  new Date().toLocaleString('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });

// Resolve formatted roll number (BTC_<BATCH>_<SEQ> for BTC; CBC_<COURSE>_<YEAR>_<SEQ> otherwise)
const resolveDisplayRollNo = (student = {}) =>
  formatStudentRollNo(student, { useYearForNonBtc: true }) || '—';

// Format course display (with batch only for BTC)
const formatCourseLabel = (student = {}) => {
  const course = student.course || '—';
  if (isBtcCourse(student.course) && student.batch) {
    return `${course} (${student.batch})`;
  }
  return course;
};

// Build a descriptive filename reflecting active batch, course, and status filters
const buildDirectoryPdfFilename = ({
  batchFilter = 'ALL',
  courseFilter = 'ALL',
  statusFilter = 'ALL',
}) => {
  const batchPart =
    isBtcCourse(courseFilter) && batchFilter && batchFilter !== 'ALL'
      ? sanitizeFileSegment(batchFilter)
      : 'All-Batches';

  const coursePart =
    courseFilter && courseFilter !== 'ALL'
      ? sanitizeFileSegment(courseFilter)
      : 'All-Courses';

  const statusPart =
    statusFilter && statusFilter !== 'ALL'
      ? `_${sanitizeFileSegment(STATUS_FILTER_LABELS[statusFilter] || statusFilter)}`
      : '';

  const datePart = getTodayDateSegment();

  return `Student_Directory_${batchPart}_${coursePart}${statusPart}_${datePart}`;
};

// Render HTML into a print window and trigger browser PDF/print dialog reliably
const openPdfPrintWindow = (htmlContent, documentTitle) => {
  const printWindow = window.open('', '_blank', 'width=1100,height=800');
  if (!printWindow) {
    alert('Please allow pop-ups in your browser to download the PDF.');
    return;
  }

  let triggered = false;
  const triggerPrint = () => {
    if (triggered) return;
    triggered = true;
    try {
      printWindow.document.title = documentTitle;
      printWindow.focus();
      printWindow.print();
    } catch {
      // Ignore errors if the print window was closed early
    }
  };

  printWindow.document.open();
  printWindow.document.write(htmlContent);
  printWindow.document.close();
  printWindow.document.title = documentTitle;
  printWindow.onload = triggerPrint;
  setTimeout(triggerPrint, 450);
};

/**
 * Exports the currently filtered student directory table as a landscape A4 PDF
 * using persisted or formatted roll numbers.
 */
export function downloadStudentDirectoryPdf({
  rows = [],
  filters = {},
  isAdmin = false,
}) {
  const {
    searchTerm = '',
    batchFilter = 'ALL',
    courseFilter = 'ALL',
    statusFilter = 'ALL',
  } = filters;
  const pdfFilename = buildDirectoryPdfFilename({
    batchFilter,
    courseFilter,
    statusFilter,
  });

  const generatedOn = getFormattedGeneratedTimestamp();

  const activeFilters = [
    isBtcCourse(courseFilter)
      ? batchFilter !== 'ALL'
        ? `Batch: ${batchFilter}`
        : 'Batch: All Batches'
      : null,
    courseFilter !== 'ALL' ? `Course: ${courseFilter}` : 'Course: All Courses',
    statusFilter !== 'ALL'
      ? `Status: ${STATUS_FILTER_LABELS[statusFilter] || statusFilter}`
      : 'Status: All Statuses',
    searchTerm.trim() ? `Search: "${searchTerm.trim()}"` : null,
  ]
    .filter(Boolean)
    .join('  |  ');

  const tableRowsHtml =
    rows.length === 0
      ? `<tr><td colspan="${isAdmin ? 10 : 9}" class="empty">No student records match the current filters.</td></tr>`
      : rows
        .map((row, idx) => {
          const rollNo = resolveDisplayRollNo(row);
          const fullName = formatStudentFullName(row);
          const location = [row.district, row.city, row.state]
            .filter(Boolean)
            .join(', ');
          const admissionStatus = row.is_batch_admitted
            ? isBtcCourse(row.course) && row.batch
              ? `Admitted (${row.batch})`
              : 'Admitted'
            : 'Pending Admission';
          const decision = resolveEffectiveOfficeDecision(row);

          return `
              <tr>
                <td>${idx + 1}</td>
                <td><strong>${escapeHtml(rollNo)}</strong></td>
                <td>
                  <strong>${escapeHtml(fullName || '—')}</strong>
                  ${row.gender || row.age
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
                <td>${escapeHtml(formatCourseLabel(row))}</td>
                <td>
                  <span class="badge ${row.is_batch_admitted ? 'badge-green' : 'badge-gray'}">
                    ${escapeHtml(admissionStatus)}
                  </span>
                </td>
                ${isAdmin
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
            margin: 0;
          }
          body {
            font-family: 'Segoe UI', Arial, sans-serif;
            color: #0f172a;
            margin: 0;
            padding: 12mm;
            box-sizing: border-box;
            font-size: 11px;
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
          }
          ${CBC_WATERMARK_CSS}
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
            background: rgba(248, 250, 252, 0.85);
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
        <div class="cbc-watermark cbc-watermark--landscape" aria-hidden="true">${WATERMARK_LABEL}</div>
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
              <th>Roll No</th>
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
 * Exports a single student's complete profile as a portrait A4 PDF with the
 * "Student Registration Profile" heading, formatted Roll No, Generated timestamp,
 * and filename format Student_Profile_<ROLL_NO>_<FULL_NAME>_<DATE>.
 */
export function downloadSingleStudentPdf(row, isAdmin = false) {
  if (!row) return;

  const rollNo = resolveDisplayRollNo(row);
  const fullName = formatStudentFullName(row);
  const safeRollNo = sanitizeFileSegment(rollNo);
  const safeName = sanitizeFileSegment(fullName || 'Student');
  const datePart = getTodayDateSegment();
  const singlePdfFilename = `Student_Profile_${safeRollNo}_${safeName}_${datePart}`;
  const generatedOn = getFormattedGeneratedTimestamp();
  const rowIsBtc = isBtcCourse(row.course);

  const photoUrl = resolveMediaUrl(row.photo_url);
  const effectiveDecision = resolveEffectiveOfficeDecision(row);
  const interests = Array.isArray(row.interest)
    ? row.interest.join(', ')
    : row.interest || '—';

  // Parse educational qualifications whether stored as an array or JSON string
  let parsedQualifications = row.qualifications;
  if (typeof parsedQualifications === 'string') {
    try {
      parsedQualifications = JSON.parse(parsedQualifications);
    } catch {
      parsedQualifications = [];
    }
  }
  const qualificationRows = Array.isArray(parsedQualifications)
    ? parsedQualifications.filter(
      (q) => q && (q.degree || q.institution || q.year)
    )
    : [];

  const qualificationTableHtml =
    qualificationRows.length > 0
      ? `
        <table class="qual-table">
          <thead>
            <tr>
              <th class="col-sno">S. No</th>
              <th class="col-degree">Degree / Qualification</th>
              <th class="col-inst">Institution / Board / University</th>
              <th class="col-year">Year</th>
            </tr>
          </thead>
          <tbody>
            ${qualificationRows
        .map(
          (q, i) => `
              <tr>
                <td>${i + 1}</td>
                <td>${escapeHtml(q.degree || '—')}</td>
                <td>${escapeHtml(q.institution || '—')}</td>
                <td>${escapeHtml(q.year || '—')}</td>
              </tr>
            `
        )
        .join('')}
          </tbody>
        </table>
      `
      : `<p class="note-line"><strong>Qualifications:</strong> —</p>`;

  const html = `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8" />
        <title>${escapeHtml(singlePdfFilename)}</title>
        <style>
          /* Zero @page margin disables browser default print header (title/URL) & footer */
          @page {
            size: A4 portrait;
            margin: 0;
          }
          body {
            font-family: 'Segoe UI', Arial, sans-serif;
            color: #0f172a;
            font-size: 12px;
            margin: 0;
            padding: 14mm;
            box-sizing: border-box;
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
          }
          ${CBC_WATERMARK_CSS}
          .top {
            display: flex;
            justify-content: space-between;
            align-items: center;
            border-bottom: 2px solid #1e3a8a;
            padding-bottom: 10px;
            margin-bottom: 14px;
          }
          .top h1 {
            margin: 0 0 5px;
            font-size: 19px;
            color: #1e3a8a;
          }
          .top-meta {
            font-size: 13px;
            color: #0f172a;
          }
          .generated-meta {
            margin-top: 4px;
            font-size: 11px;
            color: #475569;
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
          th {
            background: #f1f5f9;
            text-align: left;
            padding: 6px 8px;
            border: 1px solid #cbd5e1;
            font-size: 11px;
          }
          td {
            padding: 6px 8px;
            border: 1px solid #cbd5e1;
            width: 25%;
          }
          .qual-table .col-sno {
            width: 10%;
          }
          .qual-table .col-degree {
            width: 35%;
          }
          .qual-table .col-inst {
            width: 40%;
          }
          .qual-table .col-year {
            width: 15%;
          }
          .qual-table td {
            width: auto;
          }
          td.lbl {
            font-weight: 700;
            background: rgba(248, 250, 252, 0.85);
            color: #334155;
          }
          .note-line {
            margin: 6px 0 0;
            font-size: 11.5px;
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
        <div class="cbc-watermark" aria-hidden="true">${WATERMARK_LABEL}</div>
        <div class="top">
          <div>
            <h1>Student Registration Profile</h1>
            <div class="top-meta">
              <strong>Roll No:</strong> ${escapeHtml(rollNo)} &nbsp;|&nbsp;
              <strong>Course:</strong> ${escapeHtml(row.course || '—')}${rowIsBtc
      ? ` &nbsp;|&nbsp; <strong>Batch:</strong> ${escapeHtml(row.batch || '—')}`
      : ''
    }
            </div>
            <div class="generated-meta">
              <strong>Generated On:</strong> ${escapeHtml(generatedOn)}
            </div>
          </div>
          ${photoUrl ? `<img src="${escapeHtml(photoUrl)}" class="photo" alt="Photo" />` : ''}
        </div>

        <h2>Personal &amp; Identity Details</h2>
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

        <h2>Contact &amp; Residential Address</h2>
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

        <h2>Family &amp; Marital Details</h2>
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

        <h2>Educational Qualification &amp; College Reference</h2>
        ${qualificationTableHtml}
        <p class="note-line"><strong>How did you know about Christ Bible College?:</strong> ${escapeHtml(
      row.how_did_you_know_cbc || '—'
    )}</p>

        ${isAdmin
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
                <td>${escapeHtml(effectiveDecision)}</td>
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