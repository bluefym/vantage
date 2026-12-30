'use strict';

const { query } = require('../db/pool');
const { HttpError, badRequest } = require('../lib/http');
const T = require('../config/thresholds').lyra;
const ollama = require('./ollama');
const style = require('./style');
const fallback = require('./fallback');
const { plain } = require('./plain');
const ctx = require('./context');
const { courseProblems } = require('./course-guard');
const abuse = require('./abuse');
const warnings = require('./warnings');

const STARTERS = [
  'How are my grades and attendance doing?',
  'What should I work on this week?',
  'Which skill should I build first?',
  'How has my attendance changed this month?',
  'What would raise my job readiness fastest?',
];

const MAX_LEN = 1000;

async function history(studentId, limit = 100) {
  const rows = await query(
    'SELECT id, role, content, moderation, generated_offline, created_at FROM lyra_messages WHERE student_id = ? ORDER BY created_at DESC, id DESC LIMIT ?',
    [studentId, limit],
  );
  return rows.reverse().map((r) => ({ ...r, generated_offline: Boolean(r.generated_offline) }));
}

async function save(studentId, role, content, { moderation = 'none', offline = false } = {}) {
  const r = await query('INSERT INTO lyra_messages (student_id, role, content, moderation, generated_offline) VALUES (?, ?, ?, ?, ?)', [
    studentId,
    role,
    content,
    moderation,
    offline ? 1 : 0,
  ]);
  return { id: r.insertId, role, content, moderation, generated_offline: offline, created_at: new Date() };
}

// Earlier messages worth showing the model. Built-in replies are left out with the question they
// answered: they repeat, and the model copies what it sees repeated.
function forModel(prior) {
  return prior
    .filter((m, i) => m.moderation !== 'warned' && !m.generated_offline && !(m.role === 'student' && prior[i + 1]?.generated_offline))
    .map((m) => ({ role: m.role === 'lyra' ? 'assistant' : 'user', content: m.content }));
}

// Empty values and repeated section names only make the prompt longer.
const compact = (context) => JSON.stringify(context, (k, v) => (v === null || k === 'section' ? undefined : v));

async function recentSummaries(studentId) {
  return query(
    `SELECT section, week_start, summary_text FROM lyra_summaries
      WHERE student_id = ? AND has_changes = 1 AND week_start >= DATE_SUB(UTC_DATE(), INTERVAL ? WEEK)
      ORDER BY week_start DESC, section`,
    [studentId, T.summaryWeeksInChat],
  );
}

// Everything the model reads before the question. It must come out the same in prepare and send,
// or the model reads it all again.
async function basePrompt(student, prior) {
  const context = ctx.chatContext(await ctx.loadData(student));
  const summaries = await recentSummaries(student.id);
  const words = T.words[student.lyra_response_length] || T.words.short;
  const messages = [
    { role: 'system', content: style.systemPrompt({ mode: 'chat', words }) },
    {
      role: 'system',
      content: `Student data (JSON). Use only these facts.\n${compact(context)}\n\nWeekly summaries, newest first:\n${
        summaries.map((s) => `- ${new Date(s.week_start).toISOString().slice(0, 10)} ${s.section}: ${s.summary_text}`).join('\n') || '- none yet'
      }`,
    },
    ...forModel(prior),
  ];
  return { messages, context, summaries, words };
}

// Called when the student opens the chat, so the first answer does not wait for all of that.
async function prepare(student) {
  try {
    const { messages } = await basePrompt(student, await history(student.id, T.chatHistoryTurns));
    await ollama.warm(messages);
  } catch (err) {
    console.warn('[lyra] chat was not prepared:', err.message);
  }
}

async function send(student, message) {
  const text = String(message || '').trim();
  if (!text) throw badRequest('Type a message first.');
  if (text.length > MAX_LEN) throw badRequest(`Keep messages under ${MAX_LEN} characters.`);

  const lock = await warnings.lockState(student.id);
  if (lock.locked) throw new HttpError(423, `Chat is paused until ${lock.restore_label}.`, { locked: true, restore_at: lock.restore_at });

  // Enforcement happens here, before the model sees anything.
  const verdict = abuse.classify(text);
  if (verdict.level === 'extreme') {
    const w = await warnings.issue(student.id, verdict.category);
    const studentMsg = await save(student.id, 'student', 'Message withheld.', { moderation: 'warned' });
    const reply = await save(student.id, 'lyra', w.message, { moderation: 'warned' });
    return { messages: [studentMsg, reply], warning: { level: w.level }, ...(w.level === 3 ? { locked: true, restore_at: w.chat_disabled_until } : {}) };
  }

  const prior = await history(student.id, T.chatHistoryTurns);
  const studentMsg = await save(student.id, 'student', text, { moderation: verdict.level === 'mild' ? 'mild' : 'none' });

  const { messages: base, context, summaries, words } = await basePrompt(student, prior);

  let reply;
  let offline = false;
  try {
    const messages = [
      ...base,
      ...(verdict.level === 'mild' ? [{ role: 'system', content: 'The student used mild language. Reply normally and do not repeat it.' }] : []),
      { role: 'user', content: text },
    ];
    reply = plain(await ollama.chat(messages, { maxTokens: Math.round(words * 2.2), priority: 'high', temperature: 0.4 }));
    const allowed = { context, summaries: summaries.map((s) => s.summary_text), history: prior.map((m) => m.content), text };
    const problems = [...style.checkText(reply, allowed, { words: words * 2 }), ...(await courseProblems(reply, context))];
    if (problems.length) throw new ollama.LyraUnavailable(problems.join(';'));
  } catch (err) {
    console.warn(err instanceof ollama.LyraUnavailable ? '[lyra] chat used the offline reply:' : '[lyra] chat error:', err.message);
    reply = fallback.chatOffline(context, text);
    offline = true;
  }
  const lyraMsg = await save(student.id, 'lyra', reply, { offline });
  return { messages: [studentMsg, lyraMsg] };
}

async function clear(studentId) {
  await query('DELETE FROM lyra_messages WHERE student_id = ?', [studentId]);
}

module.exports = { send, prepare, history, clear, STARTERS };
