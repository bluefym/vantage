import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { Appearance } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import * as tokens from '@shared/tokens';
import { api } from './session';

// The theme is saved per student through the settings API. The copy on the phone only decides
// the first screen, before the account loads.
const KEY = 'vantage_theme';
const ThemeContext = createContext(null);

function initial() {
  const saved = SecureStore.getItem(KEY);
  if (saved === 'light' || saved === 'dark') return saved;
  return Appearance.getColorScheme() === 'dark' ? 'dark' : 'light';
}

export function ThemeProvider({ children }) {
  const [theme, setThemeState] = useState(initial);
  const setTheme = useCallback(async (next, { persist = true } = {}) => {
    const t = next === 'dark' ? 'dark' : 'light';
    setThemeState(t);
    SecureStore.setItem(KEY, t);
    if (!persist) return true;
    try {
      await api.patch('/settings/preferences', { theme: t });
      return true;
    } catch {
      return false;
    }
  }, []);
  const value = useMemo(() => ({ theme, colors: tokens[theme], setTheme }), [theme, setTheme]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export const useTheme = () => useContext(ThemeContext);
