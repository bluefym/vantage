import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { toStyle } from '@shared/tokens';
import { api, MOCK } from '@/lib/api/client';

// Theme (light or dark) and visual style (x, y or z) are saved per user through the settings API. The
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

// Every style is a set of CSS variables in index.css, picked by this one attribute.
export function applyStyle(style) {
  const s = toStyle(style);
  document.documentElement.dataset.style = s;
  hint('vantage_style', s);
  return s;
}

const save = (prefs) =>
  api.patch('/settings/preferences', prefs).then(
    () => true,
    () => false,
  );


export function ThemeProvider({ children }) {
  const [theme, setThemeState] = useState(initial);
  const [designStyle, setStyleState] = useState(() => toStyle(document.documentElement.dataset.style));

  // The phone browser's address bar follows the page, not only the system theme.
  useEffect(() => {
    const bar = getComputedStyle(document.documentElement).getPropertyValue('--background').trim();
    document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute('content', bar));
  }, [theme, designStyle]);

  // Apply locally; persist through the API when signed in.
  const setTheme = useCallback(async (next, { persist = true } = {}) => {
    setThemeState(applyTheme(next));
    return persist ? save({ theme: next }) : true;
  }, []);

  const setDesignStyle = useCallback(async (next, { persist = true } = {}) => {
    setStyleState(applyStyle(next));
    return persist ? save({ design_style: next }) : true;
  }, []);

  const value = useMemo(() => ({ theme, setTheme, designStyle, setDesignStyle }), [theme, setTheme, designStyle, setDesignStyle]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export const useTheme = () => useContext(ThemeContext);
