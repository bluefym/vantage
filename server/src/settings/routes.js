'use strict';

const express = require('express');
const { z } = require('zod');
const { query, one } = require('../db/pool');
const { validate, badRequest, conflict } = require('../lib/http');
const { toCsv } = require('../lib/util');
const rules = require('../auth/rules');
const authService = require('../auth/service');
const tokens = require('../auth/tokens');
const { refreshStudent } = require('../students/refresh');

const router = express.Router();

function settingsView(s) {
  return {
    account: { name: s.name, username: s.username, email: s.email },
    theme: s.theme,
    design_theme: s.design_theme,
    attendance_target: Number(s.attendance_target),
    lyra: { response_length: s.lyra_response_length, cards_expanded: Boolean(s.lyra_cards_expanded) },
    recommendations_paid_first: Boolean(s.recommendations_paid_first),
    target_role_id: s.target_role_id,
  };
}

async function reload(studentId) {
  return one(
    `SELECT s.*, u.name, u.username, u.email, u.design_theme FROM students s JOIN users u ON u.id = s.user_id WHERE s.id = ?`,
    [studentId],
  );
}

router.get('/', (req, res) => {
  res.json(settingsView(req.student));
});

router.patch(
  '/account',
  validate(z.object({ name: rules.name.optional(), username: rules.username.optional(), email: rules.email.optional() }).refine((d) => Object.keys(d).length, 'Nothing to update.')),
  async (req, res) => {
    const { name, username, email } = req.body;
    const fields = {};
    if (username && username !== req.student.username && (await one('SELECT id FROM users WHERE username = ? AND id <> ?', [username, req.auth.userId]))) {
      fields.username = 'That username is taken.';
    }
    if (email && email !== req.student.email && (await one('SELECT id FROM users WHERE email = ? AND id <> ?', [email, req.auth.userId]))) {
      fields.email = 'An account with that email already exists.';
    }
    if (Object.keys(fields).length) throw conflict('Some details are already in use.', { fields });
    await query('UPDATE users SET name = COALESCE(?, name), username = COALESCE(?, username), email = COALESCE(?, email) WHERE id = ?', [
      name ?? null,
      username ?? null,
      email ?? null,
      req.auth.userId,
    ]);
    res.json(settingsView(await reload(req.student.id)));
  },
);

router.patch(
  '/preferences',
  validate(
    z
      .object({
        theme: z.enum(['light', 'dark']).optional(),
        design_theme: z.enum(['x', 'y', 'z']).optional(),
        attendance_target: z.coerce.number().min(50, 'Target must be between 50 and 100.').max(100, 'Target must be between 50 and 100.').optional(),
        lyra_response_length: z.enum(['short', 'detailed']).optional(),
        lyra_cards_expanded: z.boolean().optional(),
        recommendations_paid_first: z.boolean().optional(),
      })
      .refine((d) => Object.keys(d).length, 'Nothing to update.'),
  ),
  async (req, res) => {
    // The design theme belongs to the user account; every other preference is on the student profile.
    const { design_theme: designTheme, ...prefs } = req.body;
    if (designTheme) await query('UPDATE users SET design_theme = ? WHERE id = ?', [designTheme, req.auth.userId]);
    const sets = [];
    const params = [];
    for (const [k, v] of Object.entries(prefs)) {
      sets.push(`${k} = ?`);
      params.push(typeof v === 'boolean' ? (v ? 1 : 0) : v);
    }
    if (sets.length) await query(`UPDATE students SET ${sets.join(', ')} WHERE id = ?`, [...params, req.student.id]);
    if (req.body.attendance_target != null) await refreshStudent(req.student.id, { academic: true, sections: ['attendance'] });
    if (req.body.lyra_response_length) {
      // Longer or shorter cards: regenerate every section in the background.
      const { enqueue } = require('../lyra/suggestions');
      enqueue(req.student.id, require('../lyra/context').SECTIONS);
    }
    res.json(settingsView(await reload(req.student.id)));
  },
);

// ---- Export ---------------------------------------------------------------------------------

const EXPORTS = {
  academic: {
    sql: 'SELECT id, record_type, semester, subject, title, value, max_value, sgpa, cgpa, details, recorded_on, created_at, updated_at FROM academic_records WHERE student_id = ? ORDER BY semester, record_type, recorded_on',
    columns: ['id', 'record_type', 'semester', 'subject', 'title', 'value', 'max_value', 'sgpa', 'cgpa', 'details', 'recorded_on', 'created_at', 'updated_at'],
  },
  snapshots: {
    sql: 'SELECT id, semester, features, risk_score, risk_label, model_version, taken_at FROM academic_snapshots WHERE student_id = ? ORDER BY taken_at',
    columns: ['id', 'semester', 'features', 'risk_score', 'risk_label', 'model_version', 'taken_at'],
  },
  projects: { sql: 'SELECT id, title, description, url, skill_ids, started_on, completed_on, created_at FROM projects WHERE student_id = ? ORDER BY id', columns: ['id', 'title', 'description', 'url', 'skill_ids', 'started_on', 'completed_on', 'created_at'] },
  certifications: {
    sql: 'SELECT c.id, c.name, c.issuer, s.name AS skill, c.issued_on, c.expires_on, c.credential_url, c.created_at FROM certifications c LEFT JOIN skill_catalogue s ON s.id = c.skill_id WHERE c.student_id = ? ORDER BY c.id',
    columns: ['id', 'name', 'issuer', 'skill', 'issued_on', 'expires_on', 'credential_url', 'created_at'],
  },
  learning: {
    sql: `SELECT e.created_at, e.event, s.name AS skill, c.provider, c.title, c.url FROM student_recommendation_events e
            JOIN certification_catalogue c ON c.id = e.certification_id JOIN skill_catalogue s ON s.id = c.skill_id
           WHERE e.student_id = ? ORDER BY e.id`,
    columns: ['created_at', 'event', 'skill', 'provider', 'title', 'url'],
  },
  project_evidence: {
    sql: `SELECT p.created_at, COALESCE(c.title, p.custom_title) AS title, c.source, p.status, p.evidence_url, p.completed_at,
                 (SELECT GROUP_CONCAT(s.name ORDER BY s.name SEPARATOR '; ') FROM student_project_skills k JOIN skill_catalogue s ON s.id = k.skill_id WHERE k.student_project_id = p.id) AS skills
            FROM student_projects p LEFT JOIN project_catalogue c ON c.id = p.project_id WHERE p.student_id = ? ORDER BY p.id`,
    columns: ['created_at', 'title', 'source', 'status', 'evidence_url', 'completed_at', 'skills'],
  },
  internships: { sql: 'SELECT id, organisation, role_title, description, start_date, end_date, created_at FROM internships WHERE student_id = ? ORDER BY start_date', columns: ['id', 'organisation', 'role_title', 'description', 'start_date', 'end_date', 'created_at'] },
  assessments: {
    sql: `SELECT a.id, s.name AS skill, a.status, a.question_count, a.estimated_level, a.score, a.started_at, a.finished_at
            FROM assessment_attempts a JOIN skill_catalogue s ON s.id = a.skill_id WHERE a.student_id = ? ORDER BY a.id`,
    columns: ['id', 'skill', 'status', 'question_count', 'estimated_level', 'score', 'started_at', 'finished_at'],
  },
  skills: {
    sql: `SELECT s.name AS skill, ss.proficiency, ss.level, ss.updated_at FROM student_skills ss JOIN skill_catalogue s ON s.id = ss.skill_id WHERE ss.student_id = ? ORDER BY s.name`,
    columns: ['skill', 'proficiency', 'level', 'updated_at'],
  },
  readiness: {
    sql: `SELECT rs.taken_at, r.name AS role, rs.readiness_score, rs.extra_component FROM readiness_snapshots rs JOIN target_roles r ON r.id = rs.role_id WHERE rs.student_id = ? ORDER BY rs.taken_at`,
    columns: ['taken_at', 'role', 'readiness_score', 'extra_component'],
  },
  lyra_chat: { sql: 'SELECT created_at, role, content FROM lyra_messages WHERE student_id = ? ORDER BY created_at', columns: ['created_at', 'role', 'content'] },
};

router.get('/export', async (req, res) => {
  const dataset = String(req.query.dataset || '');
  const def = EXPORTS[dataset];
  if (!def) throw badRequest(`Choose one of: ${Object.keys(EXPORTS).join(', ')}.`);
  const rows = await query(def.sql, [req.student.id]);
  const stamp = new Date().toISOString().slice(0, 10);
  res.type('text/csv').attachment(`vantage-${dataset}-${stamp}.csv`).send(toCsv(rows, def.columns));
});

router.get('/export/datasets', (_req, res) => {
  res.json({ datasets: Object.keys(EXPORTS) });
});

// ---- Delete account -------------------------------------------------------------------------

router.post(
  '/delete-account',
  validate(z.object({ password: z.string().min(1, 'Enter your password.'), confirmation: z.string() })),
  async (req, res) => {
    if (req.body.confirmation !== 'DELETE') throw badRequest('Check the highlighted fields.', { fields: { confirmation: 'Type DELETE to confirm.' } });
    if (!(await authService.verifyPassword(req.auth.userId, req.body.password))) {
      throw badRequest('Check the highlighted fields.', { fields: { password: 'Password is incorrect.' } });
    }
    // Every student-owned table cascades from users -> students.
    await query('DELETE FROM login_attempts WHERE identifier IN (?, ?, ?)', [`user:${req.auth.userId}`, `id:${req.student.username}`, `id:${req.student.email}`]);
    await query('DELETE FROM users WHERE id = ?', [req.auth.userId]);
    tokens.clearRefreshCookie(res);
    res.status(204).end();
  },
);

module.exports = router;
