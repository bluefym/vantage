import { createContext, useCallback, useContext, useMemo } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api, refresh, setToken } from '@/lib/api/client';
import { useTheme } from '@/lib/theme/ThemeProvider';

const AuthContext = createContext(null);
const ME_KEY = ['session', 'me'];

// The session is a query: refresh the access token from the httpOnly cookie, then load /me.
export function AuthProvider({ children }) {
  const client = useQueryClient();
  const { setTheme } = useTheme();

  const loadMe = useCallback(async () => {
    const data = await api.get('/me');
    if (data?.student?.theme) setTheme(data.student.theme, { persist: false });
    return data;
  }, [setTheme]);

  const session = useQuery({
    queryKey: ME_KEY,
    queryFn: async () => {
      const t = await refresh();
      if (!t) return null;
      try {
        return await loadMe();
      } catch {
        return null;
      }
    },
    staleTime: Infinity,
    retry: false,
  });

  const me = session.data ?? null;
  const status = session.isPending ? 'loading' : me ? 'signed_in' : 'signed_out';

  const reloadMe = useCallback(async () => {
    const data = await loadMe();
    client.setQueryData(ME_KEY, data);
    return data;
  }, [client, loadMe]);

  const enter = useCallback(
    async (path, body) => {
      const r = await api.post(path, body);
      setToken(r.access_token);
      return reloadMe();
    },
    [reloadMe],
  );

  const clearSession = useCallback(() => {
    setToken(null);
    client.clear();
    client.setQueryData(ME_KEY, null);
  }, [client]);

  const signOut = useCallback(async () => {
    try {
      await api.post('/auth/signout');
    } finally {
      clearSession();
    }
  }, [clearSession]);

  const value = useMemo(
    () => ({
      me,
      status,
      signIn: (body) => enter('/auth/signin', body),
      signUp: (body) => enter('/auth/signup', body),
      signOut,
      reloadMe,
      clearSession,
    }),
    [me, status, enter, signOut, reloadMe, clearSession],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
