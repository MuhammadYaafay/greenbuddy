const palette = {
  sage: {
    50: '#F0F7F4',
    100: '#E1EFE8',
    200: '#C3DFD1',
    300: '#A5CFBA',
    400: '#87BFA3',
    500: '#6AAF8D',
    600: '#549D78',
    700: '#437D60',
    800: '#335E48',
    900: '#223E30',
  },
  earth: {
    50: '#FAF8F5',
    100: '#F5F0EB',
    200: '#EBE1D6',
    300: '#DDD0C0',
    400: '#C4AD91',
    500: '#AB8A62',
    600: '#8A6D4B',
    700: '#6A5339',
    800: '#4A3A28',
    900: '#2B2118',
  },
  green: {
    50: '#ECFDF5',
    100: '#D1FAE5',
    200: '#A7F3D0',
    300: '#6EE7B7',
    400: '#34D399',
    500: '#10B981',
    600: '#059669',
    700: '#047857',
    800: '#065F46',
    900: '#064E3B',
  },
  amber: {
    50: '#FFFBEB',
    100: '#FEF3C7',
    200: '#FDE68A',
    300: '#FCD34D',
    400: '#FBBF24',
    500: '#F59E0B',
    600: '#D97706',
    700: '#B45309',
    800: '#92400E',
    900: '#78350F',
  },
  red: {
    50: '#FEF2F2',
    100: '#FEE2E2',
    200: '#FECACA',
    300: '#FCA5A5',
    400: '#F87171',
    500: '#EF4444',
    600: '#DC2626',
    700: '#B91C1C',
    800: '#991B1B',
    900: '#7F1D1D',
  },
  neutral: {
    0: '#FFFFFF',
    50: '#FAFAFA',
    100: '#F5F5F5',
    200: '#E5E5E5',
    300: '#D4D4D4',
    400: '#A3A3A3',
    500: '#737373',
    600: '#525252',
    700: '#404040',
    800: '#262626',
    900: '#171717',
    950: '#0A0A0A',
  },
};

export const lightTheme = {
  primary: palette.sage[600],
  primaryLight: palette.sage[100],
  primaryLighter: palette.sage[50],
  primaryDark: palette.sage[700],
  primaryMuted: palette.sage[200],

  secondary: palette.earth[500],
  secondaryLight: palette.earth[100],

  background: palette.earth[50],
  surface: palette.neutral[0],
  surfaceElevated: palette.neutral[0],
  surfaceSecondary: palette.neutral[50],

  text: palette.neutral[900],
  textSecondary: palette.neutral[600],
  textTertiary: palette.neutral[500],
  textInverse: palette.neutral[0],

  border: palette.neutral[200],
  borderLight: palette.neutral[100],
  borderFocused: palette.sage[500],

  success: palette.green[500],
  successLight: palette.green[50],
  successDark: palette.green[700],

  warning: palette.amber[500],
  warningLight: palette.amber[50],
  warningDark: palette.amber[700],

  error: palette.red[500],
  errorLight: palette.red[50],
  errorDark: palette.red[700],

  overlay: 'rgba(0,0,0,0.4)',
  shadow: '#000000',

  tabBar: palette.neutral[0],
  tabBarBorder: palette.neutral[200],
  tabBarActive: palette.sage[600],
  tabBarInactive: palette.neutral[400],

  cardShadowOpacity: 0.08,

  skeleton: palette.neutral[200],
  skeletonHighlight: palette.neutral[100],
};

export const darkTheme: typeof lightTheme = {
  primary: palette.sage[400],
  primaryLight: palette.sage[900],
  primaryLighter: 'rgba(135,191,163,0.08)',
  primaryDark: palette.sage[300],
  primaryMuted: palette.sage[800],

  secondary: palette.earth[400],
  secondaryLight: palette.earth[900],

  background: palette.neutral[950],
  surface: palette.neutral[900],
  surfaceElevated: palette.neutral[800],
  surfaceSecondary: palette.neutral[800],

  text: palette.neutral[50],
  textSecondary: palette.neutral[400],
  textTertiary: palette.neutral[500],
  textInverse: palette.neutral[900],

  border: palette.neutral[700],
  borderLight: palette.neutral[800],
  borderFocused: palette.sage[400],

  success: palette.green[400],
  successLight: 'rgba(16,185,129,0.12)',
  successDark: palette.green[300],

  warning: palette.amber[400],
  warningLight: 'rgba(245,158,11,0.12)',
  warningDark: palette.amber[300],

  error: palette.red[400],
  errorLight: 'rgba(239,68,68,0.12)',
  errorDark: palette.red[300],

  overlay: 'rgba(0,0,0,0.6)',
  shadow: '#000000',

  tabBar: palette.neutral[900],
  tabBarBorder: palette.neutral[800],
  tabBarActive: palette.sage[400],
  tabBarInactive: palette.neutral[500],

  cardShadowOpacity: 0.2,

  skeleton: palette.neutral[800],
  skeletonHighlight: palette.neutral[700],
};

export type AppTheme = typeof lightTheme;
