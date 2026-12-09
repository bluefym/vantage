'use strict';

const express = require('express');
const service = require('./service');
const { parseRecord, RECORD_TYPES } = require('./schema');
const { badRequest } = require('../lib/http');
const { refreshStudent } = require('../students/refresh');
const { ACADEMIC_SECTIONS } = require('../lib/events');

const router = express.Router();

const idParam = (req) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1) throw badRequest('Invalid record id.');
  return id;
};

function parseOrThrow(body) {
  const r = parseRecord(body || {});
  if (!r.ok) throw badRequest('Check the highlighted fields.', { fields: r.errors });
  return r.row;
}

router.get('/overview', async (req, res) => {
  res.json(await service.overview(req.student));
});

router.get('/records', async (req, res) => {
  const type = req.query.type && RECORD_TYPES.includes(req.query.type) ? req.query.type : undefined;
  res.json({ records: await service.listRecords(req.student.id, { type, semester: req.query.semester }) });
});

router.post('/records', async (req, res) => {
  const row = parseOrThrow(req.body);
  const id = await service.createRecord(req.student.id, row);
  await refreshStudent(req.student.id, { academic: true, sections: ACADEMIC_SECTIONS[row.record_type] });
  res.status(201).json({ record: service.shape(await service.getOwned(req.student.id, id)) });
});

router.patch('/records/:id', async (req, res) => {
  const id = idParam(req);
  const existing = service.shape(await service.getOwned(req.student.id, id));
  const row = parseOrThrow({ ...existing, completed: existing.details?.completed, ...req.body, record_type: existing.record_type });
  const record = await service.updateRecord(req.student.id, id, row);
  await refreshStudent(req.student.id, { academic: true, sections: ACADEMIC_SECTIONS[row.record_type] });
  res.json({ record });
});

router.delete('/records/:id', async (req, res) => {
  const removed = await service.deleteRecord(req.student.id, idParam(req));
  await refreshStudent(req.student.id, { academic: true, sections: ACADEMIC_SECTIONS[removed.record_type] });
  res.status(204).end();
});

router.get('/snapshots', async (req, res) => {
  res.json({ snapshots: await service.listSnapshots(req.student.id) });
});

module.exports = router;
