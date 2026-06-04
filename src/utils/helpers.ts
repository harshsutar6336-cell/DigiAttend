/**
 * Helper Utilities for DigiAttend UI
 */

// Generate consistent device fingerprint token based on hardware and browser attributes
export function getBrowserFingerprint(): string {
  if (typeof window === "undefined") return "SERVER-NODE";
  
  const nav = window.navigator;
  const scr = window.screen;
  
  const fingerprintRaw = [
    nav.userAgent,
    nav.language || "en",
    scr.colorDepth,
    scr.width + "x" + scr.height,
    new Date().getTimezoneOffset(),
    nav.hardwareConcurrency || 4,
    // Check if touch is supported
    "ontouchstart" in window ? "touch" : "click"
  ].join("##");

  let hash = 0;
  for (let i = 0; i < fingerprintRaw.length; i++) {
    const char = fingerprintRaw.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash; // Convert to 32bit integer
  }
  
  return "BND-" + Math.abs(hash).toString(36).toUpperCase() + "-" + fingerprintRaw.length;
}

// Convert object array to standard downloadable CSV string
export function exportToCSV(data: any[], filename: string): void {
  if (!data || data.length === 0) return;
  
  const headers = Object.keys(data[0]);
  const csvRows = [
    headers.join(","), // Headers
    ...data.map(row => 
      headers.map(fieldName => {
        const value = row[fieldName];
        // Handle strings with commas or quotes
        const stringified = typeof value === "object" ? JSON.stringify(value) : String(value);
        const escaped = stringified.replace(/"/g, '""');
        return `"${escaped}"`;
      }).join(",")
    )
  ];
  
  const csvContent = "data:text/csv;charset=utf-8," + csvRows.join("\n");
  const encodedUri = encodeURI(csvContent);
  const link = document.createElement("a");
  link.setAttribute("href", encodedUri);
  link.setAttribute("download", filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

// Trigger printable window with formatted table
export function exportToPrintLayout(title: string, columns: string[], data: any[][]): void {
  const win = window.open("", "_blank");
  if (!win) return;

  const html = `
    <html>
      <head>
        <title>${title}</title>
        <style>
          body { font-family: 'Segoe UI', system-ui, sans-serif; padding: 24px; color: #1f2937; }
          .header { display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid #3b82f6; padding-bottom: 12px; margin-bottom: 24px; }
          .title { font-size: 24px; font-weight: bold; color: #1e3a8a; }
          .meta { font-size: 12px; color: #6b7280; text-align: right; }
          table { width: 100%; border-collapse: collapse; margin-top: 12px; }
          th { background-color: #f3f4f6; text-align: left; padding: 10px; font-size: 13px; font-weight: 600; border-bottom: 1px solid #e5e7eb; }
          td { padding: 10px; font-size: 13px; border-bottom: 1px solid #e5e7eb; }
          .badge { display: inline-block; padding: 2px 8px; border-radius: 9999px; font-size: 11px; font-weight: 500; }
          .badge-success { background-color: #d1fae5; color: #065f46; }
          .badge-danger { background-color: #fee2e2; color: #991b1b; }
          @media print {
            body { padding: 0; }
            button { display: none; }
          }
        </style>
      </head>
      <body>
        <div class="header">
          <div>
            <div class="title">DigiAttend Attendance Report</div>
            <div style="font-size: 14px; margin-top: 4px; color: #4b5563;">${title}</div>
          </div>
          <div class="meta">
            <div>Generated: ${new Date().toLocaleDateString()}</div>
            <div>Time: ${new Date().toLocaleTimeString()}</div>
          </div>
        </div>
        
        <table>
          <thead>
            <tr>
              ${columns.map(c => `<th>${c}</th>`).join("")}
            </tr>
          </thead>
          <tbody>
            ${data.map(row => `
              <tr>
                ${row.map(cell => `<td>${cell}</td>`).join("")}
              </tr>
            `).join("")}
          </tbody>
        </table>
        
        <div style="margin-top: 40px; text-align: center;">
          <button onclick="window.print()" style="padding: 10px 20px; background-color: #3b82f6; color: white; border: none; border-radius: 6px; cursor: pointer; font-weight: 500; font-size: 14px;">Print Report</button>
        </div>
      </body>
    </html>
  `;
  
  win.document.write(html);
  win.document.close();
}

export function exportGroupedHistoryToPDF(
  professorName: string,
  className: string,
  groupedData: { [dateStr: string]: any[] },
  columns: string[],
  allStudents: any[] = []
): void {
  const win = window.open("", "_blank");
  if (!win) return;

  const dates = Object.keys(groupedData).sort((a, b) => new Date(b).getTime() - new Date(a).getTime());

  let sectionsHtml = "";
  dates.forEach(dateStr => {
    const list = groupedData[dateStr];

    // Enrichment and matching of original Students for accurate metadata
    const presentWithGender = list.map(r => {
      const st = allStudents.find(s => s.studentId.toLowerCase().trim() === r.studentId.toLowerCase().trim());
      return {
        ...r,
        gender: r.gender || (st ? (st.gender || "Male") : "Male")
      };
    });

    // Determine unique classes and divisions involved in this date's checkins
    const classesAndDivs = Array.from(new Set(presentWithGender.map(r => r.classAndDiv)));

    // Get all enrolled students who are matched with this date's class-divisions
    let enrolledForThisSection = allStudents.filter(st => {
      const formattedClassAndDiv = `${st.class} (Div ${st.division})`;
      if (classesAndDivs.length > 0) {
        return classesAndDivs.includes(formattedClassAndDiv);
      }
      return st.class === className;
    });

    // Fallback if records exist but no classes mapped
    if (enrolledForThisSection.length === 0) {
      enrolledForThisSection = allStudents;
    }

    // Identify absent students by checking if they are not in present set
    const presentStudentIds = new Set(presentWithGender.map(r => r.studentId.toLowerCase().trim()));
    const absentStudents = enrolledForThisSection.filter(st => {
      return !presentStudentIds.has(st.studentId.toLowerCase().trim());
    });

    // Gender filter & counters for Present
    const presentMales = presentWithGender.filter(r => String(r.gender).toLowerCase() === "male").length;
    const presentFemales = presentWithGender.filter(r => String(r.gender).toLowerCase() === "female").length;

    // Gender filter & counters for Absent
    const absentMales = absentStudents.filter(st => String(st.gender || "Male").toLowerCase() === "male").length;
    const absentFemales = absentStudents.filter(st => String(st.gender || "Male").toLowerCase() === "female").length;

    // Generate HTML listing for Absent students
    let absentSectionHtml = "";
    if (absentStudents.length > 0) {
      absentSectionHtml = `
        <div class="absent-block">
          <div style="font-size: 11.5px; font-weight: 750; color: #991b1b; display: flex; align-items: center; gap: 4px; margin-bottom: 6px;">
            ❌ Absent Students List (${absentStudents.length})
          </div>
          <div class="absent-list-grid">
            ${absentStudents.map(st => `
              <div class="absent-st-card">
                <span><strong>#${st.rollNo}</strong> - ${st.name}</span>
                <span class="badge badge-absent" style="font-size: 8px; padding: 1px 5px;">${st.gender || "Male"}</span>
              </div>
            `).join("")}
          </div>
        </div>
      `;
    } else {
      absentSectionHtml = `
        <div class="absent-block" style="border-color: #a7f3d0; background-color: #f6fdfa; text-align: center; font-size: 11.5px; font-weight: 600; color: #065f46; padding: 12px;">
          🎉 Fantastic! 100% Attendance Achieved. No students were absent on this date session.
        </div>
      `;
    }

    sectionsHtml += `
      <div class="date-section">
        <div class="date-title-bar">
          <span class="date-label">📅 Attendance Date: ${dateStr}</span>
          <span class="record-count">Lecture Logs (${classesAndDivs.join(", ")})</span>
        </div>

        <!-- Metrics Panel with Present/Absent count and Gender break down -->
        <div class="metrics-row">
          <div class="metric-card metric-present">
            <span class="metric-lbl">🟢 Present Count: ${presentWithGender.length} Student(s)</span>
            <div class="metric-gender-sub">
              <strong>👦 Males:</strong> ${presentMales} &nbsp;|&nbsp; <strong>👧 Females:</strong> ${presentFemales}
            </div>
          </div>
          <div class="metric-card metric-absent">
            <span class="metric-lbl">🔴 Absent Count: ${absentStudents.length} Student(s)</span>
            <div class="metric-gender-sub">
              <strong>👦 Males:</strong> ${absentMales} &nbsp;|&nbsp; <strong>👧 Females:</strong> ${absentFemales}
            </div>
          </div>
        </div>

        <div class="section-subheading">✔️ Verified Present Roster</div>
        <table>
          <thead>
            <tr>
              ${columns.map(c => `<th>${c}</th>`).join("")}
            </tr>
          </thead>
          <tbody>
            ${presentWithGender.map(r => {
              const isSuspicious = r.isSuspicious;
              const statusClass = isSuspicious ? "badge badge-danger" : "badge badge-success";
              const statusText = isSuspicious ? "⚠️ Suspicious" : "✅ Secured";
              
              return `
                <tr>
                  <td>${new Date(r.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</td>
                  <td><strong>${r.classAndDiv}</strong></td>
                  <td class="font-mono">${r.studentId}</td>
                  <td><strong>${r.studentName}</strong></td>
                  <td><span class="badge" style="background-color: #f3f4f6; color: #374151; border: 1px solid #e5e7eb;">${r.gender}</span></td>
                  <td>#${r.rollNo}</td>
                  <td><span class="${statusClass}">${statusText}</span></td>
                </tr>
              `;
            }).join("")}
          </tbody>
        </table>

        ${absentSectionHtml}
      </div>
    `;
  });

  const html = `
    <html>
      <head>
        <title>Student Attendance Report - ${className}</title>
        <style>
          body { font-family: 'Segoe UI', system-ui, sans-serif; padding: 32px; color: #1f2937; line-height: 1.5; background-color: #fcfcfc; }
          .report-container { max-width: 950px; margin: 0 auto; }
          .header-panel { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 3px double #3b82f6; padding-bottom: 16px; margin-bottom: 28px; }
          .main-title { font-size: 26px; font-weight: 800; color: #1e3a8a; letter-spacing: -0.025em; margin: 0; }
          .subtitle { font-size: 14px; color: #4b5563; margin-top: 4px; font-weight: 500; }
          .meta-info { font-size: 12px; color: #4b5563; border-left: 3px solid #3b82f6; padding-left: 14px; }
          .meta-row { margin-bottom: 5px; }
          .meta-label { font-weight: 700; color: #374151; }
          
          /* Metrics Cards */
          .metrics-row { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin: 0 20px 20px 20px; }
          .metric-card { padding: 12px 16px; border-radius: 10px; font-size: 13px; display: flex; flex-direction: column; }
          .metric-present { background-color: #ecfdf5; border: 1px solid #34d399; color: #065f46; }
          .metric-absent { background-color: #fef2f2; border: 1px solid #fca5a5; color: #991b1b; }
          .metric-lbl { font-weight: 700; font-size: 13.5px; margin-bottom: 4px; }
          .metric-gender-sub { font-size: 11.5px; opacity: 0.9; }

          .date-section { margin-bottom: 36px; page-break-inside: avoid; border: 1px solid #e2e8f0; border-radius: 14px; overflow: hidden; background: #fff; box-shadow: 0 1px 3px rgba(0,0,0,0.05); padding-bottom: 16px; }
          .date-title-bar { background-color: #f8fafc; border-bottom: 1px solid #e2e8f0; padding: 14px 20px; display: flex; justify-content: space-between; align-items: center; margin-bottom: 15px; }
          .date-label { font-size: 14px; font-weight: 750; color: #1e3a8a; }
          .record-count { font-size: 11px; font-weight: 600; background-color: #eff6ff; color: #1e40af; padding: 3px 12px; border-radius: 9999px; text-transform: uppercase; letter-spacing: 0.02em; }
          
          .section-subheading { font-size: 11.5px; font-weight: 800; color: #475569; padding: 4px 20px; text-transform: uppercase; letter-spacing: 0.05em; display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px; }
          
          table { width: 100%; border-collapse: collapse; text-align: left; margin-bottom: 16px; }
          th { background-color: #f8fafc; color: #475569; font-size: 10px; font-weight: 750; text-transform: uppercase; letter-spacing: 0.05em; padding: 10px 20px; border-bottom: 2px solid #cbd5e1; }
          td { padding: 10px 20px; font-size: 12px; border-bottom: 1px solid #f1f5f9; color: #334155; }
          .font-mono { font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; font-size: 11px; }
          .badge { display: inline-block; padding: 3px 10px; border-radius: 12px; font-size: 10px; font-weight: 750; text-transform: uppercase; }
          .badge-success { background-color: #ecfdf5; color: #065f46; border: 1px solid #a7f3d0; }
          .badge-danger { background-color: #fef2f2; color: #991b1b; border: 1px solid #fecaca; }
          .badge-absent { background-color: #f3f4f6; color: #4b5563; border: 1px solid #e5e7eb; }
          
          .absent-block { margin: 15px 20px 0 20px; padding: 14px; border-radius: 10px; border: 1px solid #fee2e2; background-color: #fefcfc; }
          .absent-list-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: 10px; margin-top: 8px; }
          .absent-st-card { border: 1px solid #fecaca; padding: 7px 12px; border-radius: 8px; font-size: 11.5px; display: flex; justify-content: space-between; align-items: center; background-color: #fff; }

          .print-btn-container { margin-top: 40px; text-align: center; }
          .print-btn { padding: 11px 26px; background-color: #2563eb; color: white; border: none; border-radius: 8px; cursor: pointer; font-weight: 600; font-size: 14px; transition: background-color 0.15s ease-in-out; }
          .print-btn:hover { background-color: #1d4ed8; }
          @media print {
            body { padding: 0; background: transparent; }
            .print-btn-container { display: none; }
            .date-section { border: 1px solid #cbd5e1; box-shadow: none; margin-bottom: 24px; page-break-inside: avoid; }
          }
        </style>
      </head>
      <body>
        <div class="report-container">
          <div class="header-panel">
            <div>
              <h1 class="main-title">DigiAttend Academic Report</h1>
              <div class="subtitle">Official Verification & Attendance Log</div>
            </div>
            <div class="meta-info">
              <div class="meta-row"><span class="meta-label">Academic Professor:</span> ${professorName}</div>
              <div class="meta-row"><span class="meta-label">Primary Class:</span> ${className}</div>
              <div class="meta-row"><span class="meta-label">Exported Date:</span> ${new Date().toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' })}</div>
            </div>
          </div>
          
          ${sectionsHtml}
          
          <div class="print-btn-container">
            <button class="print-btn" onclick="window.print()">Print Official PDF</button>
          </div>
        </div>
      </body>
    </html>
  `;

  win.document.write(html);
  win.document.close();
}
