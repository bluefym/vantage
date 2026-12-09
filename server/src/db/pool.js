'use strict';

const mysql = require('mysql2/promise');
const { loadEnv, parseDatabaseUrl } = require('./env');

let pool;

function getPool() {
  if (pool) return pool;
  loadEnv();
  const cfg = parseDatabaseUrl(process.env.DATABASE_URL);
  pool = mysql.createPool({
    ...cfg,
    connectionLimit: Number(process.env.DB_POOL_SIZE || 10),
    waitForConnections: true,
    dateStrings: false,
    timezone: 'Z',
    decimalNumbers: true,
    supportBigNumbers: true,
  });
  return pool;
}

async function query(sql, params) {
  const [rows] = await getPool().query(sql, params);
  return rows;
}

async function one(sql, params) {
  const rows = await query(sql, params);
  return rows[0] || null;
}

// Run fn(conn) inside a transaction; conn has the same query/one helpers.
async function tx(fn) {
  const conn = await getPool().getConnection();
  const helpers = {
    query: async (sql, params) => (await conn.query(sql, params))[0],
    one: async (sql, params) => (await conn.query(sql, params))[0][0] || null,
  };
  try {
    await conn.beginTransaction();
    const result = await fn(helpers);
    await conn.commit();
    return result;
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

async function close() {
  if (pool) await pool.end();
  pool = undefined;
}

// mysql2 returns JSON columns parsed already; this guards rows that came back as strings.
function json(value, fallback = null) {
  if (value == null) return fallback;
  if (typeof value === 'string') {
    try {
      return JSON.parse(value);
    } catch {
      return fallback;
    }
  }
  return value;
}

module.exports = { getPool, query, one, tx, close, json };
