import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { Appearance } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { COLORS, SHAPE, toStyle } from '@shared/tokens';
import { api } from './session';

// Light or dark and the visual style are saved per student through the settings API. The copies on
// the phone only decide the first screen, before the account loads.
const THEME_KEY = 'vantage_theme';
const STYLE_KEY = 'vantage_style';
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
  const [designStyle, setStyleState] = useState(() => toStyle(SecureStore.getItem(STYLE_KEY)));

  const setTheme = useCallback(async (next, { persist = true } = {}) => {
    const t = next === 'dark' ? 'dark' : 'light';
    setThemeState(t);
    SecureStore.setItem(THEME_KEY, t);
    return persist ? save({ theme: t }) : true;
  }, []);

  const setDesignStyle = useCallback(async (next, { persist = true } = {}) => {
    const s = toStyle(next);
    setStyleState(s);
    SecureStore.setItem(STYLE_KEY, s);
    return persist ? save({ design_style: s }) : true;
  }, []);

  // colors, type (text sizes) and radius (corners) are all a component needs to follow the style.
  const value = useMemo(
    () => ({ theme, setTheme, designStyle, setDesignStyle, colors: COLORS[designStyle][theme], ...SHAPE[designStyle] }),
    [theme, setTheme, designStyle, setDesignStyle],
  );
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export const useTheme = () => useContext(ThemeContext);
