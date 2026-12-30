import * as SecureStore from 'expo-secure-store';
import { Linking } from 'react-native';
import { act, fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';
import { queryClient } from '@/lib/queries';
import { setServer } from '@/lib/server';
import { endSession, startSession } from '@/lib/session';
import { dismissToast } from '@/lib/toast';

jest.mock('expo-font', () => ({ useFonts: () => [true, null] }));

const reply = (status, body) => ({ ok: status < 400, status, headers: { get: () => 'application/json' }, json: async () => body });
let calls;
let handle;
let needsCareer;

beforeEach(async () => {
  calls = [];
  needsCareer = false;
  SecureStore.__store.clear();
  setServer('10.0.0.5');
  global.fetch = jest.fn(async (url, init) => {
    const path = url.split('/api')[1];
    const body = init.body && JSON.parse(init.body);
    if (path === '/auth/refresh' || path === '/auth/signin') return reply(200, { access_token: 'a', refresh_token: 'r' });
    if (path === '/me') return reply(200, { user: { name: 'Asha Rao', username: 'asha' }, student: { needs_career: needsCareer, theme: 'light', lyra_cards_expanded: true, target_role: needsCareer ? null : { id: 3, name: 'Data Scientist' } } });
    if (init.method !== 'GET') calls.push([init.method, path, body]);
    return (await handle(init.method, path, body)) || reply(503, { error: 'Not part of this test.' });
  });
});
afterEach(async () => {
  await act(async () => {
    dismissToast();
    await endSession({ revoke: false });
    queryClient.clear();
  });
});

const open = async (initialUrl) => {
  await startSession('/auth/signin', {});
  return renderRouter('./src/app', { initialUrl });
};
const press = async (role, name) => fireEvent.press(await screen.findByRole(role, { name }));
const hold = async (name) => fireEvent(await screen.findByRole('button', { name }), 'accessibilityAction', { nativeEvent: { actionName: 'confirm' } });

const option = (over) => ({ id: 1, title: 'SQL basics', provider: 'Provider A', url: 'https://a.example/course?x=1', pricing: 'free', price_text: 'Free', certificate_type: 'completion', level: 'beginner', estimated_hours: 10, status: null, ...over });
const SKILL = { skill_id: 4, name: 'SQL', assessed: true, current_level: 'beginner', gap: 25 };
const project = (over) => ({ id: 1, title: 'Query a shop database', summary: 'Write reports.', level: 'beginner', estimated_hours: 1, skills: [SKILL], source: 'Source A', url: 'https://b.example/brief', status: null, student_project_id: null, ...over });
let options;
let learning;
let mine;
let pending;

beforeEach(() => {
  options = [option(), option({ id: 2, title: 'SQL certificate', provider: 'Provider B', pricing: 'paid', price_text: 'US$45 exam fee' })];
  learning = [];
  mine = [];
  pending = [{ id: 1, skill_id: 4, name: 'SQL', created_at: '2026-12-10', last_score: 40, last_finished_at: '2026-12-01' }];
  handle = async (method, path, body) => {
    if (path === '/recommendations/for-gaps') return reply(200, { skills: [{ skill: SKILL, recommendations: options.filter((o) => o.status !== 'dismissed'), reviewed_count: 4 }] });
    if (path === '/recommendations?skillId=4') return reply(200, { skill: SKILL, recommendations: [...options, option({ id: 3, title: 'More SQL' })], reviewed_count: 4, top_ids: [1, 2] });
    if (path === '/recommendations/learning') return reply(200, { learning });
    const event = path.match(/^\/recommendations\/(\d+)\/events$/);
    if (event) {
      options = options.map((o) => (o.id === Number(event[1]) && body.event !== 'viewed' ? { ...o, status: body.event } : o));
      return reply(201, { offer_certification: body.event === 'completed' });
    }
    if (path === '/certifications/from-recommendation/1') return reply(201, {});
    if (path === '/project-recommendations/focus') return reply(200, { skills: [{ ...SKILL, proficiency: 40, target_level: 'intermediate', target_proficiency: 65 }] });
    if (path === '/project-recommendations') return reply(200, { skills: [{ skill: SKILL, projects: [1, 2, 3].map((id) => project({ id, title: `Project ${id}` })), tracked: [], reviewed_count: 3 }] });
    if (path === '/student-projects' && method === 'GET') return reply(200, { projects: mine, custom_weight_cap: 0.5 });
    if (path === '/student-projects') {
      if (body.custom_title === 'Taken') return reply(400, { error: 'Check the highlighted fields.', fields: { custom_title: 'You already have a project with this title.' } });
      mine = [{ id: 7, custom: true, title: body.custom_title || 'Project 1', skills: [{ ...SKILL, evidence_weight: 0.3 }], status: body.status, evidence_url: null }];
      return reply(201, { project: mine[0] });
    }
    if (path === '/student-projects/7') {
      if (method === 'DELETE') mine = [];
      else mine = [{ ...mine[0], ...body }];
      return reply(200, {});
    }
    if (path === '/progress') {
      return reply(200, {
        milestones: [{ id: 1, kind: 'skill', title: 'Reach intermediate SQL', target_value: 65, current_value: 40, status: 'open' }],
        pending_assessments: pending,
        signals: { academic: { status: null, trend: null, top_features: [], missing: [] }, career: { readiness_score: 52, status: 'watch', trend: 'steady', gaps_open: 3, required: 8 }, alerts: [{ id: 1, title: 'Attendance is slipping', message: 'Down 6 points.', status_tone: 'watch', status_label: 'Watch' }] },
      });
    }
    if (path === '/actions') return reply(200, { actions: [{ id: 1, title: 'Retake SQL', status: 'open' }, { id: 2, title: 'Add marks', status: 'done' }] });
    if (path === '/assessments/pending/1') {
      pending = [];
      return reply(204);
    }
    if (path === '/assessments/skills/4/decision') return reply(201, { attempt: { id: 9 } });
    return null;
  };
  jest.spyOn(Linking, 'openURL').mockResolvedValue(true);
});

test('courses: open, enrol, complete, and add to certifications only when asked', async () => {
  await open('/courses');
  await screen.findByText('SQL basics');
  expect(screen.getAllByText('Beginner · About 10 hours · Completion certificate')).toHaveLength(2);
  expect(screen.getByText('US$45 exam fee')).toBeTruthy();
  await press('link', 'View details for SQL basics, opens in your browser');
  expect(Linking.openURL).toHaveBeenCalledWith('https://a.example/course?x=1');
  expect(calls.at(-1)).toEqual(['POST', '/recommendations/1/events', { event: 'viewed' }]);

  await press('button', 'Mark enrolled: SQL basics');
  await press('button', 'Mark completed: SQL basics');
  await screen.findByText('Add this to your certifications?');
  expect(calls.some(([, p]) => p.startsWith('/certifications'))).toBe(false);
  await press('button', 'Add');
  await screen.findByText('Added to your certifications.');
  expect(calls.at(-1)).toEqual(['POST', '/certifications/from-recommendation/1', {}]);

  await hold('Dismiss SQL certificate');
  await waitFor(() => expect(screen.queryByText('SQL certificate')).toBeNull());
  expect(screen.getByText('Only free options to show for this skill right now.')).toBeTruthy();
  await press('button', 'See all options for SQL');
  await screen.findByText('More SQL');
});

test('projects: start one, add your own, and delete it', async () => {
  await open('/project-recommendations');
  await screen.findByText('Project 2');
  expect(screen.queryByText('Project 3')).toBeNull();
  await press('button', 'Show more projects for SQL');
  await screen.findByText('Project 3');
  await press('button', 'See projects for SQL');
  await press('button', 'Start Project 1');
  await screen.findByText('Started. You can find it in My projects.');
  expect(calls.at(-1)).toEqual(['POST', '/student-projects', { project_id: 1, status: 'in_progress' }]);

  mine = [];
  await press('tab', 'My projects');
  await screen.findByText('No projects yet');
  await press('button', 'Add custom project');
  await press('button', 'Add project');
  await screen.findByText('Choose at least one skill.');
  await fireEvent.changeText(screen.getByLabelText('Title'), 'Taken');
  await press('checkbox', 'SQL');
  await press('button', 'Add project');
  await screen.findByText('You already have a project with this title.');
  await fireEvent.changeText(screen.getByLabelText('Title'), 'Library app');
  await press('button', 'Add project');
  await screen.findByText('Library app');
  expect(calls.at(-1)).toEqual(['POST', '/student-projects', { custom_title: 'Library app', evidence_url: '', skill_ids: [4], evidence_weight: 0.3, status: 'planned' }]);

  await press('combobox', 'Status of Library app');
  await press('radio', 'Completed');
  await screen.findByText('Marked as completed. It now counts toward your job readiness.');
  expect(calls.at(-1)).toEqual(['PATCH', '/student-projects/7', { status: 'completed' }]);
  await hold('Delete Library app');
  await screen.findByText('No projects yet');
});

test('projects wait for a career without blocking the page', async () => {
  needsCareer = true;
  await open('/project-recommendations');
  await screen.findByText('Pick a job goal to begin');
  await press('button', 'Pick a job goal');
  await waitFor(() => expect(screen).toHavePathname('/onboarding/career'));
});

test('progress: signals, saved retakes and next steps', async () => {
  await open('/progress');
  await screen.findByText('Attendance is slipping');
  expect(screen.getByText(/5 of 8 needed skills are at target/)).toBeTruthy();
  expect(screen.getByText('Reach intermediate SQL')).toBeTruthy();
  await press('tab', 'Done');
  await screen.findByText('Add marks');
  await press('button', 'Start SQL now');
  await press('button', 'Start now');
  await waitFor(() => expect(screen).toHavePathname('/assessments/session/9'));
  expect(calls.at(-1)).toEqual(['POST', '/assessments/skills/4/decision', { decision: 'now' }]);
});

test('progress: a saved retake can be removed', async () => {
  await open('/progress');
  await press('button', 'Remove SQL');
  await screen.findByText('Nothing saved for later');
});

test('a finished assessment offers practice options that can be closed', async () => {
  const base = handle;
  const done = { id: 9, skill_id: 4, skill_name: 'SQL', status: 'in_progress', question_count: 5, min_questions: 5, max_questions: 10, estimates: [] };
  handle = async (method, path, body) => {
    if (path === '/assessments/attempts/9') return reply(200, { attempt: done, question: { id: 1, type: 'short_answer', difficulty: 1, question: 'Explain joins.', sequence_no: 6 } });
    if (path === '/assessments/attempts/9/finish') return reply(200, { attempt: { ...done, status: 'completed', score: 61 }, question: null });
    return base(method, path, body);
  };
  await open('/assessments/session/9');
  await press('button', 'Finish now');
  await screen.findByText('Want to practise this skill? Here are some options.');
  expect(screen.getByText('SQL certificate')).toBeTruthy();
  await press('button', 'Close practice options');
  expect(screen.queryByText('SQL certificate')).toBeNull();
});
