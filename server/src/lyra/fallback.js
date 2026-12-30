'use strict';

// Rule-based text in Lyra's voice (see style-guide.md). Used when Ollama is unavailable,
// times out, or produces text that breaks the guide. Cards are never left empty.

const pct = (n) => `${n}%`;
const signed = (n) => (n > 0 ? `up ${n}` : `down ${Math.abs(n)}`);
const nice = (s) => String(s).replace(/_/g, ' ');
const COMPONENT_LABEL = {
  coverage: 'your needed skills',
  assessments: 'your quiz average',
  projects: 'projects',
  certifications: 'certifications',
  internships: 'internships',
};

const { STATUS } = require('../config/labels');

const SECTION_LABEL = {
  attendance: 'attendance',
  internal_marks: 'internal marks',
  assignments: 'assignments',
  lab_performance: 'lab work',
  semester_results: 'semester results',
  skill_gap: 'needed skills at target',
  assessments: 'skill quizzes',
  career_readiness: 'job readiness',
};

// Points to the reviewed lists without naming anything on them.
function practiceLine(p) {
  if (!p) return '';
  return courseLine(p) + (p.projects ? ` You can find hands-on projects for ${p.skill} on the Projects to build page.` : '');
}

function courseLine(p) {
  if (!p.free && !p.paid) return '';
  const kinds = p.free && p.paid ? 'free and paid' : p.free ? 'free' : 'paid';
  return ` You can find ${kinds} options for ${p.skill} on the Courses page.`;
}

// What completed projects add, for the skill with the most of them.
function evidenceLine(list) {
  const top = [...(list || [])].sort((a, b) => b.completed_projects - a.completed_projects)[0];
  if (!top) return '';
  return top.completed_projects === 1 ? ` One completed project counts toward your ${top.skill} skill.` : ` ${top.completed_projects} completed projects count toward your ${top.skill} skill.`;
}

function card(f) {
  if (f.needs_role) return 'Pick a job goal to see the skills it needs. Your skill quizzes and job readiness follow from it.';
  if (f.missing) return `There is no data yet for ${f.missing_what}. Add it to see your next step here.`;

  switch (f.section) {
    case 'attendance': {
      const change = f.change_from_last_semester != null && f.change_from_last_semester !== 0 ? `, ${signed(f.change_from_last_semester)} points from last semester` : '';
      return f.meets_target
        ? `Attendance this semester: ${pct(f.attendance_pct)}${change}. That meets your ${pct(f.target_pct)} target. Keep adding it each week to stay up to date.`
        : `Attendance this semester: ${pct(f.attendance_pct)}${change}. Your target is ${pct(f.target_pct)}, ${f.gap_to_target} points away. Attending each class this week moves you closer.`;
    }
    case 'internal_marks': {
      const strong = f.strongest_subject ? `${f.strongest_subject.subject} leads at ${pct(f.strongest_subject.pct)}. ` : '';
      const low = f.lowest_subject ? `${f.lowest_subject.subject} is lowest at ${pct(f.lowest_subject.pct)}. A little review time there helps most.` : 'Keep adding marks as each internal is returned.';
      return `${strong}Your internal marks average ${pct(f.average_pct)} across ${f.subjects_logged} subject${f.subjects_logged === 1 ? '' : 's'}. ${low}`;
    }
    case 'assignments':
      return f.completion_pct >= 90
        ? `You have submitted ${pct(f.completion_pct)} of your assignments${f.average_score_pct != null ? `, averaging ${pct(f.average_score_pct)}` : ''}. Keep submitting on time and add each score you get.`
        : `${f.average_score_pct != null ? `Submitted assignments average ${pct(f.average_score_pct)}. ` : ''}You have submitted ${pct(f.completion_pct)} so far. Finishing the open ones is the next step.`;
    case 'lab_performance': {
      const change = f.change_from_last_semester != null && f.change_from_last_semester !== 0 ? `, ${signed(f.change_from_last_semester)} points from last semester` : '';
      return f.lab_average_pct >= 60
        ? `Lab work averages ${pct(f.lab_average_pct)}${change}. Add each lab score to stay up to date.`
        : `Lab work averages ${pct(f.lab_average_pct)}${change}. Reviewing the last lab before the next one is a good next step.`;
    }
    case 'semester_results': {
      const change = f.sgpa_change != null && f.sgpa_change !== 0 ? ` SGPA moved from ${f.previous_sgpa} to ${f.sgpa} this semester.` : '';
      return `Your CGPA is ${f.cgpa} across ${f.semesters_recorded} recorded semester${f.semesters_recorded === 1 ? '' : 's'}.${change} ${f.sgpa_change != null && f.sgpa_change < 0 ? 'A little review time in your lowest subject is the next step.' : 'Keep adding your results each semester.'}`;
    }
    case 'skill_gap': {
      const strong = f.strongest_skill ? `${f.strongest_skill.skill} is your strongest at ${f.strongest_skill.level}. ` : '';
      const g = f.largest_gaps[0];
      if (!g) return `${strong}All ${f.required_skills} skills your ${f.role} goal needs meet their target.`;
      return g.assessed
        ? `${strong}${f.skills_meeting_target} of ${f.required_skills} skills you need meet their target. ${g.skill} is at ${g.level} of the ${g.target} needed. It has the most room to grow.${practiceLine(f.practice_options)}`
        : `${strong}${f.skills_meeting_target} of ${f.required_skills} skills you need meet their target. ${f.skills_not_assessed} have no quiz result yet. ${g.skill} is a good one to start with.${practiceLine(f.practice_options)}`;
    }
    case 'assessments': {
      const r = f.completed_recently[0];
      const lead = r ? `Your latest result is ${r.score} in ${r.skill}. ` : '';
      if (f.pending_retakes) return `${lead}You have ${f.pending_retakes} retake${f.pending_retakes === 1 ? '' : 's'} saved for later, ready whenever you are.`;
      if (f.required_not_assessed) return `${lead}${f.required_not_assessed} skill${f.required_not_assessed === 1 ? ' you need has' : 's you need have'} no quiz result yet. Each quiz takes 5 to 10 questions.`;
      return `${lead}Every skill you need has a result. A retake shows how far you have moved.`;
    }
    case 'career_readiness': {
      const label = (n) => COMPONENT_LABEL[n] || nice(n);
      const strong = f.strongest_component;
      const weak = f.weakest_component;
      // Nothing scored yet: no strength to name, so point at the first step instead.
      if (!strong || !(strong.pct > 0)) {
        return `Job readiness for ${f.role}: ${f.readiness_score} of 100. Taking your first skill quiz is the quickest way to raise it.${evidenceLine(f.project_evidence)}`;
      }
      return `Job readiness for ${f.role}: ${f.readiness_score} of 100. Your strongest area is ${label(strong.name)}, at ${pct(strong.pct)}. The most room to grow is in ${label(weak.name)}, at ${pct(weak.pct)}.${evidenceLine(f.project_evidence)}`;
    }
    default:
      return 'This section will update as you add data.';
  }
}

function summary(section, change) {
  if (!change) return 'No changes';
  const label = SECTION_LABEL[section];
  const { before, after, target, direction, focus } = change;
  const unit = section === 'skill_gap' ? '%' : change.unit || '';
  const name = label[0].toUpperCase() + label.slice(1);
  const moved = before != null && after != null && before !== after ? `${name} moved from ${before}${unit} to ${after}${unit} this week.` : `${name}: updated this week.`;
  const goal = target == null ? '' : direction === 'toward' ? ` That is in line with your ${target}${unit} target.` : ` Your target is ${target}${unit}.`;
  return `${moved}${goal} Next week, focus on ${focus}.`;
}

// What a question is about, by the words in it. The order decides which section is answered first.
const TOPICS = [
  ['attendance', /\battendance|\battend|\babsen|\bclass(es)?\b/i],
  ['internal_marks', /\binternals?\b|\bmarks?\b|\bsubjects?\b|\bexams?\b/i],
  ['assignments', /\bassignments?\b|\bhomework\b|\bsubmi(t|ssion)/i],
  ['lab_performance', /\blabs?\b|\bpracticals?\b/i],
  ['semester_results', /\b[sc]?gpa\b|\bsemesters?\b|\bresults?\b|\bgrades?\b/i],
  ['skill_gap', /\bskills?\b|\bgaps?\b|\blearn|\bcourses?\b|\bprojects?\b/i],
  ['assessments', /\bassessments?\b|\bretakes?\b|\bquiz|\btests?\b/i],
  ['career_readiness', /\bready\b|\breadiness\b|\bcareers?\b|\bjobs?\b|\broles?\b|\binternships?\b|\bcertificat/i],
];

// Answers from the student's own data by topic, so different questions get different replies.
function chatOffline(ctx, question = '') {
  const s = ctx.sections;
  const say = (names, max) => [...new Set(names.filter((n) => s[n]).map((n) => card(s[n])))].slice(0, max).join(' ');
  const has = (n) => s[n] && !s[n].missing && !s[n].needs_role;

  if (/\b(risk|status|academic(s|ally)?)\b/i.test(question)) {
    const lead = STATUS[ctx.academic_status?.label] ? `Your grades and attendance: ${STATUS[ctx.academic_status.label].toLowerCase()}. ` : '';
    return lead + say(has('attendance') || has('internal_marks') ? ['attendance', 'internal_marks'].filter(has) : ['attendance'], 2);
  }
  const topics = TOPICS.filter(([, words]) => words.test(question)).map(([name]) => name);
  if (topics.length) return say(topics, 2);

  // No topic found: say so, then offer the most useful next steps.
  const next = ['skill_gap', 'attendance', 'career_readiness'].filter(has);
  if (!next.length) return 'Add your attendance and marks, and pick a job goal. Then I can suggest next steps.';
  const planning = /\b(week|today|next|focus|start|improve|work on|priorit)/i.test(question);
  return `${planning ? '' : 'I can answer questions about your attendance, marks, skills and job readiness. '}${say(next, planning ? 2 : 1)}`;
}

function explain({ explanation, expectedText }) {
  const base = explanation ? explanation.trim() : '';
  return `${expectedText ? `The expected answer was ${expectedText}. ` : ''}${base}`.trim() || 'Review the expected answer above and compare it with yours.';
}

module.exports = { card, summary, chatOffline, explain, SECTION_LABEL };
