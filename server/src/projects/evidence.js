'use strict';

// Evidence from completed projects: a separate, small part of readiness. It never changes an
// assessment score or the skill gap. The numbers live in config/project-evidence.json.

const fs = require('fs');
const path = require('path');
const { z } = require('zod');
const { query } = require('../db/pool');
const { round } = require('../lib/util');

const FILE = path.join(__dirname, '../config/project-evidence.json');
const schema = z.object({
  evidence_factor: z.number().positive().max(1),
  custom_weight_cap: z.number().positive().max(0.5),
  max_evidence_per_skill: z.number().positive().lt(1),
  evidence_for_full_points: z.number().positive(),
  max_points: z.number().min(0).max(100),
});

let cached = null;
let cachedAt = null;

// Re-read when the file changes. A broken edit keeps the last good values.
function config() {
  try {
    const { mtimeMs } = fs.statSync(FILE);
    if (mtimeMs !== cachedAt) {
      cachedAt = mtimeMs;
      cached = schema.parse(JSON.parse(fs.readFileSync(FILE, 'utf8')));
    }
  } catch (err) {
    if (!cached) throw err;
    console.warn('[projects] project-evidence.json was not applied:', err.message);
  }
  return cached;
}

// rows: one per completed project and skill. skillIds: the student's target skills.
function score(rows, skillIds, cfg = config()) {
  const skills = skillIds
    .map((id) => {
      const own = rows.filter((r) => r.skill_id === id);
      const total = own.reduce((sum, r) => sum + (r.custom ? Math.min(Number(r.weight), cfg.custom_weight_cap) : Number(r.weight)) * cfg.evidence_factor, 0);
      return { skill_id: id, projects: own.length, evidence: round(Math.min(total, cfg.max_evidence_per_skill), 3) };
    })
    .filter((s) => s.projects);
  const total = skills.reduce((sum, s) => sum + s.evidence, 0);
  return { points: round(cfg.max_points * Math.min(1, total / cfg.evidence_for_full_points), 1), max_points: cfg.max_points, skills };
}

async function forStudent(studentId, skillIds) {
  const rows = await query(
    `SELECT k.skill_id, k.evidence_weight AS weight, p.project_id IS NULL AS custom
       FROM student_projects p JOIN student_project_skills k ON k.student_project_id = p.id
      WHERE p.student_id = ? AND p.status = 'completed'`,
    [studentId],
  );
  return score(rows, skillIds);
}

module.exports = { config, score, forStudent };
