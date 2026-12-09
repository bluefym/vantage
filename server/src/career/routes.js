'use strict';

const express = require('express');
const { z } = require('zod');
const service = require('./service');
const { query, one } = require('../db/pool');
const { validate, notFound, badRequest } = require('../lib/http');
const { refreshStudent } = require('../students/refresh');

const router = express.Router();
const CAREER_SECTIONS = ['skill_gap', 'career_readiness'];
const level = z.enum(['beginner', 'intermediate', 'advanced'], { error: 'Choose beginner, intermediate or advanced.' });

const refreshCareer = (req, sections = CAREER_SECTIONS) => refreshStudent(req.student.id, { career: true, sections });

router.get('/roles', async (_req, res) => {
  res.json({ roles: await service.listRoles() });
});

router.get('/overview', async (req, res) => {
  const s = req.student;
  if (!s.target_role_id) return res.json({ role: null, needs_role: true });
  const [role, readiness, history] = await Promise.all([service.getRole(s.target_role_id), service.readiness(s), service.readinessHistory(s.id, s.target_role_id)]);
  const { required, extras, ...score } = readiness;
  res.json({ role, required, extra_skills: extras, readiness: score, readiness_history: history });
});

router.post('/role', validate(z.object({ role_id: z.coerce.number().int().positive() })), async (req, res) => {
  const role = await service.selectRole(req.student, req.body.role_id);
  await refreshStudent(req.student.id, { career: true, sections: ['skill_gap', 'career_readiness', 'assessments'] });
  res.json({ role });
});

router.get('/role-history', async (req, res) => {
  res.json({ history: await service.roleHistory(req.student.id) });
});

router.get('/catalogue', async (req, res) => {
  res.json({ skills: await service.catalogue(req.student) });
});

router.get('/extra-skills', async (req, res) => {
  res.json({ extra_skills: await service.extraSkills(req.student) });
});

router.post('/extra-skills', validate(z.object({ skill_id: z.coerce.number().int().positive(), target_level: level })), async (req, res) => {
  const skill = await service.addExtraSkill(req.student, req.body.skill_id, req.body.target_level);
  await refreshCareer(req);
  res.status(201).json({ skill });
});

router.patch('/extra-skills/:skillId', validate(z.object({ target_level: level })), async (req, res) => {
  await service.updateExtraSkill(req.student, Number(req.params.skillId), req.body.target_level);
  await refreshCareer(req);
  res.json({ ok: true });
});

router.delete('/extra-skills/:skillId', async (req, res) => {
  await service.removeExtraSkill(req.student, Number(req.params.skillId));
  await refreshCareer(req);
  res.status(204).end();
});

router.get('/readiness-history', async (req, res) => {
  res.json({ history: await service.readinessHistory(req.student.id, req.query.all ? null : req.student.target_role_id) });
});

// ---- Evidence: projects, certifications, internships -------------------------------------

const optText = (max) => z.preprocess((v) => (v === '' ? null : v), z.string().trim().max(max).nullable().optional());
const optDate = z.preprocess((v) => (v === '' || v == null ? null : new Date(v)), z.date({ error: 'Enter a valid date.' }).nullable().optional());
const optUrl = z.preprocess((v) => (v === '' ? null : v), z.string().trim().url('Enter a full URL, starting with https://').max(500).nullable().optional());

const EVIDENCE = {
  projects: {
    schema: z
      .object({
        title: z.string().trim().min(1, 'Enter a project title.').max(160),
        description: optText(4000),
        url: optUrl,
        skill_ids: z.array(z.coerce.number().int().positive()).max(20).optional().nullable(),
        started_on: optDate,
        completed_on: optDate,
      })
      .refine((d) => !d.started_on || !d.completed_on || d.completed_on >= d.started_on, { path: ['completed_on'], message: 'Completion must be after the start date.' }),
    columns: ['title', 'description', 'url', 'skill_ids', 'started_on', 'completed_on'],
    order: 'COALESCE(completed_on, started_on, created_at) DESC',
  },
  certifications: {
    schema: z
      .object({
        name: z.string().trim().min(1, 'Enter the certification name.').max(160),
        issuer: z.string().trim().min(1, 'Enter the issuer.').max(160),
        skill_id: z.preprocess((v) => (v === '' || v == null ? null : Number(v)), z.number().int().positive().nullable().optional()),
        issued_on: optDate,
        expires_on: optDate,
        credential_url: optUrl,
      })
      .refine((d) => !d.issued_on || !d.expires_on || d.expires_on >= d.issued_on, { path: ['expires_on'], message: 'Expiry must be after the issue date.' }),
    columns: ['name', 'issuer', 'skill_id', 'issued_on', 'expires_on', 'credential_url'],
    order: 'COALESCE(issued_on, created_at) DESC',
  },
  internships: {
    schema: z
      .object({
        organisation: z.string().trim().min(1, 'Enter the organisation.').max(160),
        role_title: z.string().trim().min(1, 'Enter your role.').max(160),
        description: optText(4000),
        start_date: z.preprocess((v) => (v === '' || v == null ? undefined : new Date(v)), z.date({ error: 'Enter a start date.' })),
        end_date: optDate,
      })
      .refine((d) => !d.end_date || d.end_date >= d.start_date, { path: ['end_date'], message: 'End date must be after the start date.' }),
    columns: ['organisation', 'role_title', 'description', 'start_date', 'end_date'],
    order: 'start_date DESC',
  },
};

async function checkSkillIds(ids) {
  if (!ids?.length) return;
  const rows = await query('SELECT id FROM skill_catalogue WHERE id IN (?)', [ids]);
  if (rows.length !== new Set(ids).size) throw badRequest('Check the highlighted fields.', { fields: { skill_ids: 'Choose skills from the catalogue.' } });
}

for (const [table, def] of Object.entries(EVIDENCE)) {
  const toParams = (d) => def.columns.map((c) => (c === 'skill_ids' ? (d[c] ? JSON.stringify([...new Set(d[c])]) : null) : d[c] ?? null));
  const owned = async (studentId, id) => {
    const row = await one(`SELECT * FROM ${table} WHERE id = ? AND student_id = ?`, [Number(id), studentId]);
    if (!row) throw notFound('Record not found.');
    return row;
  };

  router.get(`/${table}`, async (req, res) => {
    res.json({ [table]: await query(`SELECT * FROM ${table} WHERE student_id = ? ORDER BY ${def.order}`, [req.student.id]) });
  });

  router.post(`/${table}`, validate(def.schema), async (req, res) => {
    await checkSkillIds(req.body.skill_ids || (req.body.skill_id ? [req.body.skill_id] : null));
    const r = await query(`INSERT INTO ${table} (student_id, ${def.columns.join(', ')}) VALUES (?, ${def.columns.map(() => '?').join(', ')})`, [req.student.id, ...toParams(req.body)]);
    await refreshCareer(req, ['career_readiness']);
    res.status(201).json({ item: await owned(req.student.id, r.insertId) });
  });

  router.patch(`/${table}/:id`, async (req, res) => {
    const existing = await owned(req.student.id, req.params.id);
    const merged = { ...existing, ...req.body };
    if (typeof merged.skill_ids === 'string') merged.skill_ids = JSON.parse(merged.skill_ids);
    const data = def.schema.parse(merged);
    await checkSkillIds(data.skill_ids || (data.skill_id ? [data.skill_id] : null));
    await query(`UPDATE ${table} SET ${def.columns.map((c) => `${c} = ?`).join(', ')} WHERE id = ? AND student_id = ?`, [...toParams(data), existing.id, req.student.id]);
    await refreshCareer(req, ['career_readiness']);
    res.json({ item: await owned(req.student.id, existing.id) });
  });

  router.delete(`/${table}/:id`, async (req, res) => {
    const existing = await owned(req.student.id, req.params.id);
    await query(`DELETE FROM ${table} WHERE id = ? AND student_id = ?`, [existing.id, req.student.id]);
    await refreshCareer(req, ['career_readiness']);
    res.status(204).end();
  });
}

module.exports = router;
