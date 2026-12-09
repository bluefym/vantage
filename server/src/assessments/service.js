'use strict';

const { query, one, tx, json } = require('../db/pool');
const { notFound, badRequest, conflict } = require('../lib/http');
const T = require('../config/thresholds');
const engine = require('./engine');
const { grade } = require('./grading');

// Skills a student can be assessed on: their role's required skills plus active extra skills.
async function assessableSkills(student) {
  const required = student.target_role_id
    ? await query(
        `SELECT s.id AS skill_id, s.name, s.category, rr.required_level AS target_level, 'role_required' AS source
           FROM role_requirements rr JOIN skill_catalogue s ON s.id = rr.skill_id WHERE rr.role_id = ? ORDER BY rr.id`,
        [student.target_role_id],
      )
    : [];
  const extra = await query(
    `SELECT s.id AS skill_id, s.name, s.category, t.target_level, 'student_added' AS source
       FROM student_target_skills t JOIN skill_catalogue s ON s.id = t.skill_id
      WHERE t.student_id = ? AND t.source = 'student_added' AND t.removed_at IS NULL ORDER BY t.added_at`,
    [student.id],
  );
  const seen = new Set(required.map((r) => r.skill_id));
  return [...required, ...extra.filter((e) => !seen.has(e.skill_id))];
}

async function lastCompleted(studentId, skillId) {
  return one(
    "SELECT * FROM assessment_attempts WHERE student_id = ? AND skill_id = ? AND status = 'completed' ORDER BY finished_at DESC, id DESC LIMIT 1",
    [studentId, skillId],
  );
}

async function skillStatus(student, skillId) {
  const [last, active, pending, bank, count] = await Promise.all([
    lastCompleted(student.id, skillId),
    one("SELECT id, question_count, started_at FROM assessment_attempts WHERE student_id = ? AND skill_id = ? AND status = 'in_progress' LIMIT 1", [student.id, skillId]),
    one("SELECT id, created_at FROM assessment_attempts WHERE student_id = ? AND skill_id = ? AND status = 'pending' LIMIT 1", [student.id, skillId]),
    one('SELECT COUNT(*) AS n FROM assessments WHERE skill_id = ?', [skillId]),
    one("SELECT COUNT(*) AS n FROM assessment_attempts WHERE student_id = ? AND skill_id = ? AND status IN ('completed','abandoned')", [student.id, skillId]),
  ]);
  return {
    has_completed: Boolean(last),
    last_score: last ? Number(last.score) : null,
    last_estimated_level: last ? Number(last.estimated_level) : null,
    last_finished_at: last?.finished_at ?? null,
    in_progress_attempt_id: active?.id ?? null,
    pending: pending ? { id: pending.id, created_at: pending.created_at } : null,
    bank_size: Number(bank.n),
    attempts: Number(count.n),
  };
}

async function listSkills(student) {
  const skills = await assessableSkills(student);
  return Promise.all(
    skills.map(async (s) => ({ ...s, target_proficiency: T.levels.target[s.target_level], ...(await skillStatus(student, s.skill_id)) })),
  );
}

async function requireAssessable(student, skillId) {
  const skill = (await assessableSkills(student)).find((s) => s.skill_id === Number(skillId));
  if (!skill) throw badRequest('This skill is not part of your target role or extra skills.');
  return skill;
}

function publicQuestion(q, sequence) {
  const options = json(q.options);
  return {
    id: q.id,
    type: q.type,
    difficulty: q.difficulty,
    question: q.question,
    options: q.type === 'mcq' ? options : null,
    sequence_no: sequence,
  };
}

async function pickQuestion(skillId, difficulty, excludeIds) {
  const exclude = excludeIds.length ? excludeIds : [0];
  for (const d of [difficulty, ...[1, 2, 3].filter((x) => x !== difficulty).sort((a, b) => Math.abs(a - difficulty) - Math.abs(b - difficulty))]) {
    const q = await one('SELECT * FROM assessments WHERE skill_id = ? AND difficulty = ? AND id NOT IN (?) ORDER BY RAND() LIMIT 1', [skillId, d, exclude]);
    if (q) return q;
  }
  return null;
}

// Questions seen in this attempt, plus those from the student's previous attempt where the bank allows.
async function excludedFor(studentId, skillId, attemptId) {
  const current = await query('SELECT question_id FROM assessment_answers WHERE attempt_id = ?', [attemptId]);
  const prev = await query(
    `SELECT aa.question_id FROM assessment_answers aa JOIN assessment_attempts a ON a.id = aa.attempt_id
      WHERE a.student_id = ? AND a.skill_id = ? AND a.id <> ? AND a.status IN ('completed','abandoned')
      ORDER BY a.id DESC LIMIT 10`,
    [studentId, skillId, attemptId],
  );
  return { current: current.map((r) => r.question_id), recent: prev.map((r) => r.question_id) };
}

async function nextQuestion(studentId, skillId, attemptId, difficulty) {
  const ex = await excludedFor(studentId, skillId, attemptId);
  return (await pickQuestion(skillId, difficulty, [...ex.current, ...ex.recent])) || pickQuestion(skillId, difficulty, ex.current);
}

async function getAttempt(studentId, attemptId) {
  const a = await one('SELECT * FROM assessment_attempts WHERE id = ? AND student_id = ?', [Number(attemptId), studentId]);
  if (!a) throw notFound('Assessment attempt not found.');
  return a;
}

async function attemptState(studentId, attempt) {
  const answers = await query('SELECT estimate_after FROM assessment_answers WHERE attempt_id = ? ORDER BY sequence_no', [attempt.id]);
  const q = attempt.current_question_id ? await one('SELECT * FROM assessments WHERE id = ?', [attempt.current_question_id]) : null;
  const skill = await one('SELECT id, name FROM skill_catalogue WHERE id = ?', [attempt.skill_id]);
  return {
    attempt: {
      id: attempt.id,
      skill_id: attempt.skill_id,
      skill_name: skill?.name,
      status: attempt.status,
      question_count: attempt.question_count,
      current_difficulty: attempt.current_difficulty,
      estimated_level: attempt.estimated_level == null ? null : Number(attempt.estimated_level),
      score: attempt.score == null ? null : Number(attempt.score),
      started_at: attempt.started_at,
      finished_at: attempt.finished_at,
      stop_reason: attempt.stop_reason,
      min_questions: T.assessments.minQuestions,
      max_questions: T.assessments.maxQuestions,
      estimates: answers.map((r) => Number(r.estimate_after)),
    },
    question: attempt.status === 'in_progress' && q ? publicQuestion(q, attempt.question_count + 1) : null,
  };
}

// First attempt starts directly. A retake needs decision = 'now' (the client shows the modal).
async function start(student, skillId, { decision } = {}) {
  await requireAssessable(student, skillId);
  const active = await one("SELECT * FROM assessment_attempts WHERE student_id = ? AND skill_id = ? AND status = 'in_progress' LIMIT 1", [student.id, skillId]);
  if (active) return attemptState(student.id, active);

  const last = await lastCompleted(student.id, skillId);
  if (last && decision !== 'now') {
    throw conflict('This is a retake. Choose to take it now or later.', {
      requires_decision: true,
      last_score: Number(last.score),
      last_finished_at: last.finished_at,
    });
  }
  const difficulty = engine.startingDifficulty(last);
  const estimate = engine.startingEstimate(last);
  const attemptId = await tx(async (t) => {
    const pending = await t.one("SELECT id FROM assessment_attempts WHERE student_id = ? AND skill_id = ? AND status = 'pending' LIMIT 1 FOR UPDATE", [student.id, skillId]);
    if (pending) {
      await t.query(
        "UPDATE assessment_attempts SET status = 'in_progress', role_id = ?, starting_difficulty = ?, current_difficulty = ?, estimated_level = ?, started_at = NOW() WHERE id = ?",
        [student.target_role_id, difficulty, difficulty, estimate, pending.id],
      );
      return pending.id;
    }
    const r = await t.query(
      "INSERT INTO assessment_attempts (student_id, skill_id, role_id, status, starting_difficulty, current_difficulty, estimated_level, started_at) VALUES (?, ?, ?, 'in_progress', ?, ?, ?, NOW())",
      [student.id, skillId, student.target_role_id, difficulty, difficulty, estimate],
    );
    return r.insertId;
  });
  const q = await nextQuestion(student.id, skillId, attemptId, difficulty);
  if (!q) {
    await query("UPDATE assessment_attempts SET status = 'abandoned', finished_at = NOW(), stop_reason = 'no_questions' WHERE id = ?", [attemptId]);
    throw conflict('The question bank for this skill is not available yet.');
  }
  await query('UPDATE assessment_attempts SET current_question_id = ?, current_difficulty = ? WHERE id = ?', [q.id, q.difficulty, attemptId]);
  return attemptState(student.id, await getAttempt(student.id, attemptId));
}

// "Take it later": a pending placeholder shown in Progress. It is not an attempt and is never scored.
async function takeLater(student, skillId) {
  await requireAssessable(student, skillId);
  const existing = await one("SELECT id FROM assessment_attempts WHERE student_id = ? AND skill_id = ? AND status = 'pending' LIMIT 1", [student.id, skillId]);
  if (existing) return existing.id;
  const r = await query("INSERT INTO assessment_attempts (student_id, skill_id, role_id, status) VALUES (?, ?, ?, 'pending')", [student.id, skillId, student.target_role_id]);
  return r.insertId;
}

async function cancelPending(student, attemptId) {
  const r = await query("DELETE FROM assessment_attempts WHERE id = ? AND student_id = ? AND status = 'pending'", [Number(attemptId), student.id]);
  if (!r.affectedRows) throw notFound('Pending assessment not found.');
}

async function finishAttempt(student, attempt, reason) {
  const answers = await query('SELECT difficulty, score_fraction, estimate_after FROM assessment_answers WHERE attempt_id = ? ORDER BY sequence_no', [attempt.id]);
  const estimate = answers.length ? Number(answers[answers.length - 1].estimate_after) : Number(attempt.estimated_level);
  const score = engine.attemptScore(answers);
  await tx(async (t) => {
    await t.query(
      "UPDATE assessment_attempts SET status = 'completed', finished_at = NOW(), estimated_level = ?, score = ?, current_question_id = NULL, stop_reason = ? WHERE id = ?",
      [estimate, score, reason, attempt.id],
    );
    // The latest completed attempt drives proficiency.
    await t.query(
      `INSERT INTO student_skills (student_id, skill_id, proficiency, level, last_attempt_id) VALUES (?, ?, ?, ?, ?) AS new
       ON DUPLICATE KEY UPDATE proficiency = new.proficiency, level = new.level, last_attempt_id = new.last_attempt_id`,
      [student.id, attempt.skill_id, estimate, T.levels.fromProficiency(estimate), attempt.id],
    );
  });
  return { estimated_level: estimate, score };
}

async function answer(student, attemptId, { question_id, response }) {
  const attempt = await getAttempt(student.id, attemptId);
  if (attempt.status !== 'in_progress') throw conflict('This assessment is no longer in progress.');
  if (Number(question_id) !== attempt.current_question_id) throw conflict('That question is not the current one. Reload to continue.');
  const q = await one('SELECT * FROM assessments WHERE id = ?', [attempt.current_question_id]);
  const question = { ...q, answer_key: json(q.answer_key), options: json(q.options) };
  if (question.type === 'mcq' && !(question.options || []).some((o) => String(o.id) === String(response))) {
    throw badRequest('Choose one of the options.');
  }
  if (question.type === 'short_answer' && String(response || '').length > 2000) throw badRequest('Keep your answer under 2000 characters.');

  const g = grade(question, response);
  const prior = await query('SELECT estimate_after FROM assessment_answers WHERE attempt_id = ? ORDER BY sequence_no', [attempt.id]);
  const estimates = [await startEstimateFor(student.id, attempt), ...prior.map((p) => Number(p.estimate_after))];
  const n = prior.length + 1;
  const est = engine.updateEstimate(estimates[estimates.length - 1], q.difficulty, g.score_fraction, n);
  estimates.push(est);

  const answerId = (
    await query(
      'INSERT INTO assessment_answers (attempt_id, question_id, sequence_no, difficulty, response, correct, score_fraction, grading_detail, estimate_after) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [attempt.id, q.id, n, q.difficulty, response == null ? null : String(response), g.correct ? 1 : 0, g.score_fraction, JSON.stringify(g.detail), est],
    )
  ).insertId;

  const feedback = {
    answer_id: answerId,
    correct: g.correct,
    score_fraction: g.score_fraction,
    explanation: q.explanation,
    expected: question.type === 'mcq' ? { option_id: question.answer_key.correct } : { key_points: (question.answer_key.groups || []).map((grp) => grp[0]) },
    matched: g.detail.matched,
    missing: g.detail.missing,
  };

  const stop = engine.shouldStop(estimates);
  if (stop.stop) {
    await query('UPDATE assessment_attempts SET question_count = ?, estimated_level = ? WHERE id = ?', [n, est, attempt.id]);
    const result = await finishAttempt(student, { ...attempt, question_count: n }, stop.reason);
    return { feedback, finished: true, result: { ...result, stop_reason: stop.reason, question_count: n }, ...(await attemptState(student.id, await getAttempt(student.id, attempt.id))) };
  }

  const d = engine.nextDifficulty(q.difficulty, g.score_fraction);
  const nq = await nextQuestion(student.id, attempt.skill_id, attempt.id, d);
  if (!nq) {
    await query('UPDATE assessment_attempts SET question_count = ?, estimated_level = ? WHERE id = ?', [n, est, attempt.id]);
    const result = await finishAttempt(student, attempt, 'bank_exhausted');
    return { feedback, finished: true, result: { ...result, stop_reason: 'bank_exhausted', question_count: n }, ...(await attemptState(student.id, await getAttempt(student.id, attempt.id))) };
  }
  await query('UPDATE assessment_attempts SET question_count = ?, estimated_level = ?, current_difficulty = ?, current_question_id = ? WHERE id = ?', [n, est, nq.difficulty, nq.id, attempt.id]);
  return { feedback, finished: false, ...(await attemptState(student.id, await getAttempt(student.id, attempt.id))) };
}

// Starting estimate is the previous completed attempt's level (or 50), as of when this attempt began.
async function startEstimateFor(studentId, attempt) {
  const prev = await one(
    "SELECT estimated_level FROM assessment_attempts WHERE student_id = ? AND skill_id = ? AND status = 'completed' AND finished_at < ? ORDER BY finished_at DESC LIMIT 1",
    [studentId, attempt.skill_id, attempt.started_at],
  );
  return engine.startingEstimate(prev);
}

async function finish(student, attemptId) {
  const attempt = await getAttempt(student.id, attemptId);
  if (attempt.status !== 'in_progress') throw conflict('This assessment is no longer in progress.');
  if (attempt.question_count < T.assessments.minQuestions) {
    throw badRequest(`Answer at least ${T.assessments.minQuestions} questions to finish, or leave the assessment instead.`);
  }
  const result = await finishAttempt(student, attempt, 'student_finished');
  return { result: { ...result, stop_reason: 'student_finished', question_count: attempt.question_count }, ...(await attemptState(student.id, await getAttempt(student.id, attempt.id))) };
}

// Abandoned attempts are kept for history and never change scores.
async function abandon(student, attemptId) {
  const attempt = await getAttempt(student.id, attemptId);
  if (attempt.status !== 'in_progress') throw conflict('This assessment is no longer in progress.');
  await query("UPDATE assessment_attempts SET status = 'abandoned', finished_at = NOW(), current_question_id = NULL, stop_reason = 'abandoned' WHERE id = ?", [attempt.id]);
}

async function history(student, skillId) {
  const rows = await query(
    `SELECT id, status, question_count, starting_difficulty, estimated_level, score, started_at, finished_at, stop_reason
       FROM assessment_attempts WHERE student_id = ? AND skill_id = ? AND status <> 'pending' ORDER BY COALESCE(finished_at, started_at) DESC, id DESC`,
    [student.id, Number(skillId)],
  );
  return rows.map((r) => ({ ...r, estimated_level: r.estimated_level == null ? null : Number(r.estimated_level), score: r.score == null ? null : Number(r.score) }));
}

async function review(student, attemptId) {
  const attempt = await getAttempt(student.id, attemptId);
  if (attempt.status === 'pending') throw notFound('This assessment has not been taken yet.');
  const answers = await query(
    `SELECT aa.id, aa.sequence_no, aa.difficulty, aa.response, aa.correct, aa.score_fraction, aa.grading_detail, aa.estimate_after, aa.answered_at,
            q.id AS question_id, q.type, q.question, q.options, q.answer_key, q.explanation
       FROM assessment_answers aa JOIN assessments q ON q.id = aa.question_id
      WHERE aa.attempt_id = ? ORDER BY aa.sequence_no`,
    [attempt.id],
  );
  const skill = await one('SELECT id, name FROM skill_catalogue WHERE id = ?', [attempt.skill_id]);
  return {
    attempt: { ...(await attemptState(student.id, attempt)).attempt, skill_name: skill?.name },
    answers: answers.map((a) => {
      const key = json(a.answer_key) || {};
      return {
        id: a.id,
        sequence_no: a.sequence_no,
        difficulty: a.difficulty,
        type: a.type,
        question: a.question,
        options: json(a.options),
        response: a.response,
        correct: Boolean(a.correct),
        score_fraction: Number(a.score_fraction),
        estimate_after: Number(a.estimate_after),
        grading: json(a.grading_detail),
        expected: a.type === 'mcq' ? { option_id: key.correct } : { key_points: (key.groups || []).map((g) => g[0]) },
        explanation: a.explanation,
        answered_at: a.answered_at,
      };
    }),
  };
}

async function pending(student) {
  const rows = await query(
    `SELECT a.id, a.skill_id, s.name, a.created_at FROM assessment_attempts a JOIN skill_catalogue s ON s.id = a.skill_id
      WHERE a.student_id = ? AND a.status = 'pending' ORDER BY a.created_at`,
    [student.id],
  );
  return Promise.all(
    rows.map(async (r) => {
      const last = await lastCompleted(student.id, r.skill_id);
      return { ...r, last_score: last ? Number(last.score) : null, last_finished_at: last?.finished_at ?? null };
    }),
  );
}

// Summary used by Lyra and the dashboard.
async function recentResults(studentId, limit = 10) {
  const rows = await query(
    `SELECT a.id, a.skill_id, s.name, a.score, a.estimated_level, a.finished_at
       FROM assessment_attempts a JOIN skill_catalogue s ON s.id = a.skill_id
      WHERE a.student_id = ? AND a.status = 'completed' ORDER BY a.finished_at DESC LIMIT ?`,
    [studentId, limit],
  );
  return rows.map((r) => ({ ...r, score: Number(r.score), estimated_level: Number(r.estimated_level) }));
}

async function state(student, attemptId) {
  return attemptState(student.id, await getAttempt(student.id, attemptId));
}

module.exports = {
  state,
  assessableSkills,
  listSkills,
  skillStatus,
  start,
  takeLater,
  cancelPending,
  answer,
  finish,
  abandon,
  history,
  review,
  pending,
  recentResults,
  getAttempt,
  lastCompleted,
};
