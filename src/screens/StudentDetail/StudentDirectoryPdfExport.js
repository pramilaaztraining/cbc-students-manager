/**
 * ============================================================================
 * @file src/screens/StudentDetail/StudentDirectoryPdfExport.js
 * @description Printable PDF export helpers for the Student Management directory
 *              (filtered student list -> Student_Directory_[<BATCH>_]<COURSE>
 *              [_<STATUS>]_<DATE>) and individual student admission profiles
 *              (Student_Profile_<ROLL_NO>_<FULL_NAME>_<DATE>). Uses external
 *              stylesheet `/StudentDirectoryPrint.css` with zero inline CSS,
 *              formatted roll numbers (BTC_<BATCH>_<SEQ> for BTC;
 *              CBC_<COURSE>_<YEAR>_<SEQ> for other courses), masked synthetic
 *              guest emails, Generated date & time, allow-listed CSS badges, and
 *              diagonal "CHRIST BIBLE COLLEGE (CBC)" watermark.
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

// Human-readable labels for active directory status filters
const STATUS_FILTER_LABELS = {
  ALL: 'All Statuses',
  ADMITTED: 'All Admitted',
  NOT_ADMITTED: 'All Pre-Admission',
  DRAFT: 'Saved Draft',
  PENDING_ADMISSION: 'Pending Admission',
  DOCS_REQUIRED: 'Corrections Needed',
  ADMITTED_FEE_PENDING: 'Admitted (Fee Pending)',
  ACTIVE_ENROLLED: 'Active / Enrolled',
  EXAM_ELIGIBLE: 'Exam Eligible',
  EXAM_COMPLETED: 'Exams Completed',
  GRADUATION_CLEARED: 'Ready for Graduation',
  PASSED_OUT: 'Passed Out / Alumni',
  ON_HOLD: 'On Hold / Discontinued',
  APPROVED: 'Approved',
  PENDING_REVIEW: 'Pending Review',
  REJECTED: 'Rejected',
};

/**
 * Hides synthetic guest session emails (e.g., "anon_36968a1a-...") from exported PDFs.
 */
const formatDisplayEmail = (rawEmail) => {
  const clean = String(rawEmail || '').trim();
  if (!clean || /^anon_/i.test(clean)) return '—';
  return clean;
};

/**
 * Resolves the absolute URL to the external print stylesheet in `public/`.
 */
const getPrintStylesheetUrl = () => {
  const origin =
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : '';
  return `${origin}/StudentDirectoryPrint.css`;
};

/**
 * Escapes dynamic student and filter strings before injecting into print HTML
 * to prevent malformed markup or XSS in print windows.
 */
const escapeHtml = (value) => {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
};

/**
 * Normalizes office review decisions to an allow-listed CSS modifier suffix.
 */
const getDecisionBadgeClass = (decision) => {
  const normalized = String(decision || '').trim().toLowerCase();
  if (normalized === 'approved' || normalized === 'rejected' || normalized === 'pending') {
    return `badge-${normalized}`;
  }
  return 'badge-pending';
};

/**
 * Strips filesystem-unsafe characters so exported PDF titles work cleanly
 * across Windows, macOS, and Linux browsers.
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
 * Formats the current local date as YYYY-MM-DD for report filenames.
 */
const getTodayDateSegment = () => {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
};

/**
 * Formats a readable Generated date and time string (e.g., "9 Dec 2026, 1:50 pm").
 */
const getFormattedGeneratedTimestamp = () =>
  new Date().toLocaleString('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });

/**
 * Resolves a formatted roll number:
 * - BTC_<BATCH>_<SEQ> for BTC students
 * - CBC_<COURSE>_<YEAR>_<SEQ> for non-BTC courses
 */
const resolveDisplayRollNo = (student = {}) =>
  formatStudentRollNo(student, { useYearForNonBtc: true }) || '—';

/**
 * Formats the course label, appending the batch only for BTC students.
 */
const formatCourseLabel = (student = {}) => {
  const course = student.course || '—';
  if (isBtcCourse(student.course) && student.batch) {
    return `${course} (${student.batch})`;
  }
  return course;
};

/**
 * Builds a descriptive filename reflecting active batch, course, and status filters.
 * Omits the batch segment when a non-BTC course (D.Th, B.Th, M.Min / M.Div, M.Th)
 * is selected since batches only apply to BTC.
 */
const buildDirectoryPdfFilename = ({
  batchFilter = 'ALL',
  courseFilter = 'ALL',
  statusFilter = 'ALL',
}) => {
  const courseSelected = courseFilter && courseFilter !== 'ALL';
  const batchPart = !courseSelected
    ? 'All-Batches'
    : isBtcCourse(courseFilter)
      ? batchFilter && batchFilter !== 'ALL'
        ? sanitizeFileSegment(batchFilter)
        : 'All-Batches'
      : null;

  const coursePart = courseSelected
    ? sanitizeFileSegment(courseFilter)
    : 'All-Courses';

  const statusPart =
    statusFilter && statusFilter !== 'ALL'
      ? `_${sanitizeFileSegment(STATUS_FILTER_LABELS[statusFilter] || statusFilter)}`
      : '';

  const datePart = getTodayDateSegment();
  const segments = ['Student_Directory', batchPart, coursePart].filter(Boolean);

  return `${segments.join('_')}${statusPart}_${datePart}`;
};

/**
 * Renders HTML into a dedicated print window and triggers the browser's
 * native Save-as-PDF / Print dialog after the external stylesheet loads.
 */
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
      // Ignore errors if the print window was closed early by the user
    }
  };

  printWindow.document.open();
  printWindow.document.write(htmlContent);
  printWindow.document.close();
  printWindow.document.title = documentTitle;
  printWindow.onload = triggerPrint;
  setTimeout(triggerPrint, 550);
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
  const stylesheetHref = getPrintStylesheetUrl();

  // Summarize active filters for the PDF sub-header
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
            const decisionBadgeClass = getDecisionBadgeClass(decision);

            return `
              <tr>
                <td>${idx + 1}</td>
                <td><strong>${escapeHtml(rollNo)}</strong></td>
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
                <td>${escapeHtml(formatDisplayEmail(row.email))}</td>
                <td>${escapeHtml(formatCourseLabel(row))}</td>
                <td>
                  <span class="badge ${row.is_batch_admitted ? 'badge-green' : 'badge-gray'}">
                    ${escapeHtml(admissionStatus)}
                  </span>
                </td>
                ${
                  isAdmin
                    ? `<td>
                        <span class="badge ${decisionBadgeClass}">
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
        <link rel="stylesheet" href="${escapeHtml(stylesheetHref)}" />
      </head>
      <body class="cbc-print-directory">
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
  const stylesheetHref = getPrintStylesheetUrl();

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
        <link rel="stylesheet" href="${escapeHtml(stylesheetHref)}" />
      </head>
      <body class="cbc-print-profile">
        <div class="cbc-watermark" aria-hidden="true">${WATERMARK_LABEL}</div>
        <div class="top">
          <div>
            <h1>Student Registration Profile</h1>
            <div class="top-meta">
              <strong>Roll No:</strong> ${escapeHtml(rollNo)} &nbsp;|&nbsp;
              <strong>Course:</strong> ${escapeHtml(row.course || '—')}${
                rowIsBtc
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
            <td>${escapeHtml(formatDisplayEmail(row.email))}</td>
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