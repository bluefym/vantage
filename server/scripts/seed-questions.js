'use strict';

// Seed the reviewed question bank into `assessments`, keyed by bank_ref (idempotent).
//   npm run db:seed:questions                 refuses an unreviewed bank
//   npm run db:seed:questions -- --allow-unreviewed

const fs = require('fs');
const path = require('path');
const { connectForScripts } = require('../src/db/connect');

const BANK = path.resolve(__dirname, '../../synthetic/question_bank/review/bank.json');

(async () => {
  if (!fs.existsSync(BANK)) throw new Error('No bank found. Run: python synthetic/question_bank/generate_bank.py');
  const bank = JSON.parse(fs.readFileSync(BANK, 'utf8'));
  if (!bank.reviewed && !process.argv.includes('--allow-unreviewed')) {
    throw new Error('The bank has not been reviewed. Review bank.json and set "reviewed": true, or pass --allow-unreviewed.');
  }
  const conn = await connectForScripts();
  try {
    const [skills] = await conn.query('SELECT id, slug FROM skill_catalogue');
    const ids = new Map(skills.map((s) => [s.slug, s.id]));
    let n = 0;
    await conn.beginTransaction();
    for (const [slug, questions] of Object.entries(bank.skills)) {
      const skillId = ids.get(slug);
      if (!skillId) throw new Error(`Skill ${slug} is not in skill_catalogue. Run npm run db:seed first.`);
      for (const q of questions) {
        await conn.query(
          `INSERT INTO assessments (skill_id, difficulty, type, question, options, answer_key, explanation, bank_ref)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?) AS new
           ON DUPLICATE KEY UPDATE skill_id = new.skill_id, difficulty = new.difficulty, type = new.type, question = new.question,
             options = new.options, answer_key = new.answer_key, explanation = new.explanation`,
          [skillId, q.difficulty, q.type, q.question, q.options ? JSON.stringify(q.options) : null, JSON.stringify(q.answer_key), q.explanation, q.bank_ref],
        );
        n += 1;
      }
    }
    await conn.commit();
    console.log(`seeded ${n} questions for ${Object.keys(bank.skills).length} skills`);
  } catch (err) {
    await conn.rollback().catch(() => {});
    throw err;
  } finally {
    await conn.end();
  }
})().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
