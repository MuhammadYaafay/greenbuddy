import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useTheme } from '../theme/ThemeContext';
import { spacing, borderRadius } from '../theme/spacing';
import { typography } from '../theme/typography';

interface BadgeProps {
  label: string;
  variant?: 'success' | 'warning' | 'error' | 'info' | 'neutral';
  size?: 'sm' | 'md';
}

export function Badge({ label, variant = 'info', size = 'md' }: BadgeProps) {
  const { colors } = useTheme();

  const variantColors = {
    success: { bg: colors.successLight, text: colors.successDark },
    warning: { bg: colors.warningLight, text: colors.warningDark },
    error: { bg: colors.errorLight, text: colors.errorDark },
    info: { bg: colors.primaryLight, text: colors.primaryDark },
    neutral: { bg: colors.surfaceSecondary, text: colors.textSecondary },
  };

  const theme = variantColors[variant];

  return (
    <View
      style={[
        styles.badge,
        { backgroundColor: theme.bg },
        size === 'sm' ? styles.sm : styles.md,
      ]}
    >
      <Text style={[size === 'sm' ? styles.textSm : styles.textMd, { color: theme.text }]}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    borderRadius: borderRadius.sm,
    justifyContent: 'center',
    alignItems: 'center',
  },
  sm: {
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.sm,
  },
  md: {
    paddingVertical: spacing.xs + 2,
    paddingHorizontal: spacing.sm + 4,
  },
  textSm: {
    ...typography.caption,
    fontWeight: '600',
  },
  textMd: {
    ...typography.smallBold,
  },
});
