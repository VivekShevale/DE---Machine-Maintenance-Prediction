/**
 * Export helpers — dependency-free.
 *
 *  - exportCSV: builds a proper RFC-4180-ish CSV from an array of objects (or
 *    explicit columns) and triggers a browser download with a timestamped name.
 *  - exportPDF: opens a print-friendly, styled document in a new window and
 *    invokes the browser's print dialog, from which the user can "Save as PDF".
 *    This keeps the app free of heavy PDF libraries while still producing a
 *    clean, print-formatted report.
 */

function timestamp() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}_${pad(d.getHours())}${pad(d.getMinutes())}`;
}

/** Build a safe, timestamped filename: "prefix_YYYYMMDD_HHMM.ext". */
export function buildFilename(prefix, ext) {
  const safe = String(prefix).replace(/[^a-z0-9_-]+/gi, '_').replace(/^_+|_+$/g, '');
  return `${safe || 'export'}_${timestamp()}.${ext}`;
}

function escapeCSV(value) {
  if (value === null || value === undefined) return '';
  const str = String(value);
  if (/[",\n\r]/.test(str)) return `"${str.replace(/"/g, '""')}"`;
  return str;
}

/**
 * @param {Array<Object>} rows
 * @param {Object} opts
 * @param {string} opts.filename  base name (no extension)
 * @param {Array<{key:string,label:string}>} [opts.columns]  explicit columns/order
 */
export function exportCSV(rows, { filename = 'export', columns } = {}) {
  if (!rows || rows.length === 0) {
    throw new Error('Nothing to export — there is no data yet.');
  }

  const cols =
    columns ||
    Object.keys(rows[0]).map((key) => ({ key, label: key }));

  const header = cols.map((c) => escapeCSV(c.label)).join(',');
  const body = rows
    .map((row) => cols.map((c) => escapeCSV(row[c.key])).join(','))
    .join('\r\n');
  const csv = `${header}\r\n${body}`;

  // Prepend BOM so Excel reads UTF-8 correctly.
  const blob = new Blob(['﻿', csv], { type: 'text/csv;charset=utf-8;' });
  triggerDownload(blob, buildFilename(filename, 'csv'));
}

function triggerDownload(blob, name) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Render a print-friendly report and open the print dialog (Save as PDF).
 *
 * @param {Object} opts
 * @param {string} opts.title
 * @param {string} [opts.subtitle]
 * @param {string} opts.bodyHtml  pre-escaped HTML for the report body
 */
export function exportPDF({ title, subtitle = '', bodyHtml }) {
  const win = window.open('', '_blank', 'width=900,height=1000');
  if (!win) {
    throw new Error('Popup blocked — allow popups to export/print the report.');
  }

  win.document.write(`<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<title>${escapeHtml(title)}</title>
<style>
  * { box-sizing: border-box; }
  body { font-family: "Segoe UI", Arial, sans-serif; color: #1f2937; margin: 32px; }
  h1 { font-size: 22px; margin: 0 0 4px; }
  .subtitle { color: #6b7280; margin: 0 0 20px; font-size: 13px; }
  .meta { color: #9ca3af; font-size: 12px; margin-bottom: 24px; }
  h2 { font-size: 15px; margin: 24px 0 10px; border-bottom: 2px solid #e5e7eb; padding-bottom: 6px; }
  table { width: 100%; border-collapse: collapse; margin: 8px 0 16px; font-size: 12px; }
  th, td { border: 1px solid #e5e7eb; padding: 7px 9px; text-align: left; }
  th { background: #f9fafb; font-weight: 600; }
  .kpis { display: flex; flex-wrap: wrap; gap: 12px; margin-bottom: 16px; }
  .kpi { border: 1px solid #e5e7eb; border-radius: 8px; padding: 12px 16px; min-width: 150px; }
  .kpi .label { font-size: 11px; color: #6b7280; }
  .kpi .value { font-size: 20px; font-weight: 700; }
  .badge { display: inline-block; padding: 2px 8px; border-radius: 999px; font-size: 11px; font-weight: 600; }
  @media print { body { margin: 12px; } .no-print { display: none; } }
</style>
</head>
<body>
  <h1>${escapeHtml(title)}</h1>
  ${subtitle ? `<p class="subtitle">${escapeHtml(subtitle)}</p>` : ''}
  <p class="meta">Generated ${new Date().toLocaleString()}</p>
  ${bodyHtml}
  <script>
    window.onload = function () { setTimeout(function () { window.print(); }, 300); };
  </script>
</body>
</html>`);
  win.document.close();
}

export function escapeHtml(value) {
  if (value === null || value === undefined) return '';
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** Build an HTML table for the PDF body from rows + columns. */
export function htmlTable(rows, columns) {
  if (!rows || rows.length === 0) return '<p>No data.</p>';
  const head = columns.map((c) => `<th>${escapeHtml(c.label)}</th>`).join('');
  const body = rows
    .map(
      (row) =>
        `<tr>${columns.map((c) => `<td>${escapeHtml(c.format ? c.format(row[c.key], row) : row[c.key])}</td>`).join('')}</tr>`
    )
    .join('');
  return `<table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>`;
}

/** Build a KPI strip for the PDF body. */
export function htmlKpis(kpis) {
  return `<div class="kpis">${kpis
    .map(
      (k) =>
        `<div class="kpi"><div class="label">${escapeHtml(k.label)}</div><div class="value">${escapeHtml(k.value)}</div></div>`
    )
    .join('')}</div>`;
}
