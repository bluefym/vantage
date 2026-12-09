'use strict';

// Calls the Python ML service. Trained models are the default; if the service cannot be
// reached the same documented rules run here, so predictions are never missing.

const rules = require('./rules');

const TIMEOUT_MS = Number(process.env.ML_TIMEOUT_MS || 4000);

async function post(path, body) {
  const base = (process.env.ML_SERVICE_URL || 'http://localhost:8000').replace(/\/$/, '');
  const res = await fetch(`${base}${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`ML service ${path} returned ${res.status}`);
  return res.json();
}

async function withFallback(path, body, fallback) {
  try {
    const out = await post(path, body);
    if (typeof out.score !== 'number' || !out.label) throw new Error('bad response');
    return out;
  } catch (err) {
    if (process.env.NODE_ENV !== 'test') console.warn(`[ml] ${path} unavailable (${err.message}); using rules`);
    return { ...fallback(), model_version: 'rules-local', source: 'rules' };
  }
}

const predictRisk = (features) => withFallback('/predict/risk', { features }, () => rules.riskRule(features));

const predictSkillGap = (features) => withFallback('/predict/skill-gap', { features }, () => rules.readinessRule(features));

const predictTrend = (series, side) => withFallback('/predict/trend', { series, side }, () => rules.trendRule(series));

module.exports = { predictRisk, predictSkillGap, predictTrend };
