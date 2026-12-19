import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useTheme } from '@/src/shared/theme/ThemeContext';
import { spacing, borderRadius } from '@/src/shared/theme/spacing';
import { typography } from '@/src/shared/theme/typography';

interface StatCardProps {
  icon: string;
  label: string;
  value: string;
  unit?: string;
}

export function StatCard({ icon, label, value, unit }: StatCardProps) {
  const { colors } = useTheme();

  return (
    <View style={[styles.container, { backgroundColor: colors.surfaceSecondary }]}>
      <Text style={styles.icon}>{icon}</Text>
      <Text style={[styles.label, { color: colors.textSecondary }]}>{label}</Text>
      <View style={styles.valueRow}>
        <Text style={[styles.value, { color: colors.text }]}>{value}</Text>
        {unit && (
          <Text style={[styles.unit, { color: colors.textTertiary }]}> {unit}</Text>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderRadius: borderRadius.md,
    padding: spacing.md,
    alignItems: 'center',
    flex: 1,
    marginHorizontal: spacing.xs,
  },
  icon: {
    fontSize: 28,
    marginBottom: spacing.sm,
  },
  label: {
    ...typography.caption,
    textAlign: 'center',
    marginBottom: spacing.xs,
  },
  valueRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'baseline',
  },
  value: {
    ...typography.bodyMedium,
    fontWeight: '700',
  },
  unit: {
    ...typography.caption,
  },
});
