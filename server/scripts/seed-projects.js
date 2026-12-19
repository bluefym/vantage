'use strict';

// Seed the reviewed project catalogue (idempotent). See db/seeds/README.md.
//   npm run db:seed:projects                        refuses an unreviewed catalogue
//   npm run db:seed:projects -- --allow-unreviewed  local development only

const { connectForScripts } = require('../src/db/connect');
const { seedProjects } = require('../src/db/seed-projects');

(async () => {
  const conn = await connectForScripts();
  try {
    await seedProjects(conn, { allowUnreviewed: process.argv.includes('--allow-unreviewed'), log: (m) => console.log(m) });
  } finally {
    await conn.end();
  }
})().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
