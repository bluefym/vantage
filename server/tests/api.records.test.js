'use strict';

const { setupApi } = require('./helpers');

const { ctx, student } = setupApi();

describe('academic records', () => {
  test('create, list, update and delete a record', async () => {
    const c = await student();
    const made = await c.post('/academic/records', { record_type: 'internal_mark', semester: 2, subject: 'Algorithms', title: 'Internal 1', value: 21, max_value: 30 });
    expect(made.status).toBe(201);
    const id = made.body.record.id;

    const list = await c.get('/academic/records?type=internal_mark');
    expect(list.body.records.map((r) => r.id)).toEqual([id]);

    const upd = await c.patch(`/academic/records/${id}`, { value: 27 });
    expect(upd.status).toBe(200);
    expect(Number(upd.body.record.value)).toBe(27);

    expect((await c.delete(`/academic/records/${id}`)).status).toBe(204);
    expect((await c.get('/academic/records')).body.records).toEqual([]);
  });

  test('invalid records name the fields', async () => {
    const c = await student();
    const bad = await c.post('/academic/records', { record_type: 'internal_mark', semester: 13, subject: '', value: 40, max_value: 30 });
    expect(bad.status).toBe(400);
    expect(Object.keys(bad.body.fields)).toEqual(expect.arrayContaining(['semester', 'subject']));
    const unknown = await c.post('/academic/records', { record_type: 'gossip', semester: 1 });
    expect(unknown.status).toBe(400);
    expect(unknown.body.fields.record_type).toBeTruthy();
    const future = await c.post('/academic/records', { record_type: 'attendance', semester: 1, value: 80, recorded_on: '2999-01-01' });
    expect(future.status).toBe(400);
  });

  test('students cannot see or change each other\'s records', async () => {
    const a = await student();
    const b = await student();
    const rec = (await a.post('/academic/records', { record_type: 'attendance', semester: 1, value: 88 })).body.record;
    expect((await b.get('/academic/records')).body.records).toEqual([]);
    expect((await b.patch(`/academic/records/${rec.id}`, { value: 10 })).status).toBe(404);
    expect((await b.delete(`/academic/records/${rec.id}`)).status).toBe(404);
    expect(Number((await a.get('/academic/records')).body.records[0].value)).toBe(88);
  });

  test('overview returns a risk prediction with label and top features', async () => {
    const c = await student();
    for (const [type, body] of [
      ['attendance', { value: 68 }],
      ['internal_mark', { subject: 'Algorithms', value: 12, max_value: 30 }],
      ['semester_result', { sgpa: 5.4, cgpa: 5.8 }],
    ]) {
      expect((await c.post('/academic/records', { record_type: type, semester: 1, ...body })).status).toBe(201);
    }
    const o = (await c.get('/academic/overview')).body;
    expect(['clear', 'watch', 'risk']).toContain(o.risk.label);
    expect(o.risk.label).not.toBe('clear');
    expect(Array.isArray(o.risk.top_features)).toBe(true);
    expect(o.risk.top_features.length).toBeGreaterThan(0);
  });
});

describe('imports', () => {
  const csv = [
    'record_type,semester,subject,title,value,max_value,sgpa,cgpa,completed,recorded_on',
    'attendance,3,,,86,,,,,2026-11-30',
    'internal_mark,3,Operating Systems,Internal 1,21,30,,,,2026-10-12',
    'internal_mark,3,Operating Systems,Internal 2,45,30,,,,2026-10-30',
    'semester_result,2,,,,,7.9,7.6,,2026-06-15',
  ].join('\n');

  const upload = (c, text, name = 'marks.csv') => {
    const fd = new FormData();
    fd.append('file', new Blob([text], { type: 'text/csv' }), name);
    return c.post('/imports', fd);
  };

  test('upload, map, validate and confirm saves only the valid rows', async () => {
    const c = await student();
    const up = await upload(c, csv);
    expect(up.status).toBe(201);
    const job = up.body.import;

    const mapped = await c.post(`/imports/${job.id}/mapping`, job.suggested_mapping);
    expect(mapped.status).toBe(200);
    expect(mapped.body.import.valid_count).toBe(3);
    expect(mapped.body.import.error_count).toBe(1);

    const conf = await c.post(`/imports/${job.id}/confirm`);
    expect(conf.status).toBe(200);
    expect(conf.body).toMatchObject({ inserted: 3, skipped: 1 });
    expect((await c.get('/academic/records')).body.records).toHaveLength(3);

    expect((await c.post(`/imports/${job.id}/confirm`)).status).toBe(409);
    expect((await c.post(`/imports/${job.id}/cancel`)).status).toBe(409);
  });

  test('confirm before validating is refused, and cancel closes the job', async () => {
    const c = await student();
    const job = (await upload(c, csv)).body.import;
    expect((await c.post(`/imports/${job.id}/confirm`)).status).toBe(409);
    expect((await c.post(`/imports/${job.id}/cancel`)).status).toBe(204);
    expect((await c.post(`/imports/${job.id}/mapping`, job.suggested_mapping)).status).toBe(409);
  });

  test('another student cannot read an import', async () => {
    const a = await student();
    const b = await student();
    const job = (await upload(a, csv)).body.import;
    expect((await b.get(`/imports/${job.id}`)).status).toBe(404);
  });

  test('file names from the Android app are stored readable; others are left alone', async () => {
    const c = await student();
    const send = (headers, name) => {
      const fd = new FormData();
      fd.append('file', new Blob([csv], { type: 'text/csv' }), name);
      return fetch(`${ctx.baseUrl}/api/imports`, { method: 'POST', headers: { authorization: `Bearer ${c.token}`, ...headers }, body: fd }).then((r) => r.json());
    };
    const app = { 'x-vantage-client': 'android' };
    expect((await send(app, 'marks%20sem%205.csv')).import.original_name).toBe('marks sem 5.csv');
    expect((await send(app, '100%.csv')).import.original_name).toBe('100%.csv');
    expect((await send({}, 'a%20b.csv')).import.original_name).toBe('a%20b.csv');
  });

  test('upload without a file is refused', async () => {
    const c = await student();
    expect((await c.post('/imports', new FormData())).status).toBe(400);
  });
});

describe('career', () => {
  test('onboarding needs a role; picking one records history', async () => {
    const c = await student();
    expect((await c.get('/career/overview')).body).toMatchObject({ needs_role: true });
    const roles = (await c.get('/career/roles')).body.roles;
    expect(roles.map((r) => r.name).sort()).toEqual(['AI/ML Engineer', 'Cybersecurity Engineer', 'Data Scientist', 'DevOps Engineer', 'Full Stack Developer']);

    await c.post('/career/role', { role_id: roles[0].id });
    await c.post('/career/role', { role_id: roles[1].id });
    const o = (await c.get('/career/overview')).body;
    expect(o.role.id).toBe(roles[1].id);
    expect(o.required.length).toBeGreaterThan(0);
    expect(typeof o.readiness.score).toBe('number');
    expect((await c.get('/career/role-history')).body.history.length).toBeGreaterThanOrEqual(2);
  });

  test('extra skills come from the catalogue only and not from required skills', async () => {
    const c = await student({ role: true });
    const o = (await c.get('/career/overview')).body;
    const requiredIds = new Set(o.required.map((r) => r.skill_id ?? r.id));
    const [[extra]] = await ctx.db.query(`SELECT id FROM skill_catalogue WHERE id NOT IN (${[...requiredIds].join(',')}) LIMIT 1`);

    expect((await c.post('/career/extra-skills', { skill_id: extra.id, target_level: 'beginner' })).status).toBe(201);
    expect((await c.post('/career/extra-skills', { skill_id: 999999, target_level: 'beginner' })).status).toBeGreaterThanOrEqual(400);
    expect((await c.post('/career/extra-skills', { skill_id: extra.id, target_level: 'expert' })).status).toBe(400);
    expect((await c.post('/career/extra-skills', { name: 'Free text skill', target_level: 'beginner' })).status).toBe(400);

    expect((await c.patch(`/career/extra-skills/${extra.id}`, { target_level: 'advanced' })).status).toBe(200);
    expect((await c.delete(`/career/extra-skills/${extra.id}`)).status).toBe(204);
    expect((await c.get('/career/extra-skills')).body.extra_skills).toEqual([]);
  });

  test('projects raise readiness and are owner-only', async () => {
    const a = await student({ role: true });
    const b = await student({ role: true });
    const before = (await a.get('/career/overview')).body.readiness.score;
    const p = await a.post('/career/projects', { title: 'Course planner', description: 'Planner app' });
    expect(p.status).toBe(201);
    const after = (await a.get('/career/overview')).body.readiness.score;
    expect(after).toBeGreaterThan(before);

    expect((await b.patch(`/career/projects/${p.body.item.id}`, { title: 'Mine now' })).status).toBe(404);
    expect((await b.delete(`/career/projects/${p.body.item.id}`)).status).toBe(404);
    expect((await a.delete(`/career/projects/${p.body.item.id}`)).status).toBe(204);
  });

  test('internship end date must follow the start date', async () => {
    const c = await student({ role: true });
    const r = await c.post('/career/internships', { organisation: 'Northwind Labs', role_title: 'Intern', start_date: '2026-06-01', end_date: '2026-05-01' });
    expect(r.status).toBe(400);
    expect(r.body.fields.end_date).toBeTruthy();
  });
});
