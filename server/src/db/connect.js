'use strict';

const mysql = require('mysql2/promise');
const { loadEnv, parseDatabaseUrl } = require('./env');

// Single connection for scripts (migrations, seeds). The API uses a pool, added with the server.
async function connectForScripts(url) {
  loadEnv();
  const cfg = parseDatabaseUrl(url || process.env.DATABASE_URL);
  return mysql.createConnection({
    ...cfg,
    multipleStatements: true,
    dateStrings: true,
    timezone: 'Z',
  });
}

module.exports = { connectForScripts };
