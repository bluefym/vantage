'use strict';

// Lyra may say that free or paid options exist, never which ones. This finds provider names,
// course and project titles, links and prices in generated text so the caller can use the rule-based text instead.

const { catalogueTerms } = require('../recommendations/service');
const { stableStringify } = require('../lib/util');
const { providers } = require('../config/course-providers.json');

const PRICE = /[$€£₹]\s?\d|\b(?:us\$|usd|eur|gbp|inr|rs\.?)\s?\d|\b\d[\d,.]*\s?(?:usd|eur|gbp|inr|dollars?|euros?|pounds?|rupees?)\b/i;

const LINK = /https?:\/\/|\bwww\.|\b[a-z0-9-]+\.(?:com|org|dev|edu|gov)\b/gi;

const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const mentions = (text, term) => new RegExp(`(?<![\\w])${escape(term)}(?![\\w])`, 'i').test(text);

// own: the student's data the text was written from. A name that already appears there, such as a
// subject called "Statistics and probability", is theirs to see and is not a course mention.
async function courseProblems(text, own, { prices = true, links = true } = {}) {
  const source = stableStringify(own) || '';
  const terms = [...new Set([...providers, ...(await catalogueTerms())])];
  const problems = terms.some((t) => mentions(text, t) && !mentions(source, t)) ? ['course_mention'] : [];
  if (prices && PRICE.test(text)) problems.push('price');
  if (links && (text.match(LINK) || []).some((l) => !source.toLowerCase().includes(l.toLowerCase()))) problems.push('link');
  return problems;
}

module.exports = { courseProblems };
