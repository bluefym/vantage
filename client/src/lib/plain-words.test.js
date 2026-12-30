import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { parse } from '@babel/parser';
import { describe, expect, it } from 'vitest';
import { STATUS_LABELS } from '@shared/labels';

// Students see plain words. This reads every string the web app, the Android app and the API can show
// and fails on an internal name. Lower-case codes, paths and class names are not on screen.
const ROOT = path.resolve(import.meta.dirname, '../../..');
const BANNED =
  /readiness score|career readiness|academic health|academic status|academic composite|divergen|tripwire|proficien|pipeline|skill gaps?|\bgaps?\b|\bassess(ments?|ed)?\b|extra skills?|priority actions?|take it (now|later)|project recommendations|target (role|career)|at risk|self-reported|demo data|not verified/i;
const SKIP_DIRS = new Set(['node_modules', 'ui', '__tests__', 'db', 'config']);
const NOT_COPY = /^[a-z_:\-.]+$|^\S*\/|\b(SELECT|INSERT|UPDATE|DELETE|FROM)\b|(^|\s)(flex|grid|size-|text-|gap-)|^\[projects\]|^var\(|status-|^[a-z]+[A-Z]\w*$/;

const filesIn = (dir) =>
  fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true }).flatMap((e) => {
    const p = `${dir}/${e.name}`;
    if (e.isDirectory()) return SKIP_DIRS.has(e.name) ? [] : filesIn(p);
    return /\.jsx?$/.test(e.name) && !e.name.includes('.test.') ? [p] : [];
  });

function strings(file) {
  const out = [];
  const visit = (n) => {
    if (!n || typeof n !== 'object') return;
    if (Array.isArray(n)) return n.forEach(visit);
    if (!n.type || n.type === 'ImportDeclaration') return;
    if (n.type === 'JSXAttribute' && ['className', 'id', 'key'].includes(n.name.name)) return;
    const text = n.type === 'StringLiteral' ? n.value : n.type === 'JSXText' ? n.value.trim() : n.type === 'TemplateElement' ? n.value.raw : '';
    if (text && !NOT_COPY.test(text)) out.push(`${file}:${n.loc.start.line} ${text}`);
    for (const k of Object.keys(n)) if (!['loc', 'start', 'end'].includes(k) && !k.endsWith('omments')) visit(n[k]);
  };
  visit(parse(fs.readFileSync(path.join(ROOT, file), 'utf8'), { sourceType: 'unambiguous', plugins: ['jsx'] }).program);
  return out;
}

describe('words on screen', () => {
  it.each(['client/src', 'mobile/src', 'shared', 'server/src'])('%s uses the plain labels', (dir) => {
    const found = filesIn(dir).flatMap(strings).filter((s) => BANNED.test(s.replace(/^\S+ /, '')));
    expect(found).toEqual([]);
  });

  it('uses the same status words in the API and the apps', () => {
    const { STATUS } = createRequire(import.meta.url)(path.join(ROOT, 'server/src/config/labels.js'));
    expect(STATUS).toEqual({ risk: STATUS_LABELS.risk, watch: STATUS_LABELS.watch, clear: STATUS_LABELS.onTrack, on_track: STATUS_LABELS.onTrack });
  });
});
