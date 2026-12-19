'use strict';

// Builds the facts Lyra may use, per section, from the student's own data only.
// The next-step link is chosen here, never by the model.

const academic = require('../academic/service');
const career = require('../career/service');
const assessments = require('../assessments/service');
const recommendations = require('../recommendations/service');
const projects = require('../projects/service');
const { round } = require('../lib/util');

const SECTIONS = ['attendance', 'internal_marks', 'assignments', 'lab_performance', 'semester_results', 'skill_gap', 'assessments', 'career_readiness'];
const ACADEMIC = new Set(SECTIONS.slice(0, 5));

const FORM = {
  attendance: { label: 'Log attendance', path: '/academic?form=attendance' },
  internal_marks: { label: 'Add internal marks', path: '/academic?form=internal_mark' },
  assignments: { label: 'Add assignment scores', path: '/academic?form=assignment' },
  lab_performance: { label: 'Add lab scores', path: '/academic?form=lab' },
  semester_results: { label: 'Add semester results', path: '/academic?form=semester_result' },
};
const CHOOSE_ROLE = { label: 'Choose a career', path: '/onboarding/career' };

async function loadData(student) {
  const ov = await academic.overview(student);
  let readiness = null;
  let recent = [];
  let pending = [];
  if (student.target_role_id) {
    [readiness, recent, pending] = await Promise.all([career.readiness(student), assessments.recentResults(student.id, 10), assessments.pending(student)]);
  }
  const role = student.target_role_id ? await career.getRole(student.target_role_id) : null;
  // Only whether free and paid options exist for the largest gap. No titles, providers, prices or events.
  const top = readiness?.required.find((r) => r.gap > 0);
  const practice = top ? { skill: top.name, ...(await recommendations.availability(top.skill_id)), projects: await projects.available(top.skill_id) } : null;
  return { ov, readiness, recent, pending, role, student, practice };
}

function missing(section, what) {
  return { section, missing: true, missing_what: what, next_step: FORM[section] };
}

function attendanceFacts({ ov }) {
  const f = ov.features;
  if (f?.attendance_pct == null) return missing('attendance', 'attendance records for the current semester');
  const target = ov.attendance_target;
  return {
    section: 'attendance',
    semester: ov.latest_semester,
    attendance_pct: f.attendance_pct,
    target_pct: target,
    gap_to_target: round(Math.max(0, target - f.attendance_pct)),
    change_from_last_semester: f.attendance_delta,
    meets_target: f.attendance_pct >= target,
    next_step: f.attendance_pct >= target ? { label: 'Review attendance records', path: '/academic#attendance' } : FORM.attendance,
  };
}

function internalsFacts({ ov }) {
  const f = ov.features;
  if (f?.avg_internal_pct == null) return missing('internal_marks', 'internal marks for the current semester');
  const subs = ov.internals_by_subject;
  const sorted = [...subs].sort((a, b) => b.pct - a.pct);
  return {
    section: 'internal_marks',
    semester: ov.latest_semester,
    average_pct: f.avg_internal_pct,
    change_from_last_semester: f.internal_delta,
    subjects_logged: subs.length,
    strongest_subject: sorted[0] ? { subject: sorted[0].subject, pct: sorted[0].pct } : null,
    lowest_subject: sorted.length > 1 ? { subject: sorted[sorted.length - 1].subject, pct: sorted[sorted.length - 1].pct } : null,
    next_step: { label: 'Add internal marks', path: '/academic?form=internal_mark' },
  };
}

function assignmentsFacts({ ov }) {
  const sem = ov.latest_semester != null ? ov.by_semester[ov.latest_semester] : null;
  if (sem?.assignment_completion_pct == null) return missing('assignments', 'assignment scores for the current semester');
  return {
    section: 'assignments',
    semester: ov.latest_semester,
    completion_pct: sem.assignment_completion_pct,
    average_score_pct: sem.assignment_avg_pct,
    next_step: FORM.assignments,
  };
}

function labFacts({ ov }) {
  const sem = ov.latest_semester != null ? ov.by_semester[ov.latest_semester] : null;
  if (sem?.lab_avg_pct == null) return missing('lab_performance', 'lab scores for the current semester');
  const prevSem = ov.semester_trend.length > 1 ? ov.by_semester[ov.semester_trend[ov.semester_trend.length - 2].semester] : null;
  return {
    section: 'lab_performance',
    semester: ov.latest_semester,
    lab_average_pct: sem.lab_avg_pct,
    change_from_last_semester: prevSem?.lab_avg_pct != null ? round(sem.lab_avg_pct - prevSem.lab_avg_pct) : null,
    next_step: FORM.lab_performance,
  };
}

function semesterFacts({ ov }) {
  const withResults = ov.semester_trend.filter((s) => s.sgpa != null);
  if (!withResults.length) return missing('semester_results', 'semester results (SGPA and CGPA)');
  const last = withResults[withResults.length - 1];
  const prev = withResults.length > 1 ? withResults[withResults.length - 2] : null;
  return {
    section: 'semester_results',
    semester: last.semester,
    sgpa: last.sgpa,
    cgpa: last.cgpa,
    previous_sgpa: prev?.sgpa ?? null,
    sgpa_change: prev ? round(last.sgpa - prev.sgpa, 2) : null,
    semesters_recorded: withResults.length,
    academic_status: ov.risk?.label ?? null,
    next_step: ov.lowest_subject ? { label: `Review ${ov.lowest_subject.subject}`, path: '/academic#internal-marks' } : FORM.semester_results,
  };
}

function needsRole(section) {
  return { section, needs_role: true, next_step: CHOOSE_ROLE };
}

function skillGapFacts({ readiness, role, practice }) {
  if (!readiness) return needsRole('skill_gap');
  const req = readiness.required;
  const gaps = req.filter((r) => r.gap > 0);
  const strongest = [...req].filter((r) => r.assessed).sort((a, b) => b.proficiency - a.proficiency)[0];
  const top = gaps[0];
  return {
    section: 'skill_gap',
    role: role.name,
    required_skills: req.length,
    skills_meeting_target: req.filter((r) => r.met).length,
    skills_not_assessed: req.filter((r) => !r.assessed).length,
    strongest_skill: strongest ? { skill: strongest.name, proficiency: strongest.proficiency } : null,
    largest_gaps: gaps.slice(0, 3).map((g) => ({ skill: g.name, proficiency: g.proficiency, target: g.target_proficiency, assessed: g.assessed })),
    practice_options: practice && (practice.free || practice.paid || practice.projects) ? practice : null,
    next_step: top ? { label: `${top.assessed ? 'Retake' : 'Take'} the ${top.name} assessment`, path: `/assessments?skill=${top.skill_id}` } : { label: 'Review skill gaps', path: '/career' },
  };
}

function assessmentsFacts({ readiness, recent, pending }) {
  if (!readiness) return needsRole('assessments');
  const unassessed = readiness.required.filter((r) => !r.assessed);
  const next = unassessed[0] || readiness.required.find((r) => r.gap > 0);
  return {
    section: 'assessments',
    completed_recently: recent.slice(0, 3).map((r) => ({ skill: r.name, score: r.score, proficiency: r.estimated_level })),
    required_not_assessed: unassessed.length,
    pending_retakes: pending.length,
    next_step: pending[0]
      ? { label: `Retake ${pending[0].name}`, path: `/assessments?skill=${pending[0].skill_id}` }
      : next
        ? { label: `${next.assessed ? 'Retake' : 'Take'} the ${next.name} assessment`, path: `/assessments?skill=${next.skill_id}` }
        : { label: 'View assessments', path: '/assessments' },
  };
}

const COMPONENT_LINKS = {
  coverage: { label: 'Close a skill gap', path: '/career' },
  assessments: { label: 'Take an assessment', path: '/assessments' },
  projects: { label: 'Add a project', path: '/career#projects' },
  certifications: { label: 'Add a certification', path: '/career#certifications' },
  internships: { label: 'Log an internship', path: '/career#internships' },
};

function readinessFacts({ readiness, role }) {
  if (!readiness) return needsRole('career_readiness');
  const comps = readiness.components;
  const weakest = Object.entries(comps).sort((a, b) => a[1] - b[1])[0];
  const strongest = Object.entries(comps).sort((a, b) => b[1] - a[1])[0];
  return {
    section: 'career_readiness',
    role: role.name,
    readiness_score: readiness.score,
    status: readiness.label,
    strongest_component: { name: strongest[0], pct: strongest[1] },
    weakest_component: { name: weakest[0], pct: weakest[1] },
    projects: readiness.counts.projects,
    certifications: readiness.counts.certifications,
    internships: readiness.counts.internships,
    extra_skills_points: readiness.extra_component,
    // Skills and counts only. Titles and links of a student's projects are never passed to Lyra.
    project_evidence: readiness.project_evidence.skills.map((s) => ({ skill: s.name, completed_projects: s.projects })),
    next_step: COMPONENT_LINKS[weakest[0]],
  };
}

const BUILDERS = {
  attendance: attendanceFacts,
  internal_marks: internalsFacts,
  assignments: assignmentsFacts,
  lab_performance: labFacts,
  semester_results: semesterFacts,
  skill_gap: skillGapFacts,
  assessments: assessmentsFacts,
  career_readiness: readinessFacts,
};

function sectionFacts(section, data) {
  return BUILDERS[section](data);
}

// Everything chat may draw on: every section's facts plus ML outputs.
function chatContext(data) {
  const sections = Object.fromEntries(SECTIONS.map((s) => [s, sectionFacts(s, data)]));
  for (const v of Object.values(sections)) delete v.next_step;
  return {
    target_role: data.role?.name ?? null,
    academic_status: data.ov.risk ? { label: data.ov.risk.label, score: data.ov.risk.score, top_features: data.ov.risk.top_features, trend: data.ov.risk.trend_label } : null,
    career_readiness: data.readiness ? { score: data.readiness.score, label: data.readiness.label, top_features: data.readiness.top_features } : null,
    sections,
  };
}

module.exports = { SECTIONS, ACADEMIC, loadData, sectionFacts, chatContext, FORM, CHOOSE_ROLE };
