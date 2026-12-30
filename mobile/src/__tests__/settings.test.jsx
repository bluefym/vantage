import * as SecureStore from 'expo-secure-store';
import { StyleSheet } from 'react-native';
import { shareAsync } from 'expo-sharing';
import { router } from 'expo-router';
import { act, fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';
import { COLORS, SHAPE } from '@shared/tokens';
import { queryClient } from '@/lib/queries';
import { setServer } from '@/lib/server';
import { endSession, startSession } from '@/lib/session';
import { dismissToast } from '@/lib/toast';

jest.mock('expo-font', () => ({ useFonts: () => [true, null] }));

jest.mock('expo-sharing', () => ({ shareAsync: jest.fn(async () => {}) }));
jest.mock('expo-file-system', () => {
  const files = {};
  const pathOf = (parts) => parts.map((p) => p.uri || p).join('/');
  class Item {
    constructor(...parts) {
      this.uri = pathOf(parts);
    }
    get exists() {
      return Object.keys(files).some((k) => k.startsWith(this.uri));
    }
    create() {
      files[this.uri] = '';
    }
    write(text) {
      files[this.uri] = text;
    }
    delete() {
      for (const k of Object.keys(files)) if (k.startsWith(this.uri)) delete files[k];
    }
  }
  return { __files: files, File: Item, Directory: Item, Paths: { cache: 'cache' } };
});

const reply = (status, body) => ({ ok: status < 400, status, headers: { get: () => (typeof body === 'string' ? 'text/csv' : 'application/json') }, json: async () => body, text: async () => body });
let calls;
let handle;
let needsCareer;
let account;
let theme;
let designTheme;

beforeEach(async () => {
  calls = [];
  needsCareer = false;
  theme = 'light';
  designTheme = 'z';
  account = { name: 'Asha Rao', username: 'asha', email: 'asha@example.test' };
  SecureStore.__store.clear();
  setServer('10.0.0.5');
  global.fetch = jest.fn(async (url, init) => {
    const path = url.split('/api')[1];
    const body = init.body && JSON.parse(init.body);
    if (path === '/auth/refresh' || path === '/auth/signin') return reply(200, { access_token: 'a', refresh_token: 'r' });
    if (path === '/me') return reply(200, { user: { ...account, created_at: '2026-03-04T10:00:00.000Z' }, counts: { academic_records: 24, completed_assessments: 3, projects: 2 }, student: { needs_career: needsCareer, theme, design_theme: designTheme, lyra_cards_expanded: true, target_role: needsCareer ? null : { id: 3, name: 'Data Scientist' } } });
    if (init.method !== 'GET') calls.push([init.method, path, body]);
    return (await handle(init.method, path, body)) || reply(404, { error: 'Not part of this test.' });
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

const files = () => require('expo-file-system').__files;
let extras;
let prefs;
let deleted;

beforeEach(() => {
  shareAsync.mockClear();
  extras = [{ skill_id: 15, name: 'TypeScript', target_level: 'intermediate' }];
  prefs = { attendance_target: 75, recommendations_paid_first: false };
  deleted = false;
  handle = async (method, path, body) => {
    if (path === '/career/role-history') return reply(200, { history: [{ role_name: 'Data Scientist', selected_at: '2026-10-01' }, { role_name: 'DevOps Engineer', selected_at: '2026-03-04' }] });
    if (path === '/settings') return reply(200, { account, theme, ...prefs, lyra: { response_length: 'short', cards_expanded: true } });
    if (path === '/settings/account') {
      if (body.username === 'taken') return reply(409, { error: 'Some details are already in use.', fields: { username: 'That username is taken.' } });
      account = body;
      return reply(200, {});
    }
    if (path === '/auth/password') return body.current_password === 'old password' ? reply(200, { message: 'Password updated.' }) : reply(400, { error: 'Check the highlighted fields.', fields: { current_password: 'Current password is incorrect.' } });
    if (path === '/settings/preferences') {
      if (body.theme) theme = body.theme;
      if (body.design_theme) designTheme = body.design_theme;
      prefs = { ...prefs, ...body };
      return reply(200, {});
    }
    if (path === '/career/extra-skills') return reply(200, { extra_skills: extras });
    if (path === '/career/extra-skills/15') {
      extras = [];
      return reply(200, {});
    }
    if (path === '/settings/export/datasets') return reply(200, { datasets: ['academic', 'lyra_chat'] });
    if (path === '/settings/export?dataset=lyra_chat') return reply(200, 'created_at,role\n');
    if (path === '/settings/delete-account') {
      if (body.password !== 'old password') return reply(400, { error: 'Check the highlighted fields.', fields: { password: 'Password is incorrect.' } });
      deleted = true;
      return reply(204);
    }
    return null;
  };
});
const type = async (label, text) => fireEvent.changeText(await screen.findByLabelText(label), text);

test('profile shows the account, counts and role history', async () => {
  await open('/profile');
  await screen.findByText('asha@example.test');
  expect(screen.getByText('Member since March 2026')).toBeTruthy();
  expect(screen.getByText('24')).toBeTruthy();
  await screen.findByText('DevOps Engineer · from 4 Mar 2026');
  await press('button', 'Edit in settings');
  await waitFor(() => expect(screen).toHavePathname('/settings'));
});

test('account and password: server errors land on their fields, and saves clear the passwords', async () => {
  await open('/settings');
  await type('Username', 'taken');
  await press('button', 'Save account');
  await screen.findByText('That username is taken.');
  await type('Username', 'asha.rao');
  await press('button', 'Save account');
  await screen.findByText('Saved');
  expect(calls.at(-1)).toEqual(['PATCH', '/settings/account', { name: 'Asha Rao', username: 'asha.rao', email: 'asha@example.test' }]);

  await type('Current password', 'wrong');
  await type('New password', 'new password');
  await type('Confirm new password', 'new passwerd');
  await press('button', 'Update password');
  await screen.findByText('Passwords do not match.');
  await type('Confirm new password', 'new password');
  await press('button', 'Update password');
  await screen.findByText('Current password is incorrect.');
  await type('Current password', 'old password');
  await press('button', 'Update password');
  await waitFor(() => expect(screen.getByLabelText('New password').props.value).toBe(''));
  expect(calls.at(-1)).toEqual(['POST', '/auth/password', { current_password: 'old password', password: 'new password', confirm_password: 'new password', refresh_token: 'r' }]);
  expect(screen).toHavePathname('/settings');
});

test('preferences: theme, attendance target, paid first and extra skills', async () => {
  await open('/settings');
  await press('radio', 'Dark');
  await waitFor(() => expect(calls.at(-1)).toEqual(['PATCH', '/settings/preferences', { theme: 'dark' }]));
  await waitFor(() => expect(screen.getByRole('radio', { name: 'Dark' })).toBeChecked());
  await type('Target %', '20');
  await press('button', 'Save target');
  await screen.findByText('Target must be between 50 and 100.');
  await type('Target %', '80');
  await press('button', 'Save target');
  await waitFor(() => expect(calls.at(-1)).toEqual(['PATCH', '/settings/preferences', { attendance_target: 80 }]));
  await fireEvent(screen.getByLabelText('Show paid options first'), 'valueChange', true);
  await waitFor(() => expect(calls.at(-1)).toEqual(['PATCH', '/settings/preferences', { recommendations_paid_first: true }]));
  await hold('Remove TypeScript');
  await screen.findByText('No skills added yet');
});

test('the theme changes at once, is saved, and leaves light or dark alone', async () => {
  await open('/settings');
  expect(await screen.findByRole('radio', { name: 'Z' })).toBeChecked();
  const title = () => StyleSheet.flatten(screen.getByText('Appearance').props.style);
  expect(title()).toMatchObject({ color: COLORS.z.light.foreground, fontSize: SHAPE.z.type.base, fontFamily: 'Inter_500Medium' });
  await press('radio', 'X');
  await waitFor(() => expect(calls.at(-1)).toEqual(['PATCH', '/settings/preferences', { design_theme: 'x' }]));
  await waitFor(() => expect(screen.getByRole('radio', { name: 'X' })).toBeChecked());
  expect(title()).toMatchObject({ color: COLORS.x.light.foreground, fontSize: SHAPE.x.type.base, fontFamily: 'SourceSerif4_600SemiBold' });
  expect(screen.getByRole('radio', { name: 'Light' })).toBeChecked();
});

test('an export opens the share sheet, and signing out removes the file', async () => {
  await open('/settings');
  await press('button', 'Download Lyra chat');
  await waitFor(() => expect(shareAsync).toHaveBeenCalledWith('cache/exports/vantage-lyra_chat.csv', expect.objectContaining({ mimeType: 'text/csv' })));
  expect(files()['cache/exports/vantage-lyra_chat.csv']).toBe('created_at,role\n');
  await act(async () => router.navigate('/more'));
  await press('button', 'Sign out');
  await waitFor(() => expect(screen).toHavePathname('/sign-in'));
  expect(files()).toEqual({});
});

test('deleting the account needs the password and DELETE, then signs out on this phone', async () => {
  await open('/settings');
  const button = await screen.findByRole('button', { name: 'Hold to delete account' });
  expect(button).toBeDisabled();
  await type('Password', 'wrong');
  await type('Type DELETE to confirm', 'delete');
  expect(button).toBeDisabled();
  await type('Type DELETE to confirm', 'DELETE');
  await hold('Hold to delete account');
  await screen.findByText('Password is incorrect.');
  expect(deleted).toBe(false);
  await act(async () => jest.advanceTimersByTimeAsync(3000));

  await type('Password', 'old password');
  await hold('Hold to delete account');
  await waitFor(() => expect(screen).toHavePathname('/sign-in'));
  expect(calls.at(-1)).toEqual(['POST', '/settings/delete-account', { password: 'old password', confirmation: 'DELETE' }]);
  expect(SecureStore.__store.get('vantage_refresh_token')).toBeUndefined();
});
