'use strict';

const path = require('path');

// Load the repository-root .env once. Variables already set in the environment win.
let loaded = false;
function loadEnv() {
  if (loaded) return;
  require('dotenv').config({ path: path.resolve(__dirname, '../../../.env') });
  loaded = true;
}

// Split a mysql:// URL into the server part and the database name.
function parseDatabaseUrl(url) {
  if (!url) throw new Error('DATABASE_URL is not set. Copy .env.example to .env and fill it in.');
  const parsed = new URL(url);
  if (parsed.protocol !== 'mysql:') throw new Error('DATABASE_URL must start with mysql://');
  const database = decodeURIComponent(parsed.pathname.replace(/^\//, ''));
  if (!database) throw new Error('DATABASE_URL must name a database, for example mysql://user:pass@host:3306/vantage');
  const host = parsed.hostname.replace(/^\[|\]$/g, '');
  return {
    host,
    port: Number(parsed.port || 3306),
    user: decodeURIComponent(parsed.username),
    password: decodeURIComponent(parsed.password),
    database,
    // MySQL 8's caching_sha2_password needs the server's RSA key on the first non-TLS login.
    // Fetching it is only safe when no network sits between client and server, so allow it on loopback only.
    // Remote servers must use TLS (configured with the API in a later step).
    // docker-compose sets DB_ALLOW_PUBLIC_KEY_RETRIEVAL=true: the API and MySQL share a private network.
    allowPublicKeyRetrieval: isLoopback(host) || process.env.DB_ALLOW_PUBLIC_KEY_RETRIEVAL === 'true',
  };
}

function isLoopback(host) {
  return host === 'localhost' || host === '::1' || /^127\./.test(host);
}

module.exports = { loadEnv, parseDatabaseUrl, isLoopback };
