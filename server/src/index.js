'use strict';

const { loadEnv } = require('./db/env');
loadEnv();

const { createApp } = require('./app');
const { secrets } = require('./auth/tokens');
const { close } = require('./db/pool');
const summaries = require('./lyra/summaries');

secrets(); // fail fast if JWT secrets are missing

const port = Number(process.env.PORT || 4000);
const server = createApp().listen(port, () => console.log(`Vantage API listening on :${port}`));
const stopScheduler = process.env.LYRA_SUMMARY_JOB === 'off' ? () => {} : summaries.startScheduler();

function shutdown(signal) {
  console.log(`${signal} received, shutting down`);
  stopScheduler();
  server.close(() => close().finally(() => process.exit(0)));
  setTimeout(() => process.exit(1), 10000).unref();
}
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
