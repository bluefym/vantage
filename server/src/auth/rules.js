'use strict';

// Account field rules. client/src/lib/rules.js mirrors these; keep them in step.
const { z } = require('zod');

const USERNAME_RE = /^[A-Za-z0-9_.]{3,30}$/;
// Pragmatic email check: one @, no spaces, a dot in the domain, sensible length.
const EMAIL_RE = /^[^\s@]{1,64}@[^\s@]+\.[^\s@]{2,}$/;

const name = z.string().trim().min(1, 'Enter your full name.').max(120, 'Keep your name under 120 characters.');
const username = z
  .string()
  .trim()
  .regex(USERNAME_RE, 'Use 3 to 30 letters, numbers, underscores or dots.')
  .transform((s) => s.toLowerCase());
const email = z
  .string()
  .trim()
  .max(254, 'Email is too long.')
  .regex(EMAIL_RE, 'Enter a valid email address.')
  .transform((s) => s.toLowerCase());
const password = z
  .string()
  .min(8, 'Use at least 8 characters.')
  .refine((s) => Buffer.byteLength(s, 'utf8') <= 72, 'Use at most 72 characters.');

const signUp = z
  .object({ name, username, email, password, confirm_password: z.string() })
  .refine((d) => d.password === d.confirm_password, { path: ['confirm_password'], message: 'Passwords do not match.' });

const signIn = z.object({
  identifier: z.string().trim().min(1, 'Enter your username or email.').max(254),
  password: z.string().min(1, 'Enter your password.').max(200),
});

const resetRequest = z.object({ identifier: z.string().trim().min(1, 'Enter your username or email.').max(254) });

const resetConfirm = z
  .object({ token: z.string().min(10).max(200), password, confirm_password: z.string() })
  .refine((d) => d.password === d.confirm_password, { path: ['confirm_password'], message: 'Passwords do not match.' });

const passwordChange = z
  .object({ current_password: z.string().min(1, 'Enter your current password.'), password, confirm_password: z.string() })
  .refine((d) => d.password === d.confirm_password, { path: ['confirm_password'], message: 'Passwords do not match.' });

module.exports = { USERNAME_RE, EMAIL_RE, name, username, email, password, signUp, signIn, resetRequest, resetConfirm, passwordChange };
