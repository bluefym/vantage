'use strict';

// Suggestion cards.
//  - Cached per (student, section) by a hash of the section's facts; unchanged inputs never call the model.
//  - Data changes are debounced (~2 s after the last edit). One job runs per student at a time;
//    a newer change to a section replaces its pending job and aborts it if it is already running.
//  - While regenerating, the previous suggestion is returned with status "regenerating".
//  - On timeout, error or a guide violation, the rule-based text is stored with generated_offline = 1.

const { query, one, json } = require('../db/pool');
const { sha256, stableStringify } = require('../lib/util');
const { bus } = require('../lib/events');
const T = require('../config/thresholds').lyra;
const ollama = require('./ollama');
const style = require('./style');
const fallback = require('./fallback');
const { plain } = require('./plain');
const ctx = require('./context');
const { courseProblems } = require('./course-guard');

const OFFLINE_RETRY_MS = 10 * 60 * 1000;

function inputHash(section, facts, student) {
  return sha256(stableStringify({ section, facts, length: student.lyra_response_length, style: style.STYLE_VERSION, model: ollama.config().model }));
}

function shapeRow(row, status) {
  if (!row) return null;
  return {
    section: row.section,
    text: row.suggestion_text,
    cited_numbers: json(row.cited_numbers, []),
    next_step: json(row.next_step),
    data_missing: Boolean(row.data_missing),
    generated_offline: Boolean(row.generated_offline),
    generated_at: row.generated_at,
    status,
  };
}

async function store(studentId, section, hash, text, facts, offline) {
  const cited = [...style.collectNumbers(facts)].filter((n) => String(text).includes(String(n))).slice(0, 12);
  await query(
    `INSERT INTO lyra_suggestions (student_id, section, input_hash, suggestion_text, cited_numbers, next_step, data_missing, generated_offline, generated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, NOW()) AS new
     ON DUPLICATE KEY UPDATE input_hash = new.input_hash, suggestion_text = new.suggestion_text, cited_numbers = new.cited_numbers,
       next_step = new.next_step, data_missing = new.data_missing, generated_offline = new.generated_offline, generated_at = NOW()`,
    [studentId, section, hash, text, JSON.stringify(cited), JSON.stringify(facts.next_step || null), facts.missing || facts.needs_role ? 1 : 0, offline ? 1 : 0],
  );
}

async function generateText(student, facts, signal) {
  const words = T.words[student.lyra_response_length] || T.words.short;
  const messages = [
    { role: 'system', content: style.systemPrompt({ mode: 'card', words }) },
    { role: 'user', content: `Facts (JSON):\n${JSON.stringify(facts)}\n\nThe next step to recommend is: "${facts.next_step?.label}". Write the card.` },
  ];
  const raw = plain(await ollama.chat(messages, { maxTokens: Math.round(words * 2), priority: 'low', signal }));
  const [body, step] = raw.split(/\n*\s*Next step:\s*/i);
  const text = style.fitWords(body.replace(/\s+/g, ' ').trim(), words - 12) + (step ? ` Next step: ${step.replace(/\s+/g, ' ').trim()}` : '');
  const problems = [...style.checkText(text, facts, { words }), ...(await courseProblems(text, facts))];
  if (problems.length) throw new ollama.LyraUnavailable(`guide check: ${problems.join(';')}`);
  return text;
}

// ---- Queue ----------------------------------------------------------------------------------

const students = new Map(); // studentId -> { timer, pending: Set<section>, running: { section, controller } | null }

function stateFor(studentId) {
  if (!students.has(studentId)) students.set(studentId, { timer: null, pending: new Set(), running: null });
  return students.get(studentId);
}

function enqueue(studentId, sections, { debounce = true } = {}) {
  const st = stateFor(studentId);
  for (const s of sections) {
    st.pending.add(s);
    if (st.running?.section === s) st.running.controller.abort(new Error('superseded'));
  }
  clearTimeout(st.timer);
  st.timer = setTimeout(() => drain(studentId), debounce ? T.debounceMs : 0);
  st.timer.unref?.();
}

function isQueued(studentId, section) {
  const st = students.get(studentId);
  return Boolean(st && (st.pending.has(section) || st.running?.section === section));
}

async function drain(studentId) {
  const st = stateFor(studentId);
  if (st.running) return; // the running loop picks up new pending sections
  try {
    while (st.pending.size) {
      const section = st.pending.values().next().value;
      st.pending.delete(section);
      const controller = new AbortController();
      st.running = { section, controller };
      try {
        await regenerate(studentId, section, controller.signal);
      } catch (err) {
        if (!controller.signal.aborted) console.warn(`[lyra] suggestion ${section} for student ${studentId} failed: ${err.message}`);
      } finally {
        st.running = null;
      }
    }
  } finally {
    if (!st.pending.size && !st.running) students.delete(studentId);
  }
}

async function regenerate(studentId, section, signal) {
  const student = await one('SELECT * FROM students WHERE id = ?', [studentId]);
  if (!student) return;
  const facts = ctx.sectionFacts(section, await ctx.loadData(student));
  const hash = inputHash(section, facts, student);
  const row = await one('SELECT input_hash, generated_offline FROM lyra_suggestions WHERE student_id = ? AND section = ?', [studentId, section]);
  if (row && row.input_hash === hash && !row.generated_offline) return;

  // Missing data and "pick a job goal" are fixed messages: no model call.
  if (facts.missing || facts.needs_role) return store(studentId, section, hash, fallback.card(facts), facts, false);

  try {
    const text = await generateText(student, facts, signal);
    if (signal.aborted) return;
    await store(studentId, section, hash, text, facts, false);
  } catch (err) {
    if (signal.aborted) return;
    await store(studentId, section, hash, fallback.card(facts), facts, true);
  }
}

// ---- Read path ------------------------------------------------------------------------------

async function getSuggestion(student, section, data) {
  const facts = ctx.sectionFacts(section, data || (await ctx.loadData(student)));
  const hash = inputHash(section, facts, student);
  let row = await one('SELECT * FROM lyra_suggestions WHERE student_id = ? AND section = ?', [student.id, section]);

  const fixed = facts.missing || facts.needs_role;
  if (!row || (fixed && row.input_hash !== hash)) {
    // Never empty: store the rule-based text now, then let the model improve it in the background.
    await store(student.id, section, hash, fallback.card(facts), facts, !fixed);
    row = await one('SELECT * FROM lyra_suggestions WHERE student_id = ? AND section = ?', [student.id, section]);
    if (!fixed) enqueue(student.id, [section], { debounce: false });
    return shapeRow(row, fixed ? 'fresh' : 'regenerating');
  }

  const stale = row.input_hash !== hash;
  const offlineRetry = row.generated_offline && Date.now() - new Date(row.generated_at).getTime() > OFFLINE_RETRY_MS;
  if (stale || offlineRetry) {
    if (!isQueued(student.id, section)) enqueue(student.id, [section], { debounce: stale });
    return shapeRow(row, 'regenerating');
  }
  return shapeRow(row, isQueued(student.id, section) ? 'regenerating' : 'fresh');
}

async function getSuggestions(student, sections) {
  const data = await ctx.loadData(student);
  const out = {};
  for (const s of sections) out[s] = await getSuggestion(student, s, data);
  return out;
}

// Data changes (emitted after each write) schedule regeneration, debounced.
bus.on('data-changed', ({ studentId, sections }) => {
  const valid = sections.filter((s) => ctx.SECTIONS.includes(s));
  if (valid.length) enqueue(studentId, valid);
});

// Cancels queued and running regeneration (used on shutdown and by tests).
function stopAll() {
  for (const st of students.values()) {
    clearTimeout(st.timer);
    st.pending.clear();
    st.running?.controller.abort(new Error('stopped'));
  }
  students.clear();
}

module.exports = { getSuggestion, getSuggestions, enqueue, inputHash, regenerate, stopAll };
