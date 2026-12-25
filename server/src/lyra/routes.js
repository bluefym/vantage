'use strict';

const express = require('express');
const { z } = require('zod');
const { validate, badRequest } = require('../lib/http');
const suggestions = require('./suggestions');
const chat = require('./chat');
const summaries = require('./summaries');
const warnings = require('./warnings');
const ollama = require('./ollama');
const { SECTIONS } = require('./context');

const router = express.Router();

const sectionList = (raw) => {
  const list = String(raw || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const bad = list.filter((s) => !SECTIONS.includes(s));
  if (!list.length || bad.length) throw badRequest(`Section must be one of: ${SECTIONS.join(', ')}.`);
  return list;
};

// One card: /api/lyra/suggestion?section=attendance
router.get('/suggestion', async (req, res) => {
  const [section] = sectionList(req.query.section);
  res.json({ suggestion: await suggestions.getSuggestion(req.student, section) });
});

// Several cards at once: /api/lyra/suggestions?sections=attendance,internal_marks
router.get('/suggestions', async (req, res) => {
  res.json({ suggestions: await suggestions.getSuggestions(req.student, sectionList(req.query.sections)) });
});

router.get('/chat', async (req, res) => {
  const [messages, lock, level, health] = await Promise.all([chat.history(req.student.id), warnings.lockState(req.student.id), warnings.activeLevel(req.student.id), ollama.health()]);
  res.json({ messages, starters: chat.STARTERS, lock, warning_level: level, assistant_available: health.available });
  if (health.available && !lock.locked) chat.prepare(req.student); // not awaited: the page does not wait for it
});

router.post('/chat', validate(z.object({ message: z.string() })), async (req, res) => {
  res.json(await chat.send(req.student, req.body.message));
});

router.get('/summaries', async (req, res) => {
  const section = req.query.section ? sectionList(req.query.section)[0] : null;
  res.json({ summaries: await summaries.list(req.student.id, section) });
});

router.post('/clear', validate(z.object({ target: z.enum(['chat', 'summaries']) })), async (req, res) => {
  if (req.body.target === 'chat') await chat.clear(req.student.id);
  else await summaries.clear(req.student.id);
  res.status(204).end();
});

router.get('/status', async (req, res) => {
  const [lock, health] = await Promise.all([warnings.lockState(req.student.id), ollama.health()]);
  res.json({ lock, assistant: health });
});

module.exports = router;
