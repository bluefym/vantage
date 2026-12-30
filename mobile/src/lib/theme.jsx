import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { Appearance } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { COLORS, SHAPE, toDesignTheme } from '@shared/tokens';
import { api } from './session';

// Light or dark (theme) and the design theme (x, y or z) are saved per student through the settings API. The copies on
// the phone only decide the first screen, before the account loads.
const THEME_KEY = 'vantage_theme';
const DESIGN_KEY = 'vantage_design_theme';
const ThemeContext = createContext(null);

function initial() {
  const saved = SecureStore.getItem(THEME_KEY);
  if (saved === 'light' || saved === 'dark') return saved;
  return Appearance.getColorScheme() === 'dark' ? 'dark' : 'light';
}

const save = (prefs) =>
  api.patch('/settings/preferences', prefs).then(
    () => true,
    () => false,
  );

export function ThemeProvider({ children }) {
  const [theme, setThemeState] = useState(initial);
  const [designTheme, setDesignState] = useState(() => toDesignTheme(SecureStore.getItem(DESIGN_KEY)));

  const setTheme = useCallback(async (next, { persist = true } = {}) => {
    const t = next === 'dark' ? 'dark' : 'light';
    setThemeState(t);
    SecureStore.setItem(THEME_KEY, t);
    return persist ? save({ theme: t }) : true;
  }, []);

  const setDesignTheme = useCallback(async (next, { persist = true } = {}) => {
    const s = toDesignTheme(next);
    setDesignState(s);
    SecureStore.setItem(DESIGN_KEY, s);
    return persist ? save({ design_theme: s }) : true;
  }, []);

  // colors and SHAPE (text sizes, line height, corners, shadow, fonts) are all a component needs to
  // follow the design theme.
  const value = useMemo(
    () => ({ theme, setTheme, designTheme, setDesignTheme, colors: COLORS[designTheme][theme], ...SHAPE[designTheme] }),
    [theme, setTheme, designTheme, setDesignTheme],
  );
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export const useTheme = () => useContext(ThemeContext);
