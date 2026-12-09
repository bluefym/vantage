'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const MIGRATIONS_DIR = path.resolve(__dirname, '../../../db/migrations');

const LEDGER_SQL = `
CREATE TABLE IF NOT EXISTS schema_migrations (
  id         INT UNSIGNED NOT NULL AUTO_INCREMENT,
  filename   VARCHAR(255) NOT NULL,
  checksum   CHAR(64)     NOT NULL,
  applied_at DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_at DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_schema_migrations_filename (filename)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci`;

function listMigrationFiles(dir = MIGRATIONS_DIR) {
  return fs
    .readdirSync(dir)
    .filter((f) => /^\d{3}_[a-z0-9_]+\.sql$/.test(f))
    .sort();
}

// Checksums ignore line-ending differences so a checkout on Windows matches one on Linux.
function checksum(sql) {
  return crypto.createHash('sha256').update(sql.replace(/\r\n/g, '\n')).digest('hex');
}

/**
 * Apply pending migrations in filename order.
 * `conn` must be a mysql2/promise connection opened with multipleStatements: true.
 * Throws if an already-applied migration file has been edited.
 */
async function migrate(conn, { dir = MIGRATIONS_DIR, log = () => {} } = {}) {
  await conn.query(LEDGER_SQL);
  const [rows] = await conn.query('SELECT filename, checksum FROM schema_migrations');
  const applied = new Map(rows.map((r) => [r.filename, r.checksum]));

  const files = listMigrationFiles(dir);
  for (const file of files) {
    if (!applied.has(file)) continue;
    const sum = checksum(fs.readFileSync(path.join(dir, file), 'utf8'));
    if (sum !== applied.get(file)) {
      throw new Error(`Migration ${file} was edited after it was applied. Add a new migration instead.`);
    }
  }

  const ran = [];
  for (const file of files) {
    if (applied.has(file)) continue;
    const sql = fs.readFileSync(path.join(dir, file), 'utf8');
    log(`applying ${file}`);
    try {
      await conn.query(sql);
    } catch (err) {
      err.message = `Migration ${file} failed: ${err.message}`;
      throw err;
    }
    await conn.query('INSERT INTO schema_migrations (filename, checksum) VALUES (?, ?)', [file, checksum(sql)]);
    ran.push(file);
  }
  return ran;
}

module.exports = { migrate, listMigrationFiles, checksum, MIGRATIONS_DIR };
