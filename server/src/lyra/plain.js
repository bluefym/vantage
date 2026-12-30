'use strict';

// The model sometimes repeats internal names from the data it reads. This swaps them for the words
// the pages use, before the text is checked and stored. Answer explanations are left alone: they are
// about the subject, where a word such as "proficiency" can be part of the answer.

const SWAPS = [
  [/\bproject recommendations\b/gi, 'Projects to build'],
  [/\b(?:career|job) readiness score\b/gi, 'job readiness'],
  [/\breadiness score\b/gi, 'job readiness'],
  [/\bcareer readiness\b/gi, 'job readiness'],
  [/\bacademic health\b/gi, 'grades and attendance'],
  [/\bacademic status\b/gi, 'grades and attendance status'],
  [/\bacademic composite\b/gi, 'study score'],
  [/\bat risk\b/gi, 'in need of attention'],
  [/\brisk status\b/gi, 'status'],
  [/\btripwire alerts?\b/gi, 'things to check'],
  [/\btripwires?\b/gi, 'things to check'],
  [/\bdivergence\b/gi, 'difference in speed'],
  [/\b(?:target|chosen) (?:role|career)\b/gi, 'job goal'],
  [/\bskill gaps\b/gi, 'skills to build'],
  [/\bskill gap\b/gi, 'skill to build'],
  [/\bproficiency level\b/gi, 'level'],
  [/\bproficiency\b/gi, 'level'],
  [/\ban? (?:skill )?assessment\b/gi, 'a skill quiz'],
  [/\b(?:skill )?assessments\b/gi, 'skill quizzes'],
  [/\b(?:skill )?assessment\b/gi, 'skill quiz'],
  [/\bextra skills\b/gi, 'skills you added'],
];

// Keeps the capital at the start of a sentence.
const cased = (from, to) => (/^[A-Z]/.test(from) ? to[0].toUpperCase() + to.slice(1) : to);

const plain = (text) => SWAPS.reduce((t, [find, words]) => t.replace(find, (m) => cased(m, words)), String(text));

module.exports = { plain };
