// Answers API calls from mock data when VITE_MOCK=1. Responses match the Express API shapes.
import { CATALOGUE } from './recommendations';
import { PROJECTS } from './projects';
import { LEVEL_TARGET, ROLES, SKILLS, createStore, suggestionFor } from './data';

let store = createStore();
export const resetMockStore = () => {
  store = createStore();
};

class MockError extends Error {
  constructor(status, message, body = {}) {
    super(message);
    this.status = status;
    this.body = { error: message, ...body };
    this.fields = body.fields || {};
  }
}

const delay = (ms = 120) => new Promise((r) => setTimeout(r, ms));
const round = (v, d = 1) => (v == null ? null : Math.round(v * 10 ** d) / 10 ** d);
const mean = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
const role = () => ROLES.find((r) => r.id === store.roleId) || null;

// ---- Derived views --------------------------------------------------------------------------

function features() {
  const latest = Math.max(...store.records.map((r) => r.semester), 0);
  const cur = store.records.filter((r) => r.semester === latest);
  const by = (t) => cur.filter((r) => r.record_type === t);
  const pctOf = (r) => (Number(r.value) / Number(r.max_value || 100)) * 100;
  const sem = store.records.filter((r) => r.record_type === 'semester_result').sort((a, b) => a.semester - b.semester);
  const assign = by('assignment');
  return {
    latest,
    features: {
      attendance_pct: round(mean(by('attendance').map((r) => Number(r.value)))),
      avg_internal_pct: round(mean(by('internal_mark').map(pctOf))),
      assignment_completion_pct: assign.length ? round((assign.filter((r) => r.details?.completed !== false).length / assign.length) * 100, 0) : null,
      lab_avg_pct: round(mean(by('lab').map(pctOf))),
      sgpa: sem.at(-1)?.sgpa ?? null,
      cgpa: sem.at(-1)?.cgpa ?? null,
      engagement: round(mean(by('engagement').map((r) => Number(r.value)))),
    },
  };
}

function academicOverview() {
  const { latest, features: f } = features();
  const semesters = [...new Set(store.records.map((r) => r.semester))].sort((a, b) => a - b);
  const semester_trend = semesters.map((s) => {
    const rs = store.records.filter((r) => r.semester === s);
    const att = rs.filter((r) => r.record_type === 'attendance').map((r) => Number(r.value));
    const res = rs.find((r) => r.record_type === 'semester_result');
    return { semester: s, attendance_pct: round(mean(att)), sgpa: res?.sgpa ?? null, cgpa: res?.cgpa ?? null };
  });
  const subjects = {};
  store.records
    .filter((r) => r.record_type === 'internal_mark' && r.semester === latest)
    .forEach((r) => (subjects[r.subject] ||= []).push((r.value / r.max_value) * 100));
  const internals_by_subject = Object.entries(subjects)
    .map(([subject, xs]) => ({ subject, pct: round(mean(xs)) }))
    .sort((a, b) => a.pct - b.pct);
  const missing = [];
  if (f.lab_avg_pct == null) missing.push('lab_performance');
  const label = f.attendance_pct != null && f.attendance_pct < store.prefs.attendance_target ? 'watch' : 'clear';
  return {
    latest_semester: latest || null,
    attendance_target: store.prefs.attendance_target,
    features: f,
    semester_trend,
    internals_by_subject,
    lowest_subject: internals_by_subject[0] || null,
    missing,
    risk: {
      label,
      score: label === 'watch' ? 0.42 : 0.18,
      trend_label: 'declining',
      taken_at: new Date().toISOString(),
      top_features: [
        { feature: 'attendance_pct', value: f.attendance_pct },
        { feature: 'avg_internal_pct', value: f.avg_internal_pct },
        { feature: 'attendance_delta', value: -6.5 },
      ],
    },
  };
}

function requiredSkills() {
  const r = role();
  if (!r) return [];
  return r.requirements
    .map((q) => {
      const s = store.scores[q.skill_id];
      const target = LEVEL_TARGET[q.required_level];
      const proficiency = s?.score ?? 0;
      const level = proficiency >= 85 ? 'advanced' : proficiency >= 65 ? 'intermediate' : proficiency >= 40 ? 'beginner' : null;
      return { skill_id: q.skill_id, name: q.name, required_level: q.required_level, target_proficiency: target, proficiency, assessed: Boolean(s), current_level: level, gap: Math.max(0, target - proficiency), met: proficiency >= target };
    })
    .sort((a, b) => b.gap - a.gap);
}

function extraSkills() {
  return store.extras.map((e) => ({ skill_id: e.skill_id, name: SKILLS[e.skill_id].name, category: SKILLS[e.skill_id].category, target_level: e.target_level, target_proficiency: LEVEL_TARGET[e.target_level], proficiency: store.scores[e.skill_id]?.score ?? 0, assessed: Boolean(store.scores[e.skill_id]) }));
}

// ---- Learning options: same order and rules as server/src/recommendations/service.js ---------

const LEVELS = ['beginner', 'intermediate', 'advanced'];
const paidKind = (e) => e.pricing === 'paid';
const learningStatus = (id) => (store.learning[id]?.completed ? 'completed' : store.learning[id]?.enrolled ? 'enrolled' : null);
const inCertifications = (id) => store.certifications.some((c) => c.recommendation_id === id);

function targetSkills() {
  const level = (p) => (p >= 85 ? 'advanced' : p >= 65 ? 'intermediate' : p >= 40 ? 'beginner' : null);
  const extras = extraSkills().map((s) => ({ ...s, current_level: level(s.proficiency), gap: Math.max(0, s.target_proficiency - s.proficiency) }));
  return [...requiredSkills(), ...extras].sort((a, b) => b.gap - a.gap);
}

function optionsFor(skill) {
  const at = Math.max(0, LEVELS.indexOf(skill.current_level));
  const all = CATALOGUE.filter((e) => e.skill_id === skill.skill_id);
  const key = (e) => {
    const steps = LEVELS.indexOf(e.level) - at;
    return [steps === 0 || steps === 1 ? 0 : 1, paidKind(e) === store.prefs.recommendations_paid_first ? 0 : 1, Math.abs(steps), e.estimated_hours ?? Infinity, e.id];
  };
  const recommendations = all
    .filter((e) => !store.learning[e.id]?.dismissed)
    .map((e) => ({ ...e, status: learningStatus(e.id) }))
    .sort((a, b) => {
      const [x, y] = [key(a), key(b)];
      const i = x.findIndex((v, n) => v !== y[n]);
      return x[i] < y[i] ? -1 : 1;
    });
  const open = recommendations.filter((e) => e.status !== 'completed');
  const top = open.length ? [open[0], open.slice(1).find((e) => paidKind(e) !== paidKind(open[0])) || open[1]].filter(Boolean) : [];
  return { skill: { skill_id: skill.skill_id, name: skill.name, assessed: skill.assessed, current_level: skill.current_level, gap: skill.gap }, recommendations, top, reviewed_count: all.length };
}

function requireTarget(skillId) {
  const skill = targetSkills().find((s) => s.skill_id === Number(skillId));
  if (!skill) throw new MockError(403, 'This skill is not part of your job goal or the skills you added.');
  return skill;
}

function entryFor(id) {
  const entry = CATALOGUE.find((e) => e.id === Number(id));
  if (!entry) throw new MockError(404, 'That option was not found.');
  requireTarget(entry.skill_id);
  return entry;
}

// ---- Projects: same order and rules as server/src/projects ------------------------------------

const EVIDENCE = { factor: 0.3, cap: 0.5, perSkill: 0.6, full: 1.5, max: 5 };
const OUTSIDE = 'This skill is not part of your job goal or the skills you added.';
const projectSkills = (p) =>
  Object.entries(p.weights)
    .map(([id, w]) => ({ skill_id: Number(id), name: SKILLS[id].name, weight: w }))
    .sort((a, b) => b.weight - a.weight);
const skillView = (s) => ({
  skill_id: s.skill_id,
  name: s.name,
  assessed: s.assessed,
  current_level: s.current_level,
  target_level: s.required_level || s.target_level,
  proficiency: s.proficiency,
  target_proficiency: s.target_proficiency,
  gap: s.gap,
});
const projectTargets = () => (role() ? targetSkills() : []);

function projectGroup(skill) {
  const at = Math.max(0, LEVELS.indexOf(skill.current_level));
  const key = (e) => {
    const steps = LEVELS.indexOf(e.level) - at;
    return [steps === 0 || steps === 1 ? 0 : 1, -e.weight, Math.abs(steps), e.estimated_hours, e.id];
  };
  const all = PROJECTS.filter((p) => p.weights[skill.skill_id])
    .map(({ weights, ...p }) => {
      const mine = store.studentProjects.find((x) => x.project_id === p.id);
      return { ...p, weight: weights[skill.skill_id], skills: projectSkills({ weights }), status: mine?.status ?? null, student_project_id: mine?.id ?? null };
    })
    .sort((a, b) => {
      const [x, y] = [key(a), key(b)];
      const i = x.findIndex((v, n) => v !== y[n]);
      return x[i] - y[i];
    });
  const started = (e) => e.status === 'in_progress' || e.status === 'completed';
  return { skill: skillView(skill), projects: all.filter((e) => !started(e) && !store.dismissedProjects.includes(e.id)), tracked: all.filter(started), reviewed_count: all.length };
}

function mockProject(id) {
  const p = PROJECTS.find((x) => x.id === Number(id));
  if (!p) throw new MockError(404, 'That project was not found.');
  if (!projectTargets().some((s) => p.weights[s.skill_id])) throw new MockError(403, 'This project does not practise a skill in your job goal or the skills you added.');
  return p;
}

function checkCustom(body, current = []) {
  if (body.evidence_weight > EVIDENCE.cap) throw new MockError(400, 'Choose a weight of 0.5 or less.');
  const ids = projectTargets().map((s) => s.skill_id);
  if (!(body.skill_ids || []).every((id) => ids.includes(id) || current.includes(id))) throw new MockError(403, OUTSIDE);
}

function projectEvidence() {
  const skills = projectTargets()
    .map((s) => {
      const own = store.studentProjects.filter((p) => p.status === 'completed').flatMap((p) => p.skills.filter((k) => k.skill_id === s.skill_id));
      return { skill_id: s.skill_id, name: s.name, projects: own.length, evidence: Math.min(EVIDENCE.perSkill, own.reduce((n, k) => n + k.evidence_weight * EVIDENCE.factor, 0)) };
    })
    .filter((s) => s.projects);
  return { points: round(EVIDENCE.max * Math.min(1, skills.reduce((n, s) => n + s.evidence, 0) / EVIDENCE.full)), max_points: EVIDENCE.max, skills };
}

function readiness() {
  const req = requiredSkills();
  const coverage = req.length ? (req.filter((s) => s.met).length / req.length) * 100 : 0;
  const assessed = req.filter((s) => s.assessed);
  const assessments = assessed.length ? mean(assessed.map((s) => s.proficiency)) : 0;
  const evidence = projectEvidence();
  const components = { coverage: round(coverage, 0), assessments: round(assessments, 0), projects: Math.min(100, store.projects.length * 50), certifications: Math.min(100, store.certifications.length * 50), internships: Math.min(100, store.internships.length * 100) };
  const score = round(components.coverage * 0.3 + components.assessments * 0.3 + components.projects * 0.15 + components.certifications * 0.1 + components.internships * 0.15, 0) + evidence.points;
  return { score, label: score >= 70 ? 'on_track' : score >= 45 ? 'watch' : 'risk', components, extra_component: 1.2, project_evidence: evidence, top_features: [{ feature: 'coverage', value: components.coverage }, { feature: 'certifications_n', value: store.certifications.length }] };
}

function alerts() {
  return [
    { id: 1, type: 'divergence', side: 'both', status_tone: 'divergence', title: 'Your study and skills are moving at different speeds', message: 'Study score: 58. Job readiness: 72. That is a 14-point difference.', created_at: new Date().toISOString() },
    { id: 2, type: 'early_warning', side: 'academic', status_tone: 'watch', title: 'Your recent results are moving down', message: 'Attendance this semester: 71.5%. That is 6.5 points lower than last semester.', created_at: new Date().toISOString() },
    { id: 3, type: 'lowest_subject', side: 'academic', status_tone: 'risk', title: 'Computer Networks needs attention', message: 'Internal marks: 52%. This is your lowest subject this semester.', created_at: new Date().toISOString() },
  ];
}

function me() {
  const r = role();
  return {
    user: store.user,
    student: { id: 1, target_role: r ? { id: r.id, name: r.name } : null, needs_career: !r, theme: store.prefs.theme, design_style: store.prefs.design_style, attendance_target: store.prefs.attendance_target, lyra_response_length: store.prefs.lyra_response_length, lyra_cards_expanded: store.prefs.lyra_cards_expanded },
    counts: { academic_records: store.records.length, completed_assessments: store.attempts.filter((a) => a.status === 'completed').length, projects: store.projects.length },
  };
}

function assessmentSkills() {
  const list = [
    ...(role()?.requirements || []).map((q) => ({ skill_id: q.skill_id, source: 'role_required', target_level: q.required_level })),
    ...store.extras.map((e) => ({ skill_id: e.skill_id, source: 'student_added', target_level: e.target_level })),
  ];
  return list.map((x) => {
    const s = store.scores[x.skill_id];
    const inProgress = store.attempts.find((a) => a.skill_id === x.skill_id && a.status === 'in_progress');
    return {
      ...x,
      name: SKILLS[x.skill_id].name,
      target_proficiency: LEVEL_TARGET[x.target_level],
      bank_size: 30,
      has_completed: Boolean(s),
      last_score: s?.score ?? null,
      last_finished_at: s?.at ?? null,
      attempts: store.attempts.filter((a) => a.skill_id === x.skill_id).length,
      in_progress_attempt_id: inProgress?.id ?? null,
      pending: store.pending.find((p) => p.skill_id === x.skill_id) || null,
    };
  });
}

// ---- A small adaptive session ---------------------------------------------------------------

const QUESTIONS = [
  { type: 'mcq', difficulty: 1, question: 'Which keyword declares a block-scoped variable that cannot be reassigned?', options: [{ id: 1, text: 'var' }, { id: 2, text: 'let' }, { id: 3, text: 'const' }, { id: 4, text: 'static' }], answer: 3, explanation: 'const creates a block-scoped binding that cannot be reassigned.' },
  { type: 'mcq', difficulty: 2, question: 'What does Array.prototype.map return?', options: [{ id: 1, text: 'The original array, changed in place' }, { id: 2, text: 'A new array of the callback results' }, { id: 3, text: 'The first matching element' }, { id: 4, text: 'undefined' }], answer: 2, explanation: 'map always returns a new array and leaves the original untouched.' },
  { type: 'short', difficulty: 2, question: 'In one or two sentences, what is a closure?', key_points: ['function', 'scope', 'variables'], explanation: 'A closure is a function that keeps access to the variables of the scope where it was created.' },
  { type: 'mcq', difficulty: 3, question: 'Which runs first after the current task finishes?', options: [{ id: 1, text: 'A setTimeout callback with 0 ms' }, { id: 2, text: 'A resolved promise callback' }, { id: 3, text: 'A requestAnimationFrame callback' }, { id: 4, text: 'They run in a random order' }], answer: 2, explanation: 'Promise callbacks are microtasks and run before the next macrotask such as a timer.' },
  { type: 'mcq', difficulty: 2, question: 'What does === compare?', options: [{ id: 1, text: 'Value only, after type conversion' }, { id: 2, text: 'Value and type, without conversion' }, { id: 3, text: 'Object identity only' }, { id: 4, text: 'String length' }], answer: 2, explanation: 'Strict equality compares without converting types.' },
];
const sessions = {};

function sessionState(id) {
  const s = sessions[id];
  const a = store.attempts.find((x) => x.id === id);
  const q = QUESTIONS[s.answers.length];
  const attempt = { id, skill_id: a.skill_id, skill_name: SKILLS[a.skill_id].name, status: a.status, question_count: s.answers.length, min_questions: 3, max_questions: QUESTIONS.length, score: a.score, stop_reason: a.stop_reason, estimates: s.estimates };
  if (a.status !== 'in_progress' || !q) return { attempt, question: null };
  return { attempt, question: { id: s.answers.length + 1, sequence_no: s.answers.length + 1, difficulty: q.difficulty, type: q.type, question: q.question, options: q.options } };
}

function startAttempt(skillId) {
  const id = store.nextId++;
  store.attempts.unshift({ id, skill_id: skillId, status: 'in_progress', score: null, question_count: 0, started_at: new Date().toISOString(), finished_at: null });
  sessions[id] = { answers: [], estimates: [] };
  store.pending = store.pending.filter((p) => p.skill_id !== skillId);
  return { attempt: { id } };
}

function finishAttempt(id, reason) {
  const a = store.attempts.find((x) => x.id === id);
  const s = sessions[id];
  a.status = 'completed';
  a.score = round(mean(s.answers.map((x) => x.score_fraction * 100)) ?? 0, 0);
  a.question_count = s.answers.length;
  a.finished_at = new Date().toISOString();
  a.stop_reason = reason;
  const prev = store.scores[a.skill_id];
  store.scores[a.skill_id] = { score: a.score, at: a.finished_at, attempts: (prev?.attempts || 0) + 1 };
}

function review(id) {
  const st = sessionState(id);
  const s = sessions[id];
  return {
    attempt: { ...st.attempt, finished_at: store.attempts.find((x) => x.id === id).finished_at },
    answers: s.answers.map((x, i) => ({ id: i + 1, sequence_no: i + 1, ...x.q, options: x.q.options, response: x.response, correct: x.correct, score_fraction: x.score_fraction, expected: x.q.type === 'mcq' ? { option_id: x.q.answer } : { key_points: x.q.key_points }, explanation: x.q.explanation })),
  };
}

// ---- Router ---------------------------------------------------------------------------------

export async function mockRequest(method, fullPath, body = {}) {
  await delay();
  const [path, qs] = fullPath.split('?');
  const q = Object.fromEntries(new URLSearchParams(qs || ''));
  const m = (pattern) => {
    const p = pattern.split('/');
    const s = path.split('/');
    if (p.length !== s.length) return null;
    const params = {};
    for (let i = 0; i < p.length; i += 1) {
      if (p[i].startsWith(':')) params[p[i].slice(1)] = s[i];
      else if (p[i] !== s[i]) return null;
    }
    return params;
  };
  const is = (verb, pattern) => method === verb && m(pattern);
  let p;

  // Auth
  if (is('POST', '/auth/refresh')) return store.signedIn ? { access_token: 'mock-token' } : null;
  if (is('POST', '/auth/signin') || is('POST', '/auth/signup')) {
    if (method === 'POST' && path === '/auth/signin' && body.password === 'wrong-password') throw new MockError(401, 'Username, email or password is incorrect.');
    if (method === 'POST' && path === '/auth/signin' && body.identifier === 'locked') throw new MockError(429, 'Too many sign-in attempts. Try again in 12 minutes.', { retry_at: new Date(Date.now() + 12 * 60000).toISOString() });
    store.signedIn = true;
    return { access_token: 'mock-token' };
  }
  if (is('POST', '/auth/signout')) {
    store.signedIn = false;
    return { ok: true };
  }
  if (is('GET', '/auth/availability')) {
    const taken = ['maya.k', 'admin', 'maya@example.com'];
    const key = q.username != null ? 'username' : 'email';
    return { [key]: { available: !taken.includes((q[key] || '').toLowerCase()) } };
  }
  if (is('POST', '/auth/password-reset/request')) return { message: 'If an account matches, a reset link is on its way. It expires in 30 minutes.' };
  if (is('POST', '/auth/password-reset/confirm') || is('POST', '/auth/password')) return { ok: true };
  if (is('GET', '/me')) return me();

  // Career
  if (is('GET', '/career/roles')) return { roles: ROLES };
  if (is('POST', '/career/role')) {
    store.roleId = Number(body.role_id);
    store.roleHistory.unshift({ role_name: role().name, selected_at: new Date().toISOString() });
    return { ok: true };
  }
  if (is('GET', '/career/role-history')) return { history: store.roleHistory };
  if (is('GET', '/career/overview')) {
    if (!role()) return { needs_role: true };
    const hist = [70, 52, 40, 31, 21, 10, 0].map((d, i) => ({ taken_at: new Date(Date.now() - d * 86400000).toISOString(), readiness_score: [28, 31, 33, 38, 41, 44, readiness().score][i] }));
    return { role: { id: role().id, name: role().name }, required: requiredSkills(), extra_skills: extraSkills(), readiness: readiness(), readiness_history: hist };
  }
  if (is('GET', '/career/catalogue')) {
    const reqIds = new Set((role()?.requirements || []).map((r) => r.skill_id));
    return { skills: Object.values(SKILLS).map((s) => ({ ...s, required_for_role: reqIds.has(s.id), added: store.extras.some((e) => e.skill_id === s.id) })) };
  }
  if (is('GET', '/career/extra-skills')) return { extra_skills: extraSkills() };
  if (is('POST', '/career/extra-skills')) {
    store.extras.push({ skill_id: Number(body.skill_id), target_level: body.target_level });
    return { ok: true };
  }
  if ((p = is('PATCH', '/career/extra-skills/:id'))) {
    store.extras.find((e) => e.skill_id === Number(p.id)).target_level = body.target_level;
    return { ok: true };
  }
  if ((p = is('DELETE', '/career/extra-skills/:id'))) {
    store.extras = store.extras.filter((e) => e.skill_id !== Number(p.id));
    return null;
  }
  for (const kind of ['projects', 'certifications', 'internships']) {
    if (is('GET', `/career/${kind}`)) return { [kind]: store[kind] };
    if (is('POST', `/career/${kind}`)) {
      const item = { id: store.nextId++, ...body };
      store[kind].push(item);
      return { item };
    }
    if ((p = is('PATCH', `/career/${kind}/:id`))) {
      Object.assign(store[kind].find((x) => x.id === Number(p.id)), body);
      return { ok: true };
    }
    if ((p = is('DELETE', `/career/${kind}/:id`))) {
      store[kind] = store[kind].filter((x) => x.id !== Number(p.id));
      return null;
    }
  }

  // Learning options
  if (is('GET', '/recommendations')) {
    const { top, ...rest } = optionsFor(requireTarget(q.skillId));
    return { ...rest, top_ids: top.map((e) => e.id) };
  }
  if (is('GET', '/recommendations/for-gaps')) {
    return {
      skills: targetSkills()
        .filter((s) => s.gap > 0)
        .map(optionsFor)
        .map(({ top, ...o }) => ({ ...o, recommendations: top })),
    };
  }
  if (is('GET', '/recommendations/learning')) {
    const names = new Map(targetSkills().map((s) => [s.skill_id, s.name]));
    return {
      learning: CATALOGUE.filter((e) => learningStatus(e.id) && names.has(e.skill_id))
        .map((e) => ({ ...e, skill_name: names.get(e.skill_id), is_active: true, status: learningStatus(e.id), enrolled_at: store.learning[e.id].enrolled ?? null, completed_at: store.learning[e.id].completed ?? null, in_certifications: inCertifications(e.id) }))
        .sort((a, b) => Number(Boolean(a.completed_at)) - Number(Boolean(b.completed_at))),
    };
  }
  if ((p = is('POST', '/recommendations/:id/events'))) {
    const entry = entryFor(p.id);
    if (body.event !== 'viewed') store.learning[entry.id] = { [body.event]: new Date().toISOString(), ...store.learning[entry.id] };
    return { status: learningStatus(entry.id), dismissed: Boolean(store.learning[entry.id]?.dismissed), offer_certification: body.event === 'completed' && !inCertifications(entry.id) };
  }
  if ((p = is('POST', '/certifications/from-recommendation/:id'))) {
    const entry = entryFor(p.id);
    if (learningStatus(entry.id) !== 'completed') throw new MockError(409, 'Mark this option as completed first.');
    if (inCertifications(entry.id)) throw new MockError(409, 'This is already in your certifications.');
    const item = { id: store.nextId++, name: entry.title, issuer: entry.provider, skill_id: entry.skill_id, recommendation_id: entry.id, issued_on: null, expires_on: null, credential_url: null };
    store.certifications.push(item);
    return { item };
  }

  // Projects
  if (is('GET', '/project-recommendations/focus')) return { needs_role: !role(), skills: projectTargets().filter((s) => s.gap > 0).slice(0, 3).map(skillView) };
  if (is('GET', '/project-recommendations')) {
    if (!q.skillId) return { needs_role: !role(), skills: projectTargets().map(projectGroup) };
    const skill = projectTargets().find((s) => s.skill_id === Number(q.skillId));
    if (!skill) throw new MockError(403, OUTSIDE);
    return projectGroup(skill);
  }
  if ((p = is('POST', '/project-recommendations/:id/dismiss'))) {
    store.dismissedProjects.push(mockProject(p.id).id);
    return { dismissed: true };
  }
  if (is('GET', '/student-projects')) return { projects: [...store.studentProjects].reverse(), custom_weight_cap: EVIDENCE.cap };
  if (is('POST', '/student-projects')) {
    const now = new Date().toISOString();
    let item;
    if (body.project_id) {
      const { weights, ...c } = mockProject(body.project_id);
      if (store.studentProjects.some((x) => x.project_id === c.id)) throw new MockError(409, 'This project is already in your list.');
      item = { ...c, project_id: c.id, custom: false, is_active: true, status: body.status || 'in_progress', skills: projectSkills({ weights }).map(({ weight, ...s }) => ({ ...s, evidence_weight: weight })) };
    } else {
      checkCustom(body);
      item = { title: body.custom_title, project_id: null, custom: true, is_active: null, status: body.status || 'planned', skills: body.skill_ids.map((id) => ({ skill_id: id, name: SKILLS[id].name, evidence_weight: body.evidence_weight })) };
    }
    Object.assign(item, { id: store.nextId++, evidence_url: body.evidence_url || null, created_at: now, completed_at: item.status === 'completed' ? now : null });
    store.studentProjects.push(item);
    return { project: item };
  }
  if ((p = is('PATCH', '/student-projects/:id') || is('DELETE', '/student-projects/:id'))) {
    const item = store.studentProjects.find((x) => x.id === Number(p.id));
    if (!item) throw new MockError(404, 'That project is not in your list.');
    if (method === 'DELETE') {
      store.studentProjects = store.studentProjects.filter((x) => x !== item);
      return null;
    }
    checkCustom(body, item.skills.map((s) => s.skill_id));
    if (body.custom_title) item.title = body.custom_title;
    if (body.evidence_url !== undefined) item.evidence_url = body.evidence_url || null;
    if (body.skill_ids) item.skills = body.skill_ids.map((id) => ({ skill_id: id, name: SKILLS[id].name, evidence_weight: body.evidence_weight ?? item.skills[0].evidence_weight }));
    if (body.status) {
      item.status = body.status;
      item.completed_at = body.status === 'completed' ? item.completed_at || new Date().toISOString() : null;
    }
    return { project: item };
  }

  // Academic
  if (is('GET', '/academic/overview')) return academicOverview();
  if (is('GET', '/academic/records')) return { records: [...store.records].sort((a, b) => b.semester - a.semester || String(b.recorded_on).localeCompare(String(a.recorded_on))) };
  if (is('POST', '/academic/records')) {
    const rec = { id: store.nextId++, ...body, semester: Number(body.semester), value: body.value != null ? Number(body.value) : null, max_value: body.max_value != null ? Number(body.max_value) : 100, details: body.completed != null ? { completed: body.completed } : undefined, created_at: new Date().toISOString() };
    store.records.push(rec);
    return { record: rec };
  }
  if ((p = is('PATCH', '/academic/records/:id'))) {
    const rec = store.records.find((r) => r.id === Number(p.id));
    Object.assign(rec, body, { semester: Number(body.semester) });
    return { record: rec };
  }
  if ((p = is('DELETE', '/academic/records/:id'))) {
    store.records = store.records.filter((r) => r.id !== Number(p.id));
    return null;
  }

  // Imports
  if (is('GET', '/imports')) return { imports: [{ id: 1, original_name: 'semester4-marks.xlsx', status: 'confirmed', valid_count: 18, row_count: 18, created_at: new Date(Date.now() - 90 * 86400000).toISOString(), confirmed_at: new Date(Date.now() - 90 * 86400000).toISOString() }] };
  if (is('POST', '/imports')) {
    const headers = ['Sem', 'Type', 'Subject', 'Marks', 'Out of', 'Date'];
    return {
      import: {
        id: 77,
        original_name: body?.get?.('file')?.name || 'marks.csv',
        status: 'uploaded',
        row_count: 5,
        headers,
        sample_rows: [
          ['5', 'internal_mark', 'Operating Systems', '19', '25', '2026-11-02'],
          ['5', 'internal_mark', 'Computer Networks', '14', '25', '2026-11-02'],
          ['5', 'lab', 'Networks Lab', '42', '50', '2026-11-05'],
          ['5', 'lab', 'OS Lab', '', '50', '2026-11-05'],
          ['13', 'internal_mark', 'Database Systems', '22', '25', '2026-11-03'],
        ],
        suggested_mapping: { columns: { semester: 'Sem', record_type: 'Type', subject: 'Subject', value: 'Marks', max_value: 'Out of', recorded_on: 'Date' } },
      },
    };
  }
  if ((p = is('POST', '/imports/:id/mapping'))) {
    if (!body.columns?.semester) throw new MockError(422, 'Map the semester column to continue.', { mapping_errors: { semester: 'Choose the column that holds the semester.' } });
    return {
      import: {
        status: 'validated',
        valid_count: 3,
        error_count: 2,
        preview: [
          { row: 2, record: { record_type: 'internal_mark', semester: 5, subject: 'Operating Systems', value: 19, max_value: 25 } },
          { row: 3, record: { record_type: 'internal_mark', semester: 5, subject: 'Computer Networks', value: 14, max_value: 25 } },
          { row: 4, record: { record_type: 'lab', semester: 5, subject: 'Networks Lab', value: 42, max_value: 50 } },
        ],
        errors: [
          { row: 5, field: 'value', message: 'Enter a score of 0 or more.', value: '' },
          { row: 6, field: 'semester', message: 'Semester must be from 1 to 12.', value: '13' },
        ],
      },
    };
  }
  if (is('POST', '/imports/:id/confirm')) return { inserted: 3, skipped: 0 };
  if (is('POST', '/imports/:id/cancel')) return { ok: true };
  if (is('GET', '/imports/template.csv')) throw new MockError(404, 'The template download is available when connected to the API.');

  // Dashboard, progress, actions
  if (is('GET', '/dashboard')) {
    const ov = academicOverview();
    const r = role() ? readiness() : null;
    return {
      academic: { status: ov.risk.label, score: ov.risk.score, top_features: ov.risk.top_features, trend: ov.risk.trend_label, updated_at: ov.risk.taken_at, attendance_pct: ov.features.attendance_pct, attendance_target: ov.attendance_target, cgpa: ov.features.cgpa, missing: ov.missing },
      career: role() ? { role: { id: role().id, name: role().name }, readiness_score: r.score, status: r.label } : { role: null, needs_role: true },
      alerts: alerts(),
      actions: store.actions.filter((a) => a.status === 'open'),
      weekly: { week_start: new Date(Date.now() - 3 * 86400000).toISOString(), records_added: 2, actions_done: 1, assessments_completed: [{ skill: 'TypeScript', score: 48 }], academic_composite: { change: -1.8 }, readiness: { change: 3 } },
    };
  }
  if (is('GET', '/actions')) return { actions: store.actions };
  if ((p = is('POST', '/actions/:id/done')) || (p = is('POST', '/actions/:id/undo'))) {
    store.actions.find((a) => a.id === Number(p.id)).status = path.endsWith('/done') ? 'done' : 'open';
    return { ok: true };
  }
  if (is('GET', '/progress')) {
    const r = role() ? readiness() : null;
    const req = requiredSkills();
    return {
      milestones: [
        { id: 1, title: 'Pick a job goal', kind: 'setup', status: role() ? 'done' : 'open', completed_at: role() ? new Date().toISOString() : null, target_value: null, current_value: null },
        { id: 2, title: 'Take a quiz for every skill you need', kind: 'skill_gap', status: 'open', target_value: req.length || 5, current_value: req.filter((s) => s.assessed).length },
        { id: 3, title: 'Reach a job readiness of 70', kind: 'career_evidence', status: 'open', target_value: 70, current_value: r?.score ?? 0 },
        { id: 4, title: 'Add your first project', kind: 'evidence', status: 'done', completed_at: new Date(Date.now() - 90 * 86400000).toISOString(), target_value: 1, current_value: 1 },
      ],
      pending_assessments: store.pending.map((x) => ({ ...x, name: SKILLS[x.skill_id].name, last_score: store.scores[x.skill_id]?.score ?? null, last_finished_at: store.scores[x.skill_id]?.at ?? null })),
      signals: {
        academic: { status: 'watch', trend: 'declining', top_features: academicOverview().risk.top_features, missing: ['lab_performance'] },
        career: role() ? { readiness_score: r.score, status: r.label, trend: 'improving', gaps_open: req.filter((s) => s.gap > 0).length, required: req.length } : { needs_role: true },
        alerts: alerts().slice(1),
      },
    };
  }

  // Assessments
  if (is('GET', '/assessments/skills')) return role() ? { skills: assessmentSkills() } : { needs_role: true, skills: [] };
  if ((p = is('GET', '/assessments/skills/:id/attempts'))) return { attempts: store.attempts.filter((a) => a.skill_id === Number(p.id)) };
  if ((p = is('POST', '/assessments/skills/:id/start'))) {
    const s = store.scores[Number(p.id)];
    if (s) throw new MockError(409, 'Choose whether to retake now or later.', { requires_decision: true, last_score: s.score, last_finished_at: s.at });
    return startAttempt(Number(p.id));
  }
  if ((p = is('POST', '/assessments/skills/:id/decision'))) {
    if (body.decision === 'now') return startAttempt(Number(p.id));
    store.pending.push({ id: store.nextId++, skill_id: Number(p.id), created_at: new Date().toISOString() });
    return { pending_id: store.nextId };
  }
  if ((p = is('DELETE', '/assessments/pending/:id'))) {
    store.pending = store.pending.filter((x) => x.id !== Number(p.id));
    return null;
  }
  if ((p = is('GET', '/assessments/attempts/:id'))) {
    const id = Number(p.id);
    const a = store.attempts.find((x) => x.id === id);
    if (!a) throw new MockError(404, 'That quiz was not found.');
    if (!sessions[id]) {
      sessions[id] = { answers: QUESTIONS.slice(0, a.question_count || 3).map((q, i) => ({ q, response: q.type === 'mcq' ? (i % 2 ? q.answer : 1) : 'A function that remembers its scope.', correct: i % 2 === 1, score_fraction: i % 2 ? 1 : 0 })), estimates: [50, 55, 60] };
    }
    return a.status === 'in_progress' ? sessionState(id) : review(id);
  }
  if ((p = is('POST', '/assessments/attempts/:id/answers'))) {
    const id = Number(p.id);
    const s = sessions[id];
    const q = QUESTIONS[s.answers.length];
    let correct;
    let fraction;
    let matched = [];
    if (q.type === 'mcq') {
      correct = Number(body.response) === q.answer;
      fraction = correct ? 1 : 0;
    } else {
      const text = String(body.response).toLowerCase();
      matched = q.key_points.filter((k) => text.includes(k));
      fraction = matched.length / q.key_points.length;
      correct = fraction >= 0.67;
    }
    s.answers.push({ q, response: body.response, correct, score_fraction: fraction });
    s.estimates.push(round(mean(s.answers.map((x) => x.score_fraction * 100)), 0));
    const finished = s.answers.length >= QUESTIONS.length;
    if (finished) finishAttempt(id, 'max_questions');
    const next = sessionState(id);
    return { feedback: { correct, score_fraction: fraction, expected: q.type === 'mcq' ? { option_id: q.answer } : { key_points: q.key_points }, matched, explanation: q.explanation }, finished, ...next };
  }
  if ((p = is('POST', '/assessments/attempts/:id/finish'))) {
    finishAttempt(Number(p.id), 'student_finished');
    return sessionState(Number(p.id));
  }
  if ((p = is('POST', '/assessments/attempts/:id/abandon'))) {
    const a = store.attempts.find((x) => x.id === Number(p.id));
    a.status = 'abandoned';
    a.finished_at = new Date().toISOString();
    return null;
  }
  if (is('POST', '/assessments/attempts/:id/answers/:aid/explain')) return { text: 'The key idea is that the correct option keeps the original data unchanged. Try tracing the example line by line to see where the values differ.', generated_offline: true };

  // Lyra
  if (is('GET', '/lyra/suggestion')) return { suggestion: suggestionFor(q.section, store) };
  if (is('GET', '/lyra/chat')) return { ...store.chat, lock: { ...store.chat.lock } };
  if (is('POST', '/lyra/chat')) {
    if (store.chat.lock?.locked) throw new MockError(423, 'Chat is paused.');
    const msgs = [
      { id: store.nextId++, role: 'student', content: body.message, created_at: new Date().toISOString() },
      { id: store.nextId++, role: 'lyra', content: 'Your attendance is the clearest next step: 71.5% now, 75% target.', created_at: new Date().toISOString(), generated_offline: true },
    ];
    store.chat.messages.push(...msgs);
    return { messages: msgs };
  }
  if (is('GET', '/lyra/summaries')) return { summaries: store.summaries.filter((x) => !q.section || x.section === q.section) };
  if (is('POST', '/lyra/clear')) {
    if (body.target === 'chat') store.chat.messages = [];
    else store.summaries = [];
    return { ok: true };
  }

  // Settings
  if (is('GET', '/settings')) return { account: { name: store.user.name, username: store.user.username, email: store.user.email }, theme: store.prefs.theme, design_style: store.prefs.design_style, attendance_target: store.prefs.attendance_target, lyra: { response_length: store.prefs.lyra_response_length, cards_expanded: store.prefs.lyra_cards_expanded }, recommendations_paid_first: store.prefs.recommendations_paid_first, target_role_id: store.roleId };
  if (is('PATCH', '/settings/account')) {
    if (body.username === 'admin') throw new MockError(409, 'That username is taken.', { fields: { username: 'That username is taken.' } });
    Object.assign(store.user, body);
    return { ok: true };
  }
  if (is('PATCH', '/settings/preferences')) {
    Object.assign(store.prefs, body);
    return { ok: true };
  }
  if (is('GET', '/settings/export/datasets')) return { datasets: ['academic', 'assessments', 'projects', 'certifications', 'learning', 'project_evidence', 'internships', 'lyra_chat'] };
  if (is('GET', '/settings/export')) throw new MockError(404, 'Exports are available when connected to the API.');
  if (is('POST', '/settings/delete-account')) {
    store = { ...createStore(), signedIn: false };
    return { ok: true };
  }

  throw new MockError(404, `No mock for ${method} ${path}.`);
}
