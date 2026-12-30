import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { toDesignTheme } from '@shared/tokens';
import { api, MOCK } from '@/lib/api/client';

// Light or dark (theme) and the design theme (x, y or z) are saved per user through the settings API. The
// only things kept in the browser are two first-paint hint cookies read by the inline script in
// index.html, so the page does not flash in another look before /me loads.
const ThemeContext = createContext(null);

const hint = (name, value) => {
  if (!MOCK) document.cookie = `${name}=${value}; path=/; max-age=31536000; samesite=lax`;
};

function initial() {
  if (typeof document === 'undefined') return 'light';
  return document.documentElement.classList.contains('dark') ? 'dark' : 'light';
}

export function applyTheme(theme) {
  const t = theme === 'dark' ? 'dark' : 'light';
  document.documentElement.classList.toggle('dark', t === 'dark');
  hint('vantage_theme', t);
  return t;
}

// Every design theme is a set of CSS variables in index.css, picked by this one attribute.
export function applyDesignTheme(next) {
  const t = toDesignTheme(next);
  document.documentElement.dataset.theme = t;
  hint('vantage_design_theme', t);
  return t;
}

const save = (prefs) =>
  api.patch('/settings/preferences', prefs).then(
    () => true,
    () => false,
  );

export function ThemeProvider({ children }) {
  const [theme, setThemeState] = useState(initial);
  const [designTheme, setDesignState] = useState(() => toDesignTheme(document.documentElement.dataset.theme));

  // The phone browser's address bar follows the page, not only the system theme.
  useEffect(() => {
    const bar = getComputedStyle(document.documentElement).getPropertyValue('--background').trim();
    document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute('content', bar));
  }, [theme, designTheme]);

  // Apply locally; persist through the API when signed in.
  const setTheme = useCallback(async (next, { persist = true } = {}) => {
    setThemeState(applyTheme(next));
    return persist ? save({ theme: next }) : true;
  }, []);

  const setDesignTheme = useCallback(async (next, { persist = true } = {}) => {
    setDesignState(applyDesignTheme(next));
    return persist ? save({ design_theme: next }) : true;
  }, []);

  const value = useMemo(() => ({ theme, setTheme, designTheme, setDesignTheme }), [theme, setTheme, designTheme, setDesignTheme]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export const useTheme = () => useContext(ThemeContext);
