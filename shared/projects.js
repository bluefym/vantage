// Wording and choices for recommended projects and the student's own.
export const PROJECT_MESSAGE = { planned: 'Moved to planned.', in_progress: 'Started. You can find it in My projects.', completed: 'Marked as completed. It now counts toward your job readiness.' };

export const projectHours = (n) => `About ${n} hour${n === 1 ? '' : 's'}`;

const WEIGHTS = [
  [0.1, 'A small part'],
  [0.3, 'A regular part'],
  [0.5, 'A main focus'],
];

// Never offers a weight above the cap the API sends, and keeps a saved one selectable.
export function weightOptions(cap, current) {
  const values = new Map(WEIGHTS.filter(([w]) => w <= cap));
  if (!values.has(cap)) values.set(cap, 'The most it can count');
  if (current && !values.has(current)) values.set(current, 'Current');
  return [...values].sort((a, b) => a[0] - b[0]);
}

export function customProjectForm(project, weightCap) {
  return {
    custom_title: project?.title ?? '',
    evidence_url: project?.evidence_url ?? '',
    skill_ids: project?.skills.map((s) => s.skill_id) ?? [],
    evidence_weight: String(project?.skills[0]?.evidence_weight ?? Math.min(0.3, weightCap)),
    status: project?.status ?? 'planned',
  };
}
