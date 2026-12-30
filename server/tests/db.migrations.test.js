'use strict';

// Applies every migration and the catalogue seed to a fresh, uniquely named database,
// then drops only that database. The development database is never touched.

const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const mysql = require('mysql2/promise');

const { loadEnv, parseDatabaseUrl } = require('../src/db/env');
const { migrate, listMigrationFiles, MIGRATIONS_DIR } = require('../src/db/migrate');
const { seedCatalogue } = require('../src/db/seed');

loadEnv();
const base = parseDatabaseUrl(process.env.TEST_DATABASE_URL || process.env.DATABASE_URL);
const testDb = `vantage_test_${crypto.randomBytes(4).toString('hex')}`;

const EXPECTED_TABLES = [
  'users', 'students', 'student_role_history', 'refresh_tokens', 'password_resets', 'login_attempts',
  'skill_catalogue', 'target_roles', 'role_requirements',
  'academic_records', 'academic_snapshots', 'import_jobs',
  'student_target_skills', 'student_skills', 'projects', 'certifications', 'internships', 'readiness_snapshots',
  'assessments', 'assessment_attempts', 'assessment_answers',
  'alerts', 'actions', 'milestones',
  'lyra_messages', 'lyra_suggestions', 'lyra_summaries', 'lyra_warnings',
  'certification_catalogue', 'student_recommendation_events',
  'project_catalogue', 'project_catalogue_skills', 'student_projects', 'student_project_skills', 'student_project_dismissals',
  'schema_migrations',
];

let admin;
let conn;

beforeAll(async () => {
  const { database, ...server } = base;
  admin = await mysql.createConnection(server);
  await admin.query(`CREATE DATABASE \`${testDb}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci`);
  conn = await mysql.createConnection({ ...server, database: testDb, multipleStatements: true });
});

afterAll(async () => {
  if (conn) await conn.end();
  if (admin) {
    await admin.query(`DROP DATABASE IF EXISTS \`${testDb}\``);
    await admin.end();
  }
});

describe('migration files', () => {
  test('contain no Postgres-only syntax', () => {
    const banned = [/\bSERIAL\b/i, /\bJSONB\b/i, /\bRETURNING\b/i, /\bON\s+CONFLICT\b/i, /\bILIKE\b/i, /::\s*[a-z]/i, /\bBIGSERIAL\b/i, /\bTIMESTAMPTZ\b/i];
    for (const file of listMigrationFiles()) {
      const sql = fs.readFileSync(path.join(MIGRATIONS_DIR, file), 'utf8').replace(/--.*$/gm, '');
      for (const re of banned) expect({ file, match: re.test(sql) }).toEqual({ file, match: false });
    }
  });
});

describe('fresh database', () => {
  test('all migrations apply cleanly', async () => {
    const ran = await migrate(conn);
    expect(ran).toEqual(listMigrationFiles());

    const [rows] = await conn.query(
      'SELECT table_name AS t FROM information_schema.tables WHERE table_schema = ?',
      [testDb],
    );
    const tables = rows.map((r) => r.t).sort();
    expect(tables).toEqual([...EXPECTED_TABLES].sort());
  });

  test('every table has an AUTO_INCREMENT primary key and a created_at DATETIME', async () => {
    const [cols] = await conn.query(
      `SELECT table_name AS t, column_name AS c, data_type AS dt, extra AS extra, column_key AS k
         FROM information_schema.columns WHERE table_schema = ?`,
      [testDb],
    );
    for (const table of EXPECTED_TABLES) {
      const tc = cols.filter((c) => c.t === table);
      const pk = tc.find((c) => c.k === 'PRI');
      expect({ table, autoInc: /auto_increment/i.test(pk?.extra || '') }).toEqual({ table, autoInc: true });
      const created = tc.find((c) => c.c === 'created_at');
      expect({ table, created: created?.dt }).toEqual({ table, created: 'datetime' });
    }
  });

  test('required indexes exist', async () => {
    const [idx] = await conn.query(
      `SELECT table_name AS t, index_name AS i, GROUP_CONCAT(column_name ORDER BY seq_in_index) AS cols
         FROM information_schema.statistics WHERE table_schema = ? GROUP BY table_name, index_name`,
      [testDb],
    );
    const has = (t, prefix) => idx.some((r) => r.t === t && r.cols.startsWith(prefix));
    expect(has('lyra_summaries', 'student_id,section,week_start')).toBe(true);
    for (const t of ['academic_records', 'academic_snapshots', 'student_skills', 'assessment_attempts', 'lyra_messages', 'lyra_warnings']) {
      expect({ t, ok: has(t, 'student_id') }).toEqual({ t, ok: true });
    }
    for (const t of ['role_requirements', 'student_skills', 'student_target_skills', 'assessments', 'assessment_attempts']) {
      expect({ t, ok: idx.some((r) => r.t === t && r.cols.split(',').includes('skill_id')) }).toEqual({ t, ok: true });
    }
  });

  test('re-running migrate is a no-op', async () => {
    expect(await migrate(conn)).toEqual([]);
  });

  test('an edited, already-applied migration is refused', async () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vantage-mig-'));
    for (const f of listMigrationFiles()) fs.copyFileSync(path.join(MIGRATIONS_DIR, f), path.join(tmp, f));
    const first = listMigrationFiles()[0];
    fs.appendFileSync(path.join(tmp, first), '\n-- edited\n');
    await expect(migrate(conn, { dir: tmp })).rejects.toThrow(/was edited after it was applied/);
    fs.rmSync(tmp, { recursive: true, force: true });
  });
});

describe('catalogue seed', () => {
  test('seeds roles, skills and requirements, and is idempotent', async () => {
    await seedCatalogue(conn);
    await seedCatalogue(conn);

    const [[{ n: roles }]] = await conn.query('SELECT COUNT(*) AS n FROM target_roles');
    const [[{ n: required }]] = await conn.query('SELECT COUNT(*) AS n FROM skill_catalogue WHERE is_placeholder = 0');
    const [[{ n: skills }]] = await conn.query('SELECT COUNT(*) AS n FROM skill_catalogue');
    const [[{ n: reqs }]] = await conn.query('SELECT COUNT(*) AS n FROM role_requirements');
    expect(roles).toBe(5);
    expect(required).toBe(33);
    expect(skills).toBe(40);
    expect(reqs).toBe(36);
  });

  test('shared skills use a single catalogue entry', async () => {
    const [rows] = await conn.query(
      `SELECT s.name, COUNT(*) AS roles FROM role_requirements rr
         JOIN skill_catalogue s ON s.id = rr.skill_id GROUP BY s.id HAVING roles > 1 ORDER BY s.name`,
    );
    expect(rows.map((r) => r.name)).toEqual(['Linux', 'Python', 'SQL']);
  });

  test('every required skill in the spec is linked to its role', async () => {
    const [rows] = await conn.query(
      `SELECT r.name AS role, s.name AS skill FROM role_requirements rr
         JOIN target_roles r ON r.id = rr.role_id JOIN skill_catalogue s ON s.id = rr.skill_id`,
    );
    const byRole = rows.reduce((m, r) => ((m[r.role] ||= []).push(r.skill), m), {});
    expect(byRole['Full Stack Developer'].sort()).toEqual(
      ['Deployment basics', 'Git', 'JavaScript', 'Node/Express', 'React', 'REST APIs', 'SQL', 'Testing'].sort(),
    );
    expect(byRole['DevOps Engineer']).toHaveLength(7);
    expect(byRole['Cybersecurity Engineer']).toContain('Incident response');
  });
});

describe('plain wording', () => {
  test('text stored in the old wording is rewritten', async () => {
    const [u] = await conn.query("INSERT INTO users (name, username, email, password_hash) VALUES ('C', 'carol', 'carol@example.com', 'x')");
    const [s] = await conn.query('INSERT INTO students (user_id) VALUES (?)', [u.insertId]);
    const id = s.insertId;
    const [[sql]] = await conn.query("SELECT id FROM skill_catalogue WHERE name = 'SQL'");
    const alert = (type, key, message, payload) =>
      conn.query("INSERT INTO alerts (student_id, type, side, status_tone, title, message, payload, dedupe_key, updated_at) VALUES (?, ?, 'both', 'watch', 'Old', ?, ?, ?, '2026-01-02 00:00:00')", [id, type, message, JSON.stringify(payload), key]);
    await alert('early_warning', 'early_warning:attendance_drop', 'Attendance is 71.5%, down 6.5 points from last semester.', { attendance_pct: 71.5, delta: -6.5 });
    await alert('attention_warning', 'attention:risk', 'Your academic status is risk. The biggest factor is avg internal pct.', { top_features: [{ feature: 'avg_internal_pct' }] });
    await alert('divergence', 'divergence', 'Academic composite is 80.2 and career readiness is 41.5, a 38.7-point gap.', { readiness: 41.5 });
    await conn.query("INSERT INTO actions (student_id, source, title, detail, skill_id, dedupe_key) VALUES (?, 'assessment', 'Take the SQL assessment', 'Required at advanced level. An assessment sets your starting point.', ?, 'assess:1')", [id, sql.id]);
    await conn.query("INSERT INTO milestones (student_id, kind, title, skill_id, dedupe_key) VALUES (?, 'skill_gap', 'Close your SQL gap', ?, 'skill:1:1')", [id, sql.id]);
    const summary = (section, text) => conn.query("INSERT INTO lyra_summaries (student_id, section, week_start, summary_text) VALUES (?, ?, '2026-01-05', ?)", [id, section, text]);
    await summary('career_readiness', 'Career readiness moved from 40 to 48 this week, toward your target of 70. Focus for next week: the readiness area with the most room to grow.');
    await summary('assessments', 'Assessments was updated this week. Focus for next week: one assessment for a skill without a recent result.');

    await conn.query(fs.readFileSync(path.join(MIGRATIONS_DIR, '014_plain_language_copy.sql'), 'utf8'));

    const [alerts] = await conn.query("SELECT message, updated_at FROM alerts WHERE student_id = ? ORDER BY id", [id]);
    expect(alerts.map((a) => a.message)).toEqual([
      'Attendance this semester: 71.5%. That is 6.5 points lower than last semester.',
      'Needs attention now: the biggest factor is internal marks.',
      'Study score: 80.2. Job readiness: 41.5. That is a 38.7-point difference.',
    ]);
    expect(new Set(alerts.map((a) => new Date(a.updated_at).getFullYear()))).toEqual(new Set([2026]));
    const [[action]] = await conn.query('SELECT title, detail FROM actions WHERE student_id = ?', [id]);
    expect(action).toEqual({ title: 'Take the SQL skill quiz', detail: 'Your job goal needs advanced level. A quiz sets your starting point.' });
    const [[milestone]] = await conn.query('SELECT title FROM milestones WHERE student_id = ?', [id]);
    expect(milestone.title).toBe('Build your SQL skill');
    const [summaries] = await conn.query('SELECT summary_text AS t FROM lyra_summaries WHERE student_id = ? ORDER BY id', [id]);
    expect(summaries.map((x) => x.t)).toEqual([
      'Job readiness moved from 40 to 48 this week, toward your target of 70. Focus for next week: the area with the most room to grow.',
      'Skill quizzes was updated this week. Focus for next week: one skill quiz you have not taken lately.',
    ]);
    await conn.query('DELETE FROM users WHERE id = ?', [u.insertId]);
  });
});

describe('constraints', () => {
  const insertUser = (username, email) =>
    conn.query('INSERT INTO users (name, username, email, password_hash) VALUES (?, ?, ?, ?)', [
      'Test Student', username, email, '$2b$12$abcdefghijklmnopqrstuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuu',
    ]);

  test('usernames must be lowercase and well formed', async () => {
    await expect(insertUser('Alice', 'alice@example.com')).rejects.toThrow(/ck_users_username_format/);
    await expect(insertUser('al', 'al@example.com')).rejects.toThrow(/ck_users_username_format/);
    await expect(insertUser('alice!', 'a2@example.com')).rejects.toThrow(/ck_users_username_format/);
    await insertUser('alice.k_1', 'alice@example.com');
  });

  test('usernames and emails are unique, emails stored lowercase', async () => {
    await expect(insertUser('alice.k_1', 'other@example.com')).rejects.toThrow(/Duplicate entry/);
    await expect(insertUser('alice2', 'alice@example.com')).rejects.toThrow(/Duplicate entry/);
    await expect(insertUser('alice3', 'Alice3@Example.com')).rejects.toThrow(/ck_users_email_lower/);
  });

  test('deleting a user cascades to the student and their records', async () => {
    const [[{ id: userId }]] = await conn.query("SELECT id FROM users WHERE username = 'alice.k_1'");
    const [res] = await conn.query('INSERT INTO students (user_id) VALUES (?)', [userId]);
    await conn.query(
      "INSERT INTO academic_records (student_id, record_type, semester, value) VALUES (?, 'attendance', 1, 82.5)",
      [res.insertId],
    );
    await conn.query('DELETE FROM users WHERE id = ?', [userId]);
    const [[{ n }]] = await conn.query('SELECT COUNT(*) AS n FROM academic_records WHERE student_id = ?', [res.insertId]);
    expect(n).toBe(0);
  });

  test('academic values are range-checked', async () => {
    const [u] = await conn.query("INSERT INTO users (name, username, email, password_hash) VALUES ('B', 'bob', 'bob@example.com', 'x')");
    const [s] = await conn.query('INSERT INTO students (user_id) VALUES (?)', [u.insertId]);
    await expect(
      conn.query("INSERT INTO academic_records (student_id, record_type, semester, sgpa) VALUES (?, 'semester_result', 1, 11)", [s.insertId]),
    ).rejects.toThrow(/ck_academic_records_sgpa/);
    await expect(
      conn.query("INSERT INTO academic_records (student_id, record_type, semester, subject, value, max_value) VALUES (?, 'internal_mark', 1, 'Maths', 40, 30)", [s.insertId]),
    ).rejects.toThrow(/ck_academic_records_ratio/);
  });
});
