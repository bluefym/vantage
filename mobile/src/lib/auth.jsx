import { createContext, useCallback, useContext, useEffect, useMemo } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api, endSession, onSessionEnded, refreshSession, startSession } from './session';
import { useTheme } from './theme';

const AuthContext = createContext(null);
const ME_KEY = ['session', 'me'];

// status: loading, signed_in, signed_out, or offline (signed in on this phone, server not reachable).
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
      const { status } = await refreshSession();
      if (status === 'signed_out') return null;
      if (status !== 'ok') throw new Error("Can't reach Vantage.");
      return loadMe();
    },
    staleTime: Infinity,
    gcTime: Infinity,
    retry: false,
    // Android's network state is not a reliable sign that a server on the Wi-Fi can be reached.
    networkMode: 'always',
  });

  const me = session.data ?? null;
  const status = session.isPending ? 'loading' : me ? 'signed_in' : session.isError ? 'offline' : 'signed_out';

  const reloadMe = useCallback(async () => {
    const data = await loadMe();
    client.setQueryData(ME_KEY, data);
    return data;
  }, [client, loadMe]);

  const clearSession = useCallback(() => {
    client.setQueryData(ME_KEY, null);
    client.removeQueries({ predicate: (q) => q.queryKey[0] !== ME_KEY[0] });
  }, [client]);

  useEffect(() => onSessionEnded(clearSession), [clearSession]);

  const enter = useCallback(
    async (path, body) => {
      await startSession(path, body);
      return reloadMe();
    },
    [reloadMe],
  );

  const signOut = useCallback(async () => {
    const done = endSession();
    clearSession();
    await done;
  }, [clearSession]);

  const value = useMemo(
    () => ({
      me,
      status,
      retrying: session.isFetching,
      retry: session.refetch,
      signIn: (body) => enter('/auth/signin', body),
      signUp: (body) => enter('/auth/signup', body),
      signOut,
      reloadMe,
    }),
    [me, status, session.isFetching, session.refetch, enter, signOut, reloadMe],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
