'use strict';

// Deterministic grading. Lyra never grades.
//
// MCQ answer_key:          { "correct": "b" }
// Short-answer answer_key: {
//   "groups":   [["index", "indexes"], ["lookup", "search"]],  each group = synonyms for one idea
//   "required": [0],                                          group indexes that must appear
//   "pass_fraction": 0.6,                                     share of groups needed to be correct
//   "min_words": 3
// }

const STOP = /[^a-z0-9+#./\-\s]/g;

function normalise(s) {
  return ` ${String(s || '')
    .toLowerCase()
    .replace(STOP, ' ')
    .replace(/\s+/g, ' ')
    .trim()} `;
}

function containsTerm(text, term) {
  const t = normalise(term).trim();
  if (!t) return false;
  // Whole-word match, tolerating a plural or simple suffix on the last word.
  const esc = t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  // A single-word term of five or more letters also works as a stem ("interpolat" matches "interpolation").
  const suffix = !t.includes(' ') && t.length >= 5 ? '[a-z0-9]*' : '(s|es|ed|ing)?';
  return new RegExp(`(^|\\s)${esc}${suffix}(?=\\s|$)`).test(text);
}

function gradeMcq(question, response) {
  const key = question.answer_key?.correct;
  const correct = response != null && String(response) === String(key);
  return { correct, score_fraction: correct ? 1 : 0, detail: { expected: key } };
}

function gradeShortAnswer(question, response) {
  const key = question.answer_key || {};
  const groups = key.groups || [];
  const text = normalise(response);
  const words = text.trim() ? text.trim().split(' ').length : 0;
  if (!groups.length) return { correct: false, score_fraction: 0, detail: { reason: 'no_rubric' } };
  if (words < (key.min_words ?? 2)) return { correct: false, score_fraction: 0, detail: { matched: [], missing: groups.map((g) => g[0]), reason: 'too_short' } };

  const hits = groups.map((g) => g.some((term) => containsTerm(text, term)));
  const matched = groups.filter((_, i) => hits[i]).map((g) => g[0]);
  const missing = groups.filter((_, i) => !hits[i]).map((g) => g[0]);
  let fraction = hits.filter(Boolean).length / groups.length;
  const requiredMissing = (key.required || []).filter((i) => !hits[i]);
  if (requiredMissing.length) fraction = Math.min(fraction, 0.4);
  fraction = Math.round(fraction * 1000) / 1000;
  const pass = key.pass_fraction ?? 0.6;
  return { correct: fraction >= pass, score_fraction: fraction, detail: { matched, missing, required_missing: requiredMissing.map((i) => groups[i][0]) } };
}

function grade(question, response) {
  return question.type === 'mcq' ? gradeMcq(question, response) : gradeShortAnswer(question, response);
}

module.exports = { grade, gradeMcq, gradeShortAnswer, normalise, containsTerm };
