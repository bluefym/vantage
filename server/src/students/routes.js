'use strict';

// Profile (/api/me), dashboard, progress and priority-action routes.

const express = require('express');
const { query, one, json } = require('../db/pool');
const { notFound } = require('../lib/http');
const { weekStart, round } = require('../lib/util');
const academic = require('../academic/service');
const career = require('../career/service');
const assessments = require('../assessments/service');
const signals = require('./signals');

const router = express.Router();

router.get('/me', async (req, res) => {
  const s = req.student;
  const role = s.target_role_id ? await one('SELECT id, name, slug FROM target_roles WHERE id = ?', [s.target_role_id]) : null;
  const [records, attempts, projects] = await Promise.all([
    one('SELECT COUNT(*) AS n FROM academic_records WHERE student_id = ?', [s.id]),
    one("SELECT COUNT(*) AS n FROM assessment_attempts WHERE student_id = ? AND status = 'completed'", [s.id]),
    one('SELECT COUNT(*) AS n FROM projects WHERE student_id = ?', [s.id]),
  ]);
  res.json({
    user: { id: req.auth.userId, name: s.name, username: s.username, email: s.email, created_at: s.user_created_at, last_login_at: s.last_login_at },
    student: {
      id: s.id,
      target_role: role,
      needs_career: !role,
      theme: s.theme,
      design_theme: s.design_theme,
      attendance_target: Number(s.attendance_target),
      lyra_response_length: s.lyra_response_length,
      lyra_cards_expanded: Boolean(s.lyra_cards_expanded),
    },
    counts: { academic_records: Number(records.n), completed_assessments: Number(attempts.n), projects: Number(projects.n) },
  });
});

async function openAlerts(studentId) {
  const rows = await query(
    "SELECT id, type, side, status_tone, title, message, payload, created_at FROM alerts WHERE student_id = ? AND resolved_at IS NULL ORDER BY FIELD(type, 'attention_warning', 'divergence', 'early_warning', 'lowest_subject'), created_at DESC",
    [studentId],
  );
  return rows.map((r) => ({ ...r, payload: json(r.payload) }));
}

async function priorityActions(studentId, limit = 6) {
  return query(
    "SELECT id, source, title, detail, link_path, impact_score, status, created_at, completed_at FROM actions WHERE student_id = ? AND status = 'open' ORDER BY impact_score DESC, id LIMIT ?",
    [studentId, limit],
  );
}

async function weekly(student) {
  const from = weekStart(new Date());
  const [records, attempts, done, readinessStart, readinessNow, snapStart, snapNow] = await Promise.all([
    one('SELECT COUNT(*) AS n FROM academic_records WHERE student_id = ? AND created_at >= ?', [student.id, from]),
    query(
      "SELECT s.name, a.score FROM assessment_attempts a JOIN skill_catalogue s ON s.id = a.skill_id WHERE a.student_id = ? AND a.status = 'completed' AND a.finished_at >= ? ORDER BY a.finished_at",
      [student.id, from],
    ),
    one("SELECT COUNT(*) AS n FROM actions WHERE student_id = ? AND status = 'done' AND completed_at >= ?", [student.id, from]),
    student.target_role_id
      ? one('SELECT readiness_score FROM readiness_snapshots WHERE student_id = ? AND role_id = ? AND taken_at < ? ORDER BY taken_at DESC LIMIT 1', [student.id, student.target_role_id, from])
      : null,
    student.target_role_id ? one('SELECT readiness_score FROM readiness_snapshots WHERE student_id = ? AND role_id = ? ORDER BY taken_at DESC LIMIT 1', [student.id, student.target_role_id]) : null,
    one('SELECT features FROM academic_snapshots WHERE student_id = ? AND taken_at < ? ORDER BY taken_at DESC LIMIT 1', [student.id, from]),
    one('SELECT features FROM academic_snapshots WHERE student_id = ? ORDER BY taken_at DESC LIMIT 1', [student.id]),
  ]);
  const comp = (s) => (s ? json(s.features)?.composite ?? null : null);
  const rs = readinessStart ? Number(readinessStart.readiness_score) : null;
  const rn = readinessNow ? Number(readinessNow.readiness_score) : null;
  return {
    week_start: from,
    records_added: Number(records.n),
    assessments_completed: attempts.map((a) => ({ skill: a.name, score: Number(a.score) })),
    actions_done: Number(done.n),
    readiness: { start: rs, now: rn, change: rs != null && rn != null ? round(rn - rs) : null },
    academic_composite: { start: comp(snapStart), now: comp(snapNow), change: comp(snapStart) != null && comp(snapNow) != null ? round(comp(snapNow) - comp(snapStart)) : null },
  };
}

router.get('/dashboard', async (req, res) => {
  const s = req.student;
  const [ov, readinessSnap, alerts, actions, week] = await Promise.all([
    academic.overview(s),
    signals.latestReadiness(s),
    openAlerts(s.id),
    priorityActions(s.id),
    weekly(s),
  ]);
  const role = s.target_role_id ? await one('SELECT id, name FROM target_roles WHERE id = ?', [s.target_role_id]) : null;
  res.json({
    academic: {
      status: ov.risk?.label ?? null,
      score: ov.risk?.score ?? null,
      top_features: ov.risk?.top_features ?? [],
      trend: ov.risk?.trend_label ?? null,
      updated_at: ov.risk?.taken_at ?? null,
      attendance_pct: ov.features?.attendance_pct ?? null,
      attendance_target: ov.attendance_target,
      cgpa: ov.features?.cgpa ?? null,
      missing: ov.missing,
    },
    career: role ? { role, readiness_score: readinessSnap?.score ?? null, status: readinessSnap?.label ?? null } : { role: null, needs_role: true },
    alerts,
    actions,
    weekly: week,
  });
});

router.post('/actions/:id/done', async (req, res) => {
  const r = await query("UPDATE actions SET status = 'done', completed_at = NOW() WHERE id = ? AND student_id = ?", [Number(req.params.id), req.student.id]);
  if (!r.affectedRows) throw notFound('Action not found.');
  res.json({ ok: true });
});

router.post('/actions/:id/undo', async (req, res) => {
  const r = await query("UPDATE actions SET status = 'open', completed_at = NULL WHERE id = ? AND student_id = ?", [Number(req.params.id), req.student.id]);
  if (!r.affectedRows) throw notFound('Action not found.');
  res.json({ ok: true });
});

router.get('/actions', async (req, res) => {
  const rows = await query('SELECT id, source, title, detail, link_path, impact_score, status, created_at, completed_at FROM actions WHERE student_id = ? ORDER BY status, impact_score DESC', [
    req.student.id,
  ]);
  res.json({ actions: rows });
});

router.get('/progress', async (req, res) => {
  const s = req.student;
  const [milestones, pending, alerts, ov, readinessSnap, cTrend, required] = await Promise.all([
    query('SELECT id, kind, title, skill_id, target_value, current_value, status, created_at, completed_at FROM milestones WHERE student_id = ? ORDER BY status, kind, title', [s.id]),
    assessments.pending(s),
    openAlerts(s.id),
    academic.overview(s),
    signals.latestReadiness(s),
    signals.careerTrend(s),
    career.requiredSkills(s),
  ]);
  res.json({
    milestones: milestones.map((m) => ({ ...m, target_value: m.target_value == null ? null : Number(m.target_value), current_value: m.current_value == null ? null : Number(m.current_value) })),
    pending_assessments: pending,
    signals: {
      academic: { status: ov.risk?.label ?? null, trend: ov.risk?.trend_label ?? null, top_features: ov.risk?.top_features ?? [], missing: ov.missing },
      career: s.target_role_id
        ? { readiness_score: readinessSnap?.score ?? null, status: readinessSnap?.label ?? null, trend: cTrend?.label ?? null, gaps_open: required.filter((r) => r.gap > 0).length, required: required.length }
        : { needs_role: true },
      alerts,
    },
  });
});

module.exports = router;
