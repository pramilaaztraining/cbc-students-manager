// src/utils/exportUtils.js

export const exportToPDF = (sortedRows) => {
  const printWindow = window.open('', '_blank');
  
  const now = new Date();
  const formattedDate = now.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  });
  const formattedTime = now.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true
  });
  const generationTimestamp = `${formattedDate}, ${formattedTime}`;

  const htmlContent = `
    <!DOCTYPE html>
    <html>
      <head>
        <title>Registered Students Directory</title>
        <style>
          @page {
            size: A4 portrait;
            margin: 10mm 15mm; 
          }
          body {
            font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif;
            color: #1e293b;
            margin: 0;
            padding: 10px;
            background-color: #ffffff;
            -webkit-print-color-adjust: exact;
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
            background: #f8fafc;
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
          td {
            border: 1px solid #cbd5e1;
            padding: 8px 10px;
            vertical-align: middle;
            color: #334155;
          }
          tr:nth-child(even) {
            background-color: #f8fafc;
          }
          .footer {
            display: table;
            width: 100%;
            margin-top: 30px;
            border-top: 1px solid #e2e8f0;
            padding-top: 10px;
            font-size: 10px;
            color: #94a3b8;
          }
          .footer-left {
            display: table-cell;
            text-align: left;
          }
          .footer-right {
            display: table-cell;
            text-align: right;
          }
        </style>
      </head>
      <body>
        <div class="report-header">
          <div class="report-title-cell">
            <p>Christ Bible College (CBC) Bangalore</p>
            <h2>Registered Students Directory</h2>
          </div>
          <div class="report-meta-cell">
            <div><strong>Report Generated:</strong></div>
            <div>${generationTimestamp}</div>
          </div>
        </div>

        <div class="summary-card">
          Total Enrolled Students: ${sortedRows.length}
        </div>

        <table>
          <thead>
            <tr>
              <th style="width: 40px;">ID</th>
              <th style="width: 55px;">Title</th>
              <th>First Name</th>
              <th>Last Name</th>
              <th>District</th>
              <th style="width: 70px;">Course</th>
              <th style="width: 80px;">Batch</th>
            </tr>
          </thead>
          <tbody>
            ${sortedRows.map(row => `
              <tr>
                <td>#${row.id}</td>
                <td>${row.title_prefix}</td>
                <td><b>${row.first_name}</b></td>
                <td>${row.last_name || 'N/A'}</td>
                <td>${row.district}</td>
                <td>${row.course}</td>
                <td>${row.batch}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>

        <div class="footer">
          <span class="footer-left">CBC Academic Records & Campus Stay Management</span>
          <span class="footer-right">Page 1 of 1</span>
        </div>
      </body>
    </html>
  `;
  
  printWindow.document.write(htmlContent);
  printWindow.document.close();
  printWindow.focus();
  setTimeout(() => {
    printWindow.print();
  }, 400);
};

export const exportToExcel = (sortedRows) => {
  const headers = ['ID', 'Title', 'First Name', 'Last Name', 'District', 'Course', 'Batch'];
  const csvRows = [headers.join(',')];

  sortedRows.forEach(row => {
    const values = [
      row.id,
      `"${row.title_prefix || ''}"`,
      `"${row.first_name || ''}"`,
      `"${row.last_name || ''}"`,
      `"${row.district || ''}"`,
      `"${row.course || ''}"`,
      `"${row.batch || ''}"`
    ];
    csvRows.push(values.join(','));
  });

  const blob = new Blob([csvRows.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', 'registered_students_directory.csv');
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
};