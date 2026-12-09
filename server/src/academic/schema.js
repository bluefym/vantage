'use strict';

// One validation path for academic records, used by manual entry and by imports.
// client/src/lib/rules.js mirrors the limits.

const { z } = require('zod');

const RECORD_TYPES = ['attendance', 'internal_mark', 'assignment', 'lab', 'semester_result', 'engagement'];

const num = (label) =>
  z.preprocess(
    (v) => (v === '' || v == null ? undefined : typeof v === 'string' ? Number(v.replace('%', '').trim()) : v),
    z.number({ error: `${label} must be a number.` }).finite(`${label} must be a number.`),
  );
const semester = z.preprocess(
  (v) => (typeof v === 'string' ? Number(v.trim()) : v),
  z.number({ error: 'Semester must be a whole number from 1 to 12.' }).int('Semester must be a whole number from 1 to 12.').min(1, 'Semester must be from 1 to 12.').max(12, 'Semester must be from 1 to 12.'),
);
const subject = z.string().trim().min(1, 'Enter a subject.').max(120, 'Subject is too long.');
const optSubject = z.preprocess((v) => (v === '' ? undefined : v), subject.optional().nullable());
const title = z.preprocess((v) => (v === '' ? undefined : v), z.string().trim().max(160, 'Title is too long.').optional().nullable());
const recordedOn = z.preprocess(
  (v) => (v === '' || v == null ? undefined : v instanceof Date ? v : new Date(v)),
  z.date({ error: 'Enter a valid date.' }).refine((d) => !Number.isNaN(d.getTime()), 'Enter a valid date.').refine((d) => d <= new Date(Date.now() + 86400000), 'Date cannot be in the future.').optional(),
);
const pct = (label) => num(label).pipe(z.number().min(0, `${label} must be between 0 and 100.`).max(100, `${label} must be between 0 and 100.`));
const gpa = (label) => num(label).pipe(z.number().min(0, `${label} must be between 0 and 10.`).max(10, `${label} must be between 0 and 10.`));
const bool = z.preprocess((v) => {
  if (typeof v === 'string') return ['true', 'yes', 'y', '1', 'submitted', 'completed', 'done'].includes(v.trim().toLowerCase());
  return v;
}, z.boolean());

const scored = (extra = {}) =>
  z
    .object({
      semester,
      subject,
      title,
      value: num('Score').pipe(z.number().min(0, 'Score cannot be negative.')),
      max_value: num('Maximum').pipe(z.number().positive('Maximum must be above 0.')).default(100),
      recorded_on: recordedOn,
      ...extra,
    })
    .refine((d) => d.value <= d.max_value, { path: ['value'], message: 'Score cannot be above the maximum.' });

const recordSchemas = {
  attendance: z.object({ semester, subject: optSubject, value: pct('Attendance'), recorded_on: recordedOn }),
  internal_mark: scored(),
  assignment: scored({ completed: bool.default(true) }),
  lab: scored(),
  semester_result: z.object({ semester, sgpa: gpa('SGPA'), cgpa: gpa('CGPA'), recorded_on: recordedOn }),
  engagement: z.object({ semester, title, value: pct('Engagement'), recorded_on: recordedOn }),
};

// Returns { ok: true, row } with DB columns, or { ok: false, errors: { field: message } }.
function parseRecord(input) {
  const type = String(input.record_type || '').trim().toLowerCase().replace(/[\s-]+/g, '_');
  const schema = recordSchemas[type];
  if (!schema) return { ok: false, errors: { record_type: `Record type must be one of: ${RECORD_TYPES.join(', ')}.` } };
  const r = schema.safeParse(input);
  if (!r.success) {
    const errors = {};
    for (const i of r.error.issues) errors[i.path.join('.') || 'record'] ??= i.message;
    return { ok: false, errors };
  }
  const d = r.data;
  const row = {
    record_type: type,
    semester: d.semester,
    subject: d.subject ?? null,
    title: d.title ?? null,
    value: d.value ?? null,
    max_value: type === 'attendance' || type === 'engagement' ? 100 : d.max_value ?? null,
    sgpa: d.sgpa ?? null,
    cgpa: d.cgpa ?? null,
    details: type === 'assignment' ? { completed: d.completed } : null,
    recorded_on: d.recorded_on ?? new Date(),
  };
  return { ok: true, row };
}

module.exports = { RECORD_TYPES, parseRecord };
