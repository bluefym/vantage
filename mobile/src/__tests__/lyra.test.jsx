import * as SecureStore from 'expo-secure-store';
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

const LOCKED_UNTIL = '2027-01-24T10:00:00.000Z';
let chat;
let onSend;
let settings;

beforeEach(() => {
  chat = { messages: [], starters: ['What should I work on this week?'], lock: { locked: false }, warning_level: 0 };
  settings = { lyra: { response_length: 'short', cards_expanded: true } };
  handle = async (method, path, body) => {
    if (path === '/lyra/chat' && method === 'GET') return reply(200, chat);
    if (path === '/lyra/chat') return onSend(body.message);
    if (path === '/lyra/clear') {
      if (body.target === 'chat') chat = { ...chat, messages: [] };
      return reply(204);
    }
    if (path.startsWith('/lyra/suggestion')) return reply(200, { suggestion: { text: `Card for ${path.split('=')[1]}`, status: 'fresh', generated_offline: path.endsWith('attendance') } });
    if (path.startsWith('/lyra/summaries')) {
      return reply(200, {
        summaries: [
          { id: 1, section: 'attendance', week_start: '2026-12-14T00:00:00.000Z', summary_text: 'Attendance rose to 82%.', generated_offline: true },
          { id: 2, section: 'assignments', week_start: '2026-11-30T00:00:00.000Z', summary_text: 'Three assignments submitted.', generated_offline: false },
        ],
      });
    }
    if (path === '/settings') return reply(200, settings);
    if (path === '/settings/preferences') {
      settings = { lyra: { response_length: body.lyra_response_length ?? settings.lyra.response_length, cards_expanded: body.lyra_cards_expanded ?? settings.lyra.cards_expanded } };
      return reply(200, settings);
    }
    return null;
  };
});
let nextId = 10;
const said = (role, content, offline = false) => ({ id: (nextId += 1), role, content, generated_offline: offline, created_at: new Date().toISOString() });
const type = async (text) => fireEvent.changeText(await screen.findByLabelText('Message Lyra'), text);

test('chat: a starter, an offline reply, and clearing', async () => {
  onSend = (m) => reply(200, { messages: [said('student', m), said('lyra', 'Attendance is your strongest area.', true)] });
  await open('/lyra');
  await press('button', 'What should I work on this week?');
  await screen.findByText('Attendance is your strongest area.');
  expect(screen.getByText(/generated offline/)).toBeTruthy();
  expect(calls).toEqual([['POST', '/lyra/chat', { message: 'What should I work on this week?' }]]);
  await hold('Clear history');
  await screen.findByText('No messages yet');
  expect(calls.at(-1)).toEqual(['POST', '/lyra/clear', { target: 'chat' }]);
});

test('chat: a lost connection puts the message back in the box', async () => {
  onSend = () => {
    throw new TypeError('Network request failed');
  };
  await open('/lyra');
  await type('How is my attendance?');
  await press('button', 'Send message');
  await screen.findByText(/Can't reach Vantage/);
  expect(screen.getByLabelText('Message Lyra').props.value).toBe('How is my attendance?');
  expect(screen.getByText('No messages yet')).toBeTruthy();
});

test('chat: warnings count up, the third pauses chat, and suggestions keep working', async () => {
  chat.warning_level = 1;
  let level = 1;
  onSend = () => {
    level += 1;
    return reply(200, { messages: [said('student', 'Message withheld.'), said('lyra', `Warning ${level}`)], warning: { level }, ...(level === 3 ? { locked: true, restore_at: LOCKED_UNTIL } : {}) });
  };
  await open('/lyra');
  await screen.findByText(/Reminder 1 of 3 is active/);
  await type('first');
  await press('button', 'Send message');
  await screen.findByText(/Reminder 2 of 3 is active/);
  expect(screen.queryByText('first')).toBeNull();
  await type('second');
  await press('button', 'Send message');
  await screen.findByText('Chat is paused until 24 January 2027. Suggestions and weekly summaries keep working.');
  expect(screen.getByLabelText('Message Lyra').props.editable).toBe(false);
  expect(screen.getByRole('button', { name: 'Send message' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'What should I work on this week?' })).toBeDisabled();
  await press('tab', 'Suggestions');
  await screen.findByText('Card for attendance');
  expect(screen.getByText('Generated offline')).toBeTruthy();
});

test('chat: a lock that started on another device shows as soon as a message is refused', async () => {
  onSend = () => {
    chat = { ...chat, lock: { locked: true, restore_at: LOCKED_UNTIL, restore_label: '24 January 2027' } };
    return reply(423, { error: 'Chat is paused until 24 January 2027.', locked: true });
  };
  await open('/lyra');
  await type('hello');
  await press('button', 'Send message');
  await screen.findByText(/Suggestions and weekly summaries keep working/);
});

test('weekly summaries keep empty weeks, and settings save', async () => {
  await open('/lyra');
  await press('tab', 'Weekly summaries');
  await screen.findByText('Attendance rose to 82%.');
  expect(screen.getByText('Week of 7 Dec 2026')).toBeTruthy();
  expect(screen.getByText('No changes')).toBeTruthy();
  expect(screen.getByText('Attendance · generated offline')).toBeTruthy();
  await press('tab', 'Settings');
  await press('radio', 'Detailed');
  await screen.findByText('Saved');
  expect(calls.at(-1)).toEqual(['PATCH', '/settings/preferences', { lyra_response_length: 'detailed' }]);
  await waitFor(() => expect(screen.getByRole('radio', { name: 'Detailed' })).toBeChecked());
});
