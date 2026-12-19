import React, { createContext, useContext, useMemo } from 'react';
import { lightTheme, darkTheme, type AppTheme } from './colors';
import { createShadows, type AppShadows } from './shadows';
import { useUserStore } from '@/src/stores/userStore';

interface ThemeContextType {
  colors: AppTheme;
  shadows: AppShadows;
  isDark: boolean;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextType>({
  colors: lightTheme,
  shadows: createShadows(lightTheme),
  isDark: false,
  toggleTheme: () => {},
});

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const isDark = useUserStore((s) => s.preferences.darkMode);
  const updatePreferences = useUserStore((s) => s.updatePreferences);

  const toggleTheme = () => {
    updatePreferences({ darkMode: !isDark, theme: isDark ? 'light' : 'dark' });
  };

  const value = useMemo(() => {
    const colors = isDark ? darkTheme : lightTheme;
    return {
      colors,
      shadows: createShadows(colors),
      isDark,
      toggleTheme,
    };
  }, [isDark]);

  return (
    <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
