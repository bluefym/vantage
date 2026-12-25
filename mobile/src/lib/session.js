import * as SecureStore from 'expo-secure-store';
import { createApi, createHttp } from '@shared/api/http';
import { getServer } from './server';

// The refresh token lives in Android's secure storage; the access token only in memory.
const KEY = 'vantage_refresh_token';
let refreshToken;
let generation = 0; // changes on sign-in and sign-out, so a late refresh cannot revive an old session
const endedListeners = new Set();

async function readToken() {
  if (refreshToken === undefined) {
    const stored = await SecureStore.getItemAsync(KEY);
    if (refreshToken === undefined) refreshToken = stored;
  }
  return refreshToken;
}

async function writeToken(token) {
  refreshToken = token;
  await (token ? SecureStore.setItemAsync(KEY, token) : SecureStore.deleteItemAsync(KEY));
}

export class OfflineError extends Error {
  constructor(message = "Can't reach Vantage. Check your connection and try again.") {
    super(message);
    this.status = 0;
    this.fields = {};
  }
}

// Android waits minutes for an address that does not answer, so every call has a limit.
// Lyra replies are written by a local model and need longer.
async function fetcher(url, init) {
  if (!getServer()) throw new OfflineError('Enter a valid server address.');
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), /\/lyra\/|\/explain$/.test(url) ? 90_000 : 20_000);
  try {
    return await fetch(url, { ...init, signal: abort.signal });
  } catch {
    throw new OfflineError();
  } finally {
    clearTimeout(timer);
  }
}

let refreshingFor = 0;
const http = createHttp({
  base: () => `${getServer()}/api`,
  headers: { 'X-Vantage-Client': 'android' },
  fetchOptions: { credentials: 'omit' },
  fetcher,
  session: {
    async refreshInit() {
      refreshingFor = generation;
      const token = await readToken();
      if (!token) return null;
      return { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ refresh_token: token }) };
    },
    async save(body) {
      if (refreshingFor !== generation) throw new Error('The session changed during a refresh.');
      await writeToken(body.refresh_token);
    },
    async clear() {
      if (refreshingFor !== generation) return;
      await writeToken(null);
      endedListeners.forEach((fn) => fn());
    },
  },
});

export const { refreshSession, request } = http;
export const api = createApi(http.request);

// Called when the server ends the session, for example after a password reset.
export function onSessionEnded(fn) {
  endedListeners.add(fn);
  return () => endedListeners.delete(fn);
}

export async function startSession(path, body) {
  const r = await api.post(path, body);
  generation += 1;
  await writeToken(r.refresh_token);
  http.setToken(r.access_token);
}

// Changing the password ends every other session, so the server needs this phone's token to keep it
// signed in. Refreshing first means no other call replaces that token while the change is on its way.
export async function changePassword(values) {
  if ((await http.refreshSession()).status === 'unavailable') throw new OfflineError();
  return api.post('/auth/password', { ...values, refresh_token: await readToken() });
}

// Signs out on this phone straight away, then tells the server if it can be reached.
export async function endSession({ revoke = true } = {}) {
  const token = await readToken();
  generation += 1;
  http.setToken(null);
  await writeToken(null);
  if (revoke && token) await api.post('/auth/signout', { refresh_token: token }).catch(() => {});
}
