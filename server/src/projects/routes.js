'use strict';

const express = require('express');
const { z } = require('zod');
const service = require('./service');
const { config } = require('./evidence');
const { validate } = require('../lib/http');
const { refreshStudent } = require('../students/refresh');

const positiveId = (message) => z.coerce.number({ error: message }).int(message).positive(message);
const idParam = (req) => positiveId('Invalid project.').parse(req.params.id);

const status = z.enum(['planned', 'in_progress', 'completed'], { error: 'Choose planned, in progress or completed.' });
const evidenceUrl = z.preprocess(
  (v) => (v === '' ? null : v),
  z.url({ protocol: /^https?$/, error: 'Enter a full URL, starting with https://' }).max(500, 'Keep the link under 500 characters.').nullable().optional(),
);
const title = z.string({ error: 'Enter a project title.' }).trim().min(1, 'Enter a project title.').max(160, 'Keep the title under 160 characters.');
const skillIds = z.array(positiveId('Choose a skill.'), { error: 'Choose at least one skill.' }).min(1, 'Choose at least one skill.').max(20);
const weight = z.coerce.number({ error: 'Choose a weight.' }).min(0.05, 'Choose a weight of 0.05 or more.').max(1);

// Bodies are strict: a catalogue title, summary or URL sent by the client is refused, never stored.
const fromCatalogue = z.strictObject({ project_id: positiveId('Choose a project.'), status: status.default('in_progress'), evidence_url: evidenceUrl });
const custom = z.strictObject({ custom_title: title, skill_ids: skillIds, evidence_weight: weight, status: status.default('planned'), evidence_url: evidenceUrl });
const patch = z
  .strictObject({ status: status.optional(), evidence_url: evidenceUrl, custom_title: title.optional(), skill_ids: skillIds.optional(), evidence_weight: weight.optional() })
  .refine((d) => Object.values(d).some((v) => v !== undefined), 'Nothing to update.');

const refresh = (req) => refreshStudent(req.student.id, { career: true, sections: ['career_readiness'] });

const recommendations = express.Router();

recommendations.get('/focus', async (req, res) => {
  res.json(await service.focus(req.student));
});

// One skill with ?skillId=, or every target skill without it.
recommendations.get('/', validate(z.object({ skillId: positiveId('Choose a skill.').optional() }), 'query'), async (req, res) => {
  res.json(await service.recommendations(req.student, req.validQuery.skillId));
});

recommendations.post('/:id/dismiss', validate(z.strictObject({})), async (req, res) => {
  await service.dismiss(req.student, idParam(req));
  res.status(201).json({ dismissed: true });
});

const studentProjects = express.Router();

studentProjects.get('/', async (req, res) => {
  res.json({ projects: await service.list(req.student.id), custom_weight_cap: config().custom_weight_cap });
});

studentProjects.post('/', async (req, res) => {
  const body = (req.body?.project_id !== undefined ? fromCatalogue : custom).parse(req.body ?? {});
  const project = await service.create(req.student, body);
  if (project.status === 'completed') await refresh(req);
  res.status(201).json({ project });
});

studentProjects.patch('/:id', validate(patch), async (req, res) => {
  const project = await service.update(req.student, idParam(req), req.body);
  await refresh(req);
  res.json({ project });
});

studentProjects.delete('/:id', async (req, res) => {
  await service.remove(req.student, idParam(req));
  await refresh(req);
  res.status(204).end();
});

module.exports = { recommendations, studentProjects };
