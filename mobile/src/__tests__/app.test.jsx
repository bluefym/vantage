import * as SecureStore from 'expo-secure-store';
import { act, fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';
import { setServer } from '@/lib/server';
import { queryClient } from '@/lib/queries';
import { endSession, startSession } from '@/lib/session';

jest.mock('expo-font', () => ({ useFonts: () => [true, null] }));

const reply = (status, body) => ({ ok: status < 400, status, headers: { get: () => 'application/json' }, json: async () => body });
const ROLE = { id: 3, name: 'Data Scientist', description: 'Models and data', requirements: [{ skill_id: 1, name: 'Python', required_level: 'advanced' }] };
let needsCareer;
let online;

beforeEach(async () => {
  needsCareer = true;
  online = true;
  SecureStore.__store.clear();
  setServer('10.0.0.5');
  global.fetch = jest.fn(async (url, init) => {
    if (!online) throw new TypeError('Network request failed');
    const path = url.split('/api')[1];
    if (path === '/auth/signin') return JSON.parse(init.body).password === 'right one' ? reply(200, { access_token: 'a', refresh_token: 'r' }) : reply(401, { error: 'no' });
    if (path === '/auth/refresh') return reply(200, { access_token: 'a', refresh_token: 'r2' });
    if (path === '/me') return reply(200, { user: { name: 'Asha Rao', username: 'asha' }, student: { needs_career: needsCareer, theme: 'dark' } });
    if (path === '/career/roles') return reply(200, { roles: [ROLE] });
    if (path === '/career/role') {
      needsCareer = false;
      return reply(200, {});
    }
    return reply(204);
  });
});
afterEach(async () => {
  await act(async () => {
    await endSession({ revoke: false });
    queryClient.clear();
  });
});

const open = async () => renderRouter('./src/app', { initialUrl: '/' });

test('sign in, choose a career, reach the dashboard, sign out', async () => {
  await open();
  await screen.findByText('See your grades, attendance and job skills in one place.');

  await fireEvent.changeText(screen.getByLabelText('Username or email'), 'asha');
  await fireEvent.changeText(screen.getByLabelText('Password'), 'wrong one');
  await fireEvent.press(screen.getByRole('button', { name: 'Sign in' }));
  await screen.findByText('Username, email or password is incorrect.');

  await fireEvent.changeText(screen.getByLabelText('Password'), 'right one');
  await fireEvent.press(screen.getByRole('button', { name: 'Sign in' }));
  await screen.findByText('Pick your job goal');
  expect(SecureStore.__store.get('vantage_refresh_token')).toBe('r');

  // Grades and attendance is open before a career is chosen; the dashboard leads back here.
  await fireEvent.press(screen.getByRole('button', { name: 'Open Grades and attendance' }));
  await waitFor(() => expect(screen).toHavePathname('/academic'));
  await fireEvent.press(screen.getByText('Dashboard'));
  await waitFor(() => expect(screen).toHavePathname('/onboarding/career'));

  await fireEvent.press(await screen.findByRole('radio', { name: /Data Scientist/ }));
  await fireEvent.press(screen.getByRole('button', { name: 'Confirm and continue' }));
  await waitFor(() => expect(screen).toHavePathname('/dashboard'));

  await fireEvent.press(screen.getByText('More'));
  await fireEvent.press(await screen.findByRole('button', { name: 'Sign out' }));
  await waitFor(() => expect(screen).toHavePathname('/sign-in'));
  expect(SecureStore.__store.has('vantage_refresh_token')).toBe(false);
});

test('an unreachable server keeps the student signed in and can be retried', async () => {
  needsCareer = false;
  await startSession('/auth/signin', { password: 'right one' });
  online = false;
  await open();
  await screen.findByText("Can't reach Vantage");
  online = true;
  await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
  await waitFor(() => expect(screen).toHavePathname('/dashboard'));
});
