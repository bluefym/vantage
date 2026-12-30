import * as SecureStore from 'expo-secure-store';
import { router } from 'expo-router';
import { act, fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';
import { queryClient } from '@/lib/queries';
import { setServer } from '@/lib/server';
import { endSession, startSession } from '@/lib/session';
import { dismissToast } from '@/lib/toast';

jest.mock('expo-font', () => ({ useFonts: () => [true, null] }));

const reply = (status, body) => ({ ok: status < 400, status, headers: { get: () => 'application/json' }, json: async () => body });
const SQL = { skill_id: 4, name: 'SQL', required_level: 'intermediate', target_proficiency: 65, proficiency: 40, current_level: 'beginner', gap: 25, assessed: true, met: false };
const TYPESCRIPT = { skill_id: 15, name: 'TypeScript', target_level: 'intermediate', target_proficiency: 65, proficiency: 0, gap: 65, assessed: false };
const listed = (over) => ({ source: 'role_required', target_level: 'intermediate', target_proficiency: 65, bank_size: 30, has_completed: false, last_score: null, last_finished_at: null, attempts: 0, in_progress_attempt_id: null, pending: null, ...over });
const QUESTIONS = [
  { id: 101, type: 'mcq', difficulty: 2, question: 'Which clause filters rows?', options: [{ id: 'a', text: 'WHERE' }, { id: 'b', text: 'ORDER BY' }], sequence_no: 1 },
  { id: 102, type: 'short_answer', difficulty: 3, question: 'What does an index do?', options: null, sequence_no: 2 },
];

let calls;
let extras;
let evidence;
let skills;
let attempt;
let nextAnswer;

const session = () => ({ attempt: { ...attempt }, question: attempt.status === 'in_progress' ? QUESTIONS[attempt.question_count] : null });
const review = () => ({
  attempt,
  answers: [
    { id: 1, sequence_no: 1, difficulty: 2, type: 'mcq', question: QUESTIONS[0].question, options: QUESTIONS[0].options, response: 'b', correct: false, score_fraction: 0, expected: { option_id: 'a' }, explanation: 'WHERE filters.' },
    { id: 2, sequence_no: 2, difficulty: 3, type: 'short_answer', question: QUESTIONS[1].question, options: null, response: 'speeds up reads', correct: true, score_fraction: 1, expected: { key_points: ['lookup'] }, explanation: '' },
  ],
});

beforeEach(async () => {
  calls = [];
  extras = [TYPESCRIPT];
  evidence = { projects: [], certifications: [{ id: 5, name: 'Cloud basics', issuer: 'Example', issued_on: '2026-05-01T00:00:00.000Z', expires_on: null, credential_url: null }], internships: [] };
  skills = [listed({ skill_id: 4, name: 'SQL', has_completed: true, last_score: 40, last_finished_at: '2026-12-01T10:00:00.000Z', attempts: 1 }), listed({ skill_id: 2, name: 'React' })];
  attempt = { id: 9, skill_id: 2, skill_name: 'React', status: 'in_progress', question_count: 0, min_questions: 1, max_questions: 10, score: null, estimates: [] };
  nextAnswer = null;
  SecureStore.__store.clear();
  setServer('10.0.0.5');
  global.fetch = jest.fn(async (url, init) => {
    const path = url.split('/api')[1];
    const body = init.body && JSON.parse(init.body);
    const is = (method, p) => init.method === method && path === p;
    if (init.method !== 'GET') calls.push([init.method, path, body]);
    if (path === '/auth/refresh' || path === '/auth/signin') return reply(200, { access_token: 'a', refresh_token: 'r' });
    if (path === '/me') return reply(200, { user: { name: 'Asha Rao', username: 'asha' }, student: { needs_career: false, theme: 'light', target_role: { id: 3, name: 'Data Scientist' } } });
    if (path === '/career/overview')
      return reply(200, {
        role: { id: 3, name: 'Data Scientist' },
        required: [SQL],
        extra_skills: extras,
        readiness: { score: 52, label: 'watch', components: { coverage: 0, assessments: 40 }, extra_component: 1.2, project_evidence: { points: 2, max_points: 5 }, top_features: [] },
        readiness_history: [{ taken_at: '2026-12-01', readiness_score: 48 }, { taken_at: '2026-12-20', readiness_score: 52 }],
      });
    if (path === '/dashboard') return reply(503, { error: 'Not part of this test.' });
    if (path === '/career/catalogue') return reply(200, { skills: [{ id: 4, name: 'SQL', category: 'data', required_for_role: true }, { id: 11, name: 'Docker', category: 'devops' }] });
    if (is('POST', '/career/extra-skills')) {
      extras = [...extras, { ...TYPESCRIPT, skill_id: 11, name: 'Docker' }];
      return reply(201, {});
    }
    if (is('DELETE', '/career/extra-skills/15')) {
      extras = extras.filter((s) => s.skill_id !== 15);
      return reply(200, {});
    }
    const kind = path.match(/^\/career\/(projects|certifications|internships)/)?.[1];
    if (kind && init.method === 'GET') return reply(200, { [kind]: evidence[kind] });
    if (kind && init.method === 'POST' && !body.name) return reply(400, { error: 'Check the highlighted fields.', fields: { name: 'Enter the certification name.' } });
    if (kind) return reply(200, {});
    if (path === '/assessments/skills') return reply(200, { skills });
    if (path === '/assessments/skills/4/attempts') return reply(200, { attempts: [{ id: 9, status: 'completed', score: 40, question_count: 6, started_at: '2026-12-01', finished_at: '2026-12-01' }] });
    if (path === '/assessments/skills/4/decision') return reply(201, body.decision === 'now' ? session() : { pending_id: 1 });
    if (path === '/assessments/skills/2/start') return reply(201, session());
    if (is('GET', '/assessments/attempts/9')) return reply(200, attempt.status === 'in_progress' ? session() : review());
    if (path === '/assessments/attempts/9/answers') {
      if (nextAnswer) return nextAnswer();
      attempt = { ...attempt, question_count: attempt.question_count + 1, estimates: [...attempt.estimates, 55] };
      const finished = attempt.question_count === 2;
      if (finished) attempt = { ...attempt, status: 'completed', score: 61, stop_reason: 'stable' };
      const feedback = finished ? { correct: true, score_fraction: 1, expected: { key_points: ['lookup'] }, matched: ['lookup'], explanation: 'Indexes speed up lookups.' } : { correct: false, score_fraction: 0, expected: { option_id: 'a' }, explanation: 'WHERE filters.' };
      return reply(200, { feedback, finished, ...session() });
    }
    if (path === '/assessments/attempts/9/abandon') {
      attempt = { ...attempt, status: 'abandoned' };
      return reply(204);
    }
    if (path === '/assessments/attempts/9/answers/1/explain') return reply(200, { text: 'WHERE keeps matching rows.', generated_offline: true });
    if (path.startsWith('/lyra/suggestion')) return reply(200, { suggestion: { text: `Card for ${path.split('=')[1]}`, status: 'fresh' } });
    return reply(200, {});
  });
  await startSession('/auth/signin', {});
});
afterEach(async () => {
  await act(async () => {
    dismissToast();
    await endSession({ revoke: false });
    queryClient.clear();
  });
});

const open = (initialUrl) => renderRouter('./src/app', { initialUrl });
const press = async (role, name) => fireEvent.press(await screen.findByRole(role, { name }));
const confirmHold = async (button) => fireEvent(button, 'accessibilityAction', { nativeEvent: { actionName: 'confirm' } });

test('career: readiness, extra skills and changing experience', async () => {
  await open('/career?section=certifications');
  await screen.findByText('Needs attention soon');
  expect(screen.getByText('25 points to go')).toBeTruthy();
  // The link opened the certifications tab.
  await screen.findByText('Cloud basics');

  await press('button', 'Add certification');
  await press('button', 'Save');
  await screen.findByText('Enter the certification name.');
  await fireEvent.changeText(screen.getByLabelText('Name'), 'Data basics');
  await press('button', 'Save');
  await screen.findByText('Certification saved.');
  expect(calls.at(-1)).toEqual(['POST', '/career/certifications', { name: 'Data basics', issuer: '', issued_on: '', expires_on: '', credential_url: '' }]);

  await press('button', 'Edit Cloud basics');
  await press('button', 'Save');
  await waitFor(() => expect(calls.at(-1)).toEqual(['PATCH', '/career/certifications/5', { name: 'Cloud basics', issuer: 'Example', issued_on: '2026-05-01', expires_on: '', credential_url: '' }]));

  await press('button', 'Add skill');
  await press('combobox', 'Skill');
  expect(screen.queryByRole('radio', { name: 'SQL' })).toBeNull();
  await press('radio', 'Docker');
  await fireEvent.press(screen.getAllByRole('button', { name: 'Add skill' }).at(-1));
  await screen.findByText('Skill added.');
  expect(calls.at(-1)).toEqual(['POST', '/career/extra-skills', { skill_id: 11, target_level: 'intermediate' }]);
  await confirmHold(await screen.findByRole('button', { name: 'Remove TypeScript' }));
  await waitFor(() => expect(screen.queryByText('TypeScript')).toBeNull());
});

test('a career link to a skill already taken asks now or later', async () => {
  await open('/career');
  await press('button', 'Retake the SQL quiz');
  await screen.findByText('Retake SQL?');
  screen.getByText(/last time\. Start now, or do it later\? Your score updates when you finish\./);
  expect(calls.some(([, p]) => p.startsWith('/assessments'))).toBe(false);
  await press('button', 'Do it later');
  await screen.findByText('Added to My next steps. Start it whenever you are ready.');
  expect(calls.at(-1)).toEqual(['POST', '/assessments/skills/4/decision', { decision: 'later' }]);
  await press('button', 'SQL history');
  await press('link', 'Review attempt from 1 Dec 2026');
  await waitFor(() => expect(screen).toHavePathname('/assessments/session/9'));
});

test('a full session: answer, look back, see the result, review and ask Lyra', async () => {
  await open('/assessments');
  await press('button', 'Start React');
  await screen.findByText('Which clause filters rows?');
  expect(screen.getByRole('button', { name: 'Submit answer' })).toBeDisabled();
  await press('radio', 'ORDER BY');
  await press('button', 'Submit answer');
  await screen.findByText('Not quite');
  expect(screen.getByText('The answer is: WHERE')).toBeTruthy();
  expect(screen.getByText('1 answered')).toBeTruthy();
  expect(calls.at(-1)).toEqual(['POST', '/assessments/attempts/9/answers', { question_id: 101, response: 'b' }]);

  await press('button', 'Next question');
  await fireEvent.changeText(await screen.findByLabelText('Your answer (short answer)'), 'speeds');
  expect(screen.getByRole('button', { name: 'Submit answer' })).toBeDisabled();
  await fireEvent.changeText(screen.getByLabelText('Your answer (short answer)'), 'speeds up reads');
  // Looking back does not lose the half-written answer.
  await press('button', 'Previous');
  expect(screen.getByText('Viewing an earlier answer')).toBeTruthy();
  await press('button', 'Next');
  expect(screen.getByLabelText('Your answer (short answer)').props.value).toBe('speeds up reads');

  await press('button', 'Submit answer');
  await screen.findByText('Correct');
  // Data refreshing in the background must not skip past the feedback.
  await act(async () => jest.advanceTimersByTimeAsync(3000));
  await press('button', 'See result');
  await screen.findByText('61');
  await press('button', 'Review answers');
  await screen.findByText('React review');
  await press('button', 'Ask Lyra to explain');
  await screen.findByText('WHERE keeps matching rows.');
  expect(screen.getByText('Lyra · generated offline')).toBeTruthy();
  await press('button', 'All skill quizzes');
  await waitFor(() => expect(screen).toHavePathname('/assessments'));
});

test('back keeps the student in a session until they hold to leave', async () => {
  await open('/assessments');
  await press('button', 'Start React');
  await screen.findByText('Which clause filters rows?');
  await act(async () => router.back());
  await screen.findByText('Leave this quiz?');
  expect(screen).toHavePathname('/assessments/session/9');
  await press('button', 'Keep going');
  await waitFor(() => expect(screen.queryByText('Leave this quiz?')).toBeNull());
  expect(attempt.status).toBe('in_progress');

  await act(async () => router.back());
  await confirmHold(await screen.findByRole('button', { name: 'Hold to leave' }));
  await waitFor(() => expect(screen).toHavePathname('/assessments'));
  expect(attempt.status).toBe('abandoned');
  expect(screen.getByText('Quiz saved. It will not affect your scores.')).toBeTruthy();
});

test('when an answer was saved but its reply was lost, sending again moves on', async () => {
  await open('/assessments/session/9');
  await press('radio', 'WHERE');
  nextAnswer = () => {
    attempt = { ...attempt, question_count: 1 };
    throw new TypeError('Network request failed');
  };
  await press('button', 'Submit answer');
  await screen.findByText(/Can't reach Vantage/);
  expect(screen.getByText('Which clause filters rows?')).toBeTruthy();
  nextAnswer = () => reply(409, { error: 'That question is not the current one. Reload to continue.' });
  await press('button', 'Submit answer');
  await screen.findByText('What does an index do?');
});
