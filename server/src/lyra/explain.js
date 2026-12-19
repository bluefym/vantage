'use strict';

// Lyra explains a wrong answer after it has been scored. It never grades or changes a score.

const { one, json } = require('../db/pool');
const ollama = require('./ollama');
const style = require('./style');
const fallback = require('./fallback');
const { courseProblems } = require('./course-guard');

async function explainAnswer(student, attempt, answer) {
  const q = await one('SELECT * FROM assessments WHERE id = ?', [answer.question_id]);
  const options = json(q.options) || [];
  const key = json(q.answer_key) || {};
  const expectedText =
    q.type === 'mcq'
      ? `"${(options.find((o) => String(o.id) === String(key.correct)) || {}).text || key.correct}"`
      : `an answer covering ${(key.groups || []).map((g) => g[0]).join(', ')}`;
  const studentText = q.type === 'mcq' ? (options.find((o) => String(o.id) === String(answer.response)) || {}).text || answer.response : answer.response;

  const facts = { question: q.question, options: q.type === 'mcq' ? options.map((o) => o.text) : undefined, expected: expectedText, student_answer: studentText || '(no answer)', reference: q.explanation };
  try {
    const words = 90;
    const raw = await ollama.chat(
      [
        { role: 'system', content: style.systemPrompt({ mode: 'explain', words }) },
        { role: 'user', content: `Explain this assessment question. Facts (JSON):\n${JSON.stringify(facts)}` },
      ],
      { maxTokens: 220, priority: 'high' },
    );
    const text = style.fitWords(raw.replace(/\s+/g, ' ').trim(), words);
    if (style.checkText(text, facts, { words }).length) throw new Error('guide');
    // A name in the question itself is fine. Prices are skipped: "$1" is ordinary code here.
    const { student_answer: _answer, ...own } = facts;
    if ((await courseProblems(text, own, { prices: false, links: false })).length) throw new Error('guide');
    return { text, generated_offline: false };
  } catch {
    return { text: fallback.explain({ explanation: q.explanation, expectedText }), generated_offline: true };
  }
}

module.exports = { explainAnswer };
