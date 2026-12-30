'use strict';

const { verifyAccess } = require('./tokens');
const { one } = require('../db/pool');
const { unauthorized } = require('../lib/http');

// Verifies the access token and loads the caller's own student row.
// Every student route sits behind this, and every query filters by req.student.id,
// so a student can only ever read or write their own records.
async function requireStudent(req, _res, next) {
  const header = req.headers.authorization || '';
  const m = /^Bearer (.+)$/.exec(header);
  if (!m) return next(unauthorized());
  let claims;
  try {
    claims = verifyAccess(m[1]);
  } catch {
    return next(unauthorized('Your session has expired.'));
  }
  const student = await one(
    `SELECT s.*, u.name, u.username, u.email, u.design_style, u.created_at AS user_created_at, u.last_login_at
       FROM students s JOIN users u ON u.id = s.user_id
      WHERE s.id = ? AND s.user_id = ?`,
    [claims.studentId, claims.userId],
  );
  if (!student) return next(unauthorized('Your session has ended. Sign in again.'));
  req.auth = claims;
  req.student = student;
  next();
}

module.exports = { requireStudent };
