'use strict';

// Rule-based text in Lyra's voice (see style-guide.md). Used when Ollama is unavailable,
// times out, or produces text that breaks the guide. Cards are never left empty.

const pct = (n) => `${n}%`;
const signed = (n) => (n > 0 ? `up ${n}` : `down ${Math.abs(n)}`);
const nice = (s) => String(s).replace(/_/g, ' ');
const COMPONENT_LABEL = {
  coverage: 'required-skill coverage',
  assessments: 'your assessment average',
  projects: 'projects',
  certifications: 'certifications',
  internships: 'internships',
};

const SECTION_LABEL = {
  attendance: 'attendance',
  internal_marks: 'internal marks',
  assignments: 'assignments',
  lab_performance: 'lab performance',
  semester_results: 'semester results',
  skill_gap: 'skill gaps',
  assessments: 'assessments',
  career_readiness: 'career readiness',
};

// Points to the reviewed lists without naming anything on them.
function practiceLine(p) {
  if (!p) return '';
  return courseLine(p) + (p.projects ? ` You can find hands-on projects for ${p.skill} on the Project recommendations page.` : '');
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
  return top.completed_projects === 1 ? ` One completed project adds evidence to your ${top.skill} skill.` : ` ${top.completed_projects} completed projects add evidence to your ${top.skill} skill.`;
}

function card(f) {
  if (f.needs_role) return 'Choose a career to begin. Your skill gaps, assessments and readiness score are built around the role you pick.';
  if (f.missing) return `There is no data yet for ${f.missing_what}. Add it and this card will update with specific next steps.`;

  switch (f.section) {
    case 'attendance': {
      const change = f.change_from_last_semester != null && f.change_from_last_semester !== 0 ? `, ${signed(f.change_from_last_semester)} points from last semester` : '';
      return f.meets_target
        ? `Attendance is ${pct(f.attendance_pct)} against your ${pct(f.target_pct)} target${change}, so you are on track. Keeping it logged each week keeps the trend accurate.`
        : `Attendance is ${pct(f.attendance_pct)} against your ${pct(f.target_pct)} target${change}. Closing the ${f.gap_to_target}-point gap is the next step, starting with this week's classes.`;
    }
    case 'internal_marks': {
      const strong = f.strongest_subject ? `${f.strongest_subject.subject} leads at ${pct(f.strongest_subject.pct)}. ` : '';
      const low = f.lowest_subject ? `${f.lowest_subject.subject} is lowest at ${pct(f.lowest_subject.pct)}, so it is the best place to put review time.` : 'Keep adding marks as each internal is returned.';
      return `${strong}Your internals average ${pct(f.average_pct)} across ${f.subjects_logged} subject${f.subjects_logged === 1 ? '' : 's'}. ${low}`;
    }
    case 'assignments':
      return f.completion_pct >= 90
        ? `You have completed ${pct(f.completion_pct)} of logged assignments${f.average_score_pct != null ? `, averaging ${pct(f.average_score_pct)}` : ''}. Keep submitting on time and log each score as it comes back.`
        : `${f.average_score_pct != null ? `Submitted assignments average ${pct(f.average_score_pct)}. ` : ''}Completion is ${pct(f.completion_pct)}, so finishing the outstanding ones is the next step.`;
    case 'lab_performance': {
      const change = f.change_from_last_semester != null && f.change_from_last_semester !== 0 ? `, ${signed(f.change_from_last_semester)} points from last semester` : '';
      return f.lab_average_pct >= 60
        ? `Lab work averages ${pct(f.lab_average_pct)}${change}. Logging each lab score keeps this view current.`
        : `Lab work averages ${pct(f.lab_average_pct)}${change}. Reviewing the last lab before the next session is a practical next step.`;
    }
    case 'semester_results': {
      const change = f.sgpa_change != null && f.sgpa_change !== 0 ? ` SGPA moved from ${f.previous_sgpa} to ${f.sgpa} this semester.` : '';
      return `Your CGPA is ${f.cgpa} across ${f.semesters_recorded} recorded semester${f.semesters_recorded === 1 ? '' : 's'}.${change} ${f.sgpa_change != null && f.sgpa_change < 0 ? 'Focusing review time on your lowest subject is the next step.' : 'Keep adding results each semester so the trend stays visible.'}`;
    }
    case 'skill_gap': {
      const strong = f.strongest_skill ? `${f.strongest_skill.skill} is your strongest at ${f.strongest_skill.proficiency}. ` : '';
      const g = f.largest_gaps[0];
      if (!g) return `${strong}All ${f.required_skills} required skills for ${f.role} meet their target levels.`;
      return g.assessed
        ? `${strong}${f.skills_meeting_target} of ${f.required_skills} required skills meet their target. ${g.skill} sits at ${g.proficiency} of the ${g.target} needed, the largest gap to close.${practiceLine(f.practice_options)}`
        : `${strong}${f.skills_meeting_target} of ${f.required_skills} required skills meet their target, and ${f.skills_not_assessed} are not assessed yet. Starting with ${g.skill} gives you a baseline.${practiceLine(f.practice_options)}`;
    }
    case 'assessments': {
      const r = f.completed_recently[0];
      const lead = r ? `Your latest result is ${r.score} in ${r.skill}. ` : '';
      if (f.pending_retakes) return `${lead}You have ${f.pending_retakes} retake${f.pending_retakes === 1 ? '' : 's'} saved for later, ready whenever you are.`;
      if (f.required_not_assessed) return `${lead}${f.required_not_assessed} required skill${f.required_not_assessed === 1 ? ' is' : 's are'} not assessed yet. Each one takes 5 to 10 questions.`;
      return `${lead}Every required skill has a result. Retaking the one with the largest gap shows how far it has moved.`;
    }
    case 'career_readiness': {
      const label = (n) => COMPONENT_LABEL[n] || nice(n);
      const strong = f.strongest_component;
      const weak = f.weakest_component;
      // Nothing scored yet: no strength to name, so point at the first step instead.
      if (!strong || !(strong.pct > 0)) {
        return `Readiness for ${f.role} is ${f.readiness_score}. Taking your first required-skill assessment is the quickest way to start it moving.${evidenceLine(f.project_evidence)}`;
      }
      const cap = (s) => s[0].toUpperCase() + s.slice(1);
      return `Readiness for ${f.role} is ${f.readiness_score}. ${cap(label(strong.name))} is your strongest area at ${pct(strong.pct)}, and ${label(weak.name)} at ${pct(weak.pct)} has the most room to grow.${evidenceLine(f.project_evidence)}`;
    }
    default:
      return 'This section will update as you add data.';
  }
}

function summary(section, change) {
  if (!change) return 'No changes';
  const label = SECTION_LABEL[section];
  const { before, after, target, unit = '', direction, focus } = change;
  const toward = direction === 'toward' ? 'toward' : direction === 'away' ? 'away from' : 'level with';
  const moved = before != null && after != null && before !== after ? `${label[0].toUpperCase()}${label.slice(1)} moved from ${before}${unit} to ${after}${unit}` : `${label[0].toUpperCase()}${label.slice(1)} was updated`;
  const tgt = target != null ? `, ${toward} your target of ${target}${unit}` : '';
  return `${moved} this week${tgt}. Focus for next week: ${focus}.`;
}

function chatOffline(ctx) {
  const lines = [];
  const s = ctx.sections;
  if (s.attendance && !s.attendance.missing) lines.push(card(s.attendance));
  if (s.career_readiness && !s.career_readiness.needs_role) lines.push(card(s.career_readiness));
  else if (s.skill_gap?.needs_role) lines.push(card(s.skill_gap));
  if (s.skill_gap && !s.skill_gap.needs_role) lines.push(card(s.skill_gap));
  return lines.length ? lines.slice(0, 2).join(' ') : 'Add your attendance, marks and a target career, and I can point to specific next steps.';
}

function explain({ explanation, expectedText }) {
  const base = explanation ? explanation.trim() : '';
  return `${expectedText ? `The expected answer was ${expectedText}. ` : ''}${base}`.trim() || 'Review the expected answer above and compare it with yours.';
}

module.exports = { card, summary, chatOffline, explain, SECTION_LABEL };
