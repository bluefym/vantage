'use strict';

const { connectForScripts } = require('../src/db/connect');
const { migrate } = require('../src/db/migrate');

(async () => {
  const conn = await connectForScripts();
  try {
    const ran = await migrate(conn, { log: (m) => console.log(m) });
    console.log(ran.length ? `applied ${ran.length} migration(s)` : 'database is up to date');
  } finally {
    await conn.end();
  }
})().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
