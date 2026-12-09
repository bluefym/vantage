'use strict';

const { connectForScripts } = require('../src/db/connect');
const { seedCatalogue } = require('../src/db/seed');

(async () => {
  const conn = await connectForScripts();
  try {
    await seedCatalogue(conn, { log: (m) => console.log(m) });
  } finally {
    await conn.end();
  }
})().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
