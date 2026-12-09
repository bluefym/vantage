'use strict';

const { Readable } = require('stream');
const ExcelJS = require('exceljs');
const { badRequest } = require('../lib/http');

const MAX_ROWS = 5000;

function cellText(v) {
  if (v == null) return '';
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  if (typeof v === 'object') {
    if ('result' in v) return cellText(v.result); // formula
    if ('text' in v) return String(v.text); // hyperlink
    if (Array.isArray(v.richText)) return v.richText.map((t) => t.text).join('');
    if ('error' in v) return '';
    return String(v);
  }
  return String(v).trim();
}

function fileType(name, mimetype) {
  const n = (name || '').toLowerCase();
  if (n.endsWith('.csv') || mimetype === 'text/csv') return 'csv';
  if (n.endsWith('.xlsx') || mimetype === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet') return 'xlsx';
  return null;
}

// Returns { type, headers: string[], rows: string[][] }. Empty rows are dropped.
async function parseUpload(file) {
  const type = fileType(file.originalname, file.mimetype);
  if (!type) throw badRequest('Upload a .csv or .xlsx file.');
  const wb = new ExcelJS.Workbook();
  let sheet;
  try {
    if (type === 'csv') {
      // Strip a UTF-8 BOM so the first header matches.
      const text = file.buffer.toString('utf8').replace(/^﻿/, '');
      sheet = await wb.csv.read(Readable.from([text]), { parserOptions: { trim: true } });
    } else {
      await wb.xlsx.load(file.buffer);
      sheet = wb.worksheets[0];
    }
  } catch {
    throw badRequest('That file could not be read. Check it is a valid CSV or Excel workbook.');
  }
  if (!sheet || sheet.rowCount === 0) throw badRequest('The file is empty.');

  const all = [];
  sheet.eachRow({ includeEmpty: false }, (row) => {
    const vals = [];
    for (let c = 1; c <= sheet.columnCount; c++) vals.push(cellText(row.getCell(c).value));
    if (vals.some((v) => v !== '')) all.push(vals);
  });
  if (all.length < 2) throw badRequest('The file needs a header row and at least one data row.');
  const headers = all[0].map((h, i) => h || `Column ${i + 1}`);
  const seen = new Set();
  for (const h of headers) {
    const k = h.toLowerCase();
    if (seen.has(k)) throw badRequest(`Column "${h}" appears twice. Rename one and upload again.`);
    seen.add(k);
  }
  const rows = all.slice(1);
  if (rows.length > MAX_ROWS) throw badRequest(`The file has ${rows.length} rows. Split it into files of ${MAX_ROWS} rows or fewer.`);
  return { type, headers, rows: rows.map((r) => headers.map((_, i) => r[i] ?? '')) };
}

module.exports = { parseUpload, MAX_ROWS };
