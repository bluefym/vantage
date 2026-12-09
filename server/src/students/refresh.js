'use strict';

// After a write: save snapshots, recompute signals, then tell Lyra which sections changed.
// Runs are serialised per student so overlapping saves cannot interleave.

const { one } = require('../db/pool');
const academic = require('../academic/service');
const career = require('../career/service');
const signals = require('./signals');
const { dataChanged } = require('../lib/events');

const chains = new Map();

async function loadStudent(studentId) {
  return one('SELECT * FROM students WHERE id = ?', [studentId]);
}

async function run(studentId, { academic: doAcademic = false, career: doCareer = false, sections = [] }) {
  const student = await loadStudent(studentId);
  if (!student) return;
  if (doAcademic) await academic.saveSnapshot(studentId);
  if (doCareer) await career.saveReadinessSnapshot(student);
  await signals.refresh(student);
  if (sections.length) dataChanged(studentId, sections);
}

function refreshStudent(studentId, opts) {
  const prev = chains.get(studentId) || Promise.resolve();
  const next = prev.catch(() => {}).then(() => run(studentId, opts));
  chains.set(studentId, next);
  next.finally(() => {
    if (chains.get(studentId) === next) chains.delete(studentId);
  }).catch(() => {});
  return next;
}

module.exports = { refreshStudent };
