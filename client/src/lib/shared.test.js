import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createHttp } from '@shared/api/http';
import { COLORS, DEFAULT_THEME, DESIGN_THEMES, toDesignTheme } from '@shared/tokens';
import { changePassword, setToken } from './api/client';

describe('shared colour tokens', () => {
  const css = fs.readFileSync(path.resolve(import.meta.dirname, '../index.css'), 'utf8').replace(/\r\n/g, '\n');
  const colours = (selector) => {
    const block = css.slice(css.indexOf(selector)).split('\n}')[0];
    const found = [...block.matchAll(/--([\w-]+):\s*(#[0-9a-f]{6});/g)].filter(([, k]) => !k.startsWith('sidebar'));
    return Object.fromEntries(found.map(([, k, v]) => [k.replace(/-(\w)/g, (_, c) => c.toUpperCase()), v]));
  };

  const styles = DESIGN_THEMES;

  it('match the web theme in every theme', () => {
    const base = { light: colours(':root,\n'), dark: colours('.dark,\n') };
    expect(Object.keys(base.light).length).toBeGreaterThan(20);
    expect(COLORS.z).toEqual(base);
    for (const s of ['x', 'y']) {
      expect(COLORS[s].light).toEqual({ ...base.light, ...colours(`\n[data-theme="${s}"] {`) });
      expect(COLORS[s].dark).toEqual({ ...base.dark, ...colours(`\n[data-theme="${s}"].dark {`) });
    }
  });

  it('keep the same status colours in every theme', () => {
    const keys = ['statusRisk', 'statusWatch', 'statusOnTrack', 'statusDivergence', 'destructive'];
    for (const s of styles) for (const mode of ['light', 'dark']) for (const k of keys) expect(COLORS[s][mode][k]).toBe(COLORS.z[mode][k]);
  });

  it('fall back to the default theme', () => {
    expect(DEFAULT_THEME).toBe('z');
    expect(toDesignTheme('y')).toBe('y');
    expect(toDesignTheme('w')).toBe('z');
    expect(toDesignTheme(undefined)).toBe('z');
  });

  const lum = (hex) => {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const contrast = (a, b) => {
    const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
    return (hi + 0.05) / (lo + 0.05);
  };

  it.each(styles.flatMap((s) => [[s, 'light'], [s, 'dark']]))('are readable in theme %s, %s', (s, mode) => {
    const c = COLORS[s][mode];
    for (const surface of ['background', 'card', 'muted', 'popover']) {
      expect(contrast(c.foreground, c[surface])).toBeGreaterThanOrEqual(7);
      expect(contrast(c.mutedForeground, c[surface])).toBeGreaterThanOrEqual(4.5);
      expect(contrast(c.link, c[surface])).toBeGreaterThanOrEqual(4.5);
      expect(contrast(c.ring, c[surface])).toBeGreaterThanOrEqual(3);
      expect(contrast(c.primaryBorder, c[surface])).toBeGreaterThanOrEqual(3);
    }
    for (const [text, fill] of [['primaryForeground', 'primary'], ['selectedForeground', 'selected'], ['accentForeground', 'accent'], ['mutedForeground', 'accent'], ['secondaryForeground', 'secondary'], ['background', 'foreground']]) {
      expect(contrast(c[text], c[fill])).toBeGreaterThanOrEqual(4.5);
    }
    expect(contrast(c.destructive, c.card)).toBeGreaterThanOrEqual(4.5);
    // Icons and borders, never text.
    for (const k of ['statusRisk', 'statusWatch', 'statusOnTrack', 'statusDivergence']) expect(contrast(c[k], c.card)).toBeGreaterThanOrEqual(3);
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
