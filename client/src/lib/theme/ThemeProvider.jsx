import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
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

// The phone browser's address bar follows the chosen theme, not only the system one.
const BAR = { light: '#ffffff', dark: '#0a0a0a' };

export function ThemeProvider({ children }) {
  const [theme, setThemeState] = useState(initial);

  useEffect(() => {
    document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute('content', BAR[theme] || BAR.light));
  }, [theme]);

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
