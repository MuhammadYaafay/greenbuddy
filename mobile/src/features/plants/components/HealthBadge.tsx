import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useTheme } from '@/src/shared/theme/ThemeContext';
import { spacing, borderRadius } from '@/src/shared/theme/spacing';
import { typography } from '@/src/shared/theme/typography';

interface HealthBadgeProps {
  score: number;
  label?: string;
}

export function HealthBadge({ score, label }: HealthBadgeProps) {
  const { colors } = useTheme();

  const getConfig = (s: number) => {
    if (s >= 80) return { color: colors.success, bg: colors.successLight, label: 'Healthy' };
    if (s >= 50) return { color: colors.warning, bg: colors.warningLight, label: 'Needs Care' };
    return { color: colors.error, bg: colors.errorLight, label: 'Critical' };
  };

  const config = getConfig(score);

  return (
    <View style={[styles.container, { backgroundColor: config.bg }]}>
      <View style={[styles.dot, { backgroundColor: config.color }]} />
      <Text style={[styles.text, { color: config.color }]}>
        {label || config.label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.sm + 4,
    paddingVertical: spacing.xs + 2,
    borderRadius: borderRadius.full,
    gap: spacing.xs + 2,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  text: {
    ...typography.smallBold,
  },
});
