'use strict';

const { query, one, tx } = require('../db/pool');
const { notFound, badRequest, conflict } = require('../lib/http');
const { round, mean } = require('../lib/util');
const T = require('../config/thresholds');
const ml = require('../ml/client');
const rules = require('../ml/rules');
const projectEvidence = require('../projects/evidence');

async function listRoles() {
  const roles = await query('SELECT id, slug, name, description FROM target_roles ORDER BY id');
  const reqs = await query(
    `SELECT rr.role_id, rr.required_level, s.id AS skill_id, s.name, s.slug, s.category
       FROM role_requirements rr JOIN skill_catalogue s ON s.id = rr.skill_id ORDER BY rr.role_id, rr.id`,
  );
  return roles.map((r) => ({
    ...r,
    requirements: reqs.filter((q) => q.role_id === r.id).map(({ role_id: _r, ...q }) => ({ ...q, target_proficiency: T.levels.target[q.required_level] })),
  }));
}

async function getRole(roleId) {
  return (await listRoles()).find((r) => r.id === Number(roleId)) || null;
}

async function selectRole(student, roleId) {
  const role = await getRole(roleId);
  if (!role) throw badRequest('Choose one of the listed careers.');
  if (student.target_role_id === role.id) return role;
  await tx(async (t) => {
    await t.query('UPDATE student_role_history SET ended_at = NOW() WHERE student_id = ? AND ended_at IS NULL', [student.id]);
    await t.query('INSERT INTO student_role_history (student_id, role_id) VALUES (?, ?)', [student.id, role.id]);
    await t.query('UPDATE students SET target_role_id = ? WHERE id = ?', [role.id, student.id]);
  });
  return role;
}

async function roleHistory(studentId) {
  return query(
    `SELECT h.id, h.role_id, r.name, h.selected_at, h.ended_at
       FROM student_role_history h JOIN target_roles r ON r.id = h.role_id
      WHERE h.student_id = ? ORDER BY h.selected_at DESC, h.id DESC`,
    [studentId],
  );
}

async function catalogue(student) {
  const skills = await query('SELECT id, name, slug, category, is_placeholder FROM skill_catalogue ORDER BY category, name');
  const required = student.target_role_id
    ? new Set((await query('SELECT skill_id FROM role_requirements WHERE role_id = ?', [student.target_role_id])).map((r) => r.skill_id))
    : new Set();
  const added = new Set(
    (await query("SELECT skill_id FROM student_target_skills WHERE student_id = ? AND source = 'student_added' AND removed_at IS NULL", [student.id])).map((r) => r.skill_id),
  );
  return skills.map((s) => ({ ...s, is_placeholder: Boolean(s.is_placeholder), required_for_role: required.has(s.id), added: added.has(s.id) }));
}

// Latest completed attempt per skill for this student.
async function latestAttempts(studentId) {
  const rows = await query(
    `SELECT a.skill_id, a.id, a.estimated_level, a.score, a.finished_at
       FROM assessment_attempts a
       JOIN (SELECT skill_id, MAX(finished_at) AS f FROM assessment_attempts
              WHERE student_id = ? AND status = 'completed' GROUP BY skill_id) l
         ON l.skill_id = a.skill_id AND l.f = a.finished_at
      WHERE a.student_id = ? AND a.status = 'completed'`,
    [studentId, studentId],
  );
  return new Map(rows.map((r) => [r.skill_id, r]));
}

async function proficiencies(studentId) {
  const rows = await query('SELECT skill_id, proficiency, level, updated_at FROM student_skills WHERE student_id = ?', [studentId]);
  return new Map(rows.map((r) => [r.skill_id, { ...r, proficiency: Number(r.proficiency) }]));
}

async function requiredSkills(student) {
  if (!student.target_role_id) return [];
  const role = await getRole(student.target_role_id);
  const prof = await proficiencies(student.id);
  const last = await latestAttempts(student.id);
  return role.requirements
    .map((q) => {
      const p = prof.get(q.skill_id);
      const proficiency = p ? p.proficiency : 0;
      const gap = Math.max(0, q.target_proficiency - proficiency);
      return {
        skill_id: q.skill_id,
        name: q.name,
        category: q.category,
        required_level: q.required_level,
        target_proficiency: q.target_proficiency,
        proficiency: round(proficiency),
        current_level: p ? T.levels.fromProficiency(proficiency) : null,
        assessed: Boolean(p),
        gap: round(gap),
        met: proficiency >= q.target_proficiency,
        last_attempt_at: last.get(q.skill_id)?.finished_at ?? null,
        last_score: last.get(q.skill_id)?.score != null ? Number(last.get(q.skill_id).score) : null,
      };
    })
    .sort((a, b) => b.gap - a.gap || a.name.localeCompare(b.name));
}

async function extraSkills(student) {
  const rows = await query(
    `SELECT t.skill_id, t.target_level, t.added_at, s.name, s.category
       FROM student_target_skills t JOIN skill_catalogue s ON s.id = t.skill_id
      WHERE t.student_id = ? AND t.source = 'student_added' AND t.removed_at IS NULL ORDER BY t.added_at`,
    [student.id],
  );
  const prof = await proficiencies(student.id);
  const last = await latestAttempts(student.id);
  return rows.map((r) => {
    const p = prof.get(r.skill_id);
    const target = T.levels.target[r.target_level];
    return {
      ...r,
      target_proficiency: target,
      proficiency: p ? round(p.proficiency) : 0,
      current_level: p ? T.levels.fromProficiency(p.proficiency) : null,
      assessed: Boolean(p),
      gap: round(Math.max(0, target - (p ? p.proficiency : 0))),
      last_attempt_at: last.get(r.skill_id)?.finished_at ?? null,
      last_score: last.get(r.skill_id)?.score != null ? Number(last.get(r.skill_id).score) : null,
    };
  });
}

async function addExtraSkill(student, skillId, level) {
  const skill = await one('SELECT id, name FROM skill_catalogue WHERE id = ?', [skillId]);
  if (!skill) throw badRequest('Choose a skill from the list.');
  if (student.target_role_id) {
    const req = await one('SELECT id FROM role_requirements WHERE role_id = ? AND skill_id = ?', [student.target_role_id, skillId]);
    if (req) throw conflict(`${skill.name} is already one of the skills your job goal needs.`);
  }
  await query(
    `INSERT INTO student_target_skills (student_id, skill_id, source, target_level) VALUES (?, ?, 'student_added', ?) AS new
     ON DUPLICATE KEY UPDATE target_level = new.target_level, removed_at = NULL, added_at = IF(student_target_skills.removed_at IS NULL, student_target_skills.added_at, NOW())`,
    [student.id, skillId, level],
  );
  return skill;
}

async function updateExtraSkill(student, skillId, level) {
  const r = await query(
    "UPDATE student_target_skills SET target_level = ? WHERE student_id = ? AND skill_id = ? AND source = 'student_added' AND removed_at IS NULL",
    [level, student.id, skillId],
  );
  if (!r.affectedRows) throw notFound('That skill is not in the skills you added.');
}

// Soft removal: the row and every assessment attempt stay for history.
async function removeExtraSkill(student, skillId) {
  const r = await query(
    "UPDATE student_target_skills SET removed_at = NOW() WHERE student_id = ? AND skill_id = ? AND source = 'student_added' AND removed_at IS NULL",
    [student.id, skillId],
  );
  if (!r.affectedRows) throw notFound('That skill is not in the skills you added.');
}

async function evidenceCounts(studentId) {
  const [p, c, i] = await Promise.all([
    one('SELECT COUNT(*) AS n FROM projects WHERE student_id = ?', [studentId]),
    one('SELECT COUNT(*) AS n FROM certifications WHERE student_id = ? AND (expires_on IS NULL OR expires_on >= NOW())', [studentId]),
    one('SELECT COUNT(*) AS n FROM internships WHERE student_id = ?', [studentId]),
  ]);
  return { projects: Number(p.n), certifications: Number(c.n), internships: Number(i.n) };
}

function extraComponent(extras) {
  const top = extras.map((e) => e.proficiency).sort((a, b) => b - a).slice(0, T.readiness.extraTopN);
  while (top.length < T.readiness.extraTopN) top.push(0);
  return round((T.readiness.extraMax * mean(top)) / 100, 2);
}

function readinessFeatures(required, extras, counts) {
  const n = required.length || 1;
  return {
    coverage: round(required.filter((r) => r.met).length / n, 4),
    assessment_mean: round(mean(required.map((r) => Math.min(1, r.proficiency / r.target_proficiency))) ?? 0, 4),
    projects_n: counts.projects,
    certifications_n: counts.certifications,
    internships_n: counts.internships,
    extra_component: extraComponent(extras),
    mean_gap: round((mean(required.map((r) => r.gap)) ?? 0) / 100, 4),
    max_gap: round(Math.max(0, ...required.map((r) => r.gap)) / 100, 4),
    assessed_fraction: round(required.filter((r) => r.assessed).length / n, 4),
  };
}

// Project evidence adds its own points on top of the predicted score. The label is only ever raised
// by them, and with no evidence the prediction is returned as it is.
function withProjectEvidence(pred, evidence) {
  if (!evidence.points) return { score: round(pred.score, 1), label: pred.label };
  const score = round(Math.min(100, pred.score + evidence.points), 1);
  const order = ['risk', 'watch', 'on_track'];
  const { onTrack, watch } = T.readiness.labels;
  const label = score >= onTrack ? 'on_track' : score >= watch ? 'watch' : 'risk';
  return { score, label: order.indexOf(label) > order.indexOf(pred.label) ? label : pred.label };
}

async function readiness(student) {
  if (!student.target_role_id) return null;
  const [required, extras, counts] = await Promise.all([requiredSkills(student), extraSkills(student), evidenceCounts(student.id)]);
  const features = readinessFeatures(required, extras, counts);
  const breakdown = rules.readinessRule(features);
  const skillNames = new Map([...required, ...extras].map((s) => [s.skill_id, s.name]));
  const [pred, evidence] = await Promise.all([ml.predictSkillGap(features), projectEvidence.forStudent(student.id, [...skillNames.keys()])]);
  return {
    ...withProjectEvidence(pred, evidence),
    top_features: pred.top_features || breakdown.top_features,
    model_version: pred.model_version || null,
    components: Object.fromEntries(Object.entries(breakdown.components).map(([k, v]) => [k, round(v * 100, 1)])),
    core: breakdown.core,
    extra_component: features.extra_component,
    project_evidence: { ...evidence, skills: evidence.skills.map((s) => ({ ...s, name: skillNames.get(s.skill_id) })) },
    features,
    counts,
    required,
    extras,
  };
}

async function saveReadinessSnapshot(student) {
  const r = await readiness(student);
  if (!r) return null;
  const today = await one(
    'SELECT id FROM readiness_snapshots WHERE student_id = ? AND role_id = ? AND taken_at >= UTC_DATE() ORDER BY taken_at DESC LIMIT 1',
    [student.id, student.target_role_id],
  );
  const comps = JSON.stringify({ ...r.components, label: r.label, top_features: r.top_features, features: r.features, project_evidence: r.project_evidence.points });
  if (today) {
    await query('UPDATE readiness_snapshots SET readiness_score = ?, extra_component = ?, components = ?, model_version = ?, taken_at = NOW() WHERE id = ?', [
      r.score,
      r.extra_component,
      comps,
      r.model_version,
      today.id,
    ]);
  } else {
    await query('INSERT INTO readiness_snapshots (student_id, role_id, readiness_score, extra_component, components, model_version) VALUES (?, ?, ?, ?, ?, ?)', [
      student.id,
      student.target_role_id,
      r.score,
      r.extra_component,
      comps,
      r.model_version,
    ]);
  }
  return r;
}

async function readinessHistory(studentId, roleId) {
  const rows = await query(
    `SELECT rs.id, rs.role_id, r.name AS role_name, rs.readiness_score, rs.extra_component, rs.taken_at
       FROM readiness_snapshots rs JOIN target_roles r ON r.id = rs.role_id
      WHERE rs.student_id = ? ${roleId ? 'AND rs.role_id = ?' : ''} ORDER BY rs.taken_at`,
    roleId ? [studentId, roleId] : [studentId],
  );
  return rows.map((r) => ({ ...r, readiness_score: Number(r.readiness_score), extra_component: Number(r.extra_component) }));
}

module.exports = {
  listRoles,
  getRole,
  selectRole,
  roleHistory,
  catalogue,
  requiredSkills,
  extraSkills,
  addExtraSkill,
  updateExtraSkill,
  removeExtraSkill,
  evidenceCounts,
  readiness,
  readinessFeatures,
  withProjectEvidence,
  saveReadinessSnapshot,
  readinessHistory,
  latestAttempts,
};
