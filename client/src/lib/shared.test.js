import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createHttp } from '@shared/api/http';
import * as tokens from '@shared/tokens';
import { changePassword, setToken } from './api/client';

describe('shared colour tokens', () => {
  const css = fs.readFileSync(path.resolve(import.meta.dirname, '../index.css'), 'utf8').replace(/\r\n/g, '\n');
  const colours = (selector) => {
    const block = css.slice(css.indexOf(`${selector} {`)).split('\n}')[0];
    const found = [...block.matchAll(/--([\w-]+):\s*(#[0-9a-f]{6});/g)].filter(([, k]) => !k.startsWith('sidebar'));
    return Object.fromEntries(found.map(([, k, v]) => [k.replace(/-(\w)/g, (_, c) => c.toUpperCase()), v]));
  };

  it('match the web theme', () => {
    expect(Object.keys(tokens.light).length).toBeGreaterThan(20);
    expect(tokens.light).toEqual(colours(':root'));
    expect(tokens.dark).toEqual(colours('.dark'));
  });
});

describe('shared API client', () => {
  afterEach(() => vi.unstubAllGlobals());

  const reply = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
  function setup(answer) {
    const session = { refreshInit: vi.fn(() => ({})), save: vi.fn(), clear: vi.fn() };
    const fetch = vi.fn(async (url, init) => answer(url, init));
    vi.stubGlobal('fetch', fetch);
    return { session, fetch, http: createHttp({ session }) };
  }

  it('refreshes once for several expired calls, then retries them', async () => {
    const { session, fetch, http } = setup((url, init) => {
      if (url === '/api/auth/refresh') return reply(200, { access_token: 'new' });
      return init.headers.Authorization === 'Bearer new' ? reply(200, { ok: true }) : reply(401, { error: 'Expired' });
    });
    http.setToken('old');
    expect(await Promise.all([http.request('GET', '/a'), http.request('GET', '/b')])).toEqual([{ ok: true }, { ok: true }]);
    expect(fetch.mock.calls.filter(([url]) => url === '/api/auth/refresh')).toHaveLength(1);
    expect(session.save).toHaveBeenCalledTimes(1);
  });

  it('ends the session only when the server refuses it', async () => {
    const refused = setup(() => reply(401, { error: 'Ended' }));
    expect((await refused.http.refreshSession()).status).toBe('signed_out');
    expect(refused.session.clear).toHaveBeenCalledTimes(1);

    const offline = setup(() => Promise.reject(new TypeError('Network request failed')));
    expect((await offline.http.refreshSession()).status).toBe('unavailable');
    expect(offline.session.clear).not.toHaveBeenCalled();

    const down = setup(() => reply(503, { error: 'Busy' }));
    expect((await down.http.refreshSession()).status).toBe('unavailable');
    expect(down.session.clear).not.toHaveBeenCalled();
  });

  it('changes the password after the access token has expired', async () => {
    const { fetch } = setup((url, init) => {
      if (url === '/api/auth/refresh') return reply(200, { access_token: 'new' });
      return init.headers.Authorization === 'Bearer new' ? reply(200, { message: 'Password updated.' }) : reply(401, { error: 'Expired' });
    });
    setToken('old');
    expect(await changePassword({ password: 'x' })).toEqual({ message: 'Password updated.' });
    expect(fetch.mock.calls.map(([url]) => url)).toEqual(['/api/auth/password', '/api/auth/refresh', '/api/auth/password']);
  });

  it('reports a wrong current password, or an ended session, without trying again', async () => {
    const wrong = setup(() => reply(400, { error: 'Check the highlighted fields.', fields: { current_password: 'Current password is incorrect.' } }));
    await expect(changePassword({})).rejects.toMatchObject({ status: 400, fields: { current_password: 'Current password is incorrect.' } });
    expect(wrong.fetch).toHaveBeenCalledTimes(1);

    const ended = setup(() => reply(401, { error: 'Ended' }));
    await expect(changePassword({})).rejects.toMatchObject({ status: 401 });
    expect(ended.fetch).toHaveBeenCalledTimes(2);
  });
});
