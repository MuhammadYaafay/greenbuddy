import type { AppTheme } from './colors';

export const createShadows = (theme: AppTheme) => ({
  sm: {
    shadowColor: theme.shadow,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: theme.cardShadowOpacity * 0.5,
    shadowRadius: 3,
    elevation: 1,
  },
  md: {
    shadowColor: theme.shadow,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: theme.cardShadowOpacity,
    shadowRadius: 8,
    elevation: 3,
  },
  lg: {
    shadowColor: theme.shadow,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: theme.cardShadowOpacity * 1.5,
    shadowRadius: 16,
    elevation: 6,
  },
  xl: {
    shadowColor: theme.shadow,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: theme.cardShadowOpacity * 2,
    shadowRadius: 24,
    elevation: 10,
  },
});

export type AppShadows = ReturnType<typeof createShadows>;
