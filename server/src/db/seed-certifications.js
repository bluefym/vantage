'use strict';

// Loads db/seeds/certification_catalogue.csv into certification_catalogue.
// The file owns the table: rows are upserted by (skill, provider, title), and rows no longer
// listed are retired (is_active = 0), never deleted, so learning history keeps its reference.

const fs = require('fs');
const path = require('path');
const { parseCsv } = require('../lib/util');
const { SEEDS_DIR } = require('./seed');

const CSV = path.join(SEEDS_DIR, 'certification_catalogue.csv');
const REVIEW = path.join(SEEDS_DIR, 'certification_catalogue.review.json');

const COLUMNS = ['skill', 'provider', 'title', 'url', 'pricing', 'price_text', 'certificate_type', 'level', 'estimated_hours', 'last_verified_at', 'is_active'];
const ENUMS = {
  pricing: ['free', 'paid', 'freemium'],
  certificate_type: ['none', 'completion', 'verified', 'accredited'],
  level: ['beginner', 'intermediate', 'advanced'],
  is_active: ['true', 'false'],
};
// Query parameters that mark a tracked, sponsored or affiliate link.
const TRACKING = /^(utm_.*|aff.*|ref|referral.*|irclickid|irgwc|clickid|gclid|fbclid|partner.*|ranmid|raneaid|ransiteid|tag|coupon.*)$/i;

function checkUrl(url) {
  let u;
  try {
    u = new URL(url);
  } catch {
    return 'url is not valid';
  }
  if (u.protocol !== 'https:') return 'url must start with https://';
  const bad = [...u.searchParams.keys()].find((k) => TRACKING.test(k));
  return bad ? `url carries a tracking or affiliate parameter (${bad})` : null;
}

// Parses and validates the seed file. Throws with every problem found, by line.
function loadCertifications(text = fs.readFileSync(CSV, 'utf8'), { now = new Date() } = {}) {
  const [header = [], ...lines] = parseCsv(text);
  if (header.join() !== COLUMNS.join()) throw new Error(`certification_catalogue.csv must have the columns: ${COLUMNS.join(', ')}`);
  const problems = [];
  const seen = new Set();
  const rows = lines.map((cells, i) => {
    const r = Object.fromEntries(COLUMNS.map((c, j) => [c, (cells[j] ?? '').trim()]));
    const bad = (msg) => problems.push(`row ${i + 2}: ${msg}`);
    if (cells.length !== COLUMNS.length) bad(`expected ${COLUMNS.length} columns, found ${cells.length}`);
    for (const c of COLUMNS) if (c !== 'estimated_hours' && !r[c]) bad(`${c} is empty`);
    for (const [c, allowed] of Object.entries(ENUMS)) if (r[c] && !allowed.includes(r[c])) bad(`${c} must be one of ${allowed.join(', ')}`);
    const urlProblem = r.url && checkUrl(r.url);
    if (urlProblem) bad(urlProblem);
    if (r.estimated_hours && !/^[1-9]\d*$/.test(r.estimated_hours)) bad('estimated_hours must be a whole number above 0, or blank');
    const verified = /^\d{4}-\d{2}-\d{2}$/.test(r.last_verified_at) ? new Date(`${r.last_verified_at}T00:00:00Z`) : null;
    if (r.last_verified_at && (!verified || Number.isNaN(verified.getTime()))) bad('last_verified_at must be YYYY-MM-DD');
    // A day of slack, so the local date of a check made east of UTC is accepted.
    else if (verified && verified.getTime() > now.getTime() + 86400000) bad('last_verified_at is in the future');
    const key = [r.skill, r.provider, r.title].join('|').toLowerCase();
    if (seen.has(key)) bad('duplicate skill, provider and title');
    seen.add(key);
    return { ...r, estimated_hours: r.estimated_hours ? Number(r.estimated_hours) : null, is_active: r.is_active === 'true' };
  });
  if (problems.length) throw new Error(`certification_catalogue.csv has problems:\n  ${problems.join('\n  ')}`);
  return rows;
}

function loadReview(file = REVIEW) {
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

async function seedCertifications(conn, { rows = loadCertifications(), review = loadReview(), allowUnreviewed = false, log = () => {} } = {}) {
  if (!allowUnreviewed && !(review.reviewed === true && review.reviewed_by && review.reviewed_on)) {
    throw new Error(
      'The certification catalogue has not been reviewed. Review certification_catalogue.csv, then set "reviewed", "reviewed_by" and "reviewed_on" in certification_catalogue.review.json, or pass --allow-unreviewed for local development.',
    );
  }
  const [skills] = await conn.query('SELECT id, slug FROM skill_catalogue');
  const ids = new Map(skills.map((s) => [s.slug, s.id]));
  const unknown = [...new Set(rows.map((r) => r.skill).filter((s) => !ids.has(s)))];
  if (unknown.length) throw new Error(`Not in skill_catalogue: ${unknown.join(', ')}. Run npm run db:seed first.`);

  await conn.beginTransaction();
  try {
    await conn.query('UPDATE certification_catalogue SET is_active = 0');
    for (const r of rows) {
      await conn.query(
        `INSERT INTO certification_catalogue (skill_id, provider, title, url, pricing, price_text, certificate_type, level, estimated_hours, last_verified_at, is_active)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) AS new
         ON DUPLICATE KEY UPDATE url = new.url, pricing = new.pricing, price_text = new.price_text, certificate_type = new.certificate_type,
           level = new.level, estimated_hours = new.estimated_hours, last_verified_at = new.last_verified_at, is_active = new.is_active`,
        [ids.get(r.skill), r.provider, r.title, r.url, r.pricing, r.price_text, r.certificate_type, r.level, r.estimated_hours, r.last_verified_at, r.is_active ? 1 : 0],
      );
    }
    await conn.commit();
  } catch (err) {
    await conn.rollback();
    throw err;
  }
  log(`seeded ${rows.filter((r) => r.is_active).length} active course and certification options`);
}

module.exports = { checkUrl, loadCertifications, loadReview, seedCertifications };
