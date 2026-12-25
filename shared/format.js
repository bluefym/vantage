// Display helpers and the status vocabulary shared by every page.

export const STATUS = {
  risk: { label: 'At risk', tone: 'risk' },
  watch: { label: 'Watch', tone: 'watch' },
  clear: { label: 'On track', tone: 'ok' },
  on_track: { label: 'On track', tone: 'ok' },
  divergence: { label: 'Divergence', tone: 'divergence' },
  improving: { label: 'Improving', tone: 'ok' },
  stable: { label: 'Steady', tone: 'neutral' },
  declining: { label: 'Slipping', tone: 'watch' },
};

export const statusOf = (key) => STATUS[key] || { label: key ? humanise(key) : 'No data yet', tone: 'neutral' };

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
  lab_avg_pct: 'Lab performance',
  sgpa: 'SGPA',
  cgpa: 'CGPA',
  engagement: 'Engagement',
  attendance_delta: 'Attendance change',
  internal_delta: 'Internal marks change',
  sgpa_delta: 'SGPA change',
  composite: 'Academic composite',
  trend_label: 'Trend',
  trend_score: 'Trend strength',
  coverage: 'Required skills covered',
  assessment_mean: 'Assessment average',
  assessments: 'Assessment average',
  projects: 'Projects',
  projects_n: 'Projects',
  certifications: 'Certifications',
  certifications_n: 'Certifications',
  internships: 'Internships',
  internships_n: 'Internships',
  extra_component: 'Extra skills',
  mean_gap: 'Average skill gap',
  max_gap: 'Largest skill gap',
  assessed_fraction: 'Skills assessed',
  slope: 'Direction',
  last_change: 'Latest change',
  points: 'Data points',
};

export const featureLabel = (k) => FEATURE_LABELS[k] || humanise(k);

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
