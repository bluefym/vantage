'use strict';

// Loads db/seeds/project_catalogue.csv into project_catalogue and project_catalogue_skills.
// The file owns both tables: rows are upserted by (source, title), and rows no longer listed are
// retired (is_active = 0), never deleted, so students keep the projects in their list.

const fs = require('fs');
const path = require('path');
const { parseCsv } = require('../lib/util');
const { SEEDS_DIR } = require('./seed');
const { checkUrl } = require('./seed-certifications');

const CSV = path.join(SEEDS_DIR, 'project_catalogue.csv');
const REVIEW = path.join(SEEDS_DIR, 'project_catalogue.review.json');
const COLUMNS = ['title', 'source', 'summary', 'level', 'estimated_hours', 'url', 'licence_note', 'skills', 'last_verified_at'];
const LEVELS = ['beginner', 'intermediate', 'advanced'];
const MAX = { title: 160, source: 120, summary: 400, url: 500, licence_note: 255 };

// "SQL:1;Git:0.3" -> [{ name, weight }]. The weight is 1 when left out.
function parseSkills(text, bad) {
  const skills = text
    .split(';')
    .map((s) => s.trim())
    .filter(Boolean)
    .map((s) => {
      const [, name, weight] = /^(.*?)(?::([^:]*))?$/.exec(s);
      const w = weight === undefined ? 1 : Number(weight);
      if (!(w > 0 && w <= 1)) bad(`the weight for ${name} must be above 0 and at most 1`);
      return { name: name.trim(), weight: w };
    });
  if (new Set(skills.map((s) => s.name.toLowerCase())).size !== skills.length) bad('a skill is listed twice');
  return skills;
}

// Parses and validates the seed file. Throws with every problem found, by line.
function loadProjects(text = fs.readFileSync(CSV, 'utf8'), { now = new Date() } = {}) {
  const [header = [], ...lines] = parseCsv(text);
  if (header.join() !== COLUMNS.join()) throw new Error(`project_catalogue.csv must have the columns: ${COLUMNS.join(', ')}`);
  const problems = [];
  const seen = new Set();
  const rows = lines.map((cells, i) => {
    const r = Object.fromEntries(COLUMNS.map((c, j) => [c, (cells[j] ?? '').trim()]));
    const bad = (msg) => problems.push(`row ${i + 2}: ${msg}`);
    if (cells.length !== COLUMNS.length) bad(`expected ${COLUMNS.length} columns, found ${cells.length}`);
    for (const c of COLUMNS) if (c !== 'url' && !r[c]) bad(`${c} is empty`);
    for (const [c, n] of Object.entries(MAX)) if (r[c].length > n) bad(`${c} is longer than ${n} characters`);
    if (r.level && !LEVELS.includes(r.level)) bad(`level must be one of ${LEVELS.join(', ')}`);
    if (r.estimated_hours && !/^[1-9]\d{0,3}$/.test(r.estimated_hours)) bad('estimated_hours must be a whole number above 0');
    const urlProblem = r.url && checkUrl(r.url);
    if (urlProblem) bad(urlProblem);
    const verified = /^\d{4}-\d{2}-\d{2}$/.test(r.last_verified_at) ? new Date(`${r.last_verified_at}T00:00:00Z`) : null;
    if (r.last_verified_at && (!verified || Number.isNaN(verified.getTime()))) bad('last_verified_at must be YYYY-MM-DD');
    // A day of slack, so the local date of a check made east of UTC is accepted.
    else if (verified && verified.getTime() > now.getTime() + 86400000) bad('last_verified_at is in the future');
    const key = `${r.source}|${r.title}`.toLowerCase();
    if (seen.has(key)) bad('duplicate source and title');
    seen.add(key);
    return { ...r, url: r.url || null, estimated_hours: Number(r.estimated_hours), skills: parseSkills(r.skills, bad) };
  });
  if (problems.length) throw new Error(`project_catalogue.csv has problems:\n  ${problems.join('\n  ')}`);
  return rows;
}

function loadReview(file = REVIEW) {
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

async function seedProjects(conn, { rows = loadProjects(), review = loadReview(), allowUnreviewed = false, log = () => {} } = {}) {
  if (!allowUnreviewed && !(review.reviewed === true && review.reviewed_by && review.reviewed_on)) {
    throw new Error(
      'The project catalogue has not been reviewed. Review project_catalogue.csv, then set "reviewed", "reviewed_by" and "reviewed_on" in project_catalogue.review.json, or pass --allow-unreviewed for local development.',
    );
  }
  const [skills] = await conn.query('SELECT id, name FROM skill_catalogue');
  const ids = new Map(skills.map((s) => [s.name.toLowerCase(), s.id]));
  const unknown = [...new Set(rows.flatMap((r) => r.skills.map((s) => s.name)).filter((n) => !ids.has(n.toLowerCase())))];
  if (unknown.length) throw new Error(`Not in skill_catalogue: ${unknown.join(', ')}. Run npm run db:seed first.`);

  await conn.beginTransaction();
  try {
    await conn.query('UPDATE project_catalogue SET is_active = 0');
    for (const r of rows) {
      await conn.query(
        `INSERT INTO project_catalogue (title, source, summary, level, estimated_hours, url, licence_note, last_verified_at, is_active)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1) AS new
         ON DUPLICATE KEY UPDATE summary = new.summary, level = new.level, estimated_hours = new.estimated_hours, url = new.url,
           licence_note = new.licence_note, last_verified_at = new.last_verified_at, is_active = 1`,
        [r.title, r.source, r.summary, r.level, r.estimated_hours, r.url, r.licence_note, r.last_verified_at],
      );
      const [[{ id }]] = await conn.query('SELECT id FROM project_catalogue WHERE source = ? AND title = ?', [r.source, r.title]);
      await conn.query('DELETE FROM project_catalogue_skills WHERE project_id = ?', [id]);
      await conn.query('INSERT INTO project_catalogue_skills (project_id, skill_id, weight) VALUES ?', [r.skills.map((s) => [id, ids.get(s.name.toLowerCase()), s.weight])]);
    }
    await conn.commit();
  } catch (err) {
    await conn.rollback();
    throw err;
  }
  log(`seeded ${rows.length} active projects`);
}

module.exports = { loadProjects, loadReview, seedProjects };
