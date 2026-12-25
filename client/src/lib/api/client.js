import { createApi, createHttp } from '@shared/api/http';
import { mockRequest } from '@/mocks/handler';

export { ApiError } from '@shared/api/http';

// In mock mode (VITE_MOCK=1, used for Artifacts and design review) every call is answered
// from src/mocks/, shaped exactly like the API. Nothing reaches the network.
export const MOCK = import.meta.env.VITE_MOCK === '1';

// The access token lives in memory only; the refresh token is an httpOnly cookie scoped to
// /api/auth, so a page reload restores the session through /refresh. See shared/api/http.js.
const http = createHttp({
  fetchOptions: { credentials: 'same-origin' },
  session: { refreshInit: () => ({}) },
});

export const { setToken, getToken, onTokenChange } = http;

export async function refresh() {
  if (MOCK) {
    const r = await mockRequest('POST', '/auth/refresh');
    setToken(r?.access_token || null);
    return r?.access_token || null;
  }
  return (await http.refreshSession()).token;
}

export async function request(method, path, body, options = {}) {
  if (MOCK) return mockRequest(method, path, body, { raw: options.raw ?? false });
  return http.request(method, path, body, options);
}

// The shared client does not retry /auth/ calls, because a 401 from sign-in is an answer, not an
// expired token. Here a 401 only means expired: a wrong current password is a 400.
export async function changePassword(values) {
  const send = () => request('POST', '/auth/password', values);
  try {
    return await send();
  } catch (err) {
    if (err.status !== 401 || !(await refresh())) throw err;
    return send();
  }
}

export const api = {
  ...createApi(request),
  async download(p, fallbackName) {
    const res = await request('GET', p, undefined, { raw: true });
    const blob = await res.blob();
    const cd = res.headers.get('content-disposition') || '';
    const name = /filename="?([^";]+)"?/.exec(cd)?.[1] || fallbackName;
    const url = URL.createObjectURL(blob);
    const a = Object.assign(document.createElement('a'), { href: url, download: name });
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  },
};
