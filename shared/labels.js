// The words students see, in one place. Internal names (assessment, readiness, gap, divergence) stay
// in code, the API and the database; screens use these. One term per idea across the whole app.
export const LABELS = {
  academic: 'Grades and attendance',
  career: 'Job skills',
  assessments: 'Skill quizzes',
  progress: 'My next steps',
  projects: 'Projects to build',
  alerts: 'Things to check',
  divergence: 'Your study and skills are moving at different speeds',
  skillGap: 'Skills to build',
  readiness: 'Job readiness',
  actions: 'Do these next',
  lyraCard: "Lyra's suggestion",
  takeNow: 'Start now',
  takeLater: 'Do it later',
  extraSkills: 'Skills you added',
};

export const STATUS_LABELS = {
  risk: 'Needs attention now',
  watch: 'Needs attention soon',
  onTrack: 'On track',
  divergence: 'Different speeds',
  none: 'No data yet',
};

// Lyra's cards and weekly summaries, by section.
export const SECTION_LABELS = {
  attendance: 'Attendance',
  internal_marks: 'Internal marks',
  assignments: 'Assignments',
  lab_performance: 'Lab work',
  semester_results: 'Semester results',
  skill_gap: LABELS.skillGap,
  assessments: LABELS.assessments,
  career_readiness: LABELS.readiness,
};

export const MILESTONE_LABELS = { skill_gap: LABELS.skillGap, academic: LABELS.academic, career_evidence: LABELS.career };

// Settings > Data export.
export const DATASET_LABELS = {
  academic: 'Academic records',
  snapshots: 'Study score history',
  projects: 'Projects',
  certifications: 'Certifications',
  learning: 'Courses',
  project_evidence: LABELS.projects,
  internships: 'Internships',
  assessments: LABELS.assessments,
  skills: 'Skill levels',
  readiness: LABELS.readiness,
  lyra_chat: 'Lyra chat',
};
