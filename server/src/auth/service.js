'use strict';

const bcrypt = require('bcrypt');
const { query, one, tx } = require('../db/pool');
const { sha256, randomToken, addMinutes } = require('../lib/util');
const { auth: cfg } = require('../config/thresholds');
const { HttpError, conflict, badRequest } = require('../lib/http');
const tokens = require('./tokens');
const { sendMail } = require('./mailer');
const { USERNAME_RE, EMAIL_RE } = require('./rules');

const GENERIC_SIGNIN_ERROR = 'Incorrect username/email or password.';

// A precomputed hash so unknown identifiers take as long as known ones.
const DUMMY_HASH = bcrypt.hashSync('vantage-timing-equaliser', cfg.bcryptRounds);

async function availability({ username, email }) {
  const out = {};
  if (username != null) {
    const u = String(username).trim();
    const valid = USERNAME_RE.test(u);
    out.username = { valid, available: valid ? !(await one('SELECT id FROM users WHERE username = ?', [u.toLowerCase()])) : false };
  }
  if (email != null) {
    const e = String(email).trim();
    const valid = e.length <= 254 && EMAIL_RE.test(e);
    out.email = { valid, available: valid ? !(await one('SELECT id FROM users WHERE email = ?', [e.toLowerCase()])) : false };
  }
  return out;
}

async function signUp({ name, username, email, password }) {
  const taken = await query('SELECT username, email FROM users WHERE username = ? OR email = ?', [username, email]);
  const fields = {};
  for (const r of taken) {
    if (r.username === username) fields.username = 'That username is taken.';
    if (r.email === email) fields.email = 'An account with that email already exists.';
  }
  if (Object.keys(fields).length) throw conflict('Some details are already in use.', { fields });

  const hash = await bcrypt.hash(password, cfg.bcryptRounds);
  let ids;
  try {
    ids = await tx(async (t) => {
      const u = await t.query('INSERT INTO users (name, username, email, password_hash, last_login_at) VALUES (?, ?, ?, ?, NOW())', [name, username, email, hash]);
      const s = await t.query('INSERT INTO students (user_id) VALUES (?)', [u.insertId]);
      return { userId: u.insertId, studentId: s.insertId };
    });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      const field = /email/.test(err.message) ? 'email' : 'username';
      throw conflict('Some details are already in use.', {
        fields: { [field]: field === 'email' ? 'An account with that email already exists.' : 'That username is taken.' },
      });
    }
    throw err;
  }
  return startSession(ids);
}

async function startSession({ userId, studentId }, run) {
  const refresh = await tokens.issueRefresh(userId, run);
  return { accessToken: tokens.signAccess({ userId, studentId }), refreshToken: refresh.token };
}

function lockKey(user, identifier) {
  return user ? `user:${user.id}` : `id:${identifier.toLowerCase()}`;
}

async function lockedUntil(key) {
  const { maxFailures, windowMinutes, lockMinutes } = cfg.lockout;
  const lastOk = await one('SELECT MAX(attempted_at) AS t FROM login_attempts WHERE identifier = ? AND succeeded = 1', [key]);
  const since = new Date(Math.max(lastOk?.t ? new Date(lastOk.t).getTime() : 0, Date.now() - (windowMinutes + lockMinutes) * 60000));
  const fails = await query(
    'SELECT attempted_at FROM login_attempts WHERE identifier = ? AND succeeded = 0 AND attempted_at > ? ORDER BY attempted_at DESC LIMIT ?',
    [key, since, maxFailures],
  );
  if (fails.length < maxFailures) return null;
  const newest = new Date(fails[0].attempted_at);
  const oldest = new Date(fails[fails.length - 1].attempted_at);
  if (newest - oldest > windowMinutes * 60000) return null;
  const until = addMinutes(newest, lockMinutes);
  return until > new Date() ? until : null;
}

async function signIn({ identifier, password }, ip) {
  const id = identifier.trim().toLowerCase();
  // "@" decides the namespace: emails and usernames never collide (usernames cannot contain "@").
  const user = id.includes('@')
    ? await one('SELECT u.*, s.id AS student_id FROM users u JOIN students s ON s.user_id = u.id WHERE u.email = ?', [id])
    : await one('SELECT u.*, s.id AS student_id FROM users u JOIN students s ON s.user_id = u.id WHERE u.username = ?', [id]);

  const key = lockKey(user, id);
  const until = await lockedUntil(key);
  if (until) {
    const minutes = Math.max(1, Math.ceil((until - Date.now()) / 60000));
    throw new HttpError(429, `Too many sign-in attempts. Try again in ${minutes} minute${minutes === 1 ? '' : 's'}.`, { retry_at: until.toISOString() });
  }

  const ok = await bcrypt.compare(password, user ? user.password_hash : DUMMY_HASH);
  await query('INSERT INTO login_attempts (identifier, user_id, ip_address, succeeded) VALUES (?, ?, ?, ?)', [key, user?.id ?? null, ip || null, ok && user ? 1 : 0]);
  if (!ok || !user) throw new HttpError(401, GENERIC_SIGNIN_ERROR);

  // Locks the user row and checks the hash again, so a password change that overlaps this sign-in
  // cannot leave a session that was opened with the old password.
  return tx(async (t) => {
    const u = await t.query('UPDATE users SET last_login_at = NOW() WHERE id = ? AND password_hash = ?', [user.id, user.password_hash]);
    if (!u.affectedRows) throw new HttpError(401, GENERIC_SIGNIN_ERROR);
    return startSession({ userId: user.id, studentId: user.student_id }, t.query);
  });
}

async function refresh(token) {
  const { userId, refresh: next } = await tokens.rotateRefresh(token);
  const s = await one('SELECT id FROM students WHERE user_id = ?', [userId]);
  if (!s) throw new HttpError(401, 'Your session has ended. Sign in again.');
  return { accessToken: tokens.signAccess({ userId, studentId: s.id }), refreshToken: next.token };
}

async function requestPasswordReset({ identifier }) {
  const id = identifier.trim().toLowerCase();
  const user = await one(`SELECT id, name, email FROM users WHERE ${id.includes('@') ? 'email' : 'username'} = ?`, [id]);
  if (!user) return; // Same response either way.
  const token = randomToken(32);
  await query('INSERT INTO password_resets (user_id, token_hash, expires_at) VALUES (?, ?, ?)', [
    user.id,
    sha256(token),
    addMinutes(new Date(), cfg.passwordResetMinutes),
  ]);
  const base = (process.env.APP_URL || 'http://localhost:5173').replace(/\/$/, '');
  await sendMail({
    to: user.email,
    subject: 'Reset your Vantage password',
    text: `Hi ${user.name},\n\nUse this link to set a new password. It expires in ${cfg.passwordResetMinutes} minutes and works once.\n\n${base}/reset-password?token=${token}\n\nIf you did not ask for this, you can ignore this email.`,
  });
}

async function confirmPasswordReset({ token, password }) {
  const row = await one('SELECT * FROM password_resets WHERE token_hash = ?', [sha256(token)]);
  if (!row || row.used_at || new Date(row.expires_at) < new Date()) {
    throw badRequest('This reset link has expired or was already used. Request a new one.');
  }
  const hash = await bcrypt.hash(password, cfg.bcryptRounds);
  await tx(async (t) => {
    await t.query('UPDATE users SET password_hash = ? WHERE id = ?', [hash, row.user_id]);
    await t.query('UPDATE password_resets SET used_at = NOW() WHERE user_id = ? AND used_at IS NULL', [row.user_id]);
    await t.query('UPDATE refresh_tokens SET revoked_at = NOW() WHERE user_id = ? AND revoked_at IS NULL', [row.user_id]);
  });
}

// Signs out every other device; the session holding refreshToken carries on.
async function changePassword(userId, { current_password, password }, refreshToken) {
  const user = await one('SELECT password_hash FROM users WHERE id = ?', [userId]);
  if (!user || !(await bcrypt.compare(current_password, user.password_hash))) {
    throw badRequest('Check the highlighted fields.', { fields: { current_password: 'Current password is incorrect.' } });
  }
  const hash = await bcrypt.hash(password, cfg.bcryptRounds);
  await tx(async (t) => {
    await t.query('UPDATE users SET password_hash = ? WHERE id = ?', [hash, userId]);
    await tokens.endOtherSessions(t, userId, refreshToken);
  });
}

async function verifyPassword(userId, password) {
  const user = await one('SELECT password_hash FROM users WHERE id = ?', [userId]);
  return Boolean(user && password && (await bcrypt.compare(password, user.password_hash)));
}

module.exports = {
  availability,
  signUp,
  signIn,
  refresh,
  requestPasswordReset,
  confirmPasswordReset,
  changePassword,
  verifyPassword,
  GENERIC_SIGNIN_ERROR,
};
