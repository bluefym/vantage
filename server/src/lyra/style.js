'use strict';

const fs = require('fs');
const path = require('path');

const STYLE_GUIDE = fs.readFileSync(path.join(__dirname, 'style-guide.md'), 'utf8');
const STYLE_VERSION = require('crypto').createHash('sha256').update(STYLE_GUIDE).digest('hex').slice(0, 12);

const ALARM = /\b(critical(ly)?|fail(ing|ed|s|ure)?|danger(ous)?|alarm(ing)?|severe(ly)?|urgent(ly)?|crisis|terrible|worst|disaster|catastroph\w*|stress(ed|ful)?|anxi(ety|ous)|well-?being|mental health|burn(ed|t)?[ -]?out|overwhelm\w*|worr(y|ied|ying)|panic\w*|depress\w*)\b/i;

// Claims Lyra must not make.
const FORBIDDEN_CLAIMS = /\b(i('| ha)ve (updated|changed|edited|saved|deleted)|i (updated|changed|edited|saved|deleted|regraded|adjusted your score))\b/i;

function systemPrompt({ mode, words }) {
  return [
    'You are Lyra, the assistant inside Vantage, a student platform for academic health and career readiness.',
    `Follow this style guide exactly:\n\n${STYLE_GUIDE}`,
    'Use only the facts given to you. Every number you write must appear in the facts. Do not add numbers that are not there.',
    'You cannot edit, save or delete anything. Only the student edits their data.',
    mode === 'card'
      ? `Write plain text, no markdown. Two or three sentences, then a final line that begins "Next step:". At most ${words} words in total.`
      : mode === 'summary'
        ? `Write plain text, no markdown. Two or three sentences: what changed, whether it moved toward or away from the target, and one focus for next week. At most ${words} words.`
        : mode === 'explain'
          ? `Write plain text, no markdown. Explain why the expected answer is right and what the student's answer missed, in at most ${words} words. Do not mention scores.`
          : `Reply in plain text, no markdown headings. Keep replies under ${words} words unless the student asks for more detail. If the data does not answer the question, say what is missing.`,
  ].join('\n\n');
}

// Numbers in text, ignoring list markers like "1." at line starts.
function numbersIn(text) {
  return (String(text).match(/-?\d+(?:\.\d+)?/g) || []).map(Number);
}

function collectNumbers(value, out = new Set()) {
  if (value == null) return out;
  if (typeof value === 'number' && Number.isFinite(value)) {
    out.add(value);
    out.add(Math.round(value));
    out.add(Math.round(value * 10) / 10);
    out.add(Math.abs(value));
    out.add(Math.round(Math.abs(value)));
    return out;
  }
  if (typeof value === 'string') {
    for (const n of numbersIn(value)) collectNumbers(n, out);
    return out;
  }
  if (Array.isArray(value)) value.forEach((v) => collectNumbers(v, out));
  else if (typeof value === 'object') Object.values(value).forEach((v) => collectNumbers(v, out));
  return out;
}

// Returns a list of problems; empty means the text meets the guide.
function checkText(text, facts, { words }) {
  const problems = [];
  if (!text || !text.trim()) problems.push('empty');
  if (ALARM.test(text)) problems.push('alarm_word');
  if (FORBIDDEN_CLAIMS.test(text)) problems.push('edit_claim');
  if (/[\u{1F300}-\u{1FAFF}]/u.test(text)) problems.push('emoji');
  const allowed = collectNumbers(facts);
  const invented = numbersIn(text).filter((n) => !allowed.has(n) && !allowed.has(Math.abs(n)));
  if (invented.length) problems.push(`invented_numbers:${invented.join(',')}`);
  if (text.split(/\s+/).filter(Boolean).length > words * 1.25) problems.push('too_long');
  return problems;
}

// Trim to the word budget on a sentence boundary.
function fitWords(text, words) {
  const sentences = String(text).replace(/\s+/g, ' ').trim().match(/[^.!?]+[.!?]+|\S[^.!?]*$/g) || [];
  const out = [];
  let n = 0;
  for (const s of sentences) {
    const w = s.trim().split(' ').length;
    if (n + w > words && out.length) break;
    out.push(s.trim());
    n += w;
  }
  return out.join(' ');
}

module.exports = { STYLE_GUIDE, STYLE_VERSION, systemPrompt, checkText, fitWords, ALARM, collectNumbers };
