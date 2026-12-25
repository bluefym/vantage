'use strict';

const express = require('express');
const { rateLimit } = require('express-rate-limit');
const rules = require('./rules');
const service = require('./service');
const tokens = require('./tokens');
const { requireStudent } = require('./middleware');
const { validate, unauthorized } = require('../lib/http');

const router = express.Router();

const limiter = (limit, windowMinutes) =>
  rateLimit({
    windowMs: windowMinutes * 60000,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (_req, res) => res.status(429).json({ error: 'Too many requests. Wait a few minutes and try again.' }),
  });

const signInLimiter = limiter(20, 15);
const signUpLimiter = limiter(10, 60);
const resetLimiter = limiter(5, 15);
const availabilityLimiter = limiter(120, 15);

// The Android app cannot use the httpOnly cookie, so it gets the refresh token in the body.
function sendSession(res, session, { status = 200, inBody = false } = {}) {
  if (inBody) {
    res.set('Cache-Control', 'no-store');
    res.status(status).json({ access_token: session.accessToken, refresh_token: session.refreshToken });
    return;
  }
  tokens.setRefreshCookie(res, session.refreshToken);
  res.status(status).json({ access_token: session.accessToken });
}

const isApp = (req) => req.get('X-Vantage-Client') === 'android';

function bodyToken(req) {
  const t = req.body?.refresh_token;
  return typeof t === 'string' && t ? t : null;
}

router.get('/availability', availabilityLimiter, async (req, res) => {
  res.json(await service.availability({ username: req.query.username, email: req.query.email }));
});

router.post('/signup', signUpLimiter, validate(rules.signUp), async (req, res) => {
  sendSession(res, await service.signUp(req.body), { status: 201, inBody: isApp(req) });
});

router.post('/signin', signInLimiter, validate(rules.signIn), async (req, res) => {
  sendSession(res, await service.signIn(req.body, req.ip), { inBody: isApp(req) });
});

// A token goes back the way it came. The client header is ignored here: honouring it would let
// a script on the web page swap the httpOnly cookie for a token it can read.
router.post('/refresh', async (req, res) => {
  const fromBody = bodyToken(req);
  if (fromBody) {
    sendSession(res, await service.refresh(fromBody), { inBody: true });
    return;
  }
  const token = tokens.readCookie(req);
  if (!token) throw unauthorized('Sign in to continue.');
  try {
    sendSession(res, await service.refresh(token));
  } catch (err) {
    tokens.clearRefreshCookie(res);
    throw err;
  }
});

router.post('/signout', async (req, res) => {
  const token = bodyToken(req) || tokens.readCookie(req);
  if (token) await tokens.revokeRefresh(token);
  tokens.clearRefreshCookie(res);
  res.status(204).end();
});

router.post('/password-reset/request', resetLimiter, validate(rules.resetRequest), async (req, res) => {
  await service.requestPasswordReset(req.body);
  res.json({ message: 'If an account matches, a reset link is on its way to the registered email.' });
});

router.post('/password-reset/confirm', resetLimiter, validate(rules.resetConfirm), async (req, res) => {
  await service.confirmPasswordReset(req.body);
  res.json({ message: 'Password updated. Sign in with your new password.' });
});

router.post('/password', requireStudent, async (req, res) => {
  // The token only says which session to keep, and is never sent back.
  const current = bodyToken(req) || tokens.readCookie(req);
  await service.changePassword(req.auth.userId, rules.passwordChange.parse(req.body ?? {}), current);
  res.json({ message: 'Password updated.' });
});

module.exports = router;
