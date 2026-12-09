'use strict';

// Turns raw academic_records into per-semester aggregates and the feature vector the
// risk model uses. Feature names match ml/service and synthetic/.

const { mean, round } = require('../lib/util');

const pctOf = (r) => (r.value != null && r.max_value ? (Number(r.value) / Number(r.max_value)) * 100 : null);

function aggregateSemester(rows) {
  const by = (t) => rows.filter((r) => r.record_type === t);
  const att = by('attendance');
  const overall = att.filter((r) => !r.subject).sort((a, b) => new Date(b.recorded_on) - new Date(a.recorded_on))[0];
  const attendance = overall ? Number(overall.value) : mean(att.map((r) => Number(r.value)));
  const assignments = by('assignment');
  const completed = assignments.filter((r) => (r.details?.completed ?? true) !== false);
  const result = by('semester_result').sort((a, b) => new Date(b.recorded_on) - new Date(a.recorded_on))[0];
  return {
    attendance_pct: round(attendance),
    avg_internal_pct: round(mean(by('internal_mark').map(pctOf))),
    assignment_completion_pct: assignments.length ? round((completed.length / assignments.length) * 100) : null,
    assignment_avg_pct: round(mean(completed.map(pctOf))),
    lab_avg_pct: round(mean(by('lab').map(pctOf))),
    sgpa: result ? Number(result.sgpa) : null,
    cgpa: result ? Number(result.cgpa) : null,
    engagement: round(mean(by('engagement').map((r) => Number(r.value)))),
  };
}

function composite(f) {
  if (!f) return null;
  return round(mean([f.attendance_pct, f.avg_internal_pct, f.assignment_completion_pct, f.lab_avg_pct, f.sgpa != null ? f.sgpa * 10 : null]));
}

function computeFeatures(records) {
  const semesters = [...new Set(records.map((r) => r.semester))].sort((a, b) => a - b);
  const bySemester = {};
  for (const s of semesters) bySemester[s] = aggregateSemester(records.filter((r) => r.semester === s));
  const latest = semesters[semesters.length - 1] ?? null;
  const prev = semesters.length > 1 ? bySemester[semesters[semesters.length - 2]] : null;
  const cur = latest != null ? bySemester[latest] : null;

  const delta = (k) => (cur?.[k] != null && prev?.[k] != null ? round(cur[k] - prev[k], 2) : null);
  // CGPA carries forward from the most recent semester that has one.
  const lastCgpa = [...semesters].reverse().map((s) => bySemester[s].cgpa).find((v) => v != null) ?? null;

  const features = cur
    ? {
        attendance_pct: cur.attendance_pct,
        avg_internal_pct: cur.avg_internal_pct,
        assignment_completion_pct: cur.assignment_completion_pct,
        lab_avg_pct: cur.lab_avg_pct,
        sgpa: cur.sgpa ?? [...semesters].reverse().map((s) => bySemester[s].sgpa).find((v) => v != null) ?? null,
        cgpa: lastCgpa,
        engagement: cur.engagement,
        attendance_delta: delta('attendance_pct'),
        internal_delta: delta('avg_internal_pct'),
        sgpa_delta: delta('sgpa'),
      }
    : null;

  const missing = [];
  if (!cur || cur.attendance_pct == null) missing.push('attendance');
  if (!cur || cur.avg_internal_pct == null) missing.push('internal_marks');
  if (!cur || cur.assignment_completion_pct == null) missing.push('assignments');
  if (!cur || cur.lab_avg_pct == null) missing.push('lab_performance');
  if (!semesters.some((s) => bySemester[s].sgpa != null)) missing.push('semester_results');

  const compositeSeries = semesters.map((s) => composite(bySemester[s]));
  return { semesters, bySemester, latestSemester: latest, features, missing, composite: composite(features), compositeSeries };
}

// Internal marks for one semester, grouped by subject, as percentages.
function internalsBySubject(records, semester) {
  const rows = records.filter((r) => r.record_type === 'internal_mark' && r.semester === semester);
  const map = {};
  for (const r of rows) (map[r.subject] ||= []).push(pctOf(r));
  return Object.entries(map)
    .map(([subject, xs]) => ({ subject, pct: round(mean(xs)), assessments: xs.length }))
    .sort((a, b) => a.subject.localeCompare(b.subject));
}

module.exports = { computeFeatures, internalsBySubject, composite, pctOf };
