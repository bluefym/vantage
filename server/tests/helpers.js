'use strict';

// Shared harness for API tests. Each test file gets its own throwaway vantage_test_<random>
// database with every migration, the catalogue and the question bank applied, and its own
// in-process API on a random port. Ollama and the ML service point at a closed port, so
// Lyra uses its rule-based fallback and predictions use the local rules.

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const mysql = require('mysql2/promise');

const { loadEnv, parseDatabaseUrl } = require('../src/db/env');
const { migrate } = require('../src/db/migrate');
const { seedCatalogue } = require('../src/db/seed');
const { seedCertifications } = require('../src/db/seed-certifications');
const { seedProjects } = require('../src/db/seed-projects');

loadEnv();
const base = parseDatabaseUrl(process.env.TEST_DATABASE_URL || process.env.DATABASE_URL);
const BANK = path.resolve(__dirname, '../../synthetic/question_bank/review/bank.json');

function urlFor(database) {
  const auth = `${encodeURIComponent(base.user)}:${encodeURIComponent(base.password || '')}`;
  return `mysql://${auth}@${base.host}:${base.port || 3306}/${database}`;
}

async function seedQuestions(conn) {
  const bank = JSON.parse(fs.readFileSync(BANK, 'utf8'));
  const [skills] = await conn.query('SELECT id, slug FROM skill_catalogue');
  const ids = new Map(skills.map((s) => [s.slug, s.id]));
  const rows = [];
  for (const [slug, questions] of Object.entries(bank.skills)) {
    for (const q of questions) {
      rows.push([ids.get(slug), q.difficulty, q.type, q.question, q.options ? JSON.stringify(q.options) : null, JSON.stringify(q.answer_key), q.explanation, q.bank_ref]);
    }
  }
  await conn.query('INSERT INTO assessments (skill_id, difficulty, type, question, options, answer_key, explanation, bank_ref) VALUES ?', [rows]);
}

// Call at the top of a test file. Returns helpers bound to that file's database and server.
function setupApi() {
  const dbName = `vantage_test_${crypto.randomBytes(4).toString('hex')}`;
  const ctx = { dbName, baseUrl: null, db: null };
  let admin;
  let server;

  beforeAll(async () => {
    const { database, ...srv } = base;
    admin = await mysql.createConnection(srv);
    await admin.query(`CREATE DATABASE \`${dbName}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci`);
    const conn = await mysql.createConnection({ ...srv, database: dbName, multipleStatements: true });
    await migrate(conn);
    await seedCatalogue(conn);
    await seedQuestions(conn);
    await seedCertifications(conn, { allowUnreviewed: true });
    await seedProjects(conn, { allowUnreviewed: true });
    ctx.db = conn;

    Object.assign(process.env, {
      NODE_ENV: 'test',
      DATABASE_URL: urlFor(dbName),
      JWT_SECRET: crypto.randomBytes(32).toString('hex'),
      JWT_REFRESH_SECRET: crypto.randomBytes(32).toString('hex'),
      OLLAMA_HOST: 'http://127.0.0.1:9',
      ML_SERVICE_URL: 'http://127.0.0.1:9',
      LYRA_TIMEOUT_MS: '500',
      LYRA_CHAT_TIMEOUT_MS: '2000',
      MAIL_WEBHOOK_URL: '',
      COOKIE_SECURE: 'false',
      // Each test client sends its own X-Forwarded-For, so per-IP rate limits apply per client.
      TRUST_PROXY: 'true',
    });
    const { createApp } = require('../src/app');
    await new Promise((resolve) => {
      server = createApp().listen(0, '127.0.0.1', resolve);
    });
    ctx.baseUrl = `http://127.0.0.1:${server.address().port}`;
  });

  afterAll(async () => {
    // Stop queued Lyra regeneration so nothing touches the database after it is dropped.
    require('../src/lyra/suggestions').stopAll();
    await new Promise((r) => setTimeout(r, 100));
    if (server) await new Promise((r) => server.close(r));
    await require('../src/db/pool').close();
    if (ctx.db) await ctx.db.end();
    if (admin) {
      await admin.query(`DROP DATABASE IF EXISTS \`${dbName}\``);
      await admin.end();
    }
  });

  // A small client that keeps the refresh cookie and access token, like the browser does.
  // With { app: true } it signs in like the Android app: refresh token in the body, no cookie.
  function client({ app = false } = {}) {
    const c = { token: null, cookie: null, ip: `10.${crypto.randomInt(256)}.${crypto.randomInt(256)}.${crypto.randomInt(1, 255)}` };
    c.request = async (method, url, body, { raw = false } = {}) => {
      const headers = { 'x-forwarded-for': c.ip };
      if (app) headers['x-vantage-client'] = 'android';
      if (c.token) headers.authorization = `Bearer ${c.token}`;
      if (c.cookie) headers.cookie = c.cookie;
      if (body !== undefined && !(body instanceof FormData)) headers['content-type'] = 'application/json';
      const res = await fetch(`${ctx.baseUrl}/api${url}`, {
        method,
        headers,
        body: body === undefined ? undefined : body instanceof FormData ? body : JSON.stringify(body),
      });
      for (const sc of res.headers.getSetCookie()) {
        const [pair] = sc.split(';');
        const [name, value] = pair.split('=');
        if (name === 'vantage_rt') c.cookie = value ? pair : null;
      }
      const text = await res.text();
      let data = text;
      if (!raw) {
        try {
          data = text ? JSON.parse(text) : null;
        } catch {
          /* not JSON */
        }
      }
      if (data && data.access_token) c.token = data.access_token;
      return { status: res.status, body: data, headers: res.headers };
    };
    for (const m of ['get', 'post', 'patch', 'delete']) c[m] = (url, body, opts) => c.request(m.toUpperCase(), url, body, opts);
    return c;
  }

  let seq = 0;
  // Signs up a fresh student. Pass { role: true } to also pick the first target role.
  async function student({ role = false } = {}) {
    seq += 1;
    const tag = `${crypto.randomBytes(3).toString('hex')}${seq}`;
    const c = client();
    c.creds = { name: 'Test Student', username: `stu_${tag}`, email: `stu_${tag}@example.test`, password: 'correct horse 1' };
    const r = await c.post('/auth/signup', { ...c.creds, confirm_password: c.creds.password });
    if (r.status !== 201) throw new Error(`signup failed: ${r.status} ${JSON.stringify(r.body)}`);
    if (role) {
      const roles = (await c.get('/career/roles')).body.roles;
      c.role = roles[0];
      const pick = await c.post('/career/role', { role_id: c.role.id });
      if (pick.status !== 200) throw new Error(`role pick failed: ${pick.status}`);
    }
    return c;
  }

  return { ctx, client, student };
}

module.exports = { setupApi };
