// Display helpers and the status vocabulary shared by every page.
import { STATUS_LABELS } from './labels.js';

export const STATUS = {
  risk: { label: STATUS_LABELS.risk, tone: 'risk' },
  watch: { label: STATUS_LABELS.watch, tone: 'watch' },
  clear: { label: STATUS_LABELS.onTrack, tone: 'ok' },
  on_track: { label: STATUS_LABELS.onTrack, tone: 'ok' },
  divergence: { label: STATUS_LABELS.divergence, tone: 'divergence' },
  improving: { label: 'Improving', tone: 'ok' },
  stable: { label: 'Steady', tone: 'neutral' },
  declining: { label: 'Slipping', tone: 'watch' },
};

export const statusOf = (key) => STATUS[key] || { label: key ? humanise(key) : STATUS_LABELS.none, tone: 'neutral' };

// Server vocabulary (risk, watch, clear, on_track, improving, declining, ...) onto badge statuses.
const FROM_SERVER = {
  risk: 'risk',
  watch: 'watch',
  declining: 'watch',
  clear: 'on-track',
  on_track: 'on-track',
  'on-track': 'on-track',
  ok: 'on-track',
  improving: 'on-track',
  divergence: 'divergence',
};
export const toStatus = (key) => FROM_SERVER[key] || 'neutral';

export function humanise(s) {
  const t = String(s ?? '').replace(/_/g, ' ').trim();
  return t ? t[0].toUpperCase() + t.slice(1) : '';
}

export function num(v, digits = 0) {
  if (v == null || v === '' || Number.isNaN(Number(v))) return '–';
  return Number(v).toLocaleString('en-GB', { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

export const pct = (v, digits = 0) => (v == null ? '–' : `${num(v, digits)}%`);

export function date(v, opts = { day: 'numeric', month: 'short', year: 'numeric' }) {
  if (!v) return '–';
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? '–' : d.toLocaleDateString('en-GB', opts);
}

// Academic sections as they read inside a sentence.
export const MISSING_SECTIONS = {
  attendance: 'attendance',
  internal_marks: 'internal marks',
  assignments: 'assignments',
  lab_performance: 'lab results',
  semester_results: 'semester results',
};

// A change, always with its sign.
export function signed(v, unit = '') {
  if (v == null) return '–';
  const n = Number(v);
  return `${n > 0 ? '+' : ''}${num(n, 1)}${unit}`;
}

export function relative(v) {
  if (!v) return '';
  const diff = (Date.now() - new Date(v).getTime()) / 1000;
  if (diff < 60) return 'just now';
  if (diff < 3600) return `${Math.floor(diff / 60)} min ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)} h ago`;
  if (diff < 86400 * 7) return `${Math.floor(diff / 86400)} d ago`;
  return date(v);
}

export const isoDate = (v) => (v ? new Date(v).toISOString().slice(0, 10) : '');

export const FEATURE_LABELS = {
  attendance_pct: 'Attendance',
  avg_internal_pct: 'Internal marks',
  assignment_completion_pct: 'Assignment completion',
  lab_avg_pct: 'Lab work',
  sgpa: 'SGPA',
  cgpa: 'CGPA',
  engagement: 'Engagement',
  attendance_delta: 'Attendance change',
  internal_delta: 'Internal marks change',
  sgpa_delta: 'SGPA change',
  composite: 'Study score',
  trend_label: 'Trend',
  trend_score: 'Trend strength',
  coverage: 'Skills you need, at target',
  assessment_mean: 'Quiz average',
  assessments: 'Quiz average',
  projects: 'Projects',
  projects_n: 'Projects',
  certifications: 'Certifications',
  certifications_n: 'Certifications',
  internships: 'Internships',
  internships_n: 'Internships',
  extra_component: 'Skills you added',
  mean_gap: 'Average distance to target',
  max_gap: 'Skill furthest from target',
  assessed_fraction: 'Skills with a quiz result',
  slope: 'Direction',
  last_change: 'Latest change',
  points: 'Data points',
};

export const featureLabel = (k) => FEATURE_LABELS[k] || humanise(k);

// A label inside a sentence: "Lab work" becomes "lab work", "CGPA" stays as it is.
export const midSentence = (label) => (/^[A-Z]{2}/.test(label) ? label : label[0].toLowerCase() + label.slice(1));

// The one line under a status badge. Says what the status means, with its biggest factor.
export function statusLine(status, factors) {
  if (!status) return null;
  const { label } = statusOf(status);
  const top = (factors || []).find((f) => !['points', 'trend_label', 'trend_score', 'slope', 'last_change'].includes(f.feature));
  if (toStatus(status) === 'on-track') return `${label}: your recent numbers look steady.`;
  return top ? `${label}: the biggest factor is ${midSentence(featureLabel(top.feature))}.` : `${label}: a small step this week helps.`;
}

// The number first, then the target, then one next step.
export function attendanceLine(value, target) {
  if (value == null) return null;
  const start = `Attendance this semester: ${pct(value)}.`;
  if (target == null) return start;
  return Number(value) >= Number(target) ? `${start} That meets your ${pct(target)} target.` : `${start} Your target is ${pct(target)}. Attending each class this week moves you closer.`;
}

export const STUDY_SCORE_HINT = 'Your marks, attendance and results in one number out of 100.';

export const RECORD_TYPES = {
  attendance: 'Attendance',
  internal_mark: 'Internal mark',
  assignment: 'Assignment',
  lab: 'Lab',
  semester_result: 'Semester result',
  engagement: 'Engagement',
};

export const LEVELS = ['beginner', 'intermediate', 'advanced'];
export const LEVEL_TARGET = { beginner: 40, intermediate: 65, advanced: 85 };
