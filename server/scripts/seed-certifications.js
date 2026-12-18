'use strict';

// Seed the reviewed course and certification catalogue (idempotent). See db/seeds/README.md.
//   npm run db:seed:certifications                        refuses an unreviewed catalogue
//   npm run db:seed:certifications -- --allow-unreviewed  local development only

const { connectForScripts } = require('../src/db/connect');
const { seedCertifications } = require('../src/db/seed-certifications');

(async () => {
  const conn = await connectForScripts();
  try {
    await seedCertifications(conn, { allowUnreviewed: process.argv.includes('--allow-unreviewed'), log: (m) => console.log(m) });
  } finally {
    await conn.end();
  }
})().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
