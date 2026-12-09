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

function sendSession(res, session, status = 200) {
  tokens.setRefreshCookie(res, session.refreshToken);
  res.status(status).json({ access_token: session.accessToken });
}

router.get('/availability', availabilityLimiter, async (req, res) => {
  res.json(await service.availability({ username: req.query.username, email: req.query.email }));
});

router.post('/signup', signUpLimiter, validate(rules.signUp), async (req, res) => {
  sendSession(res, await service.signUp(req.body), 201);
});

router.post('/signin', signInLimiter, validate(rules.signIn), async (req, res) => {
  sendSession(res, await service.signIn(req.body, req.ip));
});

router.post('/refresh', async (req, res) => {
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
  const token = tokens.readCookie(req);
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

router.post('/password', requireStudent, validate(rules.passwordChange), async (req, res) => {
  await service.changePassword(req.auth.userId, req.body);
  res.json({ message: 'Password updated.' });
});

module.exports = router;
