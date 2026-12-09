'use strict';

// Three-step warning flow for extreme language in chat.
//   1st: message is not answered; calm reminder.
//   2nd: plainer warning that another message will limit access.
//   3rd: chat disabled for 30 days (exact restore date shown). The timer never resets during a lock.
// A warning counts toward the next step until 30 days pass without a new incident.
// Warning text never mentions academic data or wellbeing.

const { query, one } = require('../db/pool');
const { addDays } = require('../lib/util');
const T = require('../config/thresholds').lyra;

const MESSAGES = {
  1: 'I can help best when our conversation stays respectful. I am here whenever you would like to continue.',
  2: 'Please keep messages respectful. Another message like that will limit your access to chat.',
  3: (until) => `Chat is paused until ${formatDate(until)}. Suggestion cards and weekly summaries stay available in the meantime.`,
};

function formatDate(d) {
  return new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
}

async function lockState(studentId) {
  const row = await one(
    'SELECT chat_disabled_until FROM lyra_warnings WHERE student_id = ? AND chat_disabled_until > NOW() ORDER BY chat_disabled_until DESC LIMIT 1',
    [studentId],
  );
  return row ? { locked: true, restore_at: row.chat_disabled_until, restore_label: formatDate(row.chat_disabled_until) } : { locked: false };
}

// Current level of the active chain (0 = none). The chain ends when 30 days pass with no new incident.
async function activeLevel(studentId) {
  const rows = await query('SELECT level, created_at, expires_at FROM lyra_warnings WHERE student_id = ? ORDER BY created_at DESC, id DESC LIMIT 3', [studentId]);
  if (!rows.length || new Date(rows[0].expires_at) <= new Date()) return 0;
  return rows[0].level;
}

async function issue(studentId, category) {
  const level = Math.min(3, (await activeLevel(studentId)) + 1);
  const now = new Date();
  const until = level === 3 ? addDays(now, T.lockDays) : null;
  await query('INSERT INTO lyra_warnings (student_id, level, reason_category, expires_at, chat_disabled_until, created_at) VALUES (?, ?, ?, ?, ?, ?)', [
    studentId,
    level,
    category,
    addDays(now, T.warningExpiryDays),
    until,
    now,
  ]);
  return { level, message: level === 3 ? MESSAGES[3](until) : MESSAGES[level], chat_disabled_until: until };
}

module.exports = { lockState, activeLevel, issue, formatDate, MESSAGES };
