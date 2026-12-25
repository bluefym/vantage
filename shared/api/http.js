// The API client shared by the web and Android apps: bearer token in memory, one refresh at a
// time, and one retry after a 401. How the refresh token is kept differs, so each app passes a session:
//   refreshInit()  fetch options that carry the refresh token, or null when there is none
//   save(body)     called with a successful refresh response before the new token is used
//   clear()        called when the server says the session has ended (401)

export class ApiError extends Error {
  constructor(status, body) {
    super(body?.error || `Request failed (${status}).`);
    this.status = status;
    this.body = body || {};
    this.fields = body?.fields || {};
  }
}

async function parse(res) {
  if (res.status === 204) return null;
  const type = res.headers.get('content-type') || '';
  return type.includes('application/json') ? res.json() : res.text();
}

export function createHttp({ base = () => '/api', headers: extraHeaders = {}, fetchOptions = {}, fetcher = (...args) => fetch(...args), session }) {
  let accessToken = null;
  let refreshing = null;
  const listeners = new Set();

  function setToken(t) {
    accessToken = t;
    listeners.forEach((fn) => fn(t));
  }

  async function runRefresh() {
    try {
      const init = await session.refreshInit();
      if (!init) {
        setToken(null);
        return { status: 'signed_out', token: null };
      }
      const res = await fetcher(`${base()}/auth/refresh`, { method: 'POST', ...fetchOptions, ...init, headers: { ...extraHeaders, ...init.headers } });
      const body = await parse(res);
      if (!res.ok) {
        setToken(null);
        if (res.status !== 401) return { status: 'unavailable', token: null };
        await session.clear?.();
        return { status: 'signed_out', token: null };
      }
      await session.save?.(body);
      setToken(body.access_token);
      return { status: 'ok', token: body.access_token };
    } catch {
      return { status: 'unavailable', token: null };
    }
  }

  // Resolves to { status: 'ok' | 'signed_out' | 'unavailable', token }. Never rejects.
  function refreshSession() {
    if (!refreshing) {
      refreshing = runRefresh().finally(() => {
        refreshing = null;
      });
    }
    return refreshing;
  }

  async function request(method, path, body, { retry = true, raw = false } = {}) {
    const headers = { ...extraHeaders };
    const isForm = typeof FormData !== 'undefined' && body instanceof FormData;
    if (body !== undefined && !isForm) headers['Content-Type'] = 'application/json';
    if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
    const res = await fetcher(`${base()}${path}`, {
      method,
      headers,
      ...fetchOptions,
      body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
    });
    if (res.status === 401 && retry && !path.startsWith('/auth/')) {
      const { token } = await refreshSession();
      if (token) return request(method, path, body, { retry: false, raw });
    }
    if (raw && res.ok) return res;
    const data = await parse(res);
    if (!res.ok) throw new ApiError(res.status, typeof data === 'object' ? data : { error: data });
    return data;
  }

  return {
    request,
    refreshSession,
    setToken,
    getToken: () => accessToken,
    onTokenChange(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
  };
}

export const createApi = (request) => ({
  get: (p) => request('GET', p),
  post: (p, b = {}) => request('POST', p, b),
  patch: (p, b = {}) => request('PATCH', p, b),
  del: (p) => request('DELETE', p),
  upload: (p, form) => request('POST', p, form),
});
