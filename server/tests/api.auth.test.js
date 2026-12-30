'use strict';

const { setupApi } = require('./helpers');

const { ctx, client, student } = setupApi();

describe('sign-up and sign-in', () => {
  test('sign-up returns an access token and sets the refresh cookie', async () => {
    const c = await student();
    expect(c.token).toEqual(expect.any(String));
    expect(c.cookie).toMatch(/^vantage_rt=/);
    const me = await c.get('/me');
    expect(me.status).toBe(200);
  });

  test('username and email are stored lowercase', async () => {
    const c = client();
    const r = await c.post('/auth/signup', {
      name: 'Mixed Case',
      username: 'Mixed.Case_1',
      email: 'Mixed.Case@Example.TEST',
      password: 'correct horse 1',
      confirm_password: 'correct horse 1',
    });
    expect(r.status).toBe(201);
    const [[u]] = await ctx.db.query("SELECT username, email FROM users WHERE username = 'mixed.case_1'");
    expect(u).toEqual({ username: 'mixed.case_1', email: 'mixed.case@example.test' });
  });

  test('validation errors name the fields', async () => {
    const r = await client().post('/auth/signup', { name: '', username: 'x', email: 'nope', password: 'short', confirm_password: 'other' });
    expect(r.status).toBe(400);
    expect(Object.keys(r.body.fields)).toEqual(expect.arrayContaining(['name', 'username', 'email', 'password']));
  });

  test('duplicate username or email is a conflict', async () => {
    const a = await student();
    const r = await client().post('/auth/signup', {
      name: 'Copy',
      username: a.creds.username.toUpperCase(),
      email: `other_${a.creds.email}`,
      password: 'correct horse 1',
      confirm_password: 'correct horse 1',
    });
    expect(r.status).toBe(409);
  });

  test('sign-in works with username or email, and rejects a wrong password', async () => {
    const a = await student();
    for (const identifier of [a.creds.username, a.creds.email.toUpperCase()]) {
      const r = await client().post('/auth/signin', { identifier, password: a.creds.password });
      expect(r.status).toBe(200);
      expect(r.body.access_token).toEqual(expect.any(String));
    }
    const bad = await client().post('/auth/signin', { identifier: a.creds.username, password: 'wrong password' });
    expect(bad.status).toBe(401);
  });
});

describe('tokens', () => {
  test('protected routes need a token', async () => {
    expect((await client().get('/me')).status).toBe(401);
    const c = client();
    c.token = 'not-a-token';
    expect((await c.get('/me')).status).toBe(401);
  });

  test('refresh rotates the cookie, and an old refresh token is refused', async () => {
    const c = await student();
    const oldCookie = c.cookie;
    const r = await c.post('/auth/refresh');
    expect(r.status).toBe(200);
    expect(c.cookie).not.toEqual(oldCookie);

    const replay = client();
    replay.cookie = oldCookie;
    expect((await replay.post('/auth/refresh')).status).toBe(401);
  });

  test('sign-out revokes the refresh token', async () => {
    const c = await student();
    const cookie = c.cookie;
    expect((await c.post('/auth/signout')).status).toBe(204);
    const again = client();
    again.cookie = cookie;
    expect((await again.post('/auth/refresh')).status).toBe(401);
  });
});

describe('Android sessions', () => {
  async function appStudent() {
    const a = await student();
    const c = client({ app: true });
    const r = await c.post('/auth/signin', { identifier: a.creds.username, password: a.creds.password });
    return { c, r };
  }

  test('sign-in and sign-up return the refresh token in the body and set no cookie', async () => {
    const { c, r } = await appStudent();
    expect(r.status).toBe(200);
    expect(r.body.refresh_token).toEqual(expect.any(String));
    expect(r.headers.getSetCookie()).toEqual([]);
    expect((await c.get('/me')).status).toBe(200);

    const up = await client({ app: true }).post('/auth/signup', {
      name: 'App Student',
      username: 'app_student',
      email: 'app_student@example.test',
      password: 'correct horse 1',
      confirm_password: 'correct horse 1',
    });
    expect(up.status).toBe(201);
    expect(up.body.refresh_token).toEqual(expect.any(String));
    expect(up.headers.getSetCookie()).toEqual([]);
  });

  test('refresh rotates the body token, and a replay ends every session', async () => {
    const { c, r } = await appStudent();
    const next = await c.post('/auth/refresh', { refresh_token: r.body.refresh_token });
    expect(next.status).toBe(200);
    expect(next.body.refresh_token).not.toEqual(r.body.refresh_token);
    expect(next.headers.getSetCookie()).toEqual([]);

    expect((await c.post('/auth/refresh', { refresh_token: r.body.refresh_token })).status).toBe(401);
    expect((await c.post('/auth/refresh', { refresh_token: next.body.refresh_token })).status).toBe(401);
  });

  test('sign-out revokes the body token', async () => {
    const { c, r } = await appStudent();
    expect((await c.post('/auth/signout', { refresh_token: r.body.refresh_token })).status).toBe(204);
    expect((await c.post('/auth/refresh', { refresh_token: r.body.refresh_token })).status).toBe(401);
  });

  test('a web session never gets its refresh token in the body, even with the app header', async () => {
    const web = await student();
    expect((await web.post('/auth/refresh')).body).toEqual({ access_token: expect.any(String) });

    const script = client({ app: true });
    script.cookie = web.cookie;
    const r = await script.post('/auth/refresh', {});
    expect(r.status).toBe(200);
    expect(r.body).toEqual({ access_token: expect.any(String) });
  });
});

describe('passwords', () => {
  test('change password needs the current one', async () => {
    const c = await student();
    const wrong = await c.post('/auth/password', { current_password: 'nope nope', password: 'new password 2', confirm_password: 'new password 2' });
    expect(wrong.status).toBe(400);
    const ok = await c.post('/auth/password', { current_password: c.creds.password, password: 'new password 2', confirm_password: 'new password 2' });
    expect(ok.status).toBe(200);
    expect((await client().post('/auth/signin', { identifier: c.creds.username, password: 'new password 2' })).status).toBe(200);
  });

  const NEXT = { password: 'new password 2', confirm_password: 'new password 2' };
  // Signs the same student in on another device. `refresh` uses, and keeps, that device's own token.
  async function device(creds, { app = false } = {}) {
    const c = client({ app });
    let held = (await c.post('/auth/signin', { identifier: creds.username, password: creds.password })).body.refresh_token;
    c.held = () => held;
    c.refresh = async () => {
      const r = await c.post('/auth/refresh', app ? { refresh_token: held } : undefined);
      if (app && r.status === 200) held = r.body.refresh_token;
      return r.status;
    };
    return c;
  }

  test('a change on the web ends every other session and keeps this one', async () => {
    const { creds } = await student();
    const here = await device(creds);
    const web = await device(creds);
    const phone = await device(creds, { app: true });
    const rotated = phone.held();
    expect(await phone.refresh()).toBe(200);

    const r = await here.post('/auth/password', { current_password: creds.password, ...NEXT });
    expect(r.status).toBe(200);
    expect(r.body).toEqual({ message: 'Password updated.' });

    expect(await web.refresh()).toBe(401);
    expect(await phone.refresh()).toBe(401);
    // Even a token the phone had already replaced does not count as theft of the kept session.
    expect((await phone.post('/auth/refresh', { refresh_token: rotated })).status).toBe(401);
    expect(await here.refresh()).toBe(200);
    expect(await here.refresh()).toBe(200);
  });

  test('a change in the app ends every other session and keeps this one', async () => {
    const { creds } = await student();
    const here = await device(creds, { app: true });
    const web = await device(creds);
    const phone = await device(creds, { app: true });

    const r = await here.post('/auth/password', { current_password: creds.password, ...NEXT, refresh_token: here.held() });
    expect(r.status).toBe(200);
    expect(r.body).toEqual({ message: 'Password updated.' });
    expect(r.headers.getSetCookie()).toEqual([]);

    expect(await web.refresh()).toBe(401);
    expect(await phone.refresh()).toBe(401);
    expect(await here.refresh()).toBe(200);
    expect(await here.refresh()).toBe(200);
  });

  test('a failed change ends nothing, and other students are not affected', async () => {
    const { creds } = await student();
    const here = await device(creds);
    const phone = await device(creds, { app: true });
    const other = await student();
    expect((await here.post('/auth/password', { current_password: 'nope nope', ...NEXT })).status).toBe(400);
    expect(await phone.refresh()).toBe(200);
    expect((await here.post('/auth/password', { current_password: creds.password, ...NEXT })).status).toBe(200);
    expect((await other.post('/auth/refresh')).status).toBe(200);
  });

  test("without a live token of the student's own, a change ends every session", async () => {
    const { creds } = await student();
    const here = await device(creds, { app: true });
    const phone = await device(creds, { app: true });
    const other = await student();
    here.cookie = other.cookie;
    expect((await here.post('/auth/password', { current_password: creds.password, ...NEXT })).status).toBe(200);
    expect(await phone.refresh()).toBe(401);
    here.cookie = null;
    expect(await here.refresh()).toBe(401);
    expect((await other.post('/auth/refresh')).status).toBe(200);
  });

  // Runs `request` while a password change is part-way through: it holds the user row, then commits `sql`.
  async function duringChange(username, request, sql) {
    const [[u]] = await ctx.db.query('SELECT id FROM users WHERE username = ?', [username]);
    await ctx.db.beginTransaction();
    await ctx.db.query('SELECT id FROM users WHERE id = ? FOR UPDATE', [u.id]);
    const pending = request();
    await new Promise((r) => setTimeout(r, 1000));
    await ctx.db.query(sql, [u.id]);
    await ctx.db.commit();
    return pending;
  }

  test('a refresh or sign-in that overlaps a password change opens no session', async () => {
    const { creds } = await student();
    const phone = await device(creds, { app: true });
    expect(await duringChange(creds.username, phone.refresh, 'DELETE FROM refresh_tokens WHERE user_id = ?')).toBe(401);

    const signIn = () => client().post('/auth/signin', { identifier: creds.username, password: creds.password });
    const r = await duringChange(creds.username, signIn, "UPDATE users SET password_hash = 'changed' WHERE id = ?");
    expect(r.status).toBe(401);
    const [[n]] = await ctx.db.query('SELECT COUNT(*) AS n FROM refresh_tokens t JOIN users u ON u.id = t.user_id WHERE u.username = ?', [creds.username]);
    expect(n.n).toBe(0);
  });

  test('reset request does not reveal whether an account exists', async () => {
    const a = await student();
    const known = await client().post('/auth/password-reset/request', { identifier: a.creds.email });
    const unknown = await client().post('/auth/password-reset/request', { identifier: 'nobody@example.test' });
    expect(known.status).toBe(200);
    expect(unknown.status).toBe(200);
    expect(known.body).toEqual(unknown.body);
  });

  test('a reset ends every session, and old devices cannot end the one opened after it', async () => {
    const { creds } = await student();
    const web = await device(creds);
    const phone = await device(creds, { app: true });
    const token = 'r'.repeat(43);
    await ctx.db.query('INSERT INTO password_resets (user_id, token_hash, expires_at) SELECT id, SHA2(?, 256), NOW() + INTERVAL 30 MINUTE FROM users WHERE username = ?', [token, creds.username]);
    expect((await client().post('/auth/password-reset/confirm', { token, ...NEXT })).status).toBe(200);

    const here = await device({ ...creds, password: NEXT.password });
    expect(await web.refresh()).toBe(401);
    expect(await phone.refresh()).toBe(401);
    expect(await here.refresh()).toBe(200);
  });

  test('a bad reset token is refused', async () => {
    const r = await client().post('/auth/password-reset/confirm', { token: 'x'.repeat(40), password: 'another pass 3', confirm_password: 'another pass 3' });
    expect(r.status).toBe(400);
  });
});

describe('settings and account', () => {
  test('preferences persist', async () => {
    const c = await student();
    const r = await c.patch('/settings/preferences', { theme: 'dark', attendance_target: 80 });
    expect(r.status).toBe(200);
    const s = (await c.get('/settings')).body;
    expect(JSON.stringify(s)).toMatch(/"theme":"dark"/);
    expect((await c.patch('/settings/preferences', { attendance_target: 20 })).status).toBe(400);
  });

  test('the visual style is saved on the user, starts as z and accepts only x, y or z', async () => {
    const c = await student();
    expect((await c.get('/settings')).body.design_style).toBe('z');
    expect((await c.get('/me')).body.student.design_style).toBe('z');
    const r = await c.patch('/settings/preferences', { design_style: 'x' });
    expect(r.status).toBe(200);
    expect(r.body.design_style).toBe('x');
    expect((await c.get('/me')).body.student.design_style).toBe('x');
    for (const design_style of ['w', 'Classic', null]) expect((await c.patch('/settings/preferences', { design_style })).status).toBe(400);
    // Light or dark is a separate choice.
    await c.patch('/settings/preferences', { theme: 'dark' });
    expect((await c.get('/settings')).body).toMatchObject({ theme: 'dark', design_style: 'x' });
  });

  test('account update refuses a username in use', async () => {
    const a = await student();
    const b = await student();
    const r = await b.patch('/settings/account', { username: a.creds.username });
    expect(r.status).toBe(409);
    expect(r.body.fields.username).toBeTruthy();
  });

  test('delete account needs the password and DELETE, then removes everything', async () => {
    const c = await student({ role: true });
    await c.post('/academic/records', { record_type: 'attendance', semester: 1, value: 90 });
    expect((await c.post('/settings/delete-account', { password: c.creds.password, confirmation: 'delete' })).status).toBe(400);
    expect((await c.post('/settings/delete-account', { password: 'wrong', confirmation: 'DELETE' })).status).toBe(400);
    expect((await c.post('/settings/delete-account', { password: c.creds.password, confirmation: 'DELETE' })).status).toBe(204);
    const [[n]] = await ctx.db.query('SELECT COUNT(*) AS n FROM users WHERE username = ?', [c.creds.username]);
    expect(n.n).toBe(0);
    expect((await c.get('/me')).status).toBe(401);
  });
});
