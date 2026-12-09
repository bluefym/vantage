'use strict';

const fs = require('fs');
const path = require('path');

const SEEDS_DIR = path.resolve(__dirname, '../../../db/seeds');
const LEVELS = new Set(['beginner', 'intermediate', 'advanced']);

function loadCatalogue(file = path.join(SEEDS_DIR, 'catalogue.json')) {
  const data = JSON.parse(fs.readFileSync(file, 'utf8'));
  const slugs = new Set();
  for (const s of data.skills) {
    if (!s.slug || !s.name || !s.category) throw new Error(`Skill entry is incomplete: ${JSON.stringify(s)}`);
    if (slugs.has(s.slug)) throw new Error(`Duplicate skill slug in catalogue: ${s.slug}`);
    slugs.add(s.slug);
  }
  for (const role of data.roles) {
    for (const [slug, level] of role.requirements) {
      if (!slugs.has(slug)) throw new Error(`Role ${role.slug} requires unknown skill ${slug}`);
      if (!LEVELS.has(level)) throw new Error(`Role ${role.slug} has invalid level ${level} for ${slug}`);
    }
  }
  return data;
}

/**
 * Upsert the skill catalogue, target roles and role requirements.
 * Safe to run repeatedly. Requirements no longer listed for a role are removed,
 * because role_requirements is owned by this seed file.
 */
async function seedCatalogue(conn, { data = loadCatalogue(), log = () => {} } = {}) {
  await conn.beginTransaction();
  try {
    for (const s of data.skills) {
      await conn.query(
        `INSERT INTO skill_catalogue (slug, name, category, description, is_placeholder)
         VALUES (?, ?, ?, ?, ?) AS new
         ON DUPLICATE KEY UPDATE name = new.name, category = new.category,
           description = new.description, is_placeholder = new.is_placeholder`,
        [s.slug, s.name, s.category, s.description || null, s.is_placeholder ? 1 : 0],
      );
    }
    const [skillRows] = await conn.query('SELECT id, slug FROM skill_catalogue');
    const skillId = new Map(skillRows.map((r) => [r.slug, r.id]));

    for (const role of data.roles) {
      await conn.query(
        `INSERT INTO target_roles (slug, name, description) VALUES (?, ?, ?) AS new
         ON DUPLICATE KEY UPDATE name = new.name, description = new.description`,
        [role.slug, role.name, role.description || null],
      );
      const [[{ id: roleId }]] = await conn.query('SELECT id FROM target_roles WHERE slug = ?', [role.slug]);

      const keep = [];
      for (const [slug, level] of role.requirements) {
        const sid = skillId.get(slug);
        keep.push(sid);
        await conn.query(
          `INSERT INTO role_requirements (role_id, skill_id, required_level) VALUES (?, ?, ?) AS new
           ON DUPLICATE KEY UPDATE required_level = new.required_level`,
          [roleId, sid, level],
        );
      }
      await conn.query('DELETE FROM role_requirements WHERE role_id = ? AND skill_id NOT IN (?)', [roleId, keep]);
    }
    await conn.commit();
    log(`seeded ${data.skills.length} skills and ${data.roles.length} roles`);
  } catch (err) {
    await conn.rollback();
    throw err;
  }
}

module.exports = { seedCatalogue, loadCatalogue, SEEDS_DIR };
