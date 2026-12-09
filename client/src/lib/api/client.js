import { mockRequest } from '@/mocks/handler';

// In mock mode (VITE_MOCK=1, used for Artifacts and design review) every call is answered
// from src/mocks/, shaped exactly like the API. Nothing reaches the network.
export const MOCK = import.meta.env.VITE_MOCK === '1';

// Thin fetch wrapper. The access token lives in memory only; the refresh token is an
// httpOnly cookie scoped to /api/auth, so a page reload restores the session through /refresh.

let accessToken = null;
let refreshing = null;
const listeners = new Set();

export class ApiError extends Error {
  constructor(status, body) {
    super(body?.error || `Request failed (${status}).`);
    this.status = status;
    this.body = body || {};
    this.fields = body?.fields || {};
  }
}

export function setToken(t) {
  accessToken = t;
  listeners.forEach((fn) => fn(t));
}
export const getToken = () => accessToken;
export function onTokenChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

async function parse(res) {
  if (res.status === 204) return null;
  const type = res.headers.get('content-type') || '';
  return type.includes('application/json') ? res.json() : res.text();
}

export async function refresh() {
  if (MOCK) {
    const r = await mockRequest('POST', '/auth/refresh');
    setToken(r?.access_token || null);
    return r?.access_token || null;
  }
  if (!refreshing) {
    refreshing = fetch('/api/auth/refresh', { method: 'POST', credentials: 'same-origin' })
      .then(async (res) => {
        const body = await parse(res);
        if (!res.ok) {
          setToken(null);
          return null;
        }
        setToken(body.access_token);
        return body.access_token;
      })
      .catch(() => null)
      .finally(() => {
        refreshing = null;
      });
  }
  return refreshing;
}

export async function request(method, path, body, { retry = true, raw = false } = {}) {
  if (MOCK) return mockRequest(method, path, body, { raw });
  const headers = {};
  const isForm = typeof FormData !== 'undefined' && body instanceof FormData;
  if (body !== undefined && !isForm) headers['Content-Type'] = 'application/json';
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
  const res = await fetch(`/api${path}`, {
    method,
    headers,
    credentials: 'same-origin',
    body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
  });
  if (res.status === 401 && retry && !path.startsWith('/auth/')) {
    const t = await refresh();
    if (t) return request(method, path, body, { retry: false, raw });
  }
  if (raw && res.ok) return res;
  const data = await parse(res);
  if (!res.ok) throw new ApiError(res.status, typeof data === 'object' ? data : { error: data });
  return data;
}

export const api = {
  get: (p) => request('GET', p),
  post: (p, b = {}) => request('POST', p, b),
  patch: (p, b = {}) => request('PATCH', p, b),
  del: (p) => request('DELETE', p),
  upload: (p, form) => request('POST', p, form),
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
