'use strict';

// Hands-on projects per skill. Everything recommended comes from reviewed rows in
// project_catalogue; nothing here calls a model, and popularity never affects order.

const { query, one, tx } = require('../db/pool');
const { notFound, forbidden, conflict, badRequest } = require('../lib/http');
const { targetSkills } = require('../recommendations/service');
const { config } = require('./evidence');

const LEVELS = ['beginner', 'intermediate', 'advanced'];
const FOCUS_LIMIT = 3;
const OUTSIDE = 'This skill is not part of your job goal or the skills you added.';

// Target skills, largest gap first. Empty until the student has chosen a career.
async function targets(student) {
  if (!student.target_role_id) return [];
  return (await targetSkills(student)).sort((a, b) => b.gap - a.gap || a.name.localeCompare(b.name));
}

// Within one skill: projects at the student's level or one above, then the ones that practise the
// skill most, then the closest level, then the shortest.
function rank(entries, currentLevel) {
  const at = Math.max(0, LEVELS.indexOf(currentLevel));
  const key = (e) => {
    const steps = LEVELS.indexOf(e.level) - at;
    return [steps === 0 || steps === 1 ? 0 : 1, -e.weight, Math.abs(steps), e.estimated_hours, e.id];
  };
  return entries
    .map((e) => ({ e, k: key(e) }))
    .sort((a, b) => {
      const i = a.k.findIndex((v, n) => v !== b.k[n]);
      return i === -1 ? 0 : a.k[i] - b.k[i];
    })
    .map(({ e }) => e);
}

const view = (s) => ({
  skill_id: s.skill_id,
  name: s.name,
  assessed: s.assessed,
  current_level: s.current_level,
  target_level: s.required_level || s.target_level,
  proficiency: s.proficiency,
  target_proficiency: s.target_proficiency,
  gap: s.gap,
});

async function focus(student) {
  const skills = await targets(student);
  return { needs_role: !student.target_role_id, skills: skills.filter((s) => s.gap > 0).slice(0, FOCUS_LIMIT).map(view) };
}

const CATALOGUE_FIELDS = 'c.id, c.title, c.source, c.summary, c.level, c.estimated_hours, c.url, c.last_verified_at';

// Projects per skill. Ones the student has started or finished are in `tracked`, not removed.
async function groups(student, skills) {
  if (!skills.length) return [];
  const [rows, links, own, dismissed] = await Promise.all([
    query(`SELECT ${CATALOGUE_FIELDS} FROM project_catalogue c WHERE c.is_active = 1`),
    query('SELECT k.project_id, k.skill_id, k.weight, s.name FROM project_catalogue_skills k JOIN skill_catalogue s ON s.id = k.skill_id ORDER BY k.weight DESC, s.name'),
    query('SELECT id, project_id, status FROM student_projects WHERE student_id = ? AND project_id IS NOT NULL', [student.id]),
    query('SELECT project_id FROM student_project_dismissals WHERE student_id = ?', [student.id]),
  ]);
  const mine = new Map(own.map((o) => [o.project_id, o]));
  const hidden = new Set(dismissed.map((d) => d.project_id));
  const skillsOf = new Map();
  for (const l of links) {
    if (!skillsOf.has(l.project_id)) skillsOf.set(l.project_id, []);
    skillsOf.get(l.project_id).push(l);
  }
  return skills.map((skill) => {
    const all = rows.flatMap((r) => {
      const practises = skillsOf.get(r.id) || [];
      const link = practises.find((l) => l.skill_id === skill.skill_id);
      if (!link) return [];
      const m = mine.get(r.id);
      return [{ ...r, weight: Number(link.weight), skills: practises.map((l) => ({ skill_id: l.skill_id, name: l.name })), status: m?.status ?? null, student_project_id: m?.id ?? null }];
    });
    const ranked = rank(all, skill.current_level);
    const started = (e) => e.status === 'in_progress' || e.status === 'completed';
    return { skill: view(skill), projects: ranked.filter((e) => !started(e) && !hidden.has(e.id)), tracked: ranked.filter(started), reviewed_count: all.length };
  });
}

async function recommendations(student, skillId) {
  const skills = await targets(student);
  if (skillId == null) return { needs_role: !student.target_role_id, skills: await groups(student, skills) };
  const skill = skills.find((s) => s.skill_id === skillId);
  if (!skill) throw forbidden(OUTSIDE);
  return (await groups(student, [skill]))[0];
}

// A catalogue project the student may act on: it must practise at least one of their target skills.
async function requireProject(student, id) {
  const project = await one('SELECT id, is_active FROM project_catalogue WHERE id = ?', [id]);
  if (!project) throw notFound('That project was not found.');
  const skills = await query('SELECT skill_id, weight FROM project_catalogue_skills WHERE project_id = ?', [id]);
  const allowed = new Set((await targets(student)).map((s) => s.skill_id));
  if (!skills.some((s) => allowed.has(s.skill_id))) throw forbidden('This project does not practise a skill in your job goal or the skills you added.');
  if (!project.is_active) throw notFound('That project is no longer available.');
  return { ...project, skills };
}

async function dismiss(student, id) {
  await requireProject(student, id);
  await query('INSERT INTO student_project_dismissals (student_id, project_id) VALUES (?, ?) AS new ON DUPLICATE KEY UPDATE project_id = new.project_id', [student.id, id]);
}

// ---- The student's own list ------------------------------------------------------------------

async function list(studentId, id = null) {
  const rows = await query(
    `SELECT p.id, p.project_id, p.status, p.evidence_url, p.completed_at, p.created_at, p.custom_title,
            c.title, c.source, c.summary, c.level, c.estimated_hours, c.url, c.is_active
       FROM student_projects p LEFT JOIN project_catalogue c ON c.id = p.project_id
      WHERE p.student_id = ? ${id ? 'AND p.id = ?' : ''}
      ORDER BY FIELD(p.status, 'in_progress', 'planned', 'completed'), COALESCE(p.completed_at, p.created_at) DESC, p.id DESC`,
    id ? [studentId, id] : [studentId],
  );
  if (!rows.length) return [];
  const skills = await query(
    `SELECT k.student_project_id, k.skill_id, k.evidence_weight, s.name FROM student_project_skills k JOIN skill_catalogue s ON s.id = k.skill_id
      WHERE k.student_project_id IN (?) ORDER BY k.evidence_weight DESC, s.name`,
    [rows.map((r) => r.id)],
  );
  return rows.map(({ custom_title: custom, title, is_active: active, ...r }) => ({
    ...r,
    title: title ?? custom,
    custom: r.project_id == null,
    is_active: r.project_id == null ? null : Boolean(active),
    skills: skills.filter((k) => k.student_project_id === r.id).map((k) => ({ skill_id: k.skill_id, name: k.name, evidence_weight: Number(k.evidence_weight) })),
  }));
}

async function owned(student, id) {
  const [row] = await list(student.id, id);
  if (!row) throw notFound('That project is not in your list.');
  return row;
}

function checkWeight(weight) {
  const cap = config().custom_weight_cap;
  if (weight > cap) throw badRequest('Check the highlighted fields.', { fields: { evidence_weight: `Choose a weight of ${cap} or less.` } });
}

async function checkTargets(student, skillIds) {
  const allowed = new Set((await targets(student)).map((s) => s.skill_id));
  if (!skillIds.every((id) => allowed.has(id))) throw forbidden(OUTSIDE);
}

const completedAt = (status, before = null) => (status === 'completed' ? before || new Date() : null);

async function insertSkills(t, id, skills) {
  await t.query('INSERT INTO student_project_skills (student_project_id, skill_id, evidence_weight) VALUES ?', [skills.map((s) => [id, s.skill_id, s.weight])]);
}

async function create(student, body) {
  let skills;
  if (body.project_id) {
    ({ skills } = await requireProject(student, body.project_id));
    if (await one('SELECT id FROM student_projects WHERE student_id = ? AND project_id = ?', [student.id, body.project_id])) throw conflict('This project is already in your list.');
  } else {
    checkWeight(body.evidence_weight);
    const ids = [...new Set(body.skill_ids)];
    await checkTargets(student, ids);
    skills = ids.map((id) => ({ skill_id: id, weight: body.evidence_weight }));
  }
  const id = await tx(async (t) => {
    const r = await t.query('INSERT INTO student_projects (student_id, project_id, custom_title, status, evidence_url, completed_at) VALUES (?, ?, ?, ?, ?, ?)', [
      student.id,
      body.project_id ?? null,
      body.custom_title ?? null,
      body.status,
      body.evidence_url ?? null,
      completedAt(body.status),
    ]);
    await insertSkills(t, r.insertId, skills);
    return r.insertId;
  });
  return owned(student, id);
}

// Status and evidence link for any project; title, skills and weight for the student's own only.
async function update(student, id, body) {
  const row = await owned(student, id);
  const { custom_title: title, skill_ids: skillIds, evidence_weight: weight } = body;
  const details = title !== undefined || skillIds !== undefined || weight !== undefined;
  if (details && !row.custom) throw badRequest('Only the status and link of this project can be changed.');
  if (weight !== undefined) checkWeight(weight);
  const current = row.skills.map((s) => s.skill_id);
  const ids = skillIds ? [...new Set(skillIds)] : current;
  // Skills already on the project stay allowed after a change of career; new ones must be targets.
  await checkTargets(student, ids.filter((s) => !current.includes(s)));
  const status = body.status ?? row.status;
  await tx(async (t) => {
    await t.query('UPDATE student_projects SET status = ?, completed_at = ?, evidence_url = ?, custom_title = ? WHERE id = ? AND student_id = ?', [
      status,
      completedAt(status, row.completed_at),
      body.evidence_url === undefined ? row.evidence_url : body.evidence_url,
      row.custom ? title ?? row.title : null,
      row.id,
      student.id,
    ]);
    if (skillIds !== undefined || weight !== undefined) {
      await t.query('DELETE FROM student_project_skills WHERE student_project_id = ?', [row.id]);
      await insertSkills(t, row.id, ids.map((s) => ({ skill_id: s, weight: weight ?? row.skills[0].evidence_weight })));
    }
  });
  return owned(student, id);
}

async function remove(student, id) {
  const row = await owned(student, id);
  await query('DELETE FROM student_projects WHERE id = ? AND student_id = ?', [row.id, student.id]);
}

// ---- For Lyra --------------------------------------------------------------------------------

// Whether any reviewed project practises a skill. No titles, sources or links.
async function available(skillId) {
  return Boolean(await one('SELECT k.id FROM project_catalogue_skills k JOIN project_catalogue c ON c.id = k.project_id WHERE k.skill_id = ? AND c.is_active = 1 LIMIT 1', [skillId]));
}

module.exports = { rank, focus, recommendations, dismiss, list, create, update, remove, available };
