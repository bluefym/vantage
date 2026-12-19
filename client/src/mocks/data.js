// Mock data for Artifacts mode and design review. Field names match the Express API exactly.
// Held in module memory only: no localStorage or sessionStorage.

const now = Date.now();
const daysAgo = (d) => new Date(now - d * 86400000).toISOString();
const weekStart = (weeksBack) => {
  const d = new Date(now - weeksBack * 7 * 86400000);
  const day = (d.getUTCDay() + 6) % 7;
  d.setUTCDate(d.getUTCDate() - day);
  return d.toISOString().slice(0, 10);
};

export const SKILLS = {
  1: { id: 1, name: 'JavaScript', category: 'programming' },
  2: { id: 2, name: 'React', category: 'frontend' },
  3: { id: 3, name: 'Node.js', category: 'backend' },
  4: { id: 4, name: 'SQL', category: 'data' },
  5: { id: 5, name: 'Git', category: 'tools' },
  6: { id: 6, name: 'Python', category: 'programming' },
  7: { id: 7, name: 'Statistics', category: 'data' },
  8: { id: 8, name: 'Machine learning', category: 'ai' },
  9: { id: 9, name: 'Networking', category: 'security' },
  10: { id: 10, name: 'Linux', category: 'tools' },
  11: { id: 11, name: 'Docker', category: 'devops' },
  12: { id: 12, name: 'Cloud fundamentals', category: 'devops' },
  13: { id: 13, name: 'Deep learning', category: 'ai' },
  14: { id: 14, name: 'Security fundamentals', category: 'security' },
  15: { id: 15, name: 'TypeScript', category: 'programming' },
};

const req = (skill_id, required_level) => ({ skill_id, name: SKILLS[skill_id].name, required_level });

export const ROLES = [
  { id: 1, name: 'Full Stack Developer', description: 'Builds web applications end to end, from interface to database.', requirements: [req(1, 'advanced'), req(2, 'intermediate'), req(3, 'intermediate'), req(4, 'intermediate'), req(5, 'intermediate')] },
  { id: 2, name: 'Data Scientist', description: 'Turns data into decisions with statistics and models.', requirements: [req(6, 'advanced'), req(7, 'advanced'), req(4, 'intermediate'), req(8, 'intermediate'), req(5, 'beginner')] },
  { id: 3, name: 'Cybersecurity Engineer', description: 'Protects systems and networks from threats.', requirements: [req(9, 'advanced'), req(10, 'advanced'), req(14, 'advanced'), req(6, 'intermediate'), req(12, 'beginner')] },
  { id: 4, name: 'AI/ML Engineer', description: 'Builds and ships machine learning systems.', requirements: [req(6, 'advanced'), req(8, 'advanced'), req(13, 'intermediate'), req(7, 'intermediate'), req(11, 'beginner')] },
  { id: 5, name: 'DevOps Engineer', description: 'Automates delivery and runs reliable infrastructure.', requirements: [req(10, 'advanced'), req(11, 'advanced'), req(12, 'intermediate'), req(5, 'intermediate'), req(6, 'beginner')] },
];

export const LEVEL_TARGET = { beginner: 40, intermediate: 65, advanced: 85 };

export function createStore() {
  return {
    signedIn: true,
    roleId: null,
    roleHistory: [],
    user: { id: 1, name: 'Maya Kapoor', username: 'maya.k', email: 'maya@example.com', created_at: daysAgo(120), last_login_at: daysAgo(0) },
    prefs: { theme: 'light', attendance_target: 75, lyra_response_length: 'short', lyra_cards_expanded: true, recommendations_paid_first: false },
    nextId: 1000,
    records: [
      { id: 1, record_type: 'attendance', semester: 3, subject: null, title: null, value: 82, max_value: 100, recorded_on: daysAgo(200), created_at: daysAgo(200) },
      { id: 2, record_type: 'attendance', semester: 4, subject: null, title: null, value: 78, max_value: 100, recorded_on: daysAgo(110), created_at: daysAgo(110) },
      { id: 3, record_type: 'attendance', semester: 5, subject: null, title: null, value: 71.5, max_value: 100, recorded_on: daysAgo(10), created_at: daysAgo(10) },
      { id: 4, record_type: 'internal_mark', semester: 5, subject: 'Operating Systems', title: 'Internal 1', value: 18, max_value: 25, recorded_on: daysAgo(30), created_at: daysAgo(30) },
      { id: 5, record_type: 'internal_mark', semester: 5, subject: 'Computer Networks', title: 'Internal 1', value: 13, max_value: 25, recorded_on: daysAgo(29), created_at: daysAgo(29) },
      { id: 6, record_type: 'internal_mark', semester: 5, subject: 'Database Systems', title: 'Internal 1', value: 21, max_value: 25, recorded_on: daysAgo(28), created_at: daysAgo(28) },
      { id: 7, record_type: 'internal_mark', semester: 5, subject: 'Software Engineering', title: 'Internal 1', value: 16, max_value: 25, recorded_on: daysAgo(27), created_at: daysAgo(27) },
      { id: 8, record_type: 'assignment', semester: 5, subject: 'Database Systems', title: 'ER design', value: 9, max_value: 10, details: { completed: true }, recorded_on: daysAgo(20), created_at: daysAgo(20) },
      { id: 9, record_type: 'assignment', semester: 5, subject: 'Operating Systems', title: 'Scheduler', value: 0, max_value: 10, details: { completed: false }, recorded_on: daysAgo(12), created_at: daysAgo(12) },
      { id: 10, record_type: 'assignment', semester: 5, subject: 'Computer Networks', title: 'Socket chat', value: 8, max_value: 10, details: { completed: true }, recorded_on: daysAgo(6), created_at: daysAgo(6) },
      { id: 11, record_type: 'semester_result', semester: 3, sgpa: 8.1, cgpa: 8.0, recorded_on: daysAgo(210), created_at: daysAgo(210) },
      { id: 12, record_type: 'semester_result', semester: 4, sgpa: 7.6, cgpa: 7.9, recorded_on: daysAgo(115), created_at: daysAgo(115) },
      { id: 13, record_type: 'engagement', semester: 5, title: 'Coding club', value: 70, max_value: 100, recorded_on: daysAgo(14), created_at: daysAgo(14) },
    ],
    extras: [{ skill_id: 15, target_level: 'intermediate' }],
    projects: [{ id: 1, title: 'Campus events app', description: 'React front end with a Node API and MySQL.', url: 'https://example.com/events', started_on: daysAgo(160), completed_on: daysAgo(90) }],
    certifications: [],
    // What the student did with each learning option: { [id]: { enrolled, completed, dismissed } }.
    learning: {},
    internships: [],
    // The student's own project list, and catalogue ids they dismissed.
    studentProjects: [],
    dismissedProjects: [],
    // Skill results: last completed score per skill.
    scores: { 1: { score: 62, at: daysAgo(18), attempts: 2 }, 4: { score: 71, at: daysAgo(9), attempts: 1 }, 15: { score: 48, at: daysAgo(4), attempts: 1 } },
    pending: [],
    attempts: [
      { id: 501, skill_id: 1, status: 'completed', score: 55, question_count: 8, started_at: daysAgo(40), finished_at: daysAgo(40) },
      { id: 502, skill_id: 1, status: 'abandoned', score: null, question_count: 3, started_at: daysAgo(25), finished_at: daysAgo(25) },
      { id: 503, skill_id: 1, status: 'completed', score: 62, question_count: 7, started_at: daysAgo(18), finished_at: daysAgo(18) },
      { id: 504, skill_id: 4, status: 'completed', score: 71, question_count: 6, started_at: daysAgo(9), finished_at: daysAgo(9) },
      { id: 505, skill_id: 15, status: 'completed', score: 48, question_count: 9, started_at: daysAgo(4), finished_at: daysAgo(4) },
    ],
    actions: [
      { id: 1, title: 'Lift Computer Networks internal marks', detail: 'At 52%, it is your lowest subject this semester. A short revision plan before Internal 2 helps most.', link_path: '/academic#internal-marks', status: 'open' },
      { id: 2, title: 'Retake JavaScript', detail: 'Your last score was 62; the target for your role is 85.', link_path: '/assessments?skill=1', status: 'open' },
      { id: 3, title: 'Add a certification', detail: 'Certifications make up 10% of readiness and you have none yet.', link_path: '/career#certifications', status: 'open' },
      { id: 4, title: 'Add lab results', detail: 'Lab performance has no data yet.', link_path: '/academic?form=lab', status: 'done' },
    ],
    chat: {
      // Third warning reached: chat locked for 30 days. Cards and summaries keep working.
      lock: { locked: true, restore_at: new Date(now + 30 * 86400000).toISOString() },
      warning_level: 3,
      starters: ['How is my attendance trending?', 'What should I focus on this week?', 'Which skill gap matters most?'],
      messages: [
        { id: 1, role: 'student', content: 'How am I doing on attendance?', created_at: daysAgo(3) },
        { id: 2, role: 'lyra', content: 'You kept attendance above 78% for two semesters, which is a solid base. This semester sits at 71.5%, 3.5 points under your 75% target. Attending the next 8 classes in a row would bring it back above target.', created_at: daysAgo(3), generated_offline: false },
      ],
    },
    summaries: [
      { id: 1, week_start: weekStart(0), section: 'attendance', summary_text: 'Attendance held at 71.5%. Eight classes in a row would lift it above your 75% target.', generated_offline: false },
      { id: 2, week_start: weekStart(0), section: 'assessments', summary_text: 'You took a TypeScript assessment and scored 48, a first result to build from.', generated_offline: false },
      { id: 3, week_start: weekStart(0), section: 'internal_marks', summary_text: 'Database Systems leads at 84%. Computer Networks at 52% is the next step.', generated_offline: true },
      { id: 4, week_start: weekStart(2), section: 'semester_results', summary_text: 'Semester 4 SGPA of 7.6 keeps your CGPA at 7.9.', generated_offline: false },
    ],
  };
}

// The five Lyra card states, by section: offline, ready, loading (regenerating), missing-data.
export function suggestionFor(section, store) {
  const at = daysAgo(0.05);
  const cards = {
    attendance: { text: 'You attended 82% and 78% in your last two semesters, so the habit is there. This semester is at 71.5%, 3.5 points under your 75% target. Attending every class for the next two weeks brings it back above target.', next_step: { label: 'Add this week’s attendance', path: '/academic?form=attendance' }, generated_offline: true, data_missing: false, status: 'fresh' },
    internal_marks: { text: 'Database Systems leads at 84% and Operating Systems sits at 72%. Computer Networks at 52% is the subject to focus on next: two practice papers before Internal 2 would make the biggest difference.', next_step: { label: 'See internal marks', path: '/academic#internal-marks' }, generated_offline: false, data_missing: false, status: 'fresh' },
    assignments: { text: 'You submitted 2 of 3 assignments this semester, both with strong marks. The Operating Systems scheduler assignment is the one still open.', next_step: { label: 'Update an assignment', path: '/academic?form=assignment' }, generated_offline: false, data_missing: false, status: 'regenerating' },
    lab_performance: { text: 'Lab performance has no results yet. Add your lab marks so Lyra can compare them with your theory subjects.', next_step: { label: 'Add lab results', path: '/academic?form=lab' }, generated_offline: false, data_missing: true, status: 'fresh' },
    semester_results: { text: 'Your CGPA has held near 8 across four semesters. Semester 4 SGPA was 7.6, so keeping internal marks above 70% this term protects that record.', next_step: { label: 'Add a semester result', path: '/academic?form=semester_result' }, generated_offline: false, data_missing: false, status: 'fresh' },
    skill_gap: { text: 'SQL at 71 already meets its target of 65. JavaScript at 62 is 23 points from the advanced target of 85, the largest gap. You can find free and paid options for JavaScript on the Courses page. You can find hands-on projects for JavaScript on the Project recommendations page.', next_step: { label: 'Retake JavaScript', path: '/assessments?skill=1' }, generated_offline: false, data_missing: false, status: 'fresh' },
    assessments: { text: 'You have assessed 3 skills so far. React and Node.js are not assessed yet; one short session each would complete your picture.', next_step: { label: 'Open assessments', path: '/assessments' }, generated_offline: true, data_missing: false, status: 'fresh' },
    career_readiness: { text: store.roleId ? 'One project and two assessed role skills are already counting toward your readiness. A certification and the React assessment are the two quickest ways up.' : 'Choose a target career to see your readiness.', next_step: store.roleId ? { label: 'Add a certification', path: '/career#certifications' } : { label: 'Choose a career', path: '/onboarding/career' }, generated_offline: false, data_missing: !store.roleId, status: 'fresh' },
  };
  const c = cards[section] || cards.attendance;
  return { section, cited_numbers: [], generated_at: at, ...c };
}
