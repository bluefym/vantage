'use strict';

const { parseRecord, RECORD_TYPES } = require('../academic/schema');

// Schema fields a file column can map to, with header names we recognise automatically.
const FIELDS = {
  record_type: ['record_type', 'record type', 'type', 'record', 'category', 'kind'],
  semester: ['semester', 'sem', 'term'],
  subject: ['subject', 'course', 'module', 'paper', 'course name'],
  title: ['title', 'assessment', 'item', 'name', 'description'],
  value: ['value', 'score', 'marks', 'mark', 'marks obtained', 'percentage', 'percent', 'attendance', 'attendance %'],
  max_value: ['max_value', 'max value', 'max', 'out of', 'out_of', 'total', 'maximum', 'max marks', 'max_marks'],
  sgpa: ['sgpa', 'gpa', 'semester gpa'],
  cgpa: ['cgpa', 'cumulative gpa'],
  completed: ['completed', 'submitted', 'status', 'done'],
  recorded_on: ['recorded_on', 'recorded on', 'date', 'recorded', 'on'],
};

const norm = (s) => String(s).toLowerCase().replace(/[^a-z0-9%]+/g, ' ').trim();

function suggestMapping(headers) {
  const used = new Set();
  const columns = {};
  for (const [field, names] of Object.entries(FIELDS)) {
    const wanted = names.map(norm);
    const hit = headers.find((h) => !used.has(h) && wanted.includes(norm(h)));
    columns[field] = hit || null;
    if (hit) used.add(hit);
  }
  return columns;
}

// Validates a mapping against the headers. Returns field errors for the mapping itself.
function checkMapping(headers, { columns, default_record_type }) {
  const errors = {};
  const set = new Set(headers);
  const usedBy = {};
  for (const [field, header] of Object.entries(columns || {})) {
    if (!FIELDS[field]) {
      errors[field] = 'Unknown field.';
      continue;
    }
    if (header == null || header === '') continue;
    if (!set.has(header)) errors[field] = `Column "${header}" is not in the file.`;
    else if (usedBy[header]) errors[field] = `Column "${header}" is already mapped to ${usedBy[header]}.`;
    else usedBy[header] = field;
  }
  if (!columns?.semester) errors.semester = 'Map a column to semester.';
  if (!columns?.record_type && !default_record_type) errors.record_type = 'Map a column to record type, or choose one type for every row.';
  if (default_record_type && !RECORD_TYPES.includes(default_record_type)) errors.record_type = 'Choose a valid record type.';
  return errors;
}

// Applies a mapping to every row. Row numbers match the spreadsheet (header is row 1).
function applyMapping(headers, rows, { columns, default_record_type }) {
  const idx = Object.fromEntries(Object.entries(columns).filter(([, h]) => h).map(([f, h]) => [f, headers.indexOf(h)]));
  const valid = [];
  const errors = [];
  rows.forEach((cells, i) => {
    const input = {};
    for (const [f, j] of Object.entries(idx)) input[f] = cells[j];
    if (!input.record_type) input.record_type = default_record_type;
    const r = parseRecord(input);
    if (r.ok) valid.push({ row: i + 2, record: r.row });
    else for (const [field, message] of Object.entries(r.errors)) errors.push({ row: i + 2, field, message, value: input[field] ?? null });
  });
  return { valid, errors };
}

module.exports = { FIELDS, suggestMapping, checkMapping, applyMapping };
