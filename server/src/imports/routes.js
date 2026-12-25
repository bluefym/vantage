'use strict';

// CSV / Excel import: upload -> suggested mapping -> validate (row-level errors) -> confirm.
// The parsed file is kept on the import job (preview_rows holds { headers, rows }) until confirm.

const express = require('express');
const multer = require('multer');
const { query, one, tx, json } = require('../db/pool');
const { badRequest, notFound, conflict } = require('../lib/http');
const { parseUpload } = require('./parse');
const { FIELDS, suggestMapping, checkMapping, applyMapping } = require('./mapping');
const { RECORD_TYPES } = require('../academic/schema');
const academic = require('../academic/service');
const { refreshStudent } = require('../students/refresh');
const { ACADEMIC_SECTIONS } = require('../lib/events');
const { toCsv } = require('../lib/util');

const router = express.Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 2 * 1024 * 1024, files: 1 } });

// The Android app's upload code percent-encodes file names; browsers send them as they are.
function fileName(req) {
  const name = req.file.originalname;
  if (req.get('X-Vantage-Client') !== 'android') return name;
  try {
    return decodeURIComponent(name);
  } catch {
    return name;
  }
}

const ERROR_LIST_CAP = 500;

async function ownedJob(studentId, id) {
  const job = await one('SELECT * FROM import_jobs WHERE id = ? AND student_id = ?', [Number(id), studentId]);
  if (!job) throw notFound('Import not found.');
  return { ...job, preview_rows: json(job.preview_rows), column_mapping: json(job.column_mapping), errors: json(job.errors, []) };
}

function publicJob(job, extra = {}) {
  const data = job.preview_rows || { headers: [], rows: [] };
  return {
    id: job.id,
    original_name: job.original_name,
    file_type: job.file_type,
    status: job.status,
    headers: data.headers,
    sample_rows: data.rows.slice(0, 10),
    row_count: job.row_count,
    valid_count: job.valid_count,
    error_count: job.error_count,
    column_mapping: job.column_mapping,
    errors: (job.errors || []).slice(0, ERROR_LIST_CAP),
    created_at: job.created_at,
    confirmed_at: job.confirmed_at,
    ...extra,
  };
}

router.get('/fields', (_req, res) => {
  res.json({ fields: Object.keys(FIELDS), record_types: RECORD_TYPES, required: ['semester', 'record_type'] });
});

router.get('/template.csv', (_req, res) => {
  const rows = [
    { record_type: 'attendance', semester: 4, subject: '', title: '', value: 86, max_value: '', sgpa: '', cgpa: '', completed: '', recorded_on: '2026-11-30' },
    { record_type: 'internal_mark', semester: 4, subject: 'Operating Systems', title: 'Internal 1', value: 21, max_value: 30, sgpa: '', cgpa: '', completed: '', recorded_on: '2026-10-12' },
    { record_type: 'assignment', semester: 4, subject: 'Operating Systems', title: 'Assignment 2', value: 9, max_value: 10, sgpa: '', cgpa: '', completed: 'yes', recorded_on: '2026-10-20' },
    { record_type: 'lab', semester: 4, subject: 'DBMS Lab', title: 'Lab exam', value: 42, max_value: 50, sgpa: '', cgpa: '', completed: '', recorded_on: '2026-11-05' },
    { record_type: 'semester_result', semester: 3, subject: '', title: '', value: '', max_value: '', sgpa: 7.9, cgpa: 7.6, completed: '', recorded_on: '2026-06-15' },
    { record_type: 'engagement', semester: 4, subject: '', title: 'Class participation', value: 72, max_value: '', sgpa: '', cgpa: '', completed: '', recorded_on: '2026-11-30' },
  ];
  res.type('text/csv').attachment('vantage-academic-template.csv').send(toCsv(rows, Object.keys(FIELDS)));
});

router.get('/', async (req, res) => {
  const jobs = await query(
    'SELECT id, original_name, file_type, status, row_count, valid_count, error_count, created_at, confirmed_at FROM import_jobs WHERE student_id = ? ORDER BY created_at DESC LIMIT 20',
    [req.student.id],
  );
  res.json({ imports: jobs });
});

router.post('/', upload.single('file'), async (req, res) => {
  if (!req.file) throw badRequest('Choose a file to upload.');
  const parsed = await parseUpload(req.file);
  const mapping = { columns: suggestMapping(parsed.headers), default_record_type: null };
  const r = await query(
    'INSERT INTO import_jobs (student_id, original_name, file_type, status, column_mapping, preview_rows, row_count) VALUES (?, ?, ?, ?, ?, ?, ?)',
    [req.student.id, fileName(req).slice(0, 255), parsed.type, 'uploaded', JSON.stringify(mapping), JSON.stringify({ headers: parsed.headers, rows: parsed.rows }), parsed.rows.length],
  );
  const job = await ownedJob(req.student.id, r.insertId);
  res.status(201).json({ import: publicJob(job, { suggested_mapping: mapping, fields: Object.keys(FIELDS), record_types: RECORD_TYPES }) });
});

router.get('/:id', async (req, res) => {
  res.json({ import: publicJob(await ownedJob(req.student.id, req.params.id)) });
});

// Apply a column mapping and validate every row. Can be called repeatedly while adjusting the mapping.
router.post('/:id/mapping', async (req, res) => {
  const job = await ownedJob(req.student.id, req.params.id);
  if (['confirmed', 'cancelled'].includes(job.status)) throw conflict('This import is closed. Upload the file again to start over.');
  const mapping = { columns: req.body?.columns || {}, default_record_type: req.body?.default_record_type || null };
  const { headers, rows } = job.preview_rows;
  const mappingErrors = checkMapping(headers, mapping);
  if (Object.keys(mappingErrors).length) {
    await query("UPDATE import_jobs SET status = 'mapped', column_mapping = ? WHERE id = ?", [JSON.stringify(mapping), job.id]);
    throw badRequest('Fix the column mapping before validating.', { fields: mappingErrors, mapping_errors: mappingErrors });
  }
  const { valid, errors } = applyMapping(headers, rows, mapping);
  const status = valid.length ? 'validated' : 'failed';
  await query('UPDATE import_jobs SET status = ?, column_mapping = ?, errors = ?, valid_count = ?, error_count = ? WHERE id = ?', [
    status,
    JSON.stringify(mapping),
    JSON.stringify(errors),
    valid.length,
    new Set(errors.map((e) => e.row)).size,
    job.id,
  ]);
  const updated = await ownedJob(req.student.id, job.id);
  res.json({ import: publicJob(updated, { preview: valid.slice(0, 20) }) });
});

// Saves the valid rows. Rows with errors are skipped; the response says how many.
router.post('/:id/confirm', async (req, res) => {
  const job = await ownedJob(req.student.id, req.params.id);
  if (job.status !== 'validated') throw conflict('Validate the mapping before confirming.');
  const { valid } = applyMapping(job.preview_rows.headers, job.preview_rows.rows, job.column_mapping);
  if (!valid.length) throw badRequest('There are no valid rows to save.');
  await tx(async (t) => {
    for (const v of valid) await academic.createRecord(req.student.id, v.record, job.id, t);
    await t.query("UPDATE import_jobs SET status = 'confirmed', confirmed_at = NOW() WHERE id = ?", [job.id]);
  });
  const sections = [...new Set(valid.flatMap((v) => ACADEMIC_SECTIONS[v.record.record_type]))];
  await refreshStudent(req.student.id, { academic: true, sections });
  res.json({ inserted: valid.length, skipped: job.error_count, import: publicJob(await ownedJob(req.student.id, job.id)) });
});

router.post('/:id/cancel', async (req, res) => {
  const job = await ownedJob(req.student.id, req.params.id);
  if (job.status === 'confirmed') throw conflict('This import is already saved. Delete records individually instead.');
  await query("UPDATE import_jobs SET status = 'cancelled', preview_rows = NULL WHERE id = ?", [job.id]);
  res.status(204).end();
});

module.exports = router;
