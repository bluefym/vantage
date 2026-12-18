'use strict';

const fs = require('fs');
const http = require('http');
const path = require('path');
const { setupApi } = require('./helpers');
const { loadCertifications, seedCertifications } = require('../src/db/seed-certifications');
const { rank, topTwo } = require('../src/recommendations/service');

const { ctx, student } = setupApi();

const q = async (sql, args) => (await ctx.db.query(sql, args))[0];
const gaps = async (c) => (await c.get('/recommendations/for-gaps')).body.skills;

describe('seed file', () => {
  const rows = loadCertifications();
  const skills = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../../db/seeds/catalogue.json'), 'utf8')).skills;
  const HEADER = 'skill,provider,title,url,pricing,price_text,certificate_type,level,estimated_hours,last_verified_at,is_active';
  const load = (line) => () => loadCertifications(`${HEADER}\n${line}`);

  test('every row has a URL and a date it was checked', () => {
    expect(rows.length).toBeGreaterThan(0);
    for (const r of rows) {
      expect(r.url).toMatch(/^https:\/\/\S+$/);
      expect(r.last_verified_at).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });

  test('every skill has a free and a paid option', () => {
    const missing = skills.filter((s) => {
      const own = rows.filter((r) => r.skill === s.slug && r.is_active);
      return !own.some((r) => r.pricing !== 'paid') || !own.some((r) => r.pricing === 'paid');
    });
    expect(missing.map((s) => s.slug)).toEqual([]);
  });

  test('refuses a missing URL, a missing check date, an affiliate link and an unknown price type', () => {
    expect(load('sql,P,T,,free,Free,none,beginner,2,2026-01-01,true')).toThrow(/url is empty/);
    expect(load('sql,P,T,https://a.test/,free,Free,none,beginner,2,,true')).toThrow(/last_verified_at is empty/);
    expect(load('sql,P,T,https://a.test/?utm_source=x,free,Free,none,beginner,2,2026-01-01,true')).toThrow(/affiliate/);
    expect(load('sql,P,T,https://a.test/,cheap,Free,none,beginner,2,2026-01-01,true')).toThrow(/pricing/);
  });

  test('refuses an unreviewed catalogue', async () => {
    await expect(seedCertifications(ctx.db, { review: { reviewed: false } })).rejects.toThrow(/not been reviewed/);
    await expect(seedCertifications(ctx.db, { review: { reviewed: true } })).rejects.toThrow(/not been reviewed/);
  });

  test('seeding again is idempotent, and a removed row is retired rather than deleted', async () => {
    const count = async (where) => Number((await q(`SELECT COUNT(*) AS n FROM certification_catalogue WHERE ${where}`))[0].n);
    const total = await count('1 = 1');
    await seedCertifications(ctx.db, { allowUnreviewed: true });
    expect(await count('1 = 1')).toBe(total);
    await seedCertifications(ctx.db, { rows: rows.slice(1), allowUnreviewed: true });
    expect(await count('1 = 1')).toBe(total);
    expect(await count('is_active = 0')).toBe(1);
    await seedCertifications(ctx.db, { allowUnreviewed: true });
    expect(await count('is_active = 0')).toBe(0);
  });
});

describe('ranking', () => {
  const e = (id, level, pricing, hours) => ({ id, level, pricing, estimated_hours: hours, status: null });
  const ids = (list) => list.map((x) => x.id);

  test('level first, then free before paid, then shorter hours', () => {
    const list = [e(1, 'advanced', 'free', 1), e(2, 'beginner', 'paid', 2), e(3, 'beginner', 'free', 20), e(4, 'beginner', 'free', 5), e(5, 'beginner', 'free', null)];
    expect(ids(rank(list, { currentLevel: null }))).toEqual([4, 3, 5, 2, 1]);
    expect(ids(rank(list, { currentLevel: null, paidFirst: true }))).toEqual([2, 4, 3, 5, 1]);
    expect(ids(rank(list, { currentLevel: 'advanced' }))[0]).toBe(1);
  });

  test('the top two include both kinds when both exist', () => {
    expect(ids(topTwo([e(1, 'beginner', 'free', 1), e(2, 'beginner', 'freemium', 2), e(3, 'beginner', 'paid', 3)]))).toEqual([1, 3]);
    expect(ids(topTwo([e(1, 'beginner', 'paid', 1), e(2, 'beginner', 'paid', 2)]))).toEqual([1, 2]);
    expect(topTwo([])).toEqual([]);
  });
});

describe('recommendations API', () => {
  test('gaps show a free and a paid option per skill, free first, and the preference reverses it', async () => {
    const c = await student({ role: true });
    const skills = await gaps(c);
    expect(skills.length).toBeGreaterThan(0);
    for (const s of skills) {
      expect(s.recommendations).toHaveLength(2);
      expect(s.recommendations[0].pricing).not.toBe('paid');
      expect(s.recommendations[1].pricing).toBe('paid');
    }
    expect(skills.map((s) => s.skill.gap)).toEqual(skills.map((s) => s.skill.gap).sort((a, b) => b - a));

    expect((await c.patch('/settings/preferences', { recommendations_paid_first: true })).status).toBe(200);
    expect((await gaps(c))[0].recommendations[0].pricing).toBe('paid');
  });

  test('a skill without reviewed options returns an empty list', async () => {
    const c = await student({ role: true });
    const { skill } = (await gaps(c))[0];
    await q('UPDATE certification_catalogue SET is_active = 0 WHERE skill_id = ?', [skill.skill_id]);
    const r = await c.get(`/recommendations?skillId=${skill.skill_id}`);
    await q('UPDATE certification_catalogue SET is_active = 1 WHERE skill_id = ?', [skill.skill_id]);
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ recommendations: [], top_ids: [], reviewed_count: 0 });
  });

  test('a skill outside the target set is refused everywhere', async () => {
    const c = await student({ role: true });
    const targets = (await gaps(c)).map((s) => s.skill.skill_id);
    const [other] = await q('SELECT id, skill_id FROM certification_catalogue WHERE skill_id NOT IN (?) LIMIT 1', [targets]);
    expect((await c.get(`/recommendations?skillId=${other.skill_id}`)).status).toBe(403);
    expect((await c.post(`/recommendations/${other.id}/events`, { event: 'enrolled' })).status).toBe(403);
    expect((await c.post(`/certifications/from-recommendation/${other.id}`, {})).status).toBe(403);
    expect((await (await student()).get(`/recommendations?skillId=${other.skill_id}`)).status).toBe(403);
  });

  test('requests need a signed-in student and a valid id', async () => {
    const c = await student({ role: true });
    expect((await c.get('/recommendations')).status).toBe(400);
    expect((await c.post('/recommendations/abc/events', { event: 'viewed' })).status).toBe(400);
    expect((await c.post('/recommendations/99999999/events', { event: 'viewed' })).status).toBe(404);
    c.token = null;
    expect((await c.get('/recommendations/for-gaps')).status).toBe(401);
  });

  test('a dismissed option stays hidden on the next load, for that student only', async () => {
    const c = await student({ role: true });
    const first = (await gaps(c))[0];
    const { id } = first.recommendations[0];
    expect((await c.post(`/recommendations/${id}/events`, { event: 'dismissed' })).body.dismissed).toBe(true);
    const list = await c.get(`/recommendations?skillId=${first.skill.skill_id}`);
    expect(list.body.recommendations.map((r) => r.id)).not.toContain(id);
    expect((await gaps(c))[0].recommendations.map((r) => r.id)).not.toContain(id);
    expect((await gaps(await student({ role: true })))[0].recommendations.map((r) => r.id)).toContain(id);
  });

  test('completing offers the certification but does not add it until the student confirms', async () => {
    const c = await student({ role: true });
    const rec = (await gaps(c))[0].recommendations[0];
    const certs = async () => (await c.get('/career/certifications')).body.certifications;

    expect((await c.post(`/certifications/from-recommendation/${rec.id}`, {})).status).toBe(409);
    await c.post(`/recommendations/${rec.id}/events`, { event: 'enrolled' });
    expect((await c.get('/recommendations/learning')).body.learning).toMatchObject([{ id: rec.id, status: 'enrolled', in_certifications: false }]);

    const done = await c.post(`/recommendations/${rec.id}/events`, { event: 'completed' });
    expect(done.body).toMatchObject({ status: 'completed', offer_certification: true });
    expect(await certs()).toHaveLength(0);

    const added = await c.post(`/certifications/from-recommendation/${rec.id}`, {});
    expect(added.status).toBe(201);
    expect(await certs()).toMatchObject([{ name: rec.title, issuer: rec.provider, skill_id: rec.skill_id, issued_on: null }]);
    expect((await c.post(`/certifications/from-recommendation/${rec.id}`, {})).status).toBe(409);
    expect((await c.post(`/recommendations/${rec.id}/events`, { event: 'completed' })).body.offer_certification).toBe(false);
    expect((await c.get('/recommendations/learning')).body.learning).toMatchObject([{ status: 'completed', in_certifications: true }]);
  });

  test('a URL, title or provider from the client is refused', async () => {
    const c = await student({ role: true });
    const rec = (await gaps(c))[0].recommendations[0];
    expect((await c.post(`/recommendations/${rec.id}/events`, { event: 'completed', url: 'https://x.test' })).status).toBe(400);
    await c.post(`/recommendations/${rec.id}/events`, { event: 'completed' });
    for (const extra of [{ url: 'https://x.test' }, { title: 'X' }, { provider: 'X' }]) {
      expect((await c.post(`/certifications/from-recommendation/${rec.id}`, extra)).status).toBe(400);
    }
  });

  test('a retired option leaves the lists but stays in learning', async () => {
    const c = await student({ role: true });
    const s = (await gaps(c))[0];
    const { id } = s.recommendations[0];
    await c.post(`/recommendations/${id}/events`, { event: 'enrolled' });
    await q('UPDATE certification_catalogue SET is_active = 0 WHERE id = ?', [id]);
    const list = (await c.get(`/recommendations?skillId=${s.skill.skill_id}`)).body.recommendations.map((r) => r.id);
    const learning = (await c.get('/recommendations/learning')).body.learning;
    const done = await c.post(`/recommendations/${id}/events`, { event: 'completed' });
    const stranger = await (await student({ role: true })).post(`/recommendations/${id}/events`, { event: 'enrolled' });
    await q('UPDATE certification_catalogue SET is_active = 1 WHERE id = ?', [id]);
    expect(list).not.toContain(id);
    expect(learning).toMatchObject([{ id, is_active: false }]);
    expect(done.status).toBe(201);
    expect(stranger.status).toBe(404);
  });

  test('learning data is part of the export', async () => {
    const c = await student({ role: true });
    const rec = (await gaps(c))[0].recommendations[0];
    await c.post(`/recommendations/${rec.id}/events`, { event: 'enrolled' });
    const r = await c.get('/settings/export?dataset=learning', undefined, { raw: true });
    expect(r.status).toBe(200);
    expect(r.body).toContain('enrolled');
  });
});

describe('Lyra never names courses', () => {
  let ollama;
  let reply;
  let hits = 0;
  const saved = process.env.OLLAMA_HOST;

  beforeAll(async () => {
    ollama = http.createServer((req, res) => {
      hits += 1;
      req.resume();
      res.setHeader('content-type', 'application/json');
      res.end(JSON.stringify({ message: { role: 'assistant', content: reply } }));
    });
    await new Promise((r) => ollama.listen(0, '127.0.0.1', r));
  });
  beforeEach(() => {
    hits = 0;
    process.env.OLLAMA_HOST = `http://127.0.0.1:${ollama.address().port}`;
  });
  afterAll(async () => {
    process.env.OLLAMA_HOST = saved;
    ollama.closeAllConnections();
    await new Promise((r) => ollama.close(r));
  });

  // Names that are also skill names ("Git", "Django") are the student's skills, not courses.
  async function expectNoCourses(text) {
    const rows = await q('SELECT DISTINCT provider, title, price_text FROM certification_catalogue');
    const skills = (await q('SELECT name FROM skill_catalogue')).map((s) => s.name.toLowerCase());
    const terms = [...new Set(rows.flatMap((r) => [r.provider, r.title]))].filter((t) => !skills.some((s) => s.includes(t.toLowerCase())));
    expect(terms.filter((t) => text.toLowerCase().includes(t.toLowerCase()))).toEqual([]);
    expect(text).not.toMatch(/[$€£₹]\s?\d|coursera|udemy/i);
  }

  test('chat replaces a reply that names a provider, a title or a price', async () => {
    const c = await student({ role: true });
    const [{ title }] = await q("SELECT title FROM certification_catalogue WHERE title LIKE '%Curriculum%' LIMIT 1");
    for (const bad of ['Try a course on Coursera for SQL.', 'Udemy has good courses.', `Start with ${title}.`, 'A course costs $49 each month.']) {
      reply = bad;
      const r = await c.post('/lyra/chat', { message: 'Which course should I take? My budget is 49.' });
      expect(r.status).toBe(200);
      const answer = r.body.messages[1];
      expect(answer.generated_offline).toBe(true);
      await expectNoCourses(answer.content);
    }
    expect(hits).toBeGreaterThanOrEqual(4);
  });

  test('chat keeps a reply that points to the card', async () => {
    const c = await student({ role: true });
    reply = 'You can find free and paid options for SQL in the Build these skills card.';
    const r = await c.post('/lyra/chat', { message: 'Where can I practise SQL?' });
    expect(r.body.messages[1]).toMatchObject({ content: reply, generated_offline: false });
  });

  test('the skill-gap card mentions that options exist, and a card naming a provider is replaced', async () => {
    const { regenerate } = require('../src/lyra/suggestions');
    const c = await student({ role: true });
    const id = (await q('SELECT s.id FROM students s JOIN users u ON u.id = s.user_id WHERE u.email = ?', [c.creds.email]))[0].id;
    reply = 'Kaggle is a good place to learn. Next step: Open Coursera.';
    await regenerate(id, 'skill_gap', new AbortController().signal);
    const [row] = await q("SELECT suggestion_text, generated_offline FROM lyra_suggestions WHERE student_id = ? AND section = 'skill_gap'", [id]);
    expect(row.generated_offline).toBe(1);
    expect(row.suggestion_text).toMatch(/You can find free and paid options for .+ in the Build these skills card\./);
    await expectNoCourses(row.suggestion_text);
  });

  test('a subject in the student data that shares a course title is not a course mention', async () => {
    const { courseProblems } = require('../src/lyra/course-guard');
    const text = 'Statistics and probability leads at 82%.';
    expect(await courseProblems(text, { subject: 'Statistics and probability' })).toEqual([]);
    expect(await courseProblems(text, {})).toEqual(['course_mention']);
  });
});
