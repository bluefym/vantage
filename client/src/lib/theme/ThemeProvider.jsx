import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { api, MOCK } from '@/lib/api/client';

// Theme is saved per user through the settings API. The only thing kept in the browser is a
// first-paint hint cookie read by the inline script in index.html, so a dark-mode user does not
// see a white flash before /me loads. It holds just "light" or "dark".
const ThemeContext = createContext(null);

function initial() {
  if (typeof document === 'undefined') return 'light';
  return document.documentElement.classList.contains('dark') ? 'dark' : 'light';
}

export function applyTheme(theme) {
  const t = theme === 'dark' ? 'dark' : 'light';
  document.documentElement.classList.toggle('dark', t === 'dark');
  if (!MOCK) document.cookie = `vantage_theme=${t}; path=/; max-age=31536000; samesite=lax`;
  return t;
}

export function ThemeProvider({ children }) {
  const [theme, setThemeState] = useState(initial);

  // Apply locally; persist through the API when signed in.
  const setTheme = useCallback(async (next, { persist = true } = {}) => {
    setThemeState(applyTheme(next));
    if (persist) {
      try {
        await api.patch('/settings/preferences', { theme: next });
        return true;
      } catch {
        return false;
      }
    }
    return true;
  }, []);

  const value = useMemo(() => ({ theme, setTheme }), [theme, setTheme]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export const useTheme = () => useContext(ThemeContext);
