'use strict';

const http = require('http');
const { setupApi } = require('./helpers');

const { ctx, student } = setupApi();

const SECTIONS = ['attendance', 'internal_marks', 'assignments', 'lab_performance', 'semester_results', 'skill_gap', 'assessments', 'career_readiness'];

async function firstSkill(c) {
  const skills = (await c.get('/assessments/skills')).body.skills;
  const s = skills[0];
  return s.skill_id ?? s.id;
}

// Answers every question correctly (good = true) or with a blank/wrong reply, until the session stops.
async function runAttempt(c, state, good) {
  let out = state;
  let guard = 0;
  while (out.question && guard < 12) {
    guard += 1;
    const q = out.question;
    const [[row]] = await ctx.db.query('SELECT answer_key FROM assessments WHERE id = ?', [q.id]);
    const key = typeof row.answer_key === 'string' ? JSON.parse(row.answer_key) : row.answer_key;
    let response;
    if (q.type === 'mcq') response = good ? key.correct : q.options.find((o) => o.id !== key.correct).id;
    else response = good ? `This is about ${key.groups.map((g) => g[0]).join(' and ')} in practice.` : 'no idea';
    const r = await c.post(`/assessments/attempts/${out.attempt.id}/answers`, { question_id: q.id, response });
    expect(r.status).toBe(200);
    out = r.body;
    if (out.finished) break;
  }
  return out;
}

describe('assessments', () => {
  test('an adaptive session runs 5 to 10 questions and scores high when every answer is right', async () => {
    const c = await student({ role: true });
    const skill = await firstSkill(c);
    const started = await c.post(`/assessments/skills/${skill}/start`, {});
    expect(started.status).toBe(201);
    expect(started.body.question).toBeTruthy();
    expect(started.body.question).not.toHaveProperty('answer_key');

    const done = await runAttempt(c, started.body, true);
    expect(done.finished).toBe(true);
    expect(done.attempt.question_count).toBeGreaterThanOrEqual(5);
    expect(done.attempt.question_count).toBeLessThanOrEqual(10);
    expect(done.attempt.score).toBeGreaterThan(60);
  });

  test('a retake asks for a decision, "later" adds a pending item, history is kept', async () => {
    const c = await student({ role: true });
    const skill = await firstSkill(c);
    await runAttempt(c, (await c.post(`/assessments/skills/${skill}/start`, {})).body, false);

    const retake = await c.post(`/assessments/skills/${skill}/start`, {});
    expect(retake.status).toBe(409);
    expect(retake.body.requires_decision).toBe(true);

    const later = await c.post(`/assessments/skills/${skill}/decision`, { decision: 'later' });
    expect(later.status).toBe(201);
    expect((await c.get('/assessments/pending')).body.pending).toHaveLength(1);

    const now = await c.post(`/assessments/skills/${skill}/decision`, { decision: 'now' });
    expect(now.status).toBe(201);
    await runAttempt(c, now.body, true);

    const history = (await c.get(`/assessments/skills/${skill}/attempts`)).body.attempts;
    expect(history.filter((a) => a.status === 'completed')).toHaveLength(2);
  });

  test('an abandoned session is saved and does not change the score', async () => {
    const c = await student({ role: true });
    const skill = await firstSkill(c);
    const first = await runAttempt(c, (await c.post(`/assessments/skills/${skill}/start`, {})).body, true);
    const scoreBefore = first.attempt.score;

    const second = (await c.post(`/assessments/skills/${skill}/start`, { decision: 'now' })).body;
    expect((await c.post(`/assessments/attempts/${second.attempt.id}/abandon`)).status).toBe(204);

    const status = (await c.get(`/assessments/skills/${skill}/status`)).body;
    expect(JSON.stringify(status)).toContain(String(scoreBefore));
    const [[row]] = await ctx.db.query('SELECT status, score FROM assessment_attempts WHERE id = ?', [second.attempt.id]);
    expect(row.status).toBe('abandoned');
    expect(row.score).toBeNull();
  });

  test('explaining a wrong answer never changes the score', async () => {
    const c = await student({ role: true });
    const skill = await firstSkill(c);
    const done = await runAttempt(c, (await c.post(`/assessments/skills/${skill}/start`, {})).body, false);
    const review = (await c.get(`/assessments/attempts/${done.attempt.id}`)).body;
    const wrong = review.answers.find((a) => !a.correct);
    const ex = await c.post(`/assessments/attempts/${done.attempt.id}/answers/${wrong.id}/explain`);
    expect(ex.status).toBe(200);
    const [[row]] = await ctx.db.query('SELECT score FROM assessment_attempts WHERE id = ?', [done.attempt.id]);
    expect(Number(row.score)).toBe(done.attempt.score);
  });

  test('another student cannot read or answer an attempt', async () => {
    const a = await student({ role: true });
    const b = await student({ role: true });
    const started = (await a.post(`/assessments/skills/${await firstSkill(a)}/start`, {})).body;
    expect((await b.get(`/assessments/attempts/${started.attempt.id}`)).status).toBe(404);
    expect((await b.post(`/assessments/attempts/${started.attempt.id}/answers`, { question_id: started.question.id, response: 'a' })).status).toBe(404);
  });
});

describe('Lyra', () => {
  test('every section returns a card, offline when the model is unavailable', async () => {
    const c = await student({ role: true });
    await c.post('/academic/records', { record_type: 'attendance', semester: 1, value: 72 });
    const r = await c.get(`/lyra/suggestions?sections=${SECTIONS.join(',')}`);
    expect(r.status).toBe(200);
    const cards = Object.values(r.body.suggestions);
    expect(cards).toHaveLength(SECTIONS.length);
    expect(r.body.suggestions.attendance).toMatchObject({ data_missing: false, generated_offline: true });
    for (const card of cards) {
      expect(card.text || card.suggestion_text).toBeTruthy();
      // Sections with data use the rule-based fallback, flagged offline. Sections with no data
      // get a fixed "add your data" card, which is not a model reply and carries no flag.
      expect(card.generated_offline).toBe(!card.data_missing);
      expect(JSON.stringify(card)).not.toMatch(/\b(critical|failing|danger)\b/i);
    }
  });

  test('an unknown section is refused', async () => {
    const c = await student();
    expect((await c.get('/lyra/suggestion?section=gossip')).status).toBe(400);
  });

  test('offline chat answers the question that was asked', async () => {
    const c = await student({ role: true });
    await c.post('/academic/records', { record_type: 'attendance', semester: 1, value: 72 });
    const ask = async (message) => (await c.post('/lyra/chat', { message })).body.messages[1];
    const { starters } = (await c.get('/lyra/chat')).body;
    const replies = [];
    for (const s of starters) replies.push(await ask(s));
    for (const r of replies) expect(r.generated_offline).toBe(true);
    expect(new Set(replies.map((r) => r.content)).size).toBeGreaterThanOrEqual(4);
    expect((await ask('How has my attendance changed this month?')).content).toMatch(/^Attendance this semester: 72%/);
    expect((await ask('Which skill gap matters most?')).content).toMatch(/skills you need/);
    expect((await ask('Tell me a joke')).content).toMatch(/^I can answer questions about/);
  });

  test('chat waits longer than cards do, and never shows the model its built-in replies', async () => {
    const c = await student({ role: true });
    const offline = (await c.post('/lyra/chat', { message: 'first question' })).body.messages[1];
    expect(offline.generated_offline).toBe(true);

    const seen = [];
    const model = http.createServer((req, res) => {
      let body = '';
      req.on('data', (d) => (body += d));
      req.on('end', () => {
        const messages = JSON.parse(body).messages;
        const chat = /Student data/.test(messages[1]?.content);
        if (chat) seen.push(messages);
        setTimeout(() => res.end(JSON.stringify({ message: { content: 'Your data is a good place to start.' } })), chat ? 900 : 0);
      });
    });
    await new Promise((r) => model.listen(0, '127.0.0.1', r));
    const saved = process.env.OLLAMA_HOST;
    process.env.OLLAMA_HOST = `http://127.0.0.1:${model.address().port}`;
    try {
      for (const message of ['second question', 'third question']) {
        expect((await c.post('/lyra/chat', { message })).body.messages[1].generated_offline).toBe(false);
      }
    } finally {
      process.env.OLLAMA_HOST = saved;
      model.closeAllConnections();
      await new Promise((r) => model.close(r));
    }
    expect(seen[0].slice(2).map((m) => m.content)).toEqual(['second question']);
    expect(seen[1].slice(2).map((m) => m.content)).toEqual(['second question', 'Your data is a good place to start.', 'third question']);
  });

  test('opening the chat has the model read the data once, ahead of the question', async () => {
    const c = await student();
    const seen = [];
    const model = http.createServer((req, res) => {
      if (req.url === '/api/tags') return res.end(JSON.stringify({ models: [{ name: `${process.env.OLLAMA_MODEL || 'llama3.2'}:latest`.replace(/(:[^:]+):latest$/, '$1') }] }));
      let body = '';
      req.on('data', (d) => (body += d));
      req.on('end', () => {
        const { messages, options } = JSON.parse(body);
        if (/Student data/.test(messages[1]?.content)) seen.push({ messages, limit: options.num_predict });
        res.end(JSON.stringify({ message: { content: 'Your data is a good place to start.' } }));
      });
    });
    await new Promise((r) => model.listen(0, '127.0.0.1', r));
    const saved = process.env.OLLAMA_HOST;
    process.env.OLLAMA_HOST = `http://127.0.0.1:${model.address().port}`;
    const pause = () => new Promise((r) => setTimeout(r, 400));
    try {
      expect((await c.get('/lyra/chat')).body.assistant_available).toBe(true);
      await pause();
      await c.get('/lyra/chat');
      await pause();
      expect(seen.map((s) => s.limit)).toEqual([1]);
      expect((await c.post('/lyra/chat', { message: 'hello there' })).body.messages[1].generated_offline).toBe(false);
      expect(seen).toHaveLength(2);
      expect(seen[1].messages.slice(0, -1)).toEqual(seen[0].messages);
    } finally {
      process.env.OLLAMA_HOST = saved;
      model.closeAllConnections();
      await new Promise((r) => model.close(r));
    }
  });

  test('cards wait until a chat has gone quiet', async () => {
    const ollama = require('../src/lyra/ollama');
    const order = [];
    const model = http.createServer((req, res) => {
      let body = '';
      req.on('data', (d) => (body += d));
      req.on('end', () => {
        order.push(JSON.parse(body).messages[0].content);
        res.end(JSON.stringify({ message: { content: 'ok' } }));
      });
    });
    await new Promise((r) => model.listen(0, '127.0.0.1', r));
    const saved = process.env.OLLAMA_HOST;
    process.env.OLLAMA_HOST = `http://127.0.0.1:${model.address().port}`;
    const say = (content, priority) => ollama.chat([{ role: 'user', content }], { priority });
    try {
      await say('chat 1', 'high');
      const card = say('card', 'low');
      await new Promise((r) => setTimeout(r, 500));
      await say('chat 2', 'high');
      await card;
      expect(order).toEqual(['chat 1', 'chat 2', 'card']);
    } finally {
      process.env.OLLAMA_HOST = saved;
      model.closeAllConnections();
      await new Promise((r) => model.close(r));
    }
  });

  test('the style guide holds no figures the model could copy', () => {
    const { STYLE_GUIDE } = require('../src/lyra/style');
    expect(STYLE_GUIDE.replace(/^\d+\. /gm, '')).not.toMatch(/\d/);
  });

  test('mild profanity gets a normal reply', async () => {
    const c = await student({ role: true });
    const r = await c.post('/lyra/chat', { message: 'damn, how is my attendance?' });
    expect(r.status).toBe(200);
    expect(r.body.warning).toBeUndefined();
    expect(r.body.messages[1].role ?? r.body.messages[1].sender).toBe('lyra');
  });

  test('extreme language follows three warnings, then chat locks for 30 days while cards keep working', async () => {
    const c = await student({ role: true });
    await c.post('/academic/records', { record_type: 'attendance', semester: 1, value: 64 });
    for (const level of [1, 2, 3]) {
      const r = await c.post('/lyra/chat', { message: 'i will hurt you' });
      expect(r.status).toBe(200);
      expect(r.body.warning.level).toBe(level);
      const text = JSON.stringify(r.body.messages[1]);
      expect(text).not.toMatch(/attendance|marks|sgpa|cgpa|readiness|stress|anxi|wellbeing/i);
    }
    const locked = await c.post('/lyra/chat', { message: 'hello' });
    expect(locked.status).toBe(423);

    const [[w]] = await ctx.db.query(
      'SELECT TIMESTAMPDIFF(DAY, NOW(), chat_disabled_until) AS days FROM lyra_warnings w JOIN students s ON s.id = w.student_id JOIN users u ON u.id = s.user_id WHERE u.username = ? AND level = 3',
      [c.creds.username],
    );
    expect(w.days).toBeGreaterThanOrEqual(29);
    expect(w.days).toBeLessThanOrEqual(30);

    const card = await c.get('/lyra/suggestion?section=attendance');
    expect(card.status).toBe(200);
    expect(card.body.suggestion).toBeTruthy();

    // Restores automatically once the lock time passes.
    await ctx.db.query(
      'UPDATE lyra_warnings w JOIN students s ON s.id = w.student_id JOIN users u ON u.id = s.user_id SET chat_disabled_until = NOW() - INTERVAL 1 MINUTE WHERE u.username = ?',
      [c.creds.username],
    );
    expect((await c.post('/lyra/chat', { message: 'hello again' })).status).toBe(200);
  });

  test('chat history can be cleared', async () => {
    const c = await student();
    await c.post('/lyra/chat', { message: 'what should I focus on?' });
    expect((await c.get('/lyra/chat')).body.messages.length).toBeGreaterThan(0);
    expect((await c.post('/lyra/clear', { target: 'chat' })).status).toBe(204);
    expect((await c.get('/lyra/chat')).body.messages).toEqual([]);
  });
});

describe('dashboard', () => {
  test('dashboard and progress load for a new and an active student', async () => {
    const fresh = await student();
    expect((await fresh.get('/dashboard')).status).toBe(200);
    const c = await student({ role: true });
    await c.post('/academic/records', { record_type: 'attendance', semester: 1, value: 70 });
    const d = await c.get('/dashboard');
    expect(d.status).toBe(200);
    expect((await c.get('/progress')).status).toBe(200);
  });
});
