'use strict';

const { ZodError } = require('zod');

class HttpError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

const badRequest = (msg, details) => new HttpError(400, msg, details);
const unauthorized = (msg = 'Sign in to continue.') => new HttpError(401, msg);
const forbidden = (msg = 'You do not have access to this.') => new HttpError(403, msg);
const notFound = (msg = 'Not found.') => new HttpError(404, msg);
const conflict = (msg, details) => new HttpError(409, msg, details);

// Validate req.body / req.query with a zod schema; replaces the value with the parsed result.
function validate(schema, where = 'body') {
  return (req, _res, next) => {
    const result = schema.safeParse(req[where] ?? {});
    if (!result.success) return next(result.error);
    if (where === 'query') req.validQuery = result.data;
    else req[where] = result.data;
    next();
  };
}

function zodDetails(err) {
  const fields = {};
  for (const issue of err.issues) {
    const key = issue.path.join('.') || '_';
    if (!fields[key]) fields[key] = issue.message;
  }
  return { fields };
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, _next) {
  if (err instanceof ZodError) {
    return res.status(400).json({ error: 'Check the highlighted fields.', ...zodDetails(err) });
  }
  if (err instanceof HttpError) {
    return res.status(err.status).json({ error: err.message, ...(err.details || {}) });
  }
  if (err && err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Request body is not valid JSON.' });
  }
  if (err && err.code === 'LIMIT_FILE_SIZE') {
    return res.status(413).json({ error: 'File is larger than the 2 MB limit.' });
  }
  if (err && err.code === 'ER_DUP_ENTRY') {
    return res.status(409).json({ error: 'That record already exists.' });
  }
  console.error(`[${req.method} ${req.originalUrl}]`, err);
  res.status(500).json({ error: 'Something went wrong on our side. Try again in a moment.' });
}

module.exports = { HttpError, badRequest, unauthorized, forbidden, notFound, conflict, validate, errorHandler };
