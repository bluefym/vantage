'use strict';

const jwt = require('jsonwebtoken');
const { query, one } = require('../db/pool');
const { sha256, randomToken, addDays } = require('../lib/util');
const { auth: cfg } = require('../config/thresholds');
const { unauthorized } = require('../lib/http');

const COOKIE = 'vantage_rt';

function secrets() {
  const access = process.env.JWT_SECRET;
  const refresh = process.env.JWT_REFRESH_SECRET;
  if (!access || access.length < 32 || !refresh || refresh.length < 32) {
    throw new Error('JWT_SECRET and JWT_REFRESH_SECRET must be set to at least 32 characters.');
  }
  return { access, refresh };
}

function signAccess({ userId, studentId }) {
  return jwt.sign({ sid: studentId }, secrets().access, { subject: String(userId), expiresIn: cfg.accessTokenTtl, algorithm: 'HS256' });
}

function verifyAccess(token) {
  const p = jwt.verify(token, secrets().access, { algorithms: ['HS256'] });
  return { userId: Number(p.sub), studentId: Number(p.sid) };
}

// Refresh tokens are JWTs signed with JWT_REFRESH_SECRET whose jti is stored hashed,
// so each one can be rotated and revoked.
async function issueRefresh(userId) {
  const jti = randomToken(32);
  const expires = addDays(new Date(), cfg.refreshTokenDays);
  const res = await query('INSERT INTO refresh_tokens (user_id, token_hash, expires_at) VALUES (?, ?, ?)', [userId, sha256(jti), expires]);
  const token = jwt.sign({ jti }, secrets().refresh, { subject: String(userId), expiresIn: `${cfg.refreshTokenDays}d`, algorithm: 'HS256' });
  return { token, id: res.insertId, expires };
}

async function rotateRefresh(token) {
  let payload;
  try {
    payload = jwt.verify(token, secrets().refresh, { algorithms: ['HS256'] });
  } catch {
    throw unauthorized('Your session has ended. Sign in again.');
  }
  const row = await one('SELECT * FROM refresh_tokens WHERE token_hash = ?', [sha256(payload.jti)]);
  if (!row || Number(payload.sub) !== row.user_id) throw unauthorized('Your session has ended. Sign in again.');
  if (row.revoked_at) {
    // A rotated token was presented again: treat as theft and end every session for this user.
    await query('UPDATE refresh_tokens SET revoked_at = NOW() WHERE user_id = ? AND revoked_at IS NULL', [row.user_id]);
    throw unauthorized('Your session has ended. Sign in again.');
  }
  if (new Date(row.expires_at) < new Date()) throw unauthorized('Your session has ended. Sign in again.');
  const next = await issueRefresh(row.user_id);
  await query('UPDATE refresh_tokens SET revoked_at = NOW(), replaced_by = ? WHERE id = ?', [next.id, row.id]);
  return { userId: row.user_id, refresh: next };
}

async function revokeRefresh(token) {
  try {
    const payload = jwt.verify(token, secrets().refresh, { algorithms: ['HS256'], ignoreExpiration: true });
    await query('UPDATE refresh_tokens SET revoked_at = NOW() WHERE token_hash = ? AND revoked_at IS NULL', [sha256(payload.jti)]);
  } catch {
    /* already invalid */
  }
}

async function revokeAllForUser(userId) {
  await query('UPDATE refresh_tokens SET revoked_at = NOW() WHERE user_id = ? AND revoked_at IS NULL', [userId]);
}

function readCookie(req, name = COOKIE) {
  const header = req.headers.cookie || '';
  for (const part of header.split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === name) return decodeURIComponent(v.join('='));
  }
  return null;
}

function cookieAttrs(maxAgeSeconds) {
  const secure = process.env.COOKIE_SECURE === 'true' || process.env.NODE_ENV === 'production';
  return [`Path=/api/auth`, 'HttpOnly', 'SameSite=Strict', `Max-Age=${maxAgeSeconds}`, secure ? 'Secure' : null].filter(Boolean).join('; ');
}

function setRefreshCookie(res, token) {
  res.append('Set-Cookie', `${COOKIE}=${encodeURIComponent(token)}; ${cookieAttrs(cfg.refreshTokenDays * 86400)}`);
}

function clearRefreshCookie(res) {
  res.append('Set-Cookie', `${COOKIE}=; ${cookieAttrs(0)}`);
}

module.exports = {
  signAccess,
  verifyAccess,
  issueRefresh,
  rotateRefresh,
  revokeRefresh,
  revokeAllForUser,
  readCookie,
  setRefreshCookie,
  clearRefreshCookie,
  secrets,
};
