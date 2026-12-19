'use strict';

const http = require('http');
const { setupApi } = require('./helpers');
const { loadProjects, seedProjects } = require('../src/db/seed-projects');
const { rank } = require('../src/projects/service');
const { score, config } = require('../src/projects/evidence');
const { withProjectEvidence } = require('../src/career/service');

const { ctx, student } = setupApi();

const q = async (sql, args) => (await ctx.db.query(sql, args))[0];
const groups = async (c) => (await c.get('/project-recommendations')).body.skills;
const overview = async (c) => (await c.get('/career/overview')).body.readiness;
const studentId = async (c) => (await q('SELECT s.id FROM students s JOIN users u ON u.id = s.user_id WHERE u.email = ?', [c.creds.email]))[0].id;
const withProjects = (list) => list.find((g) => g.projects.length);
const outsideSkill = async (c) => (await q('SELECT id FROM skill_catalogue WHERE id NOT IN (?) LIMIT 1', [(await groups(c)).map((g) => g.skill.skill_id)]))[0].id;
const customBody = (skill, over) => ({ custom_title: 'Library app', skill_ids: [skill], evidence_weight: 0.5, ...over });

describe('seed file', () => {
  const HEADER = 'title,source,summary,level,estimated_hours,url,licence_note,skills,last_verified_at';
  const load = (line) => () => loadProjects(`${HEADER}\n${line}`);

  test('every project has a licence note, a check date and weighted skills', () => {
    const rows = loadProjects();
    expect(rows.length).toBeGreaterThan(0);
    for (const r of rows) {
      expect(r.licence_note).not.toBe('');
      expect(r.last_verified_at).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(r.skills.length).toBeGreaterThan(0);
    }
  });

  test('every seeded row has a licence note and a check date', async () => {
    expect(Number((await q('SELECT COUNT(*) AS n FROM project_catalogue'))[0].n)).toBe(loadProjects().length);
    expect(await q("SELECT id FROM project_catalogue WHERE last_verified_at IS NULL OR TRIM(licence_note) = ''")).toEqual([]);
  });

  test('refuses a missing licence note or date, a tracking link and a bad weight', () => {
    expect(load('T,S,Sum,beginner,2,https://a.test/,,SQL:1,2026-01-01')).toThrow(/licence_note is empty/);
    expect(load('T,S,Sum,beginner,2,https://a.test/,MIT,SQL:1,')).toThrow(/last_verified_at is empty/);
    expect(load('T,S,Sum,beginner,2,https://a.test/?utm_source=x,MIT,SQL:1,2026-01-01')).toThrow(/affiliate/);
    expect(load('T,S,Sum,beginner,2,https://a.test/,MIT,SQL:1.5,2026-01-01')).toThrow(/weight for SQL/);
    expect(load('T,S,Sum,beginner,2,,MIT,SQL,2026-01-01')()[0]).toMatchObject({ url: null, skills: [{ name: 'SQL', weight: 1 }] });
  });

  test('refuses an unreviewed catalogue and a skill that is not in the catalogue', async () => {
    await expect(seedProjects(ctx.db, { review: { reviewed: false } })).rejects.toThrow(/not been reviewed/);
    const rows = [{ ...loadProjects()[0], skills: [{ name: 'Juggling', weight: 1 }] }];
    await expect(seedProjects(ctx.db, { rows, allowUnreviewed: true })).rejects.toThrow(/Juggling/);
  });

  test('a removed row is retired, not deleted', async () => {
    const count = async (where) => Number((await q(`SELECT COUNT(*) AS n FROM project_catalogue WHERE ${where}`))[0].n);
    const total = await count('1 = 1');
    await seedProjects(ctx.db, { rows: loadProjects().slice(1), allowUnreviewed: true });
    expect([await count('1 = 1'), await count('is_active = 0')]).toEqual([total, 1]);
    await seedProjects(ctx.db, { allowUnreviewed: true });
    expect(await count('is_active = 0')).toBe(0);
  });
});

describe('order and evidence', () => {
  test('reachable level first, then weight, then closest level, then shorter hours', () => {
    const e = (id, level, weight, hours) => ({ id, level, weight, estimated_hours: hours });
    const list = [e(1, 'advanced', 1, 1), e(2, 'beginner', 0.5, 1), e(3, 'intermediate', 1, 2), e(4, 'beginner', 1, 9), e(5, 'beginner', 1, 3)];
    const ids = (level) => rank(list, level).map((x) => x.id);
    expect(ids(null)).toEqual([5, 4, 3, 2, 1]);
    expect(ids('advanced')[0]).toBe(1);
  });

  test('a custom weight is capped, and one skill never reaches a passed assessment', () => {
    const cfg = { evidence_factor: 0.3, custom_weight_cap: 0.5, max_evidence_per_skill: 0.6, evidence_for_full_points: 1.5, max_points: 5 };
    const row = (weight, custom = false, skill_id = 1) => ({ skill_id, weight, custom });
    expect(score([row(1)], [1], cfg)).toMatchObject({ points: 1, skills: [{ evidence: 0.3 }] });
    expect(score([row(1, true)], [1], cfg).skills[0].evidence).toBe(0.15);
    expect(score(Array(20).fill(row(1)), [1], cfg)).toMatchObject({ points: 2, skills: [{ evidence: 0.6 }] });
    expect(score([1, 2, 3, 4].flatMap((s) => Array(9).fill(row(1, false, s))), [1, 2, 3, 4], cfg).points).toBe(5);
    expect(score([row(1, false, 9)], [1], cfg)).toMatchObject({ points: 0, skills: [] });
    expect(config().max_evidence_per_skill).toBeLessThan(1);
    expect(config().custom_weight_cap).toBeLessThanOrEqual(0.5);
  });

  test('points are added to the prediction, capped at 100, and only ever raise the label', () => {
    expect(withProjectEvidence({ score: 40, label: 'risk' }, { points: 0 })).toEqual({ score: 40, label: 'risk' });
    expect(withProjectEvidence({ score: 68, label: 'watch' }, { points: 3 })).toEqual({ score: 71, label: 'on_track' });
    expect(withProjectEvidence({ score: 98, label: 'on_track' }, { points: 5 }).score).toBe(100);
    expect(withProjectEvidence({ score: 40, label: 'watch' }, { points: 1 }).label).toBe('watch');
  });
});

describe('recommendations', () => {
  test('a project appears only under its own target skills', async () => {
    const c = await student({ role: true });
    const list = await groups(c);
    const links = new Set((await q('SELECT project_id, skill_id FROM project_catalogue_skills')).map((l) => `${l.project_id}:${l.skill_id}`));
    expect(withProjects(list)).toBeDefined();
    for (const g of list) for (const p of g.projects) expect(links.has(`${p.id}:${g.skill.skill_id}`)).toBe(true);
    expect(list.map((g) => g.skill.gap)).toEqual(list.map((g) => g.skill.gap).sort((a, b) => b - a));
    const focus = (await c.get('/project-recommendations/focus')).body.skills;
    expect(focus.length).toBeLessThanOrEqual(3);
    expect(focus[0].skill_id).toBe(list[0].skill.skill_id);
  });

  test('without a career the lists are empty and nothing fails', async () => {
    const c = await student();
    expect((await c.get('/project-recommendations/focus')).body).toEqual({ needs_role: true, skills: [] });
    expect((await c.get('/project-recommendations')).body).toEqual({ needs_role: true, skills: [] });
    expect((await c.get('/student-projects')).body.projects).toEqual([]);
  });

  test('skills outside the target set are refused everywhere', async () => {
    const c = await student({ role: true });
    const targets = (await groups(c)).map((g) => g.skill.skill_id);
    const other = await outsideSkill(c);
    const [off] = await q('SELECT id FROM project_catalogue WHERE id NOT IN (SELECT project_id FROM project_catalogue_skills WHERE skill_id IN (?)) LIMIT 1', [targets]);
    expect((await c.get(`/project-recommendations?skillId=${other}`)).status).toBe(403);
    expect((await c.post('/student-projects', { project_id: off.id })).status).toBe(403);
    expect((await c.post(`/project-recommendations/${off.id}/dismiss`, {})).status).toBe(403);
    expect((await c.post('/student-projects', customBody(targets[0], { skill_ids: [targets[0], other] }))).status).toBe(403);
    const own = (await c.post('/student-projects', customBody(targets[0]))).body.project;
    expect((await c.patch(`/student-projects/${own.id}`, { skill_ids: [other] })).status).toBe(403);
  });

  test('dismissing hides a project from recommendations, never from My projects', async () => {
    const c = await student({ role: true });
    const g = withProjects(await groups(c));
    const { id } = g.projects[0];
    await c.post('/student-projects', { project_id: id, status: 'planned' });
    expect((await c.post(`/project-recommendations/${id}/dismiss`, {})).status).toBe(201);
    expect((await groups(c)).flatMap((x) => x.projects.map((p) => p.id))).not.toContain(id);
    expect((await c.get('/student-projects')).body.projects.map((p) => p.project_id)).toEqual([id]);
  });
});

describe('student projects', () => {
  test('start and complete update status and evidence; deleting removes the evidence and nothing else', async () => {
    const c = await student({ role: true });
    const before = await overview(c);
    expect(before.project_evidence.points).toBe(0);
    const g = withProjects(await groups(c));
    const { id } = g.projects[0];
    const id0 = await studentId(c);
    const skillsBefore = await q('SELECT * FROM student_skills WHERE student_id = ? ORDER BY id', [id0]);

    const made = await c.post('/student-projects', { project_id: id });
    expect(made.status).toBe(201);
    expect(made.body.project).toMatchObject({ project_id: id, status: 'in_progress', completed_at: null, custom: false });
    expect((await c.post('/student-projects', { project_id: id })).status).toBe(409);
    const one = (await c.get(`/project-recommendations?skillId=${g.skill.skill_id}`)).body;
    expect(one.projects.map((p) => p.id)).not.toContain(id);
    expect(one.tracked).toEqual([expect.objectContaining({ id, status: 'in_progress', student_project_id: made.body.project.id })]);
    expect((await overview(c)).project_evidence.points).toBe(0);

    const done = await c.patch(`/student-projects/${made.body.project.id}`, { status: 'completed', evidence_url: 'https://example.test/repo' });
    expect(done.body.project).toMatchObject({ status: 'completed', evidence_url: 'https://example.test/repo' });
    expect(done.body.project.completed_at).not.toBeNull();
    const after = await overview(c);
    expect(after.project_evidence.points).toBeGreaterThan(0);
    expect(after.score).toBeCloseTo(before.score + after.project_evidence.points, 1);
    expect(after.components).toEqual(before.components);
    expect(await q('SELECT * FROM student_skills WHERE student_id = ? ORDER BY id', [id0])).toEqual(skillsBefore);

    const keep = (await c.post('/student-projects', customBody(g.skill.skill_id))).body.project;
    expect((await c.delete(`/student-projects/${made.body.project.id}`)).status).toBe(204);
    const end = await overview(c);
    expect(end.score).toBe(before.score);
    expect(end.components).toEqual(before.components);
    expect((await c.get('/student-projects')).body.projects.map((p) => p.id)).toEqual([keep.id]);
    expect(await q('SELECT id FROM student_project_skills WHERE student_project_id = ?', [made.body.project.id])).toEqual([]);
  });

  test('a custom project stores the chosen weight, and more than 0.5 is refused', async () => {
    const c = await student({ role: true });
    const skill = (await groups(c))[0].skill.skill_id;
    const high = await c.post('/student-projects', customBody(skill, { evidence_weight: 0.6 }));
    expect(high.status).toBe(400);
    expect(high.body.fields || high.body.error?.fields).toHaveProperty('evidence_weight');
    const made = await c.post('/student-projects', customBody(skill, { status: 'completed' }));
    expect(made.body.project).toMatchObject({ custom: true, title: 'Library app', skills: [{ skill_id: skill, evidence_weight: 0.5 }] });
    expect((await overview(c)).project_evidence.skills[0].evidence).toBeCloseTo(0.5 * config().evidence_factor, 3);
    expect((await c.patch(`/student-projects/${made.body.project.id}`, { evidence_weight: 0.9 })).status).toBe(400);
    const edited = await c.patch(`/student-projects/${made.body.project.id}`, { custom_title: 'Library app 2', evidence_weight: 0.2 });
    expect(edited.body.project).toMatchObject({ title: 'Library app 2', status: 'completed', skills: [{ evidence_weight: 0.2 }] });
    expect(await q("SELECT id FROM project_catalogue WHERE title LIKE 'Library app%'")).toEqual([]);
  });

  test('catalogue details are never taken from the client, and links must be web addresses', async () => {
    const c = await student({ role: true });
    const g = withProjects(await groups(c));
    const { id } = g.projects[0];
    for (const extra of [{ title: 'X' }, { summary: 'X' }, { url: 'https://x.test/' }, { custom_title: 'X' }]) {
      expect((await c.post('/student-projects', { project_id: id, ...extra })).status).toBe(400);
    }
    const { project } = (await c.post('/student-projects', { project_id: id })).body;
    expect((await c.patch(`/student-projects/${project.id}`, { custom_title: 'X' })).status).toBe(400);
    expect((await c.patch(`/student-projects/${project.id}`, { url: 'https://x.test/' })).status).toBe(400);
    expect((await c.patch(`/student-projects/${project.id}`, { evidence_url: 'javascript:alert(1)' })).status).toBe(400);
  });

  test('only the owner can read, change or delete a project', async () => {
    const [a, b] = [await student({ role: true }), await student({ role: true })];
    const skill = (await groups(a))[0].skill.skill_id;
    const { project } = (await a.post('/student-projects', customBody(skill))).body;
    expect((await b.patch(`/student-projects/${project.id}`, { status: 'completed' })).status).toBe(404);
    expect((await b.delete(`/student-projects/${project.id}`)).status).toBe(404);
    expect((await b.get('/student-projects')).body.projects).toEqual([]);
    b.token = null;
    for (const url of ['/project-recommendations', '/project-recommendations/focus', '/student-projects']) expect((await b.get(url)).status).toBe(401);
  });
});

describe('Lyra', () => {
  let ollama;
  let reply = '';
  beforeAll(async () => {
    ollama = http.createServer((req, res) => {
      req.resume();
      req.on('end', () => {
        res.setHeader('content-type', 'application/json');
        res.end(JSON.stringify({ message: { role: 'assistant', content: reply }, response: reply, done: true }));
      });
    });
    await new Promise((r) => ollama.listen(0, '127.0.0.1', r));
    process.env.OLLAMA_HOST = `http://127.0.0.1:${ollama.address().port}`;
  });
  afterAll(async () => {
    process.env.OLLAMA_HOST = 'http://127.0.0.1:9';
    ollama.closeAllConnections();
    await new Promise((r) => ollama.close(r));
  });

  async function expectNoProjects(text) {
    const names = (await q('SELECT name FROM skill_catalogue')).map((s) => s.name.toLowerCase());
    const terms = (await q('SELECT source, title FROM project_catalogue')).flatMap((p) => [p.source, p.title]).filter((t) => !names.some((n) => n.includes(t.toLowerCase())));
    expect(terms.filter((t) => text.toLowerCase().includes(t.toLowerCase()))).toEqual([]);
    expect(text).not.toMatch(/https?:|www\./i);
  }

  test('chat replaces a reply that names a project, a source or a link', async () => {
    const c = await student({ role: true });
    for (const bad of ['Try the SQL Murder Mystery.', 'The Odin Project has good projects.', 'Look at https://example.test/x for ideas.', 'Look at example.com for ideas.']) {
      reply = bad;
      const answer = (await c.post('/lyra/chat', { message: 'Which project should I build?' })).body.messages[1];
      expect(answer.generated_offline).toBe(true);
      await expectNoProjects(answer.content);
    }
    reply = 'You can find hands-on projects for SQL on the Project recommendations page.';
    expect((await c.post('/lyra/chat', { message: 'Where are projects for SQL?' })).body.messages[1]).toMatchObject({ content: reply, generated_offline: false });
  });

  test('cards point to the page and count completed projects without naming them', async () => {
    const { regenerate } = require('../src/lyra/suggestions');
    const c = await student({ role: true });
    const g = withProjects(await groups(c));
    await c.post('/student-projects', { project_id: g.projects[0].id, status: 'completed' });
    const id = await studentId(c);
    reply = 'Start with the SQL Murder Mystery. Next step: Open it.';
    const card = async (section) => {
      await regenerate(id, section, new AbortController().signal);
      const [row] = await q('SELECT suggestion_text, generated_offline FROM lyra_suggestions WHERE student_id = ? AND section = ?', [id, section]);
      expect(row.generated_offline).toBe(1);
      await expectNoProjects(row.suggestion_text);
      return row.suggestion_text;
    };
    expect(await card('skill_gap')).toMatch(/You can find hands-on projects for .+ on the Project recommendations page\./);
    expect(await card('career_readiness')).toMatch(/One completed project adds evidence to your .+ skill\./);
  });
});

test('the export includes the student project list', async () => {
  const c = await student({ role: true });
  const skill = (await groups(c))[0].skill.skill_id;
  await c.post('/student-projects', customBody(skill));
  const r = await c.get('/settings/export?dataset=project_evidence', undefined, { raw: true });
  expect(r.body).toContain('Library app');
});
