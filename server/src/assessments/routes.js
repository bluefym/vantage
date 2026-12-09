'use strict';

const express = require('express');
const { z } = require('zod');
const service = require('./service');
const { validate, badRequest, notFound } = require('../lib/http');
const { one } = require('../db/pool');
const { refreshStudent } = require('../students/refresh');

const router = express.Router();
const SECTIONS = ['assessments', 'skill_gap', 'career_readiness'];

const skillId = (req) => {
  const id = Number(req.params.skillId);
  if (!Number.isInteger(id) || id < 1) throw badRequest('Invalid skill.');
  return id;
};

router.get('/skills', async (req, res) => {
  if (!req.student.target_role_id) {
    const skills = await service.listSkills(req.student);
    return res.json({ needs_role: true, skills });
  }
  res.json({ skills: await service.listSkills(req.student) });
});

router.get('/skills/:skillId/status', async (req, res) => {
  res.json(await service.skillStatus(req.student, skillId(req)));
});

router.get('/skills/:skillId/attempts', async (req, res) => {
  res.json({ attempts: await service.history(req.student, skillId(req)) });
});

// Start (first attempt) or start a retake with decision = 'now'.
router.post('/skills/:skillId/start', validate(z.object({ decision: z.enum(['now']).optional() })), async (req, res) => {
  res.status(201).json(await service.start(req.student, skillId(req), req.body));
});

// Retake modal: "Take it now" starts, "Take it later" adds a pending item to Progress.
router.post('/skills/:skillId/decision', validate(z.object({ decision: z.enum(['now', 'later']) })), async (req, res) => {
  if (req.body.decision === 'now') return res.status(201).json(await service.start(req.student, skillId(req), { decision: 'now' }));
  const id = await service.takeLater(req.student, skillId(req));
  await refreshStudent(req.student.id, { sections: [] });
  res.status(201).json({ pending_id: id });
});

router.get('/pending', async (req, res) => {
  res.json({ pending: await service.pending(req.student) });
});

router.delete('/pending/:id', async (req, res) => {
  await service.cancelPending(req.student, req.params.id);
  await refreshStudent(req.student.id, { sections: [] });
  res.status(204).end();
});

router.get('/attempts/:id', async (req, res) => {
  const attempt = await service.getAttempt(req.student.id, req.params.id);
  // In progress: resume with the current question. Otherwise: full answer review.
  if (attempt.status === 'in_progress') return res.json(await service.state(req.student, attempt.id));
  res.json(await service.review(req.student, attempt.id));
});

router.post(
  '/attempts/:id/answers',
  validate(z.object({ question_id: z.coerce.number().int().positive(), response: z.union([z.string(), z.number()]).nullable() })),
  async (req, res) => {
    const out = await service.answer(req.student, req.params.id, req.body);
    if (out.finished) await refreshStudent(req.student.id, { career: true, sections: SECTIONS });
    res.json(out);
  },
);

router.post('/attempts/:id/finish', async (req, res) => {
  const out = await service.finish(req.student, req.params.id);
  await refreshStudent(req.student.id, { career: true, sections: SECTIONS });
  res.json(out);
});

router.post('/attempts/:id/abandon', async (req, res) => {
  await service.abandon(req.student, req.params.id);
  res.status(204).end();
});

// Lyra explains a wrong answer after scoring. The score is never changed.
router.post('/attempts/:id/answers/:answerId/explain', async (req, res) => {
  const attempt = await service.getAttempt(req.student.id, req.params.id);
  const ans = await one('SELECT * FROM assessment_answers WHERE id = ? AND attempt_id = ?', [Number(req.params.answerId), attempt.id]);
  if (!ans) throw notFound('Answer not found.');
  if (ans.correct) throw badRequest('Explanations are offered for answers that were not correct.');
  const { explainAnswer } = require('../lyra/explain');
  res.json(await explainAnswer(req.student, attempt, ans));
});

module.exports = router;
