import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Droplets, Sprout, Bug, HeartPulse } from 'lucide-react-native';
import { useTheme } from '@/src/shared/theme/ThemeContext';
import { spacing, borderRadius } from '@/src/shared/theme/spacing';
import { typography } from '@/src/shared/theme/typography';
import type { Alert } from '../data/alerts.mock';

interface AlertCardProps {
  alert: Alert;
  onPress: () => void;
}

const typeIcons: Record<Alert['type'], any> = {
  water: Droplets,
  fertilize: Sprout,
  pest: Bug,
  health: HeartPulse,
};

export function AlertCard({ alert, onPress }: AlertCardProps) {
  const { colors, shadows } = useTheme();

  const priorityColors: Record<Alert['priority'], string> = {
    urgent: colors.error,
    high: colors.warningDark,
    medium: colors.warning,
    low: colors.primary,
  };

  const Icon = typeIcons[alert.type];
  const accentColor = priorityColors[alert.priority];

  return (
    <TouchableOpacity
      style={[
        styles.card,
        { 
          backgroundColor: alert.isRead ? colors.surfaceSecondary : colors.surface, 
          borderColor: colors.borderLight, 
          borderLeftColor: accentColor,
          opacity: alert.isRead ? 0.8 : 1,
        },
        shadows.sm,
      ]}
      onPress={onPress}
      activeOpacity={0.7}
    >
      <View style={styles.header}>
        <View style={[styles.iconContainer, { backgroundColor: colors.surfaceSecondary }]}>
          <Icon size={18} color={accentColor} />
        </View>
        <View style={styles.content}>
          <View style={styles.titleRow}>
            <Text style={[styles.title, { color: alert.isRead ? colors.textSecondary : colors.text }]}>
              {alert.title}
            </Text>
            {!alert.isRead && (
              <View style={[styles.unreadDot, { backgroundColor: colors.primary }]} />
            )}
          </View>
          <Text style={[styles.plant, { color: colors.textTertiary }]}>{alert.plantName}</Text>
        </View>
        <View style={[styles.priorityDot, { backgroundColor: accentColor }]} />
      </View>
      <Text style={[styles.description, { color: colors.textSecondary }]}>{alert.description}</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: borderRadius.md,
    padding: spacing.md,
    marginBottom: spacing.sm,
    borderLeftWidth: 4,
    borderWidth: 1,
    marginTop:5
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.sm,
    gap: spacing.sm,
  },
  iconContainer: {
    width: 36,
    height: 36,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  content: {
    flex: 1,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  title: {
    ...typography.bodyMedium,
    fontWeight: '600',
  },
  unreadDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  plant: {
    ...typography.caption,
    marginTop: 1,
  },
  priorityDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  description: {
    ...typography.small,
    marginLeft: spacing.xl + spacing.md,
    lineHeight: 18,
  },
});
