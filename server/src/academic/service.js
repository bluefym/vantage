'use strict';

const { query, one } = require('../db/pool');
const { notFound } = require('../lib/http');
const { computeFeatures, internalsBySubject } = require('./features');
const ml = require('../ml/client');

const COLUMNS = ['record_type', 'semester', 'subject', 'title', 'value', 'max_value', 'sgpa', 'cgpa', 'details', 'recorded_on'];

function shape(r) {
  return {
    id: r.id,
    record_type: r.record_type,
    semester: r.semester,
    subject: r.subject,
    title: r.title,
    value: r.value == null ? null : Number(r.value),
    max_value: r.max_value == null ? null : Number(r.max_value),
    sgpa: r.sgpa == null ? null : Number(r.sgpa),
    cgpa: r.cgpa == null ? null : Number(r.cgpa),
    details: typeof r.details === 'string' ? JSON.parse(r.details) : r.details,
    recorded_on: r.recorded_on,
    import_job_id: r.import_job_id,
    created_at: r.created_at,
    updated_at: r.updated_at,
  };
}

async function listRecords(studentId, { type, semester } = {}) {
  const where = ['student_id = ?'];
  const params = [studentId];
  if (type) {
    where.push('record_type = ?');
    params.push(type);
  }
  if (semester) {
    where.push('semester = ?');
    params.push(Number(semester));
  }
  const rows = await query(`SELECT * FROM academic_records WHERE ${where.join(' AND ')} ORDER BY semester, record_type, recorded_on, id`, params);
  return rows.map(shape);
}

function toParams(row) {
  return COLUMNS.map((c) => (c === 'details' ? (row.details == null ? null : JSON.stringify(row.details)) : row[c]));
}

async function createRecord(studentId, row, importJobId = null, conn = { query }) {
  const res = await conn.query(
    `INSERT INTO academic_records (student_id, ${COLUMNS.join(', ')}, import_job_id) VALUES (?, ${COLUMNS.map(() => '?').join(', ')}, ?)`,
    [studentId, ...toParams(row), importJobId],
  );
  return res.insertId;
}

async function getOwned(studentId, id) {
  const r = await one('SELECT * FROM academic_records WHERE id = ? AND student_id = ?', [id, studentId]);
  if (!r) throw notFound('Record not found.');
  return r;
}

async function updateRecord(studentId, id, row) {
  await getOwned(studentId, id);
  await query(`UPDATE academic_records SET ${COLUMNS.map((c) => `${c} = ?`).join(', ')} WHERE id = ? AND student_id = ?`, [...toParams(row), id, studentId]);
  return shape(await getOwned(studentId, id));
}

async function deleteRecord(studentId, id) {
  const r = await getOwned(studentId, id);
  await query('DELETE FROM academic_records WHERE id = ? AND student_id = ?', [id, studentId]);
  return shape(r);
}

async function analyse(studentId) {
  const records = await listRecords(studentId);
  return { records, ...computeFeatures(records) };
}

// Saves a dated snapshot (one per day; later changes the same day update it) with the
// model's risk output and the semester trend.
async function saveSnapshot(studentId) {
  const a = await analyse(studentId);
  if (!a.features) return null;
  const [risk, trend] = await Promise.all([ml.predictRisk(a.features), ml.predictTrend(a.compositeSeries, 'academic')]);
  const features = { ...a.features, composite: a.composite, trend_label: trend.label, trend_score: trend.score };
  const today = await one(
    'SELECT id FROM academic_snapshots WHERE student_id = ? AND taken_at >= UTC_DATE() ORDER BY taken_at DESC LIMIT 1',
    [studentId],
  );
  const vals = [a.latestSemester, JSON.stringify(features), risk.score, risk.label, JSON.stringify(risk.top_features || []), risk.model_version || null];
  if (today) {
    await query(
      'UPDATE academic_snapshots SET semester = ?, features = ?, risk_score = ?, risk_label = ?, top_features = ?, model_version = ?, taken_at = NOW() WHERE id = ?',
      [...vals, today.id],
    );
    return today.id;
  }
  const res = await query(
    'INSERT INTO academic_snapshots (student_id, semester, features, risk_score, risk_label, top_features, model_version) VALUES (?, ?, ?, ?, ?, ?, ?)',
    [studentId, ...vals],
  );
  return res.insertId;
}

async function latestSnapshot(studentId) {
  const s = await one('SELECT * FROM academic_snapshots WHERE student_id = ? ORDER BY taken_at DESC, id DESC LIMIT 1', [studentId]);
  return s && { ...s, features: typeof s.features === 'string' ? JSON.parse(s.features) : s.features, top_features: typeof s.top_features === 'string' ? JSON.parse(s.top_features) : s.top_features, risk_score: s.risk_score == null ? null : Number(s.risk_score) };
}

async function listSnapshots(studentId, limit = 60) {
  const rows = await query('SELECT id, semester, features, risk_score, risk_label, model_version, taken_at FROM academic_snapshots WHERE student_id = ? ORDER BY taken_at DESC LIMIT ?', [studentId, limit]);
  return rows.map((s) => ({ ...s, features: typeof s.features === 'string' ? JSON.parse(s.features) : s.features, risk_score: s.risk_score == null ? null : Number(s.risk_score) })).reverse();
}

async function overview(student) {
  const a = await analyse(student.id);
  const snap = await latestSnapshot(student.id);
  const semesterTrend = a.semesters.map((s) => ({ semester: s, sgpa: a.bySemester[s].sgpa, cgpa: a.bySemester[s].cgpa, attendance_pct: a.bySemester[s].attendance_pct, composite: a.compositeSeries[a.semesters.indexOf(s)] }));
  const internals = a.latestSemester != null ? internalsBySubject(a.records, a.latestSemester) : [];
  const lowest = internals.length ? [...internals].sort((x, y) => x.pct - y.pct)[0] : null;
  return {
    latest_semester: a.latestSemester,
    attendance_target: Number(student.attendance_target),
    features: a.features,
    by_semester: a.bySemester,
    semester_trend: semesterTrend,
    internals_by_subject: internals,
    lowest_subject: lowest,
    missing: a.missing,
    risk: snap
      ? { label: snap.risk_label, score: snap.risk_score, top_features: snap.top_features || [], model_version: snap.model_version, taken_at: snap.taken_at, trend_label: snap.features?.trend_label ?? null }
      : null,
    record_count: a.records.length,
  };
}

module.exports = { listRecords, createRecord, updateRecord, deleteRecord, getOwned, analyse, saveSnapshot, latestSnapshot, listSnapshots, overview, shape };
