import * as SecureStore from 'expo-secure-store';

const reply = (status, body) => ({ ok: status < 400, status, headers: { get: () => 'application/json' }, json: async () => body });
const KEY = 'vantage_refresh_token';

// Each test gets its own copy of the session, as if the app had just started.
function start({ stored, answer }) {
  let mod;
  SecureStore.__store.clear();
  jest.isolateModules(() => {
    jest.doMock('expo-secure-store', () => SecureStore);
    SecureStore.__store.set('vantage_server', 'http://10.0.0.5:4000');
    if (stored) SecureStore.__store.set(KEY, stored);
    mod = require('@/lib/session');
  });
  global.fetch = jest.fn(answer);
  return mod;
}
const refreshCalls = () => global.fetch.mock.calls.filter(([url]) => url.endsWith('/auth/refresh'));

test('sign-in keeps the refresh token in secure storage and sends the access token', async () => {
  const s = start({ answer: async (url) => (url.endsWith('/signin') ? reply(200, { access_token: 'a1', refresh_token: 'r1' }) : reply(200, {})) });
  await s.startSession('/auth/signin', { identifier: 'x', password: 'y' });
  expect(SecureStore.__store.get(KEY)).toBe('r1');
  await s.api.get('/me');
  const [url, init] = global.fetch.mock.calls[1];
  expect(url).toBe('http://10.0.0.5:4000/api/me');
  expect(init.headers).toMatchObject({ Authorization: 'Bearer a1', 'X-Vantage-Client': 'android' });
});

test('several expired calls share one refresh, and the new token is saved', async () => {
  const s = start({
    stored: 'r1',
    answer: async (url, init) => {
      if (url.endsWith('/auth/refresh')) return reply(200, { access_token: 'a2', refresh_token: 'r2' });
      return init.headers.Authorization === 'Bearer a2' ? reply(200, { ok: true }) : reply(401, { error: 'Expired' });
    },
  });
  await Promise.all([s.api.get('/a'), s.api.get('/b')]);
  expect(refreshCalls()).toHaveLength(1);
  expect(JSON.parse(refreshCalls()[0][1].body)).toEqual({ refresh_token: 'r1' });
  expect(SecureStore.__store.get(KEY)).toBe('r2');
});

test('a refused refresh signs out; an unreachable server does not', async () => {
  const refused = start({ stored: 'r1', answer: async () => reply(401, { error: 'Ended' }) });
  const ended = jest.fn();
  refused.onSessionEnded(ended);
  expect((await refused.refreshSession()).status).toBe('signed_out');
  expect(SecureStore.__store.has(KEY)).toBe(false);
  expect(ended).toHaveBeenCalledTimes(1);

  const offline = start({ stored: 'r1', answer: () => Promise.reject(new TypeError('Network request failed')) });
  expect((await offline.refreshSession()).status).toBe('unavailable');
  expect(SecureStore.__store.get(KEY)).toBe('r1');
  await expect(offline.api.get('/me')).rejects.toThrow("Can't reach Vantage");
});

test('a password change sends the newest refresh token, and nothing when the server is unreachable', async () => {
  const s = start({ stored: 'r1', answer: async (url) => (url.endsWith('/auth/refresh') ? reply(200, { access_token: 'a2', refresh_token: 'r2' }) : reply(200, { message: 'Password updated.' })) });
  await s.changePassword({ current_password: 'old', password: 'new' });
  const [url, init] = global.fetch.mock.calls.at(-1);
  expect(url).toBe('http://10.0.0.5:4000/api/auth/password');
  expect(init.headers.Authorization).toBe('Bearer a2');
  expect(JSON.parse(init.body)).toEqual({ current_password: 'old', password: 'new', refresh_token: 'r2' });
  expect(SecureStore.__store.get(KEY)).toBe('r2');

  const offline = start({ stored: 'r1', answer: () => Promise.reject(new TypeError('Network request failed')) });
  await expect(offline.changePassword({})).rejects.toThrow("Can't reach Vantage");
  expect(global.fetch).toHaveBeenCalledTimes(1);
});

test('signing out during a refresh does not bring the session back', async () => {
  let release;
  const s = start({
    stored: 'r1',
    answer: (url) => (url.endsWith('/auth/refresh') ? new Promise((r) => (release = () => r(reply(200, { access_token: 'a2', refresh_token: 'r2' })))) : Promise.resolve(reply(204))),
  });
  const pending = s.refreshSession();
  while (!release) await new Promise((r) => setTimeout(r, 0));
  await s.endSession();
  release();
  expect((await pending).status).toBe('unavailable');
  expect(SecureStore.__store.has(KEY)).toBe(false);
});
