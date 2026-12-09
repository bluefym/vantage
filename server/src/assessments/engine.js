'use strict';

// Adaptive session logic, kept pure so it is easy to reason about.
//   - Correct answers raise difficulty, incorrect answers lower it (bounded 1..3).
//   - Proficiency estimate (0-100) moves toward each answer's evidence, Elo-style,
//     with a step size that shrinks as more answers come in.
//   - Session length 5..10. After 5 answers it stops early once the estimate has
//     changed by less than the margin on each of the last three answers.

const T = require('../config/thresholds').assessments;
const { clamp, round } = require('../lib/util');

function startingDifficulty(lastCompleted) {
  if (!lastCompleted || lastCompleted.estimated_level == null) return T.defaultStartDifficulty;
  const e = Number(lastCompleted.estimated_level);
  if (e < 40) return 1;
  if (e < 70) return 2;
  return 3;
}

function startingEstimate(lastCompleted) {
  return lastCompleted?.estimated_level != null ? Number(lastCompleted.estimated_level) : 50;
}

function expected(estimate, difficulty) {
  return 1 / (1 + Math.exp(-(estimate - T.difficultyCentre[difficulty]) / 12));
}

// n is the number of answers including this one.
function updateEstimate(estimate, difficulty, fraction, n) {
  const k = 28 / Math.sqrt(n);
  return round(clamp(estimate + k * (fraction - expected(estimate, difficulty)) * (1 + (difficulty - 2) * 0.25), 0, 100), 2);
}

function nextDifficulty(difficulty, fraction) {
  return fraction >= T.passFraction ? Math.min(3, difficulty + 1) : Math.max(1, difficulty - 1);
}

// estimates: [startEstimate, after1, after2, ...]
function shouldStop(estimates) {
  const answered = estimates.length - 1;
  if (answered >= T.maxQuestions) return { stop: true, reason: 'max_questions' };
  if (answered < T.minQuestions) return { stop: false };
  const last = estimates.slice(-4);
  const changes = last.slice(1).map((v, i) => Math.abs(v - last[i]));
  if (changes.length === 3 && changes.every((c) => c < T.stabiliseMargin)) return { stop: true, reason: 'stable' };
  return { stop: false };
}

// Final attempt score: difficulty-weighted share of credit earned.
function attemptScore(answers) {
  const w = answers.reduce((s, a) => s + a.difficulty, 0);
  if (!w) return 0;
  return round((answers.reduce((s, a) => s + a.difficulty * Number(a.score_fraction), 0) / w) * 100, 2);
}

module.exports = { startingDifficulty, startingEstimate, updateEstimate, nextDifficulty, shouldStop, attemptScore, expected };
