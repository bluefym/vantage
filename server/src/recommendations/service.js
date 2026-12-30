'use strict';

// Course and certification options per skill. Everything shown comes from reviewed rows in
// certification_catalogue; nothing here calls a model, and popularity never affects order.

const { query, one } = require('../db/pool');
const { notFound, forbidden, conflict } = require('../lib/http');
const career = require('../career/service');

const LEVELS = ['beginner', 'intermediate', 'advanced'];
const NO_HOURS = Number.MAX_SAFE_INTEGER;

// The student's target set: required skills for their role, plus active extra skills.
async function targetSkills(student) {
  const [required, extras] = await Promise.all([career.requiredSkills(student), career.extraSkills(student)]);
  const seen = new Set(required.map((s) => s.skill_id));
  return [...required, ...extras.filter((s) => !seen.has(s.skill_id))];
}

async function requireTarget(student, skillId) {
  const skill = (await targetSkills(student)).find((s) => s.skill_id === skillId);
  if (!skill) throw forbidden('This skill is not part of your job goal or the skills you added.');
  return skill;
}

// Order: options at the student's level or one above, then free before paid (or the reverse when
// the student prefers it), then the closest level, then the shortest.
function rank(entries, { currentLevel, paidFirst = false }) {
  const at = Math.max(0, LEVELS.indexOf(currentLevel));
  const steps = (e) => LEVELS.indexOf(e.level) - at;
  const key = (e) => [
    steps(e) === 0 || steps(e) === 1 ? 0 : 1,
    (e.pricing === 'paid') === paidFirst ? 0 : 1,
    Math.abs(steps(e)),
    e.estimated_hours ?? NO_HOURS,
    e.id,
  ];
  return entries
    .map((e) => ({ e, k: key(e) }))
    .sort((a, b) => {
      const i = a.k.findIndex((v, n) => v !== b.k[n]);
      return i === -1 ? 0 : a.k[i] - b.k[i];
    })
    .map(({ e }) => e);
}

// The best option, plus the best of the other kind, so free and paid appear together when both exist.
function topTwo(ranked) {
  const [first, ...rest] = ranked.filter((e) => e.status !== 'completed');
  if (!first) return [];
  const isPaid = first.pricing === 'paid';
  const second = rest.find((e) => (e.pricing === 'paid') !== isPaid) || rest[0];
  return second ? [first, second] : [first];
}

async function eventsByEntry(studentId) {
  const rows = await query("SELECT certification_id, event FROM student_recommendation_events WHERE student_id = ? AND event <> 'viewed'", [studentId]);
  const map = new Map();
  for (const r of rows) {
    if (!map.has(r.certification_id)) map.set(r.certification_id, new Set());
    map.get(r.certification_id).add(r.event);
  }
  return map;
}

const statusOf = (events) => (events?.has('completed') ? 'completed' : events?.has('enrolled') ? 'enrolled' : null);

const FIELDS = 'id, skill_id, provider, title, url, pricing, price_text, certificate_type, level, estimated_hours, last_verified_at';

// Options for each given target skill, ranked, without the ones this student dismissed.
async function optionsFor(student, skills) {
  if (!skills.length) return [];
  const [rows, events] = await Promise.all([
    query(`SELECT ${FIELDS} FROM certification_catalogue WHERE is_active = 1 AND skill_id IN (?)`, [skills.map((s) => s.skill_id)]),
    eventsByEntry(student.id),
  ]);
  const paidFirst = Boolean(student.recommendations_paid_first);
  return skills.map((s) => {
    const all = rows.filter((r) => r.skill_id === s.skill_id);
    const visible = all.filter((r) => !events.get(r.id)?.has('dismissed')).map((r) => ({ ...r, status: statusOf(events.get(r.id)) }));
    const recommendations = rank(visible, { currentLevel: s.current_level, paidFirst });
    return { skill: { skill_id: s.skill_id, name: s.name, assessed: s.assessed, current_level: s.current_level, gap: s.gap }, recommendations, reviewed_count: all.length };
  });
}

async function forSkill(student, skillId) {
  const skill = await requireTarget(student, skillId);
  const [out] = await optionsFor(student, [skill]);
  return { ...out, top_ids: topTwo(out.recommendations).map((e) => e.id) };
}

// Every target skill with a current gap, largest gap first, with its top two options.
async function forGaps(student) {
  const skills = (await targetSkills(student)).filter((s) => s.gap > 0).sort((a, b) => b.gap - a.gap || a.name.localeCompare(b.name));
  return (await optionsFor(student, skills)).map((o) => ({ ...o, recommendations: topTwo(o.recommendations) }));
}

// An entry the student may act on. Retired entries stay available only to students already learning from them.
async function requireEntry(student, id) {
  const entry = await one(`SELECT ${FIELDS}, is_active FROM certification_catalogue WHERE id = ?`, [id]);
  if (!entry) throw notFound('That option was not found.');
  await requireTarget(student, entry.skill_id);
  const events = (await eventsByEntry(student.id)).get(entry.id) || new Set();
  if (!entry.is_active && !statusOf(events)) throw notFound('That option is no longer available.');
  return { entry, events };
}

async function certificationFor(studentId, entryId) {
  return one('SELECT id FROM certifications WHERE student_id = ? AND recommendation_id = ?', [studentId, entryId]);
}

// Records what the student did. Completing only reports that the entry can be added to their
// certifications; adding it is a separate request the student confirms.
async function recordEvent(student, id, event) {
  const { entry, events } = await requireEntry(student, id);
  if (event === 'viewed' || !events.has(event)) {
    await query('INSERT INTO student_recommendation_events (student_id, certification_id, event) VALUES (?, ?, ?)', [student.id, entry.id, event]);
    events.add(event);
  }
  return {
    status: statusOf(events),
    dismissed: events.has('dismissed'),
    offer_certification: event === 'completed' && !(await certificationFor(student.id, entry.id)),
  };
}

// Enrolled and completed options for the student's current target skills, in progress first.
async function learning(student) {
  const skills = new Map((await targetSkills(student)).map((s) => [s.skill_id, s.name]));
  if (!skills.size) return [];
  const rows = await query(
    `SELECT ${FIELDS.split(', ').map((f) => `c.${f}`).join(', ')}, c.is_active, e.enrolled_at, e.completed_at, cert.id AS added_id
       FROM certification_catalogue c
       JOIN (SELECT certification_id,
                    MIN(CASE WHEN event = 'enrolled' THEN created_at END) AS enrolled_at,
                    MIN(CASE WHEN event = 'completed' THEN created_at END) AS completed_at
               FROM student_recommendation_events
              WHERE student_id = ? AND event IN ('enrolled', 'completed') GROUP BY certification_id) e ON e.certification_id = c.id
       LEFT JOIN certifications cert ON cert.recommendation_id = c.id AND cert.student_id = ?
      WHERE c.skill_id IN (?)
      ORDER BY e.completed_at IS NOT NULL, COALESCE(e.completed_at, e.enrolled_at) DESC, c.id`,
    [student.id, student.id, [...skills.keys()]],
  );
  return rows.map(({ is_active: active, added_id: added, ...r }) => ({
    ...r,
    skill_name: skills.get(r.skill_id),
    is_active: Boolean(active),
    status: r.completed_at ? 'completed' : 'enrolled',
    in_certifications: Boolean(added),
  }));
}

// Copies a completed entry into the student's certifications. Every value comes from the catalogue;
// the issue date and credential link are the student's to fill in.
async function addToCertifications(student, id) {
  const { entry, events } = await requireEntry(student, id);
  if (!events.has('completed')) throw conflict('Mark this option as completed first.');
  if (await certificationFor(student.id, entry.id)) throw conflict('This is already in your certifications.');
  const r = await query('INSERT INTO certifications (student_id, name, issuer, skill_id, recommendation_id) VALUES (?, ?, ?, ?, ?)', [
    student.id,
    entry.title,
    entry.provider,
    entry.skill_id,
    entry.id,
  ]);
  return one('SELECT * FROM certifications WHERE id = ?', [r.insertId]);
}

// ---- For Lyra --------------------------------------------------------------------------------

// Which kinds of option exist for a skill. Read from the catalogue only: student events never reach Lyra.
async function availability(skillId) {
  const r = await one(
    "SELECT COALESCE(SUM(pricing <> 'paid'), 0) AS free_n, COALESCE(SUM(pricing = 'paid'), 0) AS paid_n FROM certification_catalogue WHERE skill_id = ? AND is_active = 1",
    [skillId],
  );
  return { free: Number(r.free_n) > 0, paid: Number(r.paid_n) > 0 };
}

// Providers, sources and titles of courses and projects that Lyra must not write. Names that are also part of a skill name
// ("Pandas", "APIs") are left out, because Lyra has to be able to name the skill.
async function catalogueTerms() {
  const [entries, skills] = await Promise.all([
    query('SELECT provider, title FROM certification_catalogue UNION SELECT source, title FROM project_catalogue'),
    query('SELECT name FROM skill_catalogue'),
  ]);
  const names = skills.map((s) => s.name.toLowerCase());
  return [...new Set(entries.flatMap((e) => [e.provider, e.title]))].filter((t) => !names.some((n) => n.includes(t.toLowerCase())));
}

module.exports = { targetSkills, rank, topTwo, forSkill, forGaps, recordEvent, learning, addToCertifications, availability, catalogueTerms };
