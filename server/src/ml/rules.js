'use strict';

// Documented rules. They label the synthetic data, and they are the fallback when the
// ML service or a model is unavailable. Mirrored in ml/service/rules.py; keep in step.

const T = require('../config/thresholds');
const { clamp, round, slope } = require('../lib/util');

const RISK_FEATURES = [
  'attendance_pct',
  'avg_internal_pct',
  'assignment_completion_pct',
  'lab_avg_pct',
  'sgpa',
  'cgpa',
  'engagement',
  'attendance_delta',
  'internal_delta',
  'sgpa_delta',
];

function riskRule(f) {
  const pts = {};
  const add = (k, n) => (pts[k] = (pts[k] || 0) + n);
  if (f.attendance_pct != null) {
    if (f.attendance_pct < 75) add('attendance_pct', 2);
    else if (f.attendance_pct < 85) add('attendance_pct', 1);
  }
  if (f.avg_internal_pct != null) {
    if (f.avg_internal_pct < 50) add('avg_internal_pct', 2);
    else if (f.avg_internal_pct < 60) add('avg_internal_pct', 1);
  }
  if (f.assignment_completion_pct != null && f.assignment_completion_pct < 70) add('assignment_completion_pct', 1);
  if (f.lab_avg_pct != null && f.lab_avg_pct < 50) add('lab_avg_pct', 1);
  if (f.sgpa != null) {
    if (f.sgpa < 6) add('sgpa', 2);
    else if (f.sgpa < 7) add('sgpa', 1);
  }
  if (f.sgpa_delta != null && f.sgpa_delta <= -0.5) add('sgpa_delta', 1);
  if (f.attendance_delta != null && f.attendance_delta <= -5) add('attendance_delta', 1);

  const total = Object.values(pts).reduce((a, b) => a + b, 0);
  const label = total >= T.risk.labels.risk ? 'risk' : total >= T.risk.labels.watch ? 'watch' : 'clear';
  const top = Object.entries(pts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([feature, p]) => ({ feature, value: f[feature], contribution: round(p / T.risk.maxPoints, 3) }));
  return { score: round(clamp(total / T.risk.maxPoints, 0, 1), 4), label, top_features: top };
}

const SKILL_GAP_FEATURES = [
  'coverage',
  'assessment_mean',
  'projects_n',
  'certifications_n',
  'internships_n',
  'extra_component',
  'mean_gap',
  'max_gap',
  'assessed_fraction',
];

// Readiness score (0-100). Coverage = share of required skills at or above target;
// assessment_mean = mean of min(1, proficiency / target) over required skills.
function readinessRule(f) {
  const R = T.readiness;
  const parts = {
    coverage: clamp(f.coverage ?? 0, 0, 1),
    assessments: clamp(f.assessment_mean ?? 0, 0, 1),
    projects: clamp((f.projects_n ?? 0) / R.saturation.projects, 0, 1),
    certifications: clamp((f.certifications_n ?? 0) / R.saturation.certifications, 0, 1),
    internships: clamp((f.internships_n ?? 0) / R.saturation.internships, 0, 1),
  };
  const core = Object.entries(R.weights).reduce((s, [k, w]) => s + w * parts[k], 0) * 100;
  const extra = clamp(f.extra_component ?? 0, 0, R.extraMax);
  const score = round(clamp(core * R.coreShare + extra, 0, 100), 1);
  const label = score >= R.labels.onTrack ? 'on_track' : score >= R.labels.watch ? 'watch' : 'risk';
  const shortfalls = Object.entries(R.weights)
    .map(([k, w]) => ({ feature: k, value: round(parts[k] * 100, 1), contribution: round(w * (1 - parts[k]), 3) }))
    .sort((a, b) => b.contribution - a.contribution)
    .slice(0, 3);
  return { score, label, top_features: shortfalls, components: parts, core: round(core * R.coreShare, 1), extra: round(extra, 1) };
}

function trendRule(series) {
  const pts = (series || []).filter((v) => v != null).slice(-T.trend.window);
  if (pts.length < 2) return { score: 0, label: 'stable', top_features: [{ feature: 'points', value: pts.length, contribution: 0 }] };
  const s = slope(pts);
  const last = pts[pts.length - 1] - pts[pts.length - 2];
  const label = s >= T.trend.slope ? 'improving' : s <= -T.trend.slope ? 'declining' : 'stable';
  return {
    score: round(s, 3),
    label,
    top_features: [
      { feature: 'slope', value: round(s, 2), contribution: round(Math.abs(s), 3) },
      { feature: 'last_change', value: round(last, 2), contribution: round(Math.abs(last), 3) },
    ],
  };
}

module.exports = { RISK_FEATURES, SKILL_GAP_FEATURES, riskRule, readinessRule, trendRule };
