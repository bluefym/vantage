'use strict';

const path = require('path');
const fs = require('fs');
const express = require('express');
const { errorHandler, notFound } = require('./lib/http');
const { precompressed, gzipJson, cacheFor } = require('./lib/compress');
const { requireStudent } = require('./auth/middleware');

function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', process.env.TRUST_PROXY === 'true' ? 1 : false);

  app.use((req, res, next) => {
    res.set({
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'same-origin',
      'X-Frame-Options': 'DENY',
    });
    next();
  });
  app.use(express.json({ limit: '200kb' }));

  app.get('/api/health', (_req, res) => res.json({ ok: true }));

  app.use('/api/auth', require('./auth/routes'));

  // Everything below is student-scoped: requireStudent loads the caller's own student row,
  // and every handler filters by req.student.id.
  const student = express.Router();
  student.use(requireStudent, gzipJson);
  student.use('/', require('./students/routes'));
  student.use('/academic', require('./academic/routes'));
  student.use('/imports', require('./imports/routes'));
  student.use('/career', require('./career/routes'));
  student.use('/recommendations', require('./recommendations/routes').recommendations);
  student.use('/certifications', require('./recommendations/routes').certifications);
  student.use('/project-recommendations', require('./projects/routes').recommendations);
  student.use('/student-projects', require('./projects/routes').studentProjects);
  student.use('/assessments', require('./assessments/routes'));
  student.use('/lyra', require('./lyra/routes'));
  student.use('/settings', require('./settings/routes'));
  app.use('/api', student);

  app.use('/api', (_req, _res, next) => next(notFound('No such endpoint.')));

  // Serve the built client in production.
  const dist = path.resolve(__dirname, '../../client/dist');
  if (fs.existsSync(dist)) {
    app.use(precompressed(dist));
    app.use(express.static(dist, { index: false, cacheControl: false, setHeaders: (res, file) => res.set('Cache-Control', cacheFor(file.slice(dist.length).replace(/\\/g, '/'))) }));
    // A build file from an older version is gone: say so, rather than answering with the page.
    app.use('/assets', (_req, res) => res.status(404).end());
    app.get(/^\/(?!api\/).*/, (_req, res) => res.sendFile(path.join(dist, 'index.html')));
  }

  app.use(errorHandler);
  return app;
}

module.exports = { createApp };
