'use strict';

// Abuse detection runs here, before any model call. The model never decides enforcement.
// Word lists live in src/config/abuse-words.json and are re-read when the file changes.

const fs = require('fs');
const path = require('path');

const FILE = process.env.LYRA_ABUSE_WORDS_FILE || path.join(__dirname, '../config/abuse-words.json');

let cache = { mtimeMs: -1, lists: null };

const LEET = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', '@': 'a', $: 's' };

function normalise(text) {
  return ` ${String(text)
    .toLowerCase()
    .replace(/[013457@$]/g, (c) => LEET[c] || c)
    .replace(/[^a-z'*\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()} `;
}

const collapse = (s) => s.replace(/(.)\1+/g, '$1');

function compileWord(w) {
  const esc = w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+');
  return new RegExp(`(^|\\s)${esc}(s|es|ed|ing)?(?=\\s|$)`);
}

function load() {
  let stat;
  try {
    stat = fs.statSync(FILE);
  } catch {
    return cache.lists || { mild: [], extreme: {} };
  }
  if (stat.mtimeMs === cache.mtimeMs && cache.lists) return cache.lists;
  const raw = JSON.parse(fs.readFileSync(FILE, 'utf8'));
  const lists = {
    mild: (raw.mild || []).map((w) => ({ plain: compileWord(w), collapsed: compileWord(collapse(w)) })),
    extreme: Object.fromEntries(
      Object.entries(raw.extreme || {}).map(([cat, def]) => [
        cat,
        {
          words: (def.words || []).map((w) => ({ plain: compileWord(w), collapsed: compileWord(collapse(w)) })),
          patterns: (def.patterns || []).map((p) => new RegExp(p)),
        },
      ]),
    ),
  };
  cache = { mtimeMs: stat.mtimeMs, lists };
  return lists;
}

/**
 * Returns { level: 'none' | 'mild' | 'extreme', category? }.
 * Category is one of: slur, sexual_insult, threat, sustained_abuse.
 */
function classify(text) {
  const lists = load();
  const n = normalise(text);
  const c = ` ${collapse(n.trim())} `;
  const hit = (w) => w.plain.test(n) || w.collapsed.test(c);
  for (const cat of ['threat', 'slur', 'sexual_insult', 'sustained_abuse']) {
    const def = lists.extreme[cat];
    if (!def) continue;
    if (def.words.some(hit) || def.patterns.some((re) => re.test(n) || re.test(c))) return { level: 'extreme', category: cat };
  }
  if (lists.mild.some(hit)) return { level: 'mild' };
  return { level: 'none' };
}

module.exports = { classify, normalise };
