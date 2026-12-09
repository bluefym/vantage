import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, refresh, setToken } from './api';

const AuthContext = createContext(null);

export function applyTheme(theme) {
  document.documentElement.dataset.theme = theme === 'dark' ? 'dark' : 'light';
  try {
    localStorage.setItem('vantage.theme', theme);
  } catch {
    /* storage unavailable */
  }
}

export function AuthProvider({ children }) {
  const [me, setMe] = useState(null);
  const [status, setStatus] = useState('loading'); // loading | signed_in | signed_out

  const loadMe = useCallback(async () => {
    const data = await api.get('/me');
    setMe(data);
    if (data.student?.theme) applyTheme(data.student.theme);
    setStatus('signed_in');
    return data;
  }, []);

  useEffect(() => {
    (async () => {
      const t = await refresh();
      if (!t) return setStatus('signed_out');
      try {
        await loadMe();
      } catch {
        setStatus('signed_out');
      }
    })();
  }, [loadMe]);

  const signIn = useCallback(
    async (body) => {
      const r = await api.post('/auth/signin', body);
      setToken(r.access_token);
      return loadMe();
    },
    [loadMe],
  );

  const signUp = useCallback(
    async (body) => {
      const r = await api.post('/auth/signup', body);
      setToken(r.access_token);
      return loadMe();
    },
    [loadMe],
  );

  const signOut = useCallback(async () => {
    try {
      await api.post('/auth/signout');
    } finally {
      setToken(null);
      setMe(null);
      setStatus('signed_out');
    }
  }, []);

  const clearSession = useCallback(() => {
    setToken(null);
    setMe(null);
    setStatus('signed_out');
  }, []);

  return <AuthContext.Provider value={{ me, status, signIn, signUp, signOut, reloadMe: loadMe, clearSession }}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
