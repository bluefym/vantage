'use strict';

const express = require('express');
const { z } = require('zod');
const service = require('./service');
const { validate } = require('../lib/http');
const { refreshStudent } = require('../students/refresh');

const positiveId = (message) => z.coerce.number({ error: message }).int(message).positive(message);
const entryId = (req) => positiveId('Invalid option.').parse(req.params.id);

// Bodies are strict: a URL, title or provider sent by the client is refused, never stored.
const eventBody = z.strictObject({ event: z.enum(['viewed', 'dismissed', 'enrolled', 'completed'], { error: 'Choose viewed, dismissed, enrolled or completed.' }) });
const emptyBody = z.strictObject({});

const recommendations = express.Router();

recommendations.get('/', validate(z.object({ skillId: positiveId('Choose a skill.') }), 'query'), async (req, res) => {
  res.json(await service.forSkill(req.student, req.validQuery.skillId));
});

recommendations.get('/for-gaps', async (req, res) => {
  res.json({ skills: await service.forGaps(req.student) });
});

recommendations.get('/learning', async (req, res) => {
  res.json({ learning: await service.learning(req.student) });
});

recommendations.post('/:id/events', validate(eventBody), async (req, res) => {
  res.status(201).json(await service.recordEvent(req.student, entryId(req), req.body.event));
});

const certifications = express.Router();

certifications.post('/from-recommendation/:id', validate(emptyBody), async (req, res) => {
  const item = await service.addToCertifications(req.student, entryId(req));
  await refreshStudent(req.student.id, { career: true, sections: ['career_readiness'] });
  res.status(201).json({ item });
});

module.exports = { recommendations, certifications };
