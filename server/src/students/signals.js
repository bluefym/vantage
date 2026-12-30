'use strict';

// Alerts, next steps and milestones, recomputed from the student's own
// data after every change. Rows are upserted by dedupe_key so history and "done" state survive.

const { query, one } = require('../db/pool');
const { round } = require('../lib/util');
const T = require('../config/thresholds');
const academic = require('../academic/service');
const { composite } = require('../academic/features');
const career = require('../career/service');
const ml = require('../ml/client');
const { STATUS, factorName } = require('../config/labels');

const SECTION_FORMS = {
  attendance: '/academic?form=attendance',
  internal_marks: '/academic?form=internal_mark',
  assignments: '/academic?form=assignment',
  lab_performance: '/academic?form=lab',
  semester_results: '/academic?form=semester_result',
};
const SECTION_NAMES = {
  attendance: 'attendance',
  internal_marks: 'internal marks',
  assignments: 'assignment',
  lab_performance: 'lab',
  semester_results: 'semester result',
};

async function careerTrend(student) {
  if (!student.target_role_id) return null;
  const hist = await career.readinessHistory(student.id, student.target_role_id);
  if (hist.length < 2) return null;
  return ml.predictTrend(hist.map((h) => h.readiness_score), 'career');
}

async function latestReadiness(student) {
  if (!student.target_role_id) return null;
  const r = await one('SELECT readiness_score, components FROM readiness_snapshots WHERE student_id = ? AND role_id = ? ORDER BY taken_at DESC LIMIT 1', [
    student.id,
    student.target_role_id,
  ]);
  if (!r) return null;
  const c = typeof r.components === 'string' ? JSON.parse(r.components) : r.components;
  return { score: Number(r.readiness_score), label: c?.label ?? null };
}

function buildAlerts({ ov, readiness, cTrend, student }) {
  const out = [];
  const f = ov.features;
  const risk = ov.risk;
  const aTrend = risk?.trend_label;
  const target = Number(student.attendance_target);

  if (f && aTrend === 'declining' && risk?.label !== 'risk') {
    const series = ov.semester_trend.map((s) => s.composite).filter((v) => v != null);
    const change = series.length >= 2 ? round(series[series.length - 1] - series[series.length - 2]) : null;
    out.push({
      type: 'early_warning',
      side: 'academic',
      status_tone: 'watch',
      dedupe_key: 'early_warning:academic',
      title: 'Your recent results are moving down',
      message: change != null ? `Your study score changed by ${change} points since last semester. A small step this week helps.` : 'Your recent results are lower than before. A small step this week helps.',
      payload: { trend: aTrend, change },
    });
  }
  if (f?.attendance_delta != null && f.attendance_delta <= -5) {
    out.push({
      type: 'early_warning',
      side: 'academic',
      status_tone: 'watch',
      dedupe_key: 'early_warning:attendance_drop',
      title: 'Your attendance is lower this semester',
      message: `Attendance this semester: ${f.attendance_pct}%. That is ${Math.abs(f.attendance_delta)} points lower than last semester.`,
      payload: { attendance_pct: f.attendance_pct, delta: f.attendance_delta },
    });
  }
  if (cTrend?.label === 'declining') {
    out.push({
      type: 'early_warning',
      side: 'career',
      status_tone: 'watch',
      dedupe_key: 'early_warning:career',
      title: 'Your job readiness is moving down',
      message: readiness ? `Job readiness: ${readiness.score} of 100. It has moved down in recent updates.` : 'It has moved down in recent updates.',
      payload: { trend: cTrend.label },
    });
  }
  if (risk?.label === 'risk') {
    out.push({
      type: 'attention_warning',
      side: 'academic',
      status_tone: 'risk',
      dedupe_key: 'attention:risk',
      title: 'Your grades and attendance need attention',
      message: `${STATUS.risk}: the biggest factor is ${factorName(risk.top_features?.[0]?.feature)}.`,
      payload: { top_features: risk.top_features },
    });
  }
  if (f?.attendance_pct != null && f.attendance_pct < target - T.signals.attentionAttendanceMargin) {
    out.push({
      type: 'attention_warning',
      side: 'academic',
      status_tone: f.attendance_pct < 75 ? 'risk' : 'watch',
      dedupe_key: 'attention:attendance',
      title: 'Attendance is below your target',
      message: `Attendance this semester: ${f.attendance_pct}%. Your target is ${target}%. Attending each class this week moves you closer.`,
      payload: { attendance_pct: f.attendance_pct, target },
    });
  }
  if (readiness && ov.features) {
    const comp = composite(ov.features);
    const opposite = (aTrend === 'improving' && cTrend?.label === 'declining') || (aTrend === 'declining' && cTrend?.label === 'improving');
    const gap = comp != null ? round(comp - readiness.score) : null;
    if (opposite || (gap != null && Math.abs(gap) >= T.signals.divergenceGap)) {
      out.push({
        type: 'divergence',
        side: 'both',
        status_tone: 'divergence',
        dedupe_key: 'divergence',
        title: 'Your study and skills are moving at different speeds',
        message: opposite
          ? aTrend === 'improving'
            ? 'Your grades and attendance are going up. Your job readiness is going down.'
            : 'Your job readiness is going up. Your grades and attendance are going down.'
          : `Study score: ${comp}. Job readiness: ${readiness.score}. That is a ${Math.abs(gap)}-point difference.`,
        payload: { academic_composite: comp, readiness: readiness.score, academic_trend: aTrend, career_trend: cTrend?.label ?? null },
      });
    }
  }
  if (ov.lowest_subject && ov.lowest_subject.pct < T.signals.lowestSubjectBelow) {
    out.push({
      type: 'lowest_subject',
      side: 'academic',
      status_tone: ov.lowest_subject.pct < 50 ? 'risk' : 'watch',
      dedupe_key: 'lowest_subject',
      title: `${ov.lowest_subject.subject} is your lowest subject`,
      message: `Internal marks: ${ov.lowest_subject.pct}%. A little review time here helps most.`,
      payload: ov.lowest_subject,
    });
  }
  return out;
}

async function syncAlerts(studentId, alerts) {
  const keys = alerts.map((a) => a.dedupe_key);
  for (const a of alerts) {
    await query(
      `INSERT INTO alerts (student_id, type, side, status_tone, title, message, payload, dedupe_key) VALUES (?, ?, ?, ?, ?, ?, ?, ?) AS new
       ON DUPLICATE KEY UPDATE type = new.type, side = new.side, status_tone = new.status_tone, title = new.title,
         message = new.message, payload = new.payload, resolved_at = NULL,
         created_at = IF(alerts.resolved_at IS NULL, alerts.created_at, NOW())`,
      [studentId, a.type, a.side, a.status_tone, a.title, a.message, JSON.stringify(a.payload ?? null), a.dedupe_key],
    );
  }
  await query(`UPDATE alerts SET resolved_at = NOW() WHERE student_id = ? AND resolved_at IS NULL ${keys.length ? 'AND dedupe_key NOT IN (?)' : ''}`, keys.length ? [studentId, keys] : [studentId]);
}

function buildActions({ ov, required, pending, counts, student }) {
  const out = [];
  for (const r of required) {
    if (!r.assessed) {
      out.push({
        source: 'assessment',
        dedupe_key: `assess:${r.skill_id}`,
        skill_id: r.skill_id,
        title: `Take the ${r.name} skill quiz`,
        detail: `Your job goal needs ${r.required_level} level. A quiz sets your starting point.`,
        link_path: `/assessments?skill=${r.skill_id}`,
        impact_score: 40 + r.target_proficiency / 5,
      });
    } else if (r.gap > 0) {
      out.push({
        source: 'skill_gap',
        dedupe_key: `gap:${r.skill_id}:${r.required_level}`,
        skill_id: r.skill_id,
        title: `Build your ${r.name} skill`,
        detail: `${r.proficiency} of ${r.target_proficiency} needed for ${r.required_level} level.`,
        link_path: `/assessments?skill=${r.skill_id}`,
        impact_score: r.gap,
      });
    }
  }
  const f = ov.features;
  const target = Number(student.attendance_target);
  if (f?.attendance_pct != null && f.attendance_pct < target) {
    out.push({
      source: 'academic',
      dedupe_key: `attendance:${target}`,
      title: `Bring attendance up to ${target}%`,
      detail: `Attendance this semester: ${f.attendance_pct}%.`,
      link_path: '/academic#attendance',
      impact_score: (target - f.attendance_pct) * 1.5 + 10,
    });
  }
  if (ov.lowest_subject && ov.lowest_subject.pct < T.signals.lowestSubjectBelow) {
    out.push({
      source: 'academic',
      dedupe_key: `subject:${ov.lowest_subject.subject.toLowerCase()}`,
      title: `Plan review time for ${ov.lowest_subject.subject}`,
      detail: `Internal marks: ${ov.lowest_subject.pct}%.`,
      link_path: '/academic#internal-marks',
      impact_score: T.signals.lowestSubjectBelow - ov.lowest_subject.pct + 10,
    });
  }
  for (const m of ov.missing) {
    out.push({
      source: 'academic',
      dedupe_key: `missing:${m}`,
      title: `Add your ${SECTION_NAMES[m]} records`,
      detail: 'This keeps your grades and attendance up to date.',
      link_path: SECTION_FORMS[m],
      impact_score: 20,
    });
  }
  for (const p of pending) {
    out.push({
      source: 'assessment',
      dedupe_key: `pending:${p.id}`,
      skill_id: p.skill_id,
      title: `Retake the ${p.name} skill quiz`,
      detail: 'Saved for later.',
      link_path: `/assessments?skill=${p.skill_id}`,
      impact_score: 25,
    });
  }
  if (student.target_role_id && counts) {
    if (counts.projects === 0)
      out.push({ source: 'career_evidence', dedupe_key: 'evidence:project', title: 'Add a project', detail: 'Projects count toward your job readiness.', link_path: '/career#projects', impact_score: 15 });
    if (counts.internships === 0)
      out.push({ source: 'career_evidence', dedupe_key: 'evidence:internship', title: 'Log an internship', detail: 'Internships count toward your job readiness.', link_path: '/career#internships', impact_score: 12 });
    if (counts.certifications === 0)
      out.push({ source: 'career_evidence', dedupe_key: 'evidence:certification', title: 'Add a certification', detail: 'Certifications count toward your job readiness.', link_path: '/career#certifications', impact_score: 8 });
  }
  return out;
}

async function syncActions(studentId, actions) {
  const keys = actions.map((a) => a.dedupe_key);
  for (const a of actions) {
    await query(
      `INSERT INTO actions (student_id, source, title, detail, link_path, impact_score, skill_id, dedupe_key) VALUES (?, ?, ?, ?, ?, ?, ?, ?) AS new
       ON DUPLICATE KEY UPDATE title = new.title, detail = new.detail, link_path = new.link_path, impact_score = new.impact_score`,
      [studentId, a.source, a.title, a.detail ?? null, a.link_path ?? null, round(a.impact_score, 2), a.skill_id ?? null, a.dedupe_key],
    );
  }
  // Open actions that no longer apply are removed; completed ones stay as history.
  await query(`DELETE FROM actions WHERE student_id = ? AND status = 'open' ${keys.length ? 'AND dedupe_key NOT IN (?)' : ''}`, keys.length ? [studentId, keys] : [studentId]);
}

async function syncMilestones(student, required, ov) {
  const items = required.map((r) => ({
    kind: 'skill_gap',
    dedupe_key: `skill:${student.target_role_id}:${r.skill_id}`,
    title: `Build your ${r.name} skill`,
    skill_id: r.skill_id,
    target_value: r.target_proficiency,
    current_value: r.proficiency,
    done: r.met,
  }));
  const f = ov.features;
  const target = Number(student.attendance_target);
  if (f?.attendance_pct != null) {
    items.push({ kind: 'academic', dedupe_key: `attendance:${target}`, title: `Reach ${target}% attendance`, target_value: target, current_value: f.attendance_pct, done: f.attendance_pct >= target });
  }
  for (const m of items) {
    await query(
      `INSERT INTO milestones (student_id, kind, title, skill_id, target_value, current_value, status, dedupe_key, completed_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?) AS new
       ON DUPLICATE KEY UPDATE title = new.title, target_value = new.target_value, current_value = new.current_value,
         status = IF(milestones.status = 'completed', 'completed', new.status),
         completed_at = IF(milestones.status = 'completed', milestones.completed_at, new.completed_at)`,
      [student.id, m.kind, m.title, m.skill_id ?? null, m.target_value, m.current_value, m.done ? 'completed' : 'open', m.dedupe_key, m.done ? new Date() : null],
    );
  }
  const keys = items.map((m) => m.dedupe_key);
  await query(`DELETE FROM milestones WHERE student_id = ? AND status = 'open' ${keys.length ? 'AND dedupe_key NOT IN (?)' : ''}`, keys.length ? [student.id, keys] : [student.id]);
}

async function pendingAssessments(studentId) {
  return query(
    `SELECT a.id, a.skill_id, s.name, a.created_at FROM assessment_attempts a JOIN skill_catalogue s ON s.id = a.skill_id
      WHERE a.student_id = ? AND a.status = 'pending' ORDER BY a.created_at`,
    [studentId],
  );
}

async function refresh(student) {
  const ov = await academic.overview(student);
  const [readiness, cTrend, required, pending, counts] = await Promise.all([
    latestReadiness(student),
    careerTrend(student),
    career.requiredSkills(student),
    pendingAssessments(student.id),
    student.target_role_id ? career.evidenceCounts(student.id) : null,
  ]);
  await syncAlerts(student.id, buildAlerts({ ov, readiness, cTrend, student }));
  await syncActions(student.id, buildActions({ ov, required, pending, counts, student }));
  await syncMilestones(student, required, ov);
  return { academicTrend: ov.risk?.trend_label ?? null, careerTrend: cTrend?.label ?? null };
}

module.exports = { refresh, careerTrend, latestReadiness, pendingAssessments };
